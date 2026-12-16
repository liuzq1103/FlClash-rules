import argparse
import copy
import ipaddress
import json
import os
import re
import sys
import tempfile
from pathlib import Path

import yaml


BASE_DIR = Path(__file__).resolve().parent
RULES_DIR = BASE_DIR / "rules"
RULES_INDEX = RULES_DIR / "index.yml"
MULTI_RULES_PATH = RULES_DIR / "multisub.yaml"
TEMPLATE_PATH = BASE_DIR / "templates" / "override.js.tpl"
DEFAULT_SCRIPT_OUTPUT = BASE_DIR / "dist" / "override.js"
DEFAULT_SERVER_POLICY_OUTPUT = BASE_DIR / "dist" / "server-policy.yaml"

AI_GROUP = "Ai+"
AI_STABLE_GROUP = "Ai稳定选择"
AI_AUTO_GROUP = "Ai测速备用"
LEGACY_AI_AUTO_GROUP = "Ai自动选择"
SCHOLAR_GROUP = "学术搜索"
ACADEMIC_GROUP = "学术访问"
FALLBACK_GROUP = "漏网之鱼"
DEV_GROUP = "Dev+"
PROXY_GROUP = "PROXY"
CUSTOM_PROVIDER_PREFIX = "Custom-"
SERVER_PROVIDER = "subscription"

# The subscription's own Google group. Every domain the airport routes there
# - its Google rule-set plus anything our own rules do not list - must leave
# through the same locked US exit as Gemini/Docs/Drive. Matching is
# case-insensitive; the airport in use names the group "Google".
GOOGLE_GROUP_NAMES = ["google"]

# Generated artifacts: the desktop extension script and the server policy.
ARTIFACT_CLIENT = "client"
ARTIFACT_SERVER = "server"
ARTIFACTS = (ARTIFACT_CLIENT, ARTIFACT_SERVER)

# Health probes. The primary AI probe checks the ChatGPT trace endpoint's
# current HTTP response; it cannot guarantee login, region permissions or
# complete service availability. The backup and plain group probes check
# generic connectivity. Confirm an endpoint is reachable before changing
# any probe URL.
AI_PROBE_URL = "https://chatgpt.com/cdn-cgi/trace"
AI_PROBE_URL_BACKUP = "https://www.gstatic.com/generate_204"
GENERIC_PROBE_URL = "https://www.gstatic.com/generate_204"

# Built-in non-proxy node types that must never join an AI group.
NON_PROXY_TYPES = {
    "direct",
    "reject",
    "reject-drop",
    "pass",
    "pass-name",
    "compatible",
    "dns-out",
    "dns-in",
}

# Positive US-node whitelist: only US nodes enter the AI pool because OpenAI
# and Anthropic geo-block most other regions. To widen the region set later
# (for example US + Japan), extend this pattern — do not revert to an
# exclusion-style filter. The bounded us/usa tokens keep names like "Russia"
# or "Australia" from matching accidentally, and "america" covers English-only
# US naming such as "America-Los Angeles".
AI_INCLUDE_FILTER = (
    r"(?i)(?:🇺🇸|美国|美國|america|united[ -]?states|u\.s\.a\.?|"
    r"(?:^|[^a-z])(?:us|usa)(?:[^a-z]|$))"
)

# Development traffic is not geo-restricted, so the server's Dev+ group also
# accepts Hong Kong nodes: large pulls and CI jobs are faster from a nearby
# exit. `hkg` covers the IATA spelling (e.g. "HKG-IEPL-03"), which the bounded
# `hk` token misses because a letter follows it. AI/geo-restricted domains
# never use this filter.
DEV_INCLUDE_FILTER = (
    r"(?i)(?:🇭🇰|香港|hong[ -]?kong|(?:^|[^a-z])hk(?:[^a-z]|$)|hkg|"
    r"🇺🇸|美国|美國|america|united[ -]?states|u\.s\.a\.?|"
    r"(?:^|[^a-z])(?:us|usa)(?:[^a-z]|$))"
)

# Informational-node filter: strips airport info lines only (Expire/Traffic/
# Sync/官网/套餐/剩余流量/到期/重置...). Region filtering is AI_INCLUDE_FILTER's
# job; a US-named node stays even if its name also contains region words such
# as 香港. Observed variants: "剩余流量: 876.18 GB", "距离下次重置剩余：24 天",
# "套餐到期：2027-10-08", "官网 xxx.invalid 群组 t.me/...", "【官网】xxx.invalid",
# "Expire20270818".
#
# 到期/过期/重置 match as whole phrases or when a year follows. A bare "到期"
# would also hit marketing-style node names such as "香港 永不过期 01", which
# are real nodes and must stay selectable. Mihomo evaluates this filter with Go
# RE2, so lookbehind/lookahead are not available.
AI_EXCLUDE_FILTER = (
    r"(?i)(?:🇺🇳|剩余流量|流量剩余|距离下次重置|重置剩余|到期时间|过期时间|套餐到期|"
    r"套餐提示|订阅信息|"
    r"(?:^|[\s|_\-【】()（）])(?:expire|traffic|sync|reset|官网|套餐|订阅|更新|客服|网址)"
    r"(?:[\s:：|_\-\d【】()（）]|$)|"
    r"(?:到期|过期|重置)[:：\s_|-]*\d{4}|剩余[:：\s_|-]*\d)"
)

BUILTIN_TARGETS = {
    "DIRECT",
    "REJECT",
    "REJECT-DROP",
    "PASS",
    "COMPATIBLE",
}

SUPPORTED_RULE_TYPES = {
    "DOMAIN",
    "DOMAIN-SUFFIX",
    "DOMAIN-KEYWORD",
    "DOMAIN-WILDCARD",
    "DOMAIN-REGEX",
    "IP-CIDR",
    "IP-CIDR6",
    "SRC-IP-CIDR",
    "DST-PORT",
    "SRC-PORT",
    "PROCESS-NAME",
    "PROCESS-PATH",
    "NETWORK",
    "GEOIP",
    "GEOSITE",
}


class ConfigError(ValueError):
    """Raised when a source configuration or custom rule is invalid."""


def load_yaml(path):
    with Path(path).open("r", encoding="utf-8") as handle:
        data = yaml.safe_load(handle)
    return data or {}


def _parse_payload_rule(rule, source_label):
    if not isinstance(rule, str) or not rule.strip():
        raise ConfigError(f"{source_label}: payload entries must be non-empty strings")

    parts = [part.strip() for part in rule.split(",")]
    if len(parts) < 2:
        raise ConfigError(f"{source_label}: invalid rule: {rule}")

    rule_type = parts[0].upper()
    if rule_type not in SUPPORTED_RULE_TYPES:
        raise ConfigError(f"{source_label}: unsupported rule type {rule_type}: {rule}")
    if not parts[1]:
        raise ConfigError(f"{source_label}: empty rule value: {rule}")
    if any(
        part in BUILTIN_TARGETS
        or part in {AI_GROUP, SCHOLAR_GROUP, ACADEMIC_GROUP, FALLBACK_GROUP}
        for part in parts[2:]
    ):
        raise ConfigError(
            f"{source_label}: provider payload must not contain a policy target: {rule}"
        )
    if len(parts) > 2 and parts[-1] != "no-resolve":
        raise ConfigError(f"{source_label}: unsupported rule option: {rule}")
    if parts[-1] == "no-resolve" and rule_type not in {
        "IP-CIDR",
        "IP-CIDR6",
        "SRC-IP-CIDR",
        "GEOIP",
    }:
        raise ConfigError(f"{source_label}: no-resolve is only valid for IP rules: {rule}")

    return rule_type, parts[1].lower().strip("."), rule.strip()


def _rule_shadows(earlier, later):
    earlier_type, earlier_value, _ = earlier
    later_type, later_value, _ = later

    if earlier_type == "DOMAIN-SUFFIX" and later_type in {"DOMAIN", "DOMAIN-SUFFIX"}:
        return later_value == earlier_value or later_value.endswith("." + earlier_value)
    if earlier_type == "DOMAIN" and later_type == "DOMAIN":
        return earlier_value == later_value
    if earlier_type == "DOMAIN-KEYWORD" and later_type.startswith("DOMAIN"):
        return earlier_value in later_value
    return False


def _rule_set_targets(definition, index_path, position):
    """Return (effective targets per artifact, artifact list) for one rule-set."""
    target = definition["target"]
    server_target = definition.get("server-target")
    artifacts = definition.get("artifacts", list(ARTIFACTS))
    if (
        not isinstance(artifacts, list)
        or not artifacts
        or any(item not in ARTIFACTS for item in artifacts)
    ):
        raise ConfigError(
            f"{index_path}: rule-set #{position} artifacts must be a non-empty subset "
            f"of {list(ARTIFACTS)}"
        )
    if len(set(artifacts)) != len(artifacts):
        raise ConfigError(f"{index_path}: rule-set #{position} repeats an artifact")
    if server_target is not None and (
        not isinstance(server_target, str) or not server_target
    ):
        raise ConfigError(
            f"{index_path}: rule-set #{position} has an invalid server-target"
        )
    if server_target is not None and ARTIFACT_SERVER not in artifacts:
        # The value would be stored but never used: a silent typo trap.
        raise ConfigError(
            f"{index_path}: rule-set #{position} declares server-target but is not "
            "part of the server artifact"
        )
    return {
        ARTIFACT_CLIENT: target,
        ARTIFACT_SERVER: server_target or target,
    }, artifacts


def load_rule_sets(index_path=RULES_INDEX):
    index_path = Path(index_path)
    index = load_yaml(index_path)
    definitions = index.get("rule-sets")
    if not isinstance(definitions, list) or not definitions:
        raise ConfigError(f"{index_path}: rule-sets must be a non-empty list")
    protected = index.get("reject-when-unavailable", [])
    if not isinstance(protected, list) or any(
        target not in (AI_GROUP, SCHOLAR_GROUP) for target in protected
    ) or len(set(protected)) != len(protected):
        raise ConfigError(f"{index_path}: invalid reject-when-unavailable targets")

    names = set()
    files = set()
    exact_rules = {}
    parsed_rules = []  # (type, value, normalized, {artifact: target}, artifacts)
    rule_targets = {}
    rule_sets = []

    for position, definition in enumerate(definitions, start=1):
        if not isinstance(definition, dict):
            raise ConfigError(f"{index_path}: rule-set #{position} must be a mapping")

        name = definition.get("name")
        file_name = definition.get("file")
        target = definition.get("target")
        if not all(isinstance(value, str) and value for value in (name, file_name, target)):
            raise ConfigError(f"{index_path}: rule-set #{position} requires name, file, target")
        if not name.startswith(CUSTOM_PROVIDER_PREFIX):
            raise ConfigError(f"{index_path}: custom provider must start with {CUSTOM_PROVIDER_PREFIX}: {name}")
        if name in names:
            raise ConfigError(f"{index_path}: duplicate provider name: {name}")
        if file_name in files:
            raise ConfigError(f"{index_path}: duplicate rule file: {file_name}")

        targets, artifacts = _rule_set_targets(definition, index_path, position)

        rule_path = (index_path.parent / file_name).resolve()
        if rule_path.parent != index_path.parent.resolve():
            raise ConfigError(f"{index_path}: rule file must stay inside rules/: {file_name}")
        if not rule_path.is_file():
            raise ConfigError(f"{index_path}: missing rule file: {file_name}")

        content = load_yaml(rule_path)
        payload = content.get("payload")
        if not isinstance(payload, list) or not payload:
            raise ConfigError(f"{rule_path}: payload must be a non-empty list")

        normalized_payload = []
        for line_number, raw_rule in enumerate(payload, start=1):
            parsed = _parse_payload_rule(raw_rule, f"{rule_path}:{line_number}")
            normalized = parsed[2]
            if normalized in exact_rules:
                raise ConfigError(
                    f"duplicate rule in {rule_path}:{line_number}; first seen in {exact_rules[normalized]}: "
                    f"{normalized}"
                )

            # Shadowing depends on the *effective* target, which can differ per
            # artifact, so every artifact is validated independently. A rule
            # only participates in an artifact when its own rule-set does.
            for artifact in artifacts:
                for earlier in parsed_rules:
                    earlier_targets = earlier[3]
                    earlier_artifacts = earlier[4]
                    if artifact not in earlier_artifacts:
                        continue
                    if earlier_targets[artifact] != targets[artifact]:
                        continue
                    if _rule_shadows(earlier[:3], parsed):
                        raise ConfigError(
                            f"redundant rule in {rule_path}:{line_number}: {normalized}; "
                            f"covered by {earlier[2]} ({artifact})"
                        )

            exact_rules[normalized] = f"{rule_path}:{line_number}"
            parsed_rules.append((parsed[0], parsed[1], parsed[2], targets, artifacts))
            rule_targets[normalized] = (targets, artifacts)
            normalized_payload.append(normalized)

        names.add(name)
        files.add(file_name)
        rule_sets.append(
            {
                "name": name,
                "file": file_name,
                "target": target,
                "reject-when-unavailable": target in protected,
                "server-target": targets[ARTIFACT_SERVER],
                "artifacts": artifacts,
                "payload": normalized_payload,
            }
        )

    constraints = index.get("route-constraints", [])
    if not isinstance(constraints, list):
        raise ConfigError(f"{index_path}: route-constraints must be a list")
    constraint_names = set()
    for position, constraint in enumerate(constraints, start=1):
        if not isinstance(constraint, dict):
            raise ConfigError(f"{index_path}: route-constraint #{position} must be a mapping")
        constraint_name = constraint.get("name")
        constraint_target = constraint.get("target")
        constraint_rules = constraint.get("rules")
        if not isinstance(constraint_name, str) or not constraint_name:
            raise ConfigError(f"{index_path}: route-constraint #{position} requires a name")
        if constraint_name in constraint_names:
            raise ConfigError(f"{index_path}: duplicate route-constraint: {constraint_name}")
        if not isinstance(constraint_target, str) or not constraint_target:
            raise ConfigError(f"{index_path}: route-constraint {constraint_name} requires a target")
        if not isinstance(constraint_rules, list) or not constraint_rules:
            raise ConfigError(f"{index_path}: route-constraint {constraint_name} requires rules")
        for constrained_rule in constraint_rules:
            if not isinstance(constrained_rule, str) or not constrained_rule:
                raise ConfigError(
                    f"{index_path}: route-constraint {constraint_name} has an invalid rule"
                )
            rule_entry = rule_targets.get(constrained_rule)
            if rule_entry is None:
                raise ConfigError(
                    f"{index_path}: route-constraint {constraint_name} references a missing rule: "
                    f"{constrained_rule}"
                )
            rule_target_map, rule_artifacts = rule_entry
            # Constraints pin the *client* route. A rule that only exists in the
            # server artifact produces no client rule, so it cannot be pinned.
            if ARTIFACT_CLIENT not in rule_artifacts:
                raise ConfigError(
                    f"{index_path}: route-constraint {constraint_name} references "
                    f"{constrained_rule}, which is not part of the client artifact"
                )
            if rule_target_map[ARTIFACT_CLIENT] != constraint_target:
                raise ConfigError(
                    f"{index_path}: route-constraint {constraint_name} requires "
                    f"{constrained_rule} -> {constraint_target}, found "
                    f"{rule_target_map[ARTIFACT_CLIENT]}"
                )
        constraint_names.add(constraint_name)

    return rule_sets


def _group_by_name(config, name):
    groups = config.get("proxy-groups")
    if not isinstance(groups, list):
        return None
    for group in groups:
        if isinstance(group, dict) and group.get("name") == name:
            return group
    return None


def _is_google_group(group):
    """True for the subscription's own Google group, whatever its casing."""
    if not isinstance(group, dict):
        return False
    name = group.get("name")
    if not isinstance(name, str):
        return False
    return name.strip().lower() in GOOGLE_GROUP_NAMES


def _eligible_ai_nodes(config):
    proxies = config.get("proxies")
    if not isinstance(proxies, list):
        return []
    included = re.compile(AI_INCLUDE_FILTER)
    excluded = re.compile(AI_EXCLUDE_FILTER)
    candidates = []
    seen = set()
    for proxy in proxies:
        if not isinstance(proxy, dict):
            continue
        name = proxy.get("name")
        if not isinstance(name, str) or not name or name in seen:
            continue
        if str(proxy.get("type", "")).lower() in NON_PROXY_TYPES:
            continue
        if not included.search(name) or excluded.search(name):
            continue
        seen.add(name)
        candidates.append(name)
    return candidates


def _provider_names(config):
    providers = config.get("proxy-providers")
    if not isinstance(providers, dict):
        return []
    return [name for name in providers if isinstance(name, str) and name]


def _provider_filter_fields(include_filter, providers):
    """Fields that make a group resolve provider nodes at runtime."""
    return {"use": list(providers), "filter": include_filter, "exclude-filter": AI_EXCLUDE_FILTER}


def _group_is_referenced(config, name):
    """True when a group name is used as a member or as a rule target.

    Deleting a referenced group would leave a dangling target, and mihomo then
    refuses the whole configuration.
    """
    for group in config.get("proxy-groups") or []:
        if not isinstance(group, dict) or group.get("name") == name:
            continue
        if name in (group.get("proxies") or []) or name in (group.get("use") or []):
            return True
    for rule in config.get("rules") or []:
        if isinstance(rule, str) and _rule_target(rule) == name:
            return True
    return False


def _removable_generated_groups(config):
    """Generated group names that are safe to drop for a clean rebuild.

    The AI/Scholar/Academic groups are rebuilt immediately, so removing them is
    always safe. The legacy Ai自动选择 is not rebuilt: keep it whenever anything
    still references it.
    """
    removable = {AI_STABLE_GROUP, AI_AUTO_GROUP, SCHOLAR_GROUP, ACADEMIC_GROUP}
    if not _group_is_referenced(config, LEGACY_AI_AUTO_GROUP):
        removable.add(LEGACY_AI_AUTO_GROUP)
    return removable


def configure_ai_groups(config):
    """Mirror of the override script's group construction; returns the mode.

    "inline" enumerates US nodes from config.proxies; "provider" subscriptions
    cannot be enumerated at build time, so the same three-group shape is built
    with use+filter and the core fills in the nodes at runtime. Both modes
    produce an identical group structure, so a new airport only changes which
    node source is used. In "no-nodes" mode an existing Ai+ can only reject.
    """
    groups = config.get("proxy-groups")
    if not isinstance(groups, list):
        # Same tolerance as the runtime script: a subscription without groups
        # still gets its rules, minus the rule-sets that need one.
        return "degraded"

    nodes = _eligible_ai_nodes(config)
    providers = _provider_names(config)
    if not nodes and not providers:
        for position, group in enumerate(groups):
            if isinstance(group, dict) and group.get("name") == AI_GROUP:
                groups[position] = {"name": AI_GROUP, "type": "select", "proxies": ["REJECT"]}
        return "no-nodes"

    mode = "inline" if nodes else "provider"
    ai_group = _group_by_name(config, AI_GROUP)
    if ai_group is None:
        # A different airport may not ship an Ai+ group. Create it so the
        # AI/Scholar/Academic rules stay valid instead of being dropped.
        ai_group = {"name": AI_GROUP, "type": "select", "proxies": []}
        fallback_index = next(
            (
                index
                for index, group in enumerate(groups)
                if group.get("name") == FALLBACK_GROUP
            ),
            len(groups),
        )
        groups.insert(fallback_index, ai_group)

    removable = _removable_generated_groups(config)
    groups[:] = [group for group in groups if group.get("name") not in removable]
    ai_index = groups.index(ai_group)

    ai_stable = {"name": AI_STABLE_GROUP, "type": "select"}
    ai_auto = {
        "name": AI_AUTO_GROUP,
        "type": "url-test",
        "url": AI_PROBE_URL,
        "interval": 300,
        "tolerance": 50,
        "lazy": True,
        "timeout": 8000,
        "max-failed-times": 2,
        "expected-status": 200,
    }
    if mode == "inline":
        ai_stable["proxies"] = list(nodes)
        ai_auto["proxies"] = list(nodes)
    else:
        ai_stable.update(_provider_filter_fields(AI_INCLUDE_FILTER, providers))
        ai_auto.update(_provider_filter_fields(AI_INCLUDE_FILTER, providers))
        for group in (ai_stable, ai_auto):
            group["empty-fallback"] = "REJECT"
    scholar = {
        "name": SCHOLAR_GROUP,
        "type": "select",
        "proxies": [AI_STABLE_GROUP, AI_AUTO_GROUP],
    }
    academic = {
        "name": ACADEMIC_GROUP,
        "type": "select",
        "proxies": ["DIRECT", AI_GROUP],
    }
    groups[ai_index:ai_index] = [ai_stable, ai_auto, scholar, academic]

    # Explicit member lists avoid runtime compatibility problems in FlClash
    # versions that display newer dynamic fields but do not preserve them.
    # `use` must go as well: mihomo merges provider members into a group, so a
    # leftover `use` without its filter would add unfiltered (non-US and
    # informational) nodes straight into Ai+.
    ai_group["type"] = "select"
    ai_group["proxies"] = [AI_STABLE_GROUP, AI_AUTO_GROUP]
    for key in (
        "include-all",
        "include-all-proxies",
        "include-all-providers",
        "use",
        "filter",
        "exclude-filter",
        "exclude-type",
        "default-selected",
        "empty-fallback",
    ):
        ai_group.pop(key, None)

    fallback = _group_by_name(config, FALLBACK_GROUP)
    if fallback is not None:
        choices = [choice for choice in fallback.get("proxies", []) if choice != "DIRECT"]
        fallback["proxies"] = ["DIRECT"] + choices
        fallback.pop("default-selected", None)

    configure_google_group(config)
    return mode


def configure_google_group(config):
    """Re-point the subscription's Google group at the AI exit.

    The member list is replaced instead of extended: mihomo remembers the
    member a user picked for a group by name, so a stale selection
    (手动选择 / 自动选择) would survive an override that only prepends.
    Replacing the list makes Ai稳定选择 the default and keeps Ai测速备用 as
    the manual backup; the old exits stay reachable through the
    subscription's other groups.

    Only called once the AI groups exist, otherwise the rewritten member list
    would reference a group this config does not define.
    """
    groups = config.get("proxy-groups")
    if not isinstance(groups, list):
        return 0
    rewritten = 0
    for group in groups:
        if not _is_google_group(group):
            continue
        group["type"] = "select"
        group["proxies"] = [AI_STABLE_GROUP, AI_AUTO_GROUP]
        # A leftover `use` would let the core merge provider members into the
        # group, so the Google exit could fall back to a non-US node.
        for key in (
            "include-all",
            "include-all-proxies",
            "include-all-providers",
            "use",
            "filter",
            "exclude-filter",
            "exclude-type",
            "default-selected",
            "empty-fallback",
        ):
            group.pop(key, None)
        rewritten += 1
    return rewritten


def fix_provider_paths(config):
    """Subscription-specific correction, mirrored from the override script.

    Some providers ship Apple and AppleDev rule-providers that share one cache
    path, which breaks Mihomo startup. This is a targeted hack for that
    particular subscription — re-evaluate it whenever the subscription changes.
    A subscription without rule-providers simply needs no fix, same as the
    runtime script.
    """
    providers = config.get("rule-providers")
    if not isinstance(providers, dict):
        return

    apple = providers.get("Apple")
    apple_dev = providers.get("AppleDev")
    if isinstance(apple, dict) and isinstance(apple_dev, dict):
        if apple.get("path") and apple.get("path") == apple_dev.get("path"):
            apple["path"] = "./providers/rule/Apple.yaml"


def _expand_custom_rules(rule_sets, artifact=ARTIFACT_CLIENT, *, unavailable=False):
    """Expand rule-set payloads into plain rules for one artifact.

    Only rule-sets listed in the artifact's `artifacts` are included, and each
    rule gets that artifact's effective target (see server-target in index.yml).
    """
    expanded = []
    for rule_set in rule_sets:
        if artifact not in rule_set["artifacts"]:
            continue
        target = rule_set.get("server-target") if artifact == ARTIFACT_SERVER else rule_set["target"]
        if unavailable and artifact == ARTIFACT_CLIENT and rule_set.get("reject-when-unavailable"):
            target = "REJECT"
        for payload_rule in rule_set["payload"]:
            parts = [part.strip() for part in payload_rule.split(",")]
            if parts[-1] == "no-resolve":
                parts.insert(-1, target)
            else:
                parts.append(target)
            expanded.append(",".join(parts))
    return expanded


def _rule_match_key(rule):
    if not isinstance(rule, str):
        return None
    parts = [part.strip() for part in rule.split(",")]
    if len(parts) < 2 or parts[0].upper() not in SUPPORTED_RULE_TYPES:
        return None
    key = parts[:2]
    if parts[-1] == "no-resolve":
        key.append("no-resolve")
    return ",".join(key)


def available_policy_targets(config):
    """Every target a rule may legally point at in this configuration."""
    group_names = {
        group.get("name")
        for group in (config.get("proxy-groups") or [])
        if isinstance(group, dict) and group.get("name")
    }
    proxy_names = {
        proxy.get("name")
        for proxy in (config.get("proxies") or [])
        if isinstance(proxy, dict) and proxy.get("name")
    }
    return group_names | proxy_names | BUILTIN_TARGETS


def merge_custom_rules(config, rule_sets, artifact=ARTIFACT_CLIENT, *, unavailable=False):
    """Prepend the custom rules, skipping any whose target does not exist.

    A subscription from a different airport may not define our groups at all.
    Injecting a rule whose policy target is missing would make mihomo refuse
    the whole config, which is worse than skipping that rule-set: we keep every
    rule whose target survives and let the caller report the rest.
    """
    providers = config.setdefault("rule-providers", {})
    if not isinstance(providers, dict):
        raise ConfigError("source rule-providers must be a mapping")

    for name in list(providers):
        if name.startswith(CUSTOM_PROVIDER_PREFIX):
            del providers[name]

    source_rules = config.get("rules")
    if not isinstance(source_rules, list):
        raise ConfigError("source config must contain a rules list")

    allowed = available_policy_targets(config)
    all_custom_rules = _expand_custom_rules(rule_sets, artifact, unavailable=unavailable)
    custom_rules = []
    for rule in all_custom_rules:
        target = _rule_target(rule)
        if target and target not in allowed:
            continue
        custom_rules.append(rule)

    custom_rule_set = set(custom_rules)
    custom_match_keys = {_rule_match_key(rule) for rule in custom_rules}
    source_rules = [
        rule
        for rule in source_rules
        if not (
            isinstance(rule, str)
            and (
                rule.startswith("RULE-SET," + CUSTOM_PROVIDER_PREFIX)
                or rule in custom_rule_set
                or _rule_match_key(rule) in custom_match_keys
            )
        )
    ]
    config["rules"] = custom_rules + source_rules
    return custom_rules


def apply_customizations(source_config, rule_sets):
    config = copy.deepcopy(source_config)
    fix_provider_paths(config)
    mode = configure_ai_groups(config)
    retained = merge_custom_rules(config, rule_sets, unavailable=mode in {"no-nodes", "degraded"})
    validate_config(config, retained, mode)
    return config


def _rule_target(rule):
    parts = [part.strip() for part in rule.split(",")]
    if not parts:
        return None
    if parts[0] == "MATCH":
        return parts[1] if len(parts) > 1 else None
    return parts[2] if len(parts) > 2 else None


def validate_config(config, retained_rules, mode="inline"):
    """Validate the merged client configuration.

    `retained_rules` are the custom rules that survived target filtering; they
    must sit at the head of the rule list in declared order, and every one of
    them must point at a target this configuration actually defines.
    """
    if not isinstance(config, dict):
        raise ConfigError("configuration root must be a mapping")

    groups = config.get("proxy-groups")
    proxies = config.get("proxies")
    proxy_providers = config.get("proxy-providers")
    rule_providers = config.get("rule-providers")
    rules = config.get("rules")
    if not isinstance(rules, list):
        raise ConfigError("configuration requires a rules list")
    if not isinstance(groups, list):
        # Mirrors the runtime script: without proxy-groups only DIRECT/REJECT
        # rule-sets survive, and group validation is skipped.
        mode = "degraded"
    elif mode != "no-nodes" and not isinstance(proxies, list) and not isinstance(proxy_providers, dict):
        raise ConfigError("configuration requires a proxies list or proxy-providers mapping")
    rule_providers = rule_providers if isinstance(rule_providers, dict) else {}

    if isinstance(groups, list):
        group_names = [group.get("name") for group in groups if isinstance(group, dict)]
        if len(group_names) != len(set(group_names)):
            raise ConfigError("proxy group names must be unique")
    else:
        group_names = []

    proxy_names = {
        proxy.get("name")
        for proxy in (proxies if isinstance(proxies, list) else [])
        if isinstance(proxy, dict) and proxy.get("name")
    }
    valid_targets = set(group_names) | proxy_names | BUILTIN_TARGETS

    seen_paths = {}
    for name, provider in rule_providers.items():
        if not isinstance(provider, dict):
            raise ConfigError(f"rule provider must be a mapping: {name}")
        path = provider.get("path")
        if path:
            if path in seen_paths:
                raise ConfigError(
                    f"duplicate rule-provider path {path}: {seen_paths[path]} and {name}"
                )
            seen_paths[path] = name

    for rule in rules:
        if not isinstance(rule, str):
            raise ConfigError(f"rule must be a string: {rule!r}")
        parts = [part.strip() for part in rule.split(",")]
        if parts[0] == "RULE-SET":
            if len(parts) < 3 or parts[1] not in rule_providers:
                raise ConfigError(f"rule references missing provider: {rule}")
        target = _rule_target(rule)
        if target and target not in valid_targets:
            raise ConfigError(f"rule references missing policy target {target}: {rule}")

    expected_prefix = list(retained_rules)
    if rules[: len(expected_prefix)] != expected_prefix:
        raise ConfigError("custom rules are not at the beginning in the declared priority order")
    if not rules or not rules[-1].startswith("MATCH,"):
        raise ConfigError("the final source rule must remain MATCH")

    ai_stable = _group_by_name(config, AI_STABLE_GROUP)
    ai_auto = _group_by_name(config, AI_AUTO_GROUP)
    ai_group = _group_by_name(config, AI_GROUP)
    scholar = _group_by_name(config, SCHOLAR_GROUP)
    academic = _group_by_name(config, ACADEMIC_GROUP)
    fallback = _group_by_name(config, FALLBACK_GROUP)
    if mode in {"no-nodes", "degraded"}:
        if ai_group and ai_group != {"name": AI_GROUP, "type": "select", "proxies": ["REJECT"]}:
            raise ConfigError("unavailable AI group must reject")
        if not retained_rules:
            raise ConfigError("no custom rules could be injected")
        return
    if mode == "provider":
        if not ai_stable or not ai_stable.get("use") or ai_stable.get("filter") != AI_INCLUDE_FILTER:
            raise ConfigError(f"{AI_STABLE_GROUP} must resolve provider nodes with the US whitelist filter")
        if not ai_auto or not ai_auto.get("use") or ai_auto.get("filter") != AI_INCLUDE_FILTER:
            raise ConfigError(f"{AI_AUTO_GROUP} must resolve provider nodes with the US whitelist filter")
        if any(group.get("empty-fallback") != "REJECT" for group in (ai_stable, ai_auto)):
            raise ConfigError("empty AI provider groups must reject")
        if not ai_group or ai_group.get("proxies") != [AI_STABLE_GROUP, AI_AUTO_GROUP]:
            raise ConfigError(f"{AI_GROUP} must prefer stable selection and keep auto as backup")
        if not scholar or scholar.get("proxies") != [AI_STABLE_GROUP, AI_AUTO_GROUP]:
            raise ConfigError(f"{SCHOLAR_GROUP} must share the stable AI exit")
    else:
        if not ai_stable or not ai_stable.get("proxies"):
            raise ConfigError(f"{AI_STABLE_GROUP} must contain explicit proxy nodes")
        if not ai_auto or not ai_auto.get("proxies"):
            raise ConfigError(f"{AI_AUTO_GROUP} must contain explicit proxy nodes")
        if not ai_group or ai_group.get("type") != "select" or ai_group.get("proxies") != [
            AI_STABLE_GROUP,
            AI_AUTO_GROUP,
        ]:
            raise ConfigError(f"{AI_GROUP} must prefer stable selection and keep auto as backup")
        if not scholar or scholar.get("proxies") != [AI_STABLE_GROUP, AI_AUTO_GROUP]:
            raise ConfigError(f"{SCHOLAR_GROUP} must share the stable AI exit")
    if not academic or academic.get("proxies") != ["DIRECT", AI_GROUP]:
        raise ConfigError(f"{ACADEMIC_GROUP} must prefer DIRECT and keep {AI_GROUP} as backup")
    if not fallback or fallback.get("proxies", [None])[0] != "DIRECT":
        raise ConfigError(f"{FALLBACK_GROUP} must list DIRECT first")
    for group in groups:
        if not _is_google_group(group):
            continue
        if group.get("type") != "select" or group.get("proxies") != [
            AI_STABLE_GROUP,
            AI_AUTO_GROUP,
        ]:
            raise ConfigError(
                f"{group.get('name')} must use the stable AI exit "
                f"([{AI_STABLE_GROUP}, {AI_AUTO_GROUP}])"
            )


def write_text_atomic(output_path, text):
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    temp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            "w",
            encoding="utf-8",
            newline="\n",
            dir=str(output_path.parent),
            prefix=f".{output_path.name}.",
            suffix=".tmp",
            delete=False,
        ) as handle:
            temp_path = Path(handle.name)
            handle.write(text)
        if temp_path.read_text(encoding="utf-8") != text:
            raise ConfigError(f"failed to verify generated text: {output_path}")
        os.replace(str(temp_path), str(output_path))
    finally:
        if temp_path and temp_path.exists():
            temp_path.unlink()


def expand_multi_rules(rule_sets, delta):
    fields = {"exceptions", "bulk", "github", "private", "final"}
    if not isinstance(delta, dict) or set(delta) != fields or delta["final"] != "MATCH,漏网之鱼":
        raise ConfigError("invalid multisub fields or final route")
    for field in ("exceptions", "bulk", "github", "private"):
        entries = delta[field]
        if not isinstance(entries, list) or not entries:
            raise ConfigError(f"invalid multisub list: {field}")
        for entry in entries:
            kind, value, _ = _parse_payload_rule(entry, field)
            if field == "private" and kind in ("IP-CIDR", "IP-CIDR6"):
                try:
                    network = ipaddress.ip_network(value)
                except ValueError as error:
                    raise ConfigError(f"invalid {field} network") from error
                if (not network.is_private or (network.version == 6) != (kind == "IP-CIDR6")
                        or entry.split(",")[2:] != ["no-resolve"]):
                    raise ConfigError("invalid private CIDR or missing no-resolve")
            elif kind not in ("DOMAIN", "DOMAIN-SUFFIX") or len(entry.split(",")) != 2:
                raise ConfigError(f"invalid multisub condition in {field}")
        if len(entries) != len(set(entries)):
            raise ConfigError(f"duplicate multisub condition in {field}")
    if not set(delta["github"]).issubset(set(delta["bulk"])):
        raise ConfigError("multisub github entries must be a subset of bulk")

    bulk = set(delta["bulk"])
    result = []
    conditions = []

    def append(condition, target):
        parsed = _parse_payload_rule(condition, "multisub")
        for earlier in conditions:
            if earlier[:2] == parsed[:2] or _rule_shadows(earlier, parsed):
                raise ConfigError(f"multisub shadow: {earlier[2]} covers {condition}")
        conditions.append(parsed)
        parts = condition.split(",")
        parts.insert(2, target)
        result.append(",".join(parts))

    inserted = False
    for group in rule_sets:
        if ARTIFACT_CLIENT not in group["artifacts"]:
            continue
        for condition in group["payload"]:
            target = group["target"]
            if condition in bulk:
                if group["name"] != "Custom-Dev" or target != AI_GROUP:
                    raise ConfigError("bulk override must reference an AI development rule")
                bulk.remove(condition)
                target = "大流量"
            elif target == SCHOLAR_GROUP:
                target = AI_GROUP
            if target not in {"REJECT", "DIRECT", AI_GROUP, ACADEMIC_GROUP, "大流量"}:
                raise ConfigError("unsupported multisub policy target")
            append(condition, target)
        if group["name"] == "Custom-Priority":
            for condition in delta["exceptions"]:
                append(condition, "大流量")
            inserted = True
    if bulk or not inserted:
        raise ConfigError("missing bulk rule or Custom-Priority insertion point")
    for condition in delta["private"]:
        append(condition, "DIRECT")
    return result + [delta["final"]]


def render_override_script(rule_sets, template_path=TEMPLATE_PATH, multi_rules=None, multi_github=None):
    template_path = Path(template_path)
    if not template_path.is_file():
        raise ConfigError(f"extension template not found: {template_path}")
    template = template_path.read_text(encoding="utf-8")
    marker = "__CUSTOM_RULES_JSON__"
    if template.count(marker) != 1:
        raise ConfigError(f"extension template must contain exactly one {marker} marker")
    rules_json = json.dumps(
        _expand_custom_rules(rule_sets, ARTIFACT_CLIENT), ensure_ascii=False, indent=2
    )
    script = template.replace(marker, rules_json)
    delta = load_yaml(MULTI_RULES_PATH) if (multi_rules is None or multi_github is None) else None
    if multi_rules is None:
        multi_rules = expand_multi_rules(rule_sets, delta)
    if multi_github is None:
        expand_multi_rules(rule_sets, delta)
        multi_github = list(delta["github"])
    multi_marker = "__MULTI_RULES_JSON__"
    if script.count(multi_marker) != 1:
        raise ConfigError("extension template must contain one multisub marker")
    script = script.replace(multi_marker, json.dumps(multi_rules, ensure_ascii=False, indent=2))
    protection_marker = "__REJECT_WHEN_UNAVAILABLE_JSON__"
    if script.count(protection_marker) != 1:
        raise ConfigError("extension template must contain one unavailable target marker")
    protected = sorted({
        group["target"] for group in rule_sets
        if ARTIFACT_CLIENT in group["artifacts"] and group.get("reject-when-unavailable")
    })
    script = script.replace(protection_marker, json.dumps(protected, ensure_ascii=False))
    github_marker = "__MULTI_GITHUB_CONDITIONS_JSON__"
    if script.count(github_marker) != 1:
        raise ConfigError("extension template must contain one multisub github marker")
    script = script.replace(github_marker, json.dumps(multi_github, ensure_ascii=False))
    if marker in script or "function main(config)" not in script:
        raise ConfigError("generated extension script is incomplete")
    return script.rstrip() + "\n"


def build_server_policy(rule_sets):
    """Build the non-secret policy fragment used by the server's user-level Mihomo.

    Four groups use the `subscription` proxy-provider directly; the others
    resolve nodes through those groups. The AI shape mirrors the
    desktop script (stable pick + probed backup), and Dev+ adds an
    all-region fastest node because large pulls and CI jobs prefer a nearby
    exit over a US one.
    """
    def provider_fields(include_filter=None):
        """Fresh provider fields per group (no shared YAML anchors on dump)."""
        fields = {"use": [SERVER_PROVIDER], "exclude-filter": AI_EXCLUDE_FILTER}
        if include_filter:
            fields["filter"] = include_filter
        return fields

    ai_stable = {
        "name": AI_STABLE_GROUP,
        "type": "select",
        **provider_fields(AI_INCLUDE_FILTER),
    }
    ai_auto = {
        "name": AI_AUTO_GROUP,
        "type": "url-test",
        **provider_fields(AI_INCLUDE_FILTER),
        "url": AI_PROBE_URL,
        "interval": 300,
        "tolerance": 50,
        "lazy": True,
        "timeout": 8000,
        "max-failed-times": 2,
        "expected-status": 200,
    }
    proxy_group = {
        "name": PROXY_GROUP,
        "type": "url-test",
        **provider_fields(),
        "url": GENERIC_PROBE_URL,
        "interval": 300,
        "tolerance": 50,
    }
    dev_group = {
        "name": DEV_GROUP,
        "type": "select",
        **provider_fields(DEV_INCLUDE_FILTER),
        "proxies": [PROXY_GROUP],
    }
    groups = [
        proxy_group,
        ai_stable,
        ai_auto,
        {"name": AI_GROUP, "type": "select", "proxies": [AI_STABLE_GROUP, AI_AUTO_GROUP]},
        dev_group,
        {"name": SCHOLAR_GROUP, "type": "select", "proxies": [AI_GROUP, "DIRECT"]},
        {"name": ACADEMIC_GROUP, "type": "select", "proxies": ["DIRECT", AI_GROUP]},
    ]

    rules = _expand_custom_rules(rule_sets, ARTIFACT_SERVER) + ["MATCH,DIRECT"]
    group_names = {group["name"] for group in groups} | BUILTIN_TARGETS
    for rule in rules:
        target = _rule_target(rule)
        if target and target not in group_names:
            raise ConfigError(
                f"server policy rule references unknown target {target}: {rule}"
            )
    return {"proxy-groups": groups, "rules": rules}


def render_server_policy(rule_sets):
    # width=inf keeps the long filter regexes on one line: PyYAML would
    # otherwise fold them and silently insert a space at the break.
    return yaml.safe_dump(
        build_server_policy(rule_sets),
        allow_unicode=True,
        sort_keys=False,
        default_flow_style=False,
        width=float("inf"),
    )


def build_argument_parser():
    parser = argparse.ArgumentParser(
        description="Build a Clash Verge Rev subscription extension from maintainable rules."
    )
    parser.add_argument(
        "--check",
        action="store_true",
        help="validate the rules and source subscription without writing output",
    )
    parser.add_argument(
        "--check-rules",
        action="store_true",
        help="validate only the tracked rule files (used by GitHub Actions)",
    )
    return parser


def main(argv=None):
    args = build_argument_parser().parse_args(argv)
    try:
        rule_sets = load_rule_sets()
        rule_count = sum(len(rule_set["payload"]) for rule_set in rule_sets)
        delta = load_yaml(MULTI_RULES_PATH)
        multi_rules = expand_multi_rules(rule_sets, delta)
        if args.check_rules:
            print(f"Rule validation passed: {rule_count} single, {len(multi_rules)} multi")
            return 0

        script = render_override_script(
            rule_sets, multi_rules=multi_rules, multi_github=list(delta["github"])
        )
        server_policy = render_server_policy(rule_sets)
        if args.check:
            if not DEFAULT_SCRIPT_OUTPUT.is_file():
                raise ConfigError(f"generated extension is missing: {DEFAULT_SCRIPT_OUTPUT}")
            if DEFAULT_SCRIPT_OUTPUT.read_text(encoding="utf-8") != script:
                raise ConfigError("dist/override.js is stale; run: python clash.py")
            if not DEFAULT_SERVER_POLICY_OUTPUT.is_file():
                raise ConfigError(
                    f"generated server policy is missing: {DEFAULT_SERVER_POLICY_OUTPUT}"
                )
            if DEFAULT_SERVER_POLICY_OUTPUT.read_text(encoding="utf-8") != server_policy:
                raise ConfigError("dist/server-policy.yaml is stale; run: python clash.py")
            print(f"Extension and server policy validation passed: {rule_count} rules")
            return 0

        write_text_atomic(DEFAULT_SCRIPT_OUTPUT, script)
        write_text_atomic(DEFAULT_SERVER_POLICY_OUTPUT, server_policy)
        print(f"Subscription extension saved to: {DEFAULT_SCRIPT_OUTPUT}")
        print(f"Server policy saved to: {DEFAULT_SERVER_POLICY_OUTPUT}")
        return 0
    except (ConfigError, OSError, yaml.YAMLError) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
