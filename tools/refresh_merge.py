"""把当前脚本生成的分组和规则编译进 private/Merge.yaml，供客户端按单个文件导入。

Merge.yaml 分三段：
  文件头：`proxy-providers:` 所在行之前的全部内容，原样保留，由使用者维护。
  来源：  从 `proxy-providers:` 到下一个顶层键。地址所在行原样保留，其余由工具整理。
  其余：  分组、规则和两个标记，全部由工具生成，不要手改。

工具只在本机读写 private/Merge.yaml，不联网。输出里不打印来源地址。

文件末尾的 __flclashMerge 记录附加规则、脚本输出的指纹和分组规则段的指纹。分组规则段在上次生成之后
被手改过时，工具停止并列出差异，--force 表示确认丢弃这些改动。
"""
import argparse
import hashlib
import ipaddress
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from clash import _rule_shadows, write_text_atomic  # noqa: E402

TARGET = ROOT / "private" / "Merge.yaml"
EXTRA_KEY = "x-flclash-extra-rules"
PROVIDERS_KEY = "proxy-providers"
GROUPS_KEY = "proxy-groups"
RULES_KEY = "rules"
APPLIED_KEY = "__flclashRules"
MARKER_KEY = "__flclashMerge"
BODY_KEYS = (PROVIDERS_KEY, GROUPS_KEY, RULES_KEY, APPLIED_KEY)
# 这些键决定文件体的结构，只能由工具写入。
BODY_ONLY_KEYS = {PROVIDERS_KEY, GROUPS_KEY, RULES_KEY, "rule-providers", APPLIED_KEY, MARKER_KEY}
# 占位地址只用于本机编译，随后换回原行。example.com 保留不出租，不会与真实来源相同。
PLACEHOLDER = "https://placeholder-{n}.example.com/feed"
# 与覆写脚本的输出顺序一致：前几项来自私有基座，其余由脚本补上。
SOURCE_FIELDS = ("type", "url", "interval", "proxy", "path", "override",
                 "exclude-filter", "exclude-type", "health-check")
EXTRA_TYPES = ("DOMAIN", "DOMAIN-SUFFIX", "DOMAIN-KEYWORD", "IP-CIDR", "IP-CIDR6")
IP_TYPES = {"IP-CIDR": 4, "IP-CIDR6": 6}
# 附加规则只能指向使用者可以在界面上手选的业务组。指向内部子组会绕过手选，来源键改名后还会失效。
EXTRA_TARGETS = ("Ai+", "学术访问", "大流量", "漏网之鱼")
BUILTIN_TARGETS = ("DIRECT", "REJECT")
NAME = re.compile(r"[\w.\-]+", re.UNICODE)  # 域名：字母、数字、点、连字符、下划线
# 错误信息里可能带着使用者误粘贴进规则的地址或令牌，打印前换掉。
SECRET = re.compile(
    r"https?://\S+|[?&]\w*(?:token|key|auth|secret|uuid|password)\w*=[^\s&,]+"
    r"|(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{24,}", re.IGNORECASE)
RENDER = """
  const fs = require("node:fs");
  const vm = require("node:vm");
  const main = vm.runInNewContext(fs.readFileSync("dist/override.js", "utf8") + "\\nmain");
  const output = main(JSON.parse(fs.readFileSync(0, "utf8")));
  require("node:assert/strict").deepEqual(main(output), output);
  process.stdout.write(JSON.stringify(output));
"""


class MergeError(ValueError):
    """配置没有通过校验。消息只含规则文本、键名和行号，不含来源地址。"""


class Dumper(yaml.SafeDumper):
    """列表项比父键多缩进一级，便于阅读。"""

    def increase_indent(self, flow=False, indentless=False):
        return super().increase_indent(flow, False)


class Loader(yaml.SafeLoader):
    """拒绝重复的映射键。YAML 默认让后一个覆盖前一个，会悄悄丢掉使用者写的内容。"""


def construct_mapping(loader, node, deep=False):
    seen = set()
    for key_node, _ in node.value:
        if key_node.tag == "tag:yaml.org,2002:merge":
            continue  # << 合并键交给默认实现展开
        key = loader.construct_object(key_node, deep=deep)
        try:
            duplicate = key in seen
            seen.add(key)
        except TypeError:  # 不可哈希的键交给默认实现报错
            duplicate = False
        if duplicate:
            raise MergeError(f"第 {key_node.start_mark.line + 1} 行的键 {key!r} 重复，后一个会覆盖前一个")
    return yaml.constructor.SafeConstructor.construct_mapping(loader, node, deep)


yaml.add_constructor("tag:yaml.org,2002:map", construct_mapping, Loader)


def require(condition, message):
    if not condition:
        raise MergeError(message)


def redact(message):
    return SECRET.sub("<已隐去>", str(message))


def unparsed(error):
    """把 YAML 错误转成只含行号的提示，原文可能含来源地址。"""
    mark = getattr(error, "problem_mark", None) or getattr(error, "context_mark", None)
    where = f"（第 {mark.line + 1} 行附近）" if mark else ""
    return "YAML 无法解析" + where + "，请检查缩进、引号和冒号"


def load(text):
    """解析 YAML。"""
    try:
        return yaml.load(text, Loader=Loader)
    except yaml.YAMLError as error:
        raise MergeError(unparsed(error)) from None


def render(config):
    """返回覆写脚本对 config 的编译结果。调用前须把来源地址换成占位值。"""
    try:
        result = subprocess.run(["node", "-e", RENDER], cwd=ROOT, input=json.dumps(config).encode(),
                                capture_output=True, timeout=15)
    except OSError:
        raise MergeError("无法启动 Node.js，请先安装并确认可在命令行运行 node") from None
    except TypeError:
        raise MergeError("文件头里有无法转换的内容（如未加引号的日期），请给它们加上引号") from None
    require(result.returncode == 0,
            "覆写脚本没有正常运行，请确认已安装 Node.js 且 dist/override.js 完整")
    compiled = json.loads(result.stdout)
    marker = compiled.get(APPLIED_KEY) or {}
    require(marker.get("applied") is True and marker.get("mode") == "multi-provider",
            "文件头没有通过多订阅校验。请核对开关、策略、来源数量、类型和缓存路径")
    require(compiled[RULES_KEY][-1] == "MATCH,漏网之鱼", "生成结果的最后一条不是 MATCH,漏网之鱼")
    return compiled


def details(kind, value, target, no_resolve):
    """校验规则的类型、值和 no-resolve，返回 (类型, 归一化的值, 目标, no-resolve, 网段)。不合法时返回 None。

    域名规则不区分大小写，所以统一按小写返回；IP 规则必须是带掩码的网段，且与类型同一协议族。
    """
    if kind in IP_TYPES:
        if "/" not in value:  # 内核要求 IP 规则带掩码
            return None
        try:
            network = ipaddress.ip_network(value, strict=False)
        except ValueError:
            return None
        return None if network.version != IP_TYPES[kind] else (kind, network, target, no_resolve, network)
    if no_resolve or not value or any(char.isspace() for char in value):
        return None
    if kind == "DOMAIN-KEYWORD":
        return kind, value.lower(), target, no_resolve, None
    if kind in ("DOMAIN", "DOMAIN-SUFFIX") and NAME.fullmatch(value) and value[0] != "." and value[-1] != ".":
        return kind, value.lower(), target, no_resolve, None
    return None


def parse(rule):
    """拆解一条规则，无法识别的返回 None。"""
    if not isinstance(rule, str) or not rule:
        return None
    parts = rule.split(",")
    no_resolve = parts[-1] == "no-resolve"
    if no_resolve:
        parts = parts[:-1]
    if len(parts) != 3 or not all(parts):
        return None
    return details(*parts, no_resolve)


def covers(earlier, later):
    """mihomo 首条命中生效：earlier 在前时，later 是否永远轮不到。任一条无法识别时按不覆盖处理。"""
    if earlier is None or later is None:
        return False
    if earlier[0] in IP_TYPES or later[0] in IP_TYPES:
        # 前一条带 no-resolve 而后一条不带时，后一条仍能命中需要解析域名的请求，不算被覆盖。
        return (earlier[0] in IP_TYPES and later[0] in IP_TYPES
                and later[4].version == earlier[4].version and later[4].subnet_of(earlier[4])
                and (later[3] or not earlier[3]))
    return _rule_shadows(earlier[:2] + ("",), later[:2] + ("",))


def parse_extra(extra):
    """校验文件头的一条个人附加规则，返回与 parse 相同的元组。"""
    require(isinstance(extra, str) and extra, "每条附加规则须是非空字符串")
    parts = extra.split(",")
    no_resolve = parts[-1] == "no-resolve"
    if no_resolve:
        parts = parts[:-1]
    require(len(parts) == 3 and all(parts), f"无法识别的规则，应写成「类型,值,目标」：{extra!r}")
    kind, value, target = parts
    require(kind in EXTRA_TYPES, f"类型须为 DOMAIN、DOMAIN-SUFFIX、DOMAIN-KEYWORD、IP-CIDR 或 IP-CIDR6：{extra!r}")
    require(not no_resolve or kind in IP_TYPES, f"只有 IP 规则可以带 no-resolve：{extra!r}")
    require(target in EXTRA_TARGETS or target in BUILTIN_TARGETS,
            "目标须为 " + "、".join(EXTRA_TARGETS) + "、DIRECT 或 REJECT：" + repr(extra))
    parsed = details(kind, value, target, no_resolve)
    require(parsed is not None,
            f"域名或网段不合法。域名只含字母、数字、点、连字符和下划线，IP 规则须带掩码：{extra!r}")
    return parsed


def read_extras(config, compiled):
    """校验文件头的个人附加规则，返回规则列表。"""
    extras = config.get(EXTRA_KEY)
    extras = [] if extras is None else extras
    require(isinstance(extras, list), f"{EXTRA_KEY} 必须是列表")
    script = [(rule, parse(rule)) for rule in compiled[RULES_KEY]]
    seen, checked = set(), []
    for extra in extras:
        mine = parse_extra(extra)
        condition = mine[:2] + (mine[3],)
        require(condition not in seen, f"附加规则的条件重复：{extra!r}")
        seen.add(condition)
        # 附加规则排在全部脚本规则之后，前面任何一条覆盖它的规则都会让它永远不生效。
        for rule, earlier in script + checked:
            require(not covers(earlier, mine), f"附加规则已被 {rule} 覆盖，不会生效：{extra!r}")
        checked.append((extra, mine))
    return [extra for extra, _ in checked]


def layout(text):
    """返回 (proxy-providers 所在行, 全部行, {来源键: url 所在行})，行号从 0 起。

    按 YAML 节点的位置切分，注释、引号和缩进方式都不影响。要求 proxy-providers: 顶格独占一行，行尾可以带注释。
    """
    try:
        tree = yaml.compose(text, Loader=yaml.SafeLoader)
    except yaml.YAMLError as error:
        raise MergeError(unparsed(error)) from None
    require(isinstance(tree, yaml.MappingNode), "文件顶层必须是映射")
    starts = [key.start_mark.line for key, _ in tree.value if key.value == PROVIDERS_KEY]
    require(len(starts) == 1, "找不到顶层键 proxy-providers:，或它出现了多次")
    lines = text.split("\n")
    require(re.fullmatch(r"proxy-providers:[ \t]*(?:#.*)?", lines[starts[0]]),
            "proxy-providers: 须顶格独占一行，行尾可以带注释")
    providers = next(value for key, value in tree.value if key.value == PROVIDERS_KEY)
    require(isinstance(providers, yaml.MappingNode), "proxy-providers 必须是映射")
    urls = {}
    for key, provider in providers.value:
        require(isinstance(key, yaml.ScalarNode) and isinstance(provider, yaml.MappingNode),
                "proxy-providers 的每个来源须写成「键: 映射」")
        entries = [value for field, value in provider.value if field.value == "url"]
        require(len(entries) == 1, f"来源 {key.value} 须有且只有一个 url")
        # 取值占多行时记下的是最后一行，随后对这一整行的解析会通不过。
        urls[key.value] = entries[0].end_mark.line
    return starts[0], lines, urls


def fingerprint(compiled):
    """脚本输出（分组和脚本规则）的指纹，用来判断上次生成之后脚本有没有变化。"""
    data = json.dumps([compiled[GROUPS_KEY], compiled[RULES_KEY]], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(data.encode("utf-8")).hexdigest()[:16]


def text_digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def split_core(body):
    """把文件体分成 (来源段, 其余部分)。来源段从 proxy-providers: 行到下一个顶层键之前。"""
    lines = body.split("\n")
    top = next((number for number in range(1, len(lines)) if lines[number][:1] not in ("", " ", "\t", "#")),
               len(lines))
    return "\n".join(lines[:top]), "\n".join(lines[top:])


def split_marker(core):
    """把来源段之后的部分分成 (__flclashMerge.body 这一行之前的部分, 这一行的取值)。没有这一行时都返回 None。"""
    head, separator, value = core.rpartition("\n  body: ")
    if not separator or not re.fullmatch(r"[^\n]+\n", value):
        return None, None
    return head + "\n", value.strip()


def build(text, force=False):
    """返回 (新文本, 摘要)。text 是 Merge.yaml 的当前内容，换行须为 LF。"""
    current, config = load(text), load(text)
    require(isinstance(current, dict), "文件顶层必须是映射")
    start, lines, url_lines = layout(text)
    header, body_text = "\n".join(lines[:start]) + "\n" if start else "", "\n".join(lines[start:])
    header_config, body_config = load(header) or {}, load(body_text)
    require(isinstance(header_config, dict) and isinstance(body_config, dict), "文件头和文件体都必须是映射")
    stray = sorted(str(key) for key in header_config if key in BODY_ONLY_KEYS)
    require(not stray, "这些键只能写在 proxy-providers: 之后：" + "、".join(stray))
    stray = sorted(str(key) for key in body_config if key not in BODY_ONLY_KEYS)
    require(not stray, "这些键只能写在 proxy-providers: 之前：" + "、".join(stray))

    providers = config.get(PROVIDERS_KEY)
    require(isinstance(providers, dict) and providers, "proxy-providers 必须是非空映射")
    addresses = {}
    for index, (key, provider) in enumerate(providers.items(), 1):
        require(isinstance(provider, dict) and isinstance(provider.get("url"), str), f"来源 {key} 缺少 url")
        addresses[key] = provider["url"]
        require(not re.search(r"placeholder-\d+\.example\.com/feed$", provider["url"]),
                f"来源 {key} 用的是占位地址，请换成真实地址")
        # 原行原样保留：引号、行尾注释都不动，所以取值必须单独占一行。
        try:
            alone = load(lines[url_lines[key]]) == {"url": provider["url"]}
        except MergeError:
            alone = False
        require(alone, f"来源 {key} 的 url 须单独写成一行：url: 地址")
        ordered = {field: provider[field] for field in SOURCE_FIELDS if field in provider}
        config[PROVIDERS_KEY][key] = dict(
            ordered, **{field: value for field, value in provider.items() if field not in ordered},
            url=PLACEHOLDER.format(n=index))
    # 每次都从基座重新编译，文件体里原有的分组和规则不参与。
    for key in (APPLIED_KEY, MARKER_KEY):
        config.pop(key, None)
    config[GROUPS_KEY], config[RULES_KEY] = [], ["MATCH,REJECT"]
    compiled = render(config)
    require(list(compiled[PROVIDERS_KEY]) == list(url_lines), "脚本改动了来源列表")
    require(set(EXTRA_TARGETS) <= {group["name"] for group in compiled[GROUPS_KEY]},
            "脚本的顶层分组与 EXTRA_TARGETS 不一致，请先更新 tools/refresh_merge.py")
    extras = read_extras(config, compiled)
    digest = fingerprint(compiled)

    applied = current.get(APPLIED_KEY)
    marked = isinstance(applied, dict) and applied.get("applied") is True
    groups_now, rules_now = current.get(GROUPS_KEY), current.get(RULES_KEY)
    groups_fresh = groups_now in (None, [])
    rules_fresh = not isinstance(rules_now, list) or rules_now in ([], ["MATCH,REJECT"])
    # 原始基座只有空分组和 MATCH,REJECT，可以直接生成。其余文件须有脚本或本工具留下的成功标记。
    require(force or groups_fresh or marked, "文件体里的分组没有成功的 __flclashRules 标记，不是本工具生成的，"
            "已停止以免覆盖。请从空分组和单条 MATCH,REJECT 的原始基座重新开始，确认可以覆盖时加 --force")
    previous = current.get(MARKER_KEY) if isinstance(current.get(MARKER_KEY), dict) else {}
    previous_extras = previous.get("extra-rules")
    # 分组和规则这一段与上次生成时逐字相同，说明之后没有人手改，脚本、来源和策略怎么变都可以直接重新生成。
    # 来源段不算在内：增删来源、改地址本来就是要写在文件体里由使用者维护的。
    _, core = split_core(body_text)
    head, recorded = split_marker(core)
    untouched = (bool(head) and isinstance(previous.get("body"), str)
                 and previous["body"] == recorded == text_digest(head))
    # 上次生成之后脚本、来源和策略都没有变化时，分组和规则与生成结果的任何差异都来自手工改动。
    same_output = (marked and ("script" not in previous or previous["script"] == digest)
                   and isinstance(previous_extras, list))
    if marked:
        # 文件头现在的附加规则和上次记录的附加规则都算已知：从文件头删掉一条后，它自然随重新生成消失。
        baseline = list(dict.fromkeys(compiled[RULES_KEY] + (previous_extras if isinstance(previous_extras, list) else [])
                                      + extras))
    else:
        baseline = ["MATCH,REJECT"]  # 没有标记的文件只认原始基座的占位末条
    foreign, missing, edited, redundant = [], [], [], 0
    if not force and not (groups_fresh and rules_fresh) and not untouched:
        require(isinstance(rules_now, list) and all(isinstance(rule, str) for rule in rules_now),
                "文件体的 rules 不是规则列表，不是本工具生成的结果，已停止以免覆盖。确认可以覆盖时加 --force")
        # 基线里没有的规则是手工加的；基线里已有的规则重复出现时不携带新信息，重新生成时收敛为一条。
        counts_now, counts_base = Counter(rules_now), Counter(baseline)
        foreign = [rule for rule in dict.fromkeys(rules_now) if rule not in counts_base]
        redundant = sum(counts_now[rule] - count for rule, count in counts_base.items()
                        if counts_now[rule] > count)
        if same_output:
            removed = Counter(baseline) - Counter(rules_now)
            missing = [rule for rule in dict.fromkeys(baseline) if removed[rule]]
            known = compiled[GROUPS_KEY]
            listed = groups_now if isinstance(groups_now, list) else []
            edited = sorted({str(group.get("name")) for group in known if group not in listed}
                            | {str(group.get("name")) for group in listed
                               if isinstance(group, dict) and group not in known}, key=str)
    require(force or not foreign, f"文件体有 {len(foreign)} 条工具无法复现的规则，已停止以免丢失。"
            f"个人规则请写进文件头的 {EXTRA_KEY}，确认可以丢弃时加 --force 重试：\n  " + "\n  ".join(foreign))
    require(force or not missing, f"文件体有 {len(missing)} 条规则在上次生成后被删除或改动，已停止。"
            "它们由脚本生成，确认可以恢复时加 --force 重试：\n  " + "\n  ".join(missing))
    require(force or not edited, f"文件体有 {len(edited)} 个分组与上次生成的不一致，像是手工改动，已停止以免丢失。"
            "分组只能由脚本生成，确认可以覆盖时加 --force 重试：" + "、".join(edited))
    require(force or untouched or same_output or not marked,
            "脚本、来源或策略在上次生成之后有变化，分组和规则也有手工改动，工具分不清哪些差异来自哪里。"
            "确认可以用脚本结果覆盖时加 --force 重试")

    rules = compiled[RULES_KEY][:-1] + extras + [compiled[RULES_KEY][-1]]
    marker = {"extra-rules": extras, "script": digest, "body": ""}
    body = yaml.dump(dict({key: compiled[key] for key in BODY_KEYS}, **{RULES_KEY: rules}),
                     Dumper=Dumper, allow_unicode=True, sort_keys=False, width=4096)
    require(body.startswith(PROVIDERS_KEY + ":\n"), "生成结果的文件体没有以 proxy-providers: 开头")
    body = lines[start] + "\n" + body[len(PROVIDERS_KEY) + 2:]  # 保留这一行原有的行尾注释
    for index, number in enumerate(url_lines.values(), 1):
        body, count = re.subn(r"(?m)^ {4}url: " + re.escape(PLACEHOLDER.format(n=index)) + r"[ \t]*$",
                              lambda match: "    " + lines[number].lstrip(" \t"), body)
        require(count == 1, f"来源 {index} 的占位地址在生成结果中出现 {count} 次")
    # 标记单独生成后接在末尾：它的 body 取值是前面分组和规则那一段的指纹。
    body += yaml.dump({MARKER_KEY: marker}, Dumper=Dumper, allow_unicode=True, sort_keys=False, width=4096)
    sources, core = split_core(body)
    head, blank = split_marker(core)
    require(head and blank == "''", "生成结果的末尾不是 __flclashMerge")
    marker["body"] = text_digest(head)
    body = sources + "\n" + head + "  body: " + marker["body"] + "\n"
    merged = header + body
    generated = len(compiled[RULES_KEY])
    for key, url in addresses.items():
        compiled[PROVIDERS_KEY][key]["url"] = url
    compiled.update(rules=rules, **{MARKER_KEY: marker})
    require(load(merged) == compiled, "生成结果与脚本输出不一致")
    new_start, new_lines, new_urls = layout(merged)
    require(new_start == start and new_lines[new_start] == lines[start] and list(new_urls) == list(url_lines) and
            [new_lines[number].lstrip(" \t") for number in new_urls.values()] ==
            [lines[number].lstrip(" \t") for number in url_lines.values()], "来源地址行发生变化")
    summary = dict(sources=len(addresses), groups=len(compiled[GROUPS_KEY]), generated=generated,
                   extras=len(extras), redundant=redundant)
    return merged, summary


def refresh(check_only, force=False):
    require(not TARGET.is_symlink() and not TARGET.parent.is_symlink(), "private 目录和 Merge.yaml 不能是符号链接")
    require(TARGET.resolve() == TARGET, "private 目录和 Merge.yaml 不能位于链接或目录联接之中")
    require(TARGET.is_file(), "找不到 private/Merge.yaml，请参照 base.example.yaml 创建私有副本")
    original = TARGET.read_bytes()
    try:
        text = original.decode("utf-8-sig").replace("\r\n", "\n").replace("\r", "\n")
    except UnicodeDecodeError:
        raise MergeError("Merge.yaml 不是 UTF-8 编码，请另存为 UTF-8 后重试") from None
    merged, summary = build(text, force)
    fresh = merged.encode("utf-8")
    state = "已是最新" if fresh == original else "需要重新生成"
    rebuilt = False
    if fresh != original:
        if check_only:
            print(f"Merge.yaml {state}")
            return 1
        require(TARGET.read_bytes() == original, "Merge.yaml 在处理期间被其他程序改动，请重新执行")
        write_text_atomic(TARGET, merged)
        require(TARGET.read_bytes() == fresh, "写入后校验失败")
        rebuilt = force
    print(f"Merge.yaml {state}：{summary['sources']} 个来源地址未变，{summary['groups']} 个分组，"
          f"{summary['generated'] + summary['extras']} 条规则（脚本 {summary['generated']} 条，"
          f"附加 {summary['extras']} 条）"
          + (f"，清理了 {summary['redundant']} 条重复规则" if summary["redundant"] else "")
          + ("，已按 --force 重建文件体" if rebuilt else ""))
    return 0


def main(argv=None):
    parser = argparse.ArgumentParser(description="把覆写脚本的分组和规则编译进 private/Merge.yaml。")
    parser.add_argument("--check", action="store_true", help="只检查是否最新，不写入")
    parser.add_argument("--force", action="store_true",
                        help="确认丢弃文件体里的手工改动。个人规则须先写进文件头")
    args = parser.parse_args(argv)
    try:
        return refresh(args.check, args.force)
    except MergeError as error:
        print("Merge.yaml 校验失败：", redact(error))
        return 1
    except Exception as error:  # 其余异常的原文可能含配置内容，只报告类型
        print("Merge.yaml 校验失败：", type(error).__name__)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
