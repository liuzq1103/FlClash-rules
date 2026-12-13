const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

// Offline Node tests for the multi-subscription design (DESIGN.md).
// Single-source hardening (single-source provider empty-fallback: REJECT and
// single-source no-nodes upstream Ai+ protection) is intentionally NOT asserted
// here yet; per DESIGN.md §1 it waits for tri-party sign-off before enabling.

const scriptPath = path.join(__dirname, "..", "dist", "override.js");

const AI_PROBE_URL = "https://chatgpt.com/cdn-cgi/trace";
const GENERIC_PROBE_URL = "https://www.gstatic.com/generate_204";
const BUILTIN_TARGETS = new Set([
  "DIRECT",
  "REJECT",
  "REJECT-DROP",
  "PASS",
  "COMPATIBLE",
]);

function loadMain(errors = []) {
  const source = fs.readFileSync(scriptPath, "utf8");
  const context = {
    console: { error: (...args) => errors.push(args.map(String).join(" ")) },
  };
  vm.createContext(context);
  vm.runInContext(`${source}\nglobalThis.__extensionMain = main;`, context, {
    timeout: 2000,
  });
  return context.__extensionMain;
}

function loadMainWithoutConsole() {
  const source = fs.readFileSync(scriptPath, "utf8");
  const context = { console: undefined };
  vm.createContext(context);
  vm.runInContext(`${source}\nglobalThis.__extensionMain = main;`, context, {
    timeout: 2000,
  });
  return context.__extensionMain;
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function byName(config, name) {
  return (config["proxy-groups"] || []).find((group) => group && group.name === name);
}

function multisubBase(extra = {}) {
  return {
    "x-flclash-multisub": true,
    "proxy-providers": {
      gw: { type: "file", path: "./gw.yaml" },
      nano: { type: "file", path: "./nano.yaml" },
    },
    "proxy-groups": [],
    rules: ["MATCH,REJECT"],
    ...extra,
  };
}

function compileMihomoRegex(pattern) {
  assert.equal(typeof pattern, "string", "filter regex must be a string");
  assert.ok(pattern.length > 0, "filter regex must not be empty");
  let flags = "";
  let body = pattern;
  if (body.startsWith("(?i)")) {
    flags = "i";
    body = body.slice(4);
  }
  return new RegExp(body, flags);
}

// IPv4 / IPv6 helpers for the minimal first-match rule evaluator.
function parseIpv4(ip) {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = (value * 256) + num;
  }
  return value >>> 0;
}

function matchIpv4Cidr(ip, cidr) {
  const ipVal = parseIpv4(ip);
  if (ipVal === null) return false;
  const [net, prefixStr] = cidr.split("/");
  const netVal = parseIpv4(net);
  const prefix = Number(prefixStr);
  if (netVal === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  if (prefix === 0) return true;
  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return ((ipVal & mask) >>> 0) === ((netVal & mask) >>> 0);
}

function parseIpv6(ip) {
  if (!ip.includes(":")) return null;
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return null;
  if (halves.length === 2 && missing < 1) return null;
  const groups = [
    ...left,
    ...(halves.length === 2 ? Array(missing).fill("0") : []),
    ...right,
  ];
  if (groups.length !== 8) return null;
  let value = 0n;
  for (const group of groups) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(group)) return null;
    value = (value << 16n) | BigInt(parseInt(group, 16));
  }
  return value;
}

function matchIpv6Cidr(ip, cidr) {
  const ipVal = parseIpv6(ip);
  if (ipVal === null) return false;
  const [net, prefixStr] = cidr.split("/");
  const netVal = parseIpv6(net);
  const prefix = Number(prefixStr);
  if (netVal === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 128) {
    return false;
  }
  if (prefix === 0) return true;
  const shift = BigInt(128 - prefix);
  return (ipVal >> shift) === (netVal >> shift);
}

// Minimal first-match evaluator supporting DOMAIN, DOMAIN-SUFFIX, IP-CIDR,
// IP-CIDR6, and MATCH.
function evaluateRules(rules, input) {
  const query = String(input).trim().toLowerCase();
  const isV4 = parseIpv4(query) !== null;
  const isV6 = !isV4 && parseIpv6(query) !== null;

  for (let index = 0; index < rules.length; index += 1) {
    const rule = rules[index];
    assert.equal(typeof rule, "string", `rule #${index} must be a string`);
    const parts = rule.split(",").map((part) => part.trim());
    const type = parts[0].toUpperCase();
    if (type === "MATCH") {
      return { rule, index, type, value: "", target: parts[1] };
    }
    const value = parts[1].toLowerCase().replace(/^\.+|\.+$/g, "");
    const target = parts[2];
    if (type === "DOMAIN") {
      if (!isV4 && !isV6 && query === value) {
        return { rule, index, type, value, target };
      }
    } else if (type === "DOMAIN-SUFFIX") {
      if (!isV4 && !isV6 && (query === value || query.endsWith(`.${value}`))) {
        return { rule, index, type, value, target };
      }
    } else if (type === "IP-CIDR") {
      if (isV4 && matchIpv4Cidr(query, value)) {
        return { rule, index, type, value, target };
      }
    } else if (type === "IP-CIDR6") {
      if (isV6 && matchIpv6Cidr(query, value)) {
        return { rule, index, type, value, target };
      }
    } else {
      assert.fail(`unexpected rule type in multi-source output: ${rule}`);
    }
  }
  return null;
}

function assertFailClosed(result, label) {
  assert.ok(result && typeof result === "object", `${label}: must return an object`);
  assert.deepEqual(
    plain(result.rules),
    ["MATCH,REJECT"],
    `${label}: failed marked base must only contain MATCH,REJECT`,
  );
  assert.equal(
    Object.keys(result["proxy-providers"] || {}).length,
    0,
    `${label}: failed marked base must expose no executable proxy-providers`,
  );
  assert.equal(
    (result.proxies || []).length,
    0,
    `${label}: failed marked base must expose no inline proxies`,
  );
  assert.equal(
    (result["proxy-groups"] || []).length,
    0,
    `${label}: failed marked base must expose no proxy-groups`,
  );
  if (result.__flclashRules) {
    assert.notEqual(
      result.__flclashRules.applied,
      true,
      `${label}: failed marked base must not report applied=true`,
    );
  }
}

function assertGraphInvariants(result) {
  const groups = result["proxy-groups"];
  assert.ok(Array.isArray(groups) && groups.length > 0, "proxy-groups must be non-empty");
  const providers = result["proxy-providers"] || {};
  const providerKeys = new Set(Object.keys(providers));
  const groupMap = new Map();

  for (const group of groups) {
    assert.ok(group && typeof group.name === "string" && group.name.trim(), "group name required");
    assert.ok(!groupMap.has(group.name), `duplicate group name: ${group.name}`);
    groupMap.set(group.name, group);
  }

  const validTargets = new Set([...groupMap.keys(), ...BUILTIN_TARGETS]);

  for (const group of groups) {
    const members = Array.isArray(group.proxies) ? group.proxies : [];
    const uses = Array.isArray(group.use) ? group.use : [];
    assert.ok(
      members.length > 0 || uses.length > 0,
      `group ${group.name} must define proxies or use`,
    );
    for (const member of members) {
      assert.ok(validTargets.has(member), `group ${group.name} has dangling member ${member}`);
    }
    for (const key of uses) {
      assert.ok(providerKeys.has(key), `group ${group.name} references unknown provider ${key}`);
    }
  }

  // Cycle detection on proxy-group references.
  const visiting = new Set();
  const visited = new Set();
  function dfs(name, chain) {
    if (visited.has(name)) return;
    assert.ok(!visiting.has(name), `cycle detected: ${[...chain, name].join(" -> ")}`);
    visiting.add(name);
    const group = groupMap.get(name);
    if (group && Array.isArray(group.proxies)) {
      for (const member of group.proxies) {
        if (groupMap.has(member)) dfs(member, [...chain, name]);
      }
    }
    visiting.delete(name);
    visited.add(name);
  }
  for (const name of groupMap.keys()) {
    dfs(name, []);
  }

  // Every rule target must exist, and MATCH must appear once at the very end.
  assert.ok(Array.isArray(result.rules) && result.rules.length > 0, "rules must be non-empty");
  const matchRules = result.rules.filter((rule) => rule.startsWith("MATCH,"));
  assert.deepEqual(plain(matchRules), ["MATCH,漏网之鱼"]);
  assert.equal(result.rules.at(-1), "MATCH,漏网之鱼");

  for (const rule of result.rules) {
    const parts = rule.split(",").map((part) => part.trim());
    const type = parts[0].toUpperCase();
    assert.notEqual(type, "RULE-SET", `multi-source must not rely on RULE-SET: ${rule}`);
    assert.notEqual(type, "GEOSITE", `multi-source must not rely on GEOSITE: ${rule}`);
    assert.notEqual(type, "GEOIP", `multi-source must not rely on GEOIP: ${rule}`);
    const target = type === "MATCH" ? parts[1] : parts[2];
    assert.ok(validTargets.has(target), `rule references unknown target ${target}: ${rule}`);
    if (type === "IP-CIDR" || type === "IP-CIDR6") {
      assert.equal(parts.at(-1), "no-resolve", `IP rule must include no-resolve: ${rule}`);
    }
  }
}

// Simulates Mihomo's provider override + group filter/exclude-filter/empty-fallback
// resolution over synthetic nodes (no network, no real nodes).
function resolveGroupNodes(config, groupName, syntheticByProvider) {
  const group = byName(config, groupName);
  assert.ok(group, `missing group ${groupName}`);
  const providers = config["proxy-providers"] || {};
  const resolved = [];

  if (Array.isArray(group.proxies)) {
    resolved.push(...group.proxies);
  }

  const groupInclude = group.filter ? compileMihomoRegex(group.filter) : null;
  const groupExclude = group["exclude-filter"]
    ? compileMihomoRegex(group["exclude-filter"])
    : null;
  const groupExcludeTypes = new Set(
    String(group["exclude-type"] || "")
      .split("|")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
  );

  for (const key of group.use || []) {
    const provider = providers[key];
    assert.ok(provider, `missing provider ${key}`);
    const prefix = (provider.override && provider.override["additional-prefix"]) || "";
    const providerExclude = provider["exclude-filter"]
      ? compileMihomoRegex(provider["exclude-filter"])
      : null;
    const providerExcludeTypes = new Set(
      String(provider["exclude-type"] || "")
        .split("|")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    );

    for (const rawNode of syntheticByProvider[key] || []) {
      const nodeType = String(rawNode.type || "ss").toLowerCase();
      if (providerExcludeTypes.has(nodeType) || groupExcludeTypes.has(nodeType)) {
        continue;
      }
      // Mihomo applies provider-level exclude-filter BEFORE override.additional-prefix.
      if (providerExclude && providerExclude.test(rawNode.name)) {
        continue;
      }
      const prefixed = `${prefix}${rawNode.name}`;
      if (groupInclude && !groupInclude.test(prefixed)) {
        continue;
      }
      resolved.push(prefixed);
    }
  }

  // Mihomo's GroupBase applies group-level exclude-filter across the combined
  // slice (both static proxies and provider nodes).
  const afterExclude = groupExclude
    ? resolved.filter((name) => !groupExclude.test(name))
    : resolved;

  if (afterExclude.length === 0) {
    return [group["empty-fallback"] || "COMPATIBLE"];
  }
  return afterExclude;
}

test("marked multi-source base builds expected strategy graph, providers, marker, and preserves network settings", () => {
  const errors = [];
  const main = loadMain(errors);
  const input = multisubBase({
    "mixed-port": 7890,
    mode: "rule",
    dns: { enable: true, "enhanced-mode": "fake-ip" },
    tun: { enable: false, stack: "system" },
  });
  const snapshot = plain(input);

  const result = main(input);
  assert.deepEqual(errors, []);
  assert.notStrictEqual(result, input);
  assert.deepEqual(plain(input), snapshot, "main(config) must not mutate input");

  // Re-entrancy marker and unrelated network settings preserved.
  assert.equal(result["x-flclash-multisub"], true);
  assert.equal(result["mixed-port"], 7890);
  assert.deepEqual(plain(result.dns), snapshot.dns);
  assert.deepEqual(plain(result.tun), snapshot.tun);
  assert.deepEqual(plain(result.proxies || []), []);

  // Application marker contract.
  const marker = plain(result.__flclashRules);
  assert.equal(marker.applied, true);
  assert.equal(marker.mode, "multi-provider");
  assert.ok(
    marker.rules === result.rules.length || marker.rules === result.rules.length - 1,
    `unexpected marker.rules=${marker.rules} for total rules=${result.rules.length}`,
  );
  assert.ok(Array.isArray(marker.warnings));

  // Providers normalized with prefixes and active 204 health-checks.
  assert.deepEqual(Object.keys(result["proxy-providers"]).sort(), ["gw", "nano"]);
  for (const key of ["gw", "nano"]) {
    const provider = result["proxy-providers"][key];
    assert.equal(provider.type, "file");
    assert.equal(provider.path, `./${key}.yaml`);
    assert.equal(provider.override["additional-prefix"], `[${key}] `);
    assert.equal(provider["health-check"].enable, true);
    assert.equal(provider["health-check"].url, GENERIC_PROBE_URL);
    assert.equal(provider["health-check"].interval, 300);
    assert.equal(provider["health-check"].lazy, false);
    assert.equal(String(provider["health-check"]["expected-status"]), "204");
  }

  // Exact group topology per DESIGN.md §3.
  const expectedNames = [
    "Ai+",
    "Ai稳定选择",
    "美国自动回退",
    "美国·gw",
    "美国·nano",
    "Ai测速备用",
    "学术访问",
    "大流量",
    "大流量-nano",
    "大流量-gw",
    "漏网之鱼",
  ];
  const actualNames = result["proxy-groups"].map((group) => group.name);
  assert.equal(actualNames.length, expectedNames.length);
  for (const name of expectedNames) {
    assert.ok(actualNames.includes(name), `missing group ${name}`);
  }

  // Forbidden groups in multi-source mode.
  for (const forbidden of ["学术搜索", "大流量自动", "下载", "通用最快"]) {
    assert.equal(byName(result, forbidden), undefined, `must not create ${forbidden}`);
  }

  // Intent groups.
  assert.equal(byName(result, "Ai+").type, "select");
  assert.deepEqual(plain(byName(result, "Ai+").proxies), ["Ai稳定选择", "Ai测速备用"]);
  assert.equal(byName(result, "Ai+").use, undefined);

  const aiStable = byName(result, "Ai稳定选择");
  assert.equal(aiStable.type, "select");
  assert.deepEqual(plain(aiStable.proxies), ["美国自动回退", "美国·gw", "美国·nano"]);
  assert.deepEqual(plain(aiStable.use), ["gw", "nano"]);
  assert.equal(aiStable["empty-fallback"], "REJECT");
  assert.ok(aiStable.filter);

  // Direct use fallback (no nested url-test probing in 美国自动回退).
  const usFallback = byName(result, "美国自动回退");
  assert.equal(usFallback.type, "fallback");
  assert.deepEqual(plain(usFallback.use), ["gw", "nano"]);
  assert.equal(usFallback.proxies, undefined);
  assert.equal(usFallback["empty-fallback"], "REJECT");
  assert.equal(usFallback.url, AI_PROBE_URL);
  assert.equal(String(usFallback["expected-status"]), "200");
  assert.equal(usFallback.interval, 300);
  assert.equal(usFallback.lazy, false);
  assert.ok(usFallback.filter);

  // Per-source and cross-source US url-test groups.
  for (const [name, expectedUse] of [
    ["美国·gw", ["gw"]],
    ["美国·nano", ["nano"]],
    ["Ai测速备用", ["gw", "nano"]],
  ]) {
    const group = byName(result, name);
    assert.equal(group.type, "url-test", name);
    assert.deepEqual(plain(group.use), expectedUse, name);
    assert.equal(group.proxies, undefined, name);
    assert.equal(group["empty-fallback"], "REJECT", name);
    assert.equal(group.url, AI_PROBE_URL, name);
    assert.equal(String(group["expected-status"]), "200", name);
    assert.equal(group.interval, 300, name);
    assert.equal(group.tolerance, 50, name);
    assert.equal(group.lazy, false, name);
    assert.ok(group.filter, name);
  }

  // Academic & fallback & heavy groups.
  assert.equal(byName(result, "学术访问").type, "select");
  assert.deepEqual(plain(byName(result, "学术访问").proxies), ["DIRECT", "Ai+"]);

  assert.equal(byName(result, "大流量").type, "select");
  assert.deepEqual(
    plain(byName(result, "大流量").proxies),
    ["大流量-nano", "大流量-gw", "DIRECT"],
  );

  for (const [name, expectedUse] of [
    ["大流量-nano", ["nano"]],
    ["大流量-gw", ["gw"]],
  ]) {
    const group = byName(result, name);
    assert.equal(group.type, "url-test", name);
    assert.deepEqual(plain(group.use), expectedUse, name);
    assert.equal(group.filter, undefined, `${name} must accept all eligible regions`);
    assert.equal(group["empty-fallback"], "REJECT", name);
    assert.equal(group.url, GENERIC_PROBE_URL, name);
    assert.equal(String(group["expected-status"]), "204", name);
    assert.equal(group.interval, 300, name);
    assert.equal(group.tolerance, 50, name);
    assert.equal(group.lazy, false, name);
  }

  assert.equal(byName(result, "漏网之鱼").type, "select");
  assert.deepEqual(plain(byName(result, "漏网之鱼").proxies), ["DIRECT", "大流量", "Ai+"]);

  assertGraphInvariants(result);
});

test("marked multi-source with valid synthetic HTTPS http providers enforces proxy: DIRECT", () => {
  const errors = [];
  const main = loadMain(errors);
  const input = multisubBase({
    "proxy-providers": {
      gw: { type: "http", url: "https://gw.example.test/a", interval: 3600 },
      nano: { type: "http", url: "https://nano.example.test/b", interval: 3600 },
    },
  });

  const result = main(input);
  assert.deepEqual(errors, []);
  assert.equal(result.__flclashRules.mode, "multi-provider");
  assert.equal(result["proxy-providers"].gw.proxy, "DIRECT");
  assert.equal(result["proxy-providers"].nano.proxy, "DIRECT");
  assertGraphInvariants(result);
});

test("multi-source Ai+ transitive closure strictly excludes DIRECT, COMPATIBLE, heavy groups, and non-US nodes", () => {
  const main = loadMain();
  const result = main(multisubBase());
  const visited = new Set();
  const queue = ["Ai+"];

  while (queue.length > 0) {
    const name = queue.shift();
    if (visited.has(name)) continue;
    visited.add(name);
    const group = byName(result, name);
    assert.ok(group, `dangling group in Ai+ closure: ${name}`);

    for (const member of group.proxies || []) {
      assert.notEqual(member, "DIRECT", `Ai+ closure must not reach DIRECT via ${name}`);
      assert.notEqual(member, "COMPATIBLE", `Ai+ closure must not reach COMPATIBLE via ${name}`);
      assert.ok(
        !["大流量", "大流量-nano", "大流量-gw", "漏网之鱼"].includes(member),
        `Ai+ closure must not reach ${member} via ${name}`,
      );
      if (byName(result, member)) queue.push(member);
    }

    if (Array.isArray(group.use) && group.use.length > 0) {
      assert.equal(
        group["empty-fallback"],
        "REJECT",
        `dynamic group ${name} in Ai+ closure must set empty-fallback: REJECT`,
      );
      const usRegex = compileMihomoRegex(group.filter);
      // Must accept prefixed US names.
      for (const good of [
        "[gw] 🇺🇸 美国-合成-01",
        "[gw] US-Synth-02",
        "[nano] 🇺🇸 美国样本 | SynthTag",
        "[nano] United States Synth-03",
        "[gw] America-Synth-04",
        "[nano] U.S.A Synth-05",
        "[gw] 美國-合成-06",
        "[gw] 🇺🇸 美国合成-含香港字样",
      ]) {
        assert.match(good, usRegex, `${name} filter must match ${good}`);
      }
      // Must reject non-US names AND must not be tricked by [us] / [usa] prefix.
      for (const bad of [
        "[gw] 🇭🇰 香港-合成-01",
        "[nano] 🇸🇬 狮城-合成 | SynthA",
        "[nano] 🇯🇵 日本-合成 | SynthB",
        "[gw] Russia-Synth-01",
        "[gw] Australia-Synth-01",
        "[us] 🇭🇰 香港-合成-01",
        "[usa] 🇯🇵 日本-合成-01",
      ]) {
        assert.doesNotMatch(bad, usRegex, `${name} filter must reject ${bad}`);
      }
    }
  }

  assert.deepEqual(
    [...visited].sort(),
    ["Ai+", "Ai测速备用", "Ai稳定选择", "美国·gw", "美国·nano", "美国自动回退"],
  );
});

test("synthetic provider node filtering handles empty US pools, info lines, non-proxy types, and prefix isolation", () => {
  const main = loadMain();
  const result = main(multisubBase());

  const infoAndNonProxy = [
    { name: "剩余流量: 12.34 GB", type: "ss" },
    { name: "距离下次重置剩余：9 天", type: "ss" },
    { name: "套餐到期：2099-12-31", type: "ss" },
    { name: "Expire: 2099-12-31", type: "ss" },
    { name: "Expire20991231", type: "ss" },
    { name: "🇺🇳 官网 synth.invalid", type: "ss" },
    { name: "🇺🇸 Synth-Direct-US", type: "direct" },
    { name: "🇺🇸 Synth-Reject-US", type: "reject" },
  ];

  // Scenario 1: both gw and nano have US + non-US + info + non-proxy + marketing names.
  const fullPool = {
    gw: [
      { name: "🇺🇸 美国-合成-01", type: "vmess" },
      { name: "🇺🇸 美国 永不过期 合成-01", type: "vmess" },
      { name: "🇭🇰 香港-合成-01", type: "vmess" },
      ...infoAndNonProxy,
    ],
    nano: [
      { name: "🇺🇸 美国-合成-01", type: "vless" }, // same raw name as gw -> prefix isolates!
      { name: "🇯🇵 日本-合成-01", type: "vless" },
      ...infoAndNonProxy,
    ],
  };

  assert.deepEqual(resolveGroupNodes(result, "美国·gw", fullPool), [
    "[gw] 🇺🇸 美国-合成-01",
    "[gw] 🇺🇸 美国 永不过期 合成-01",
  ]);
  assert.deepEqual(resolveGroupNodes(result, "美国·nano", fullPool), [
    "[nano] 🇺🇸 美国-合成-01",
  ]);
  assert.deepEqual(resolveGroupNodes(result, "美国自动回退", fullPool), [
    "[gw] 🇺🇸 美国-合成-01",
    "[gw] 🇺🇸 美国 永不过期 合成-01",
    "[nano] 🇺🇸 美国-合成-01",
  ]);
  assert.deepEqual(resolveGroupNodes(result, "Ai稳定选择", fullPool), [
    "美国自动回退",
    "美国·gw",
    "美国·nano",
    "[gw] 🇺🇸 美国-合成-01",
    "[gw] 🇺🇸 美国 永不过期 合成-01",
    "[nano] 🇺🇸 美国-合成-01",
  ]);
  assert.deepEqual(resolveGroupNodes(result, "大流量-nano", fullPool), [
    "[nano] 🇺🇸 美国-合成-01",
    "[nano] 🇯🇵 日本-合成-01",
  ]);
  assert.deepEqual(resolveGroupNodes(result, "大流量-gw", fullPool), [
    "[gw] 🇺🇸 美国-合成-01",
    "[gw] 🇺🇸 美国 永不过期 合成-01",
    "[gw] 🇭🇰 香港-合成-01",
  ]);

  // Scenario 2: gw has NO US nodes; nano has US nodes -> 美国·gw rejects, 美国自动回退 uses nano.
  const gwNoUs = {
    gw: [{ name: "🇭🇰 香港-合成-01", type: "vmess" }, ...infoAndNonProxy],
    nano: [
      { name: "🇺🇸 美国-合成-01", type: "vless" },
      { name: "🇯🇵 日本-合成-01", type: "vless" },
    ],
  };
  assert.deepEqual(resolveGroupNodes(result, "美国·gw", gwNoUs), ["REJECT"]);
  assert.deepEqual(resolveGroupNodes(result, "美国自动回退", gwNoUs), ["[nano] 🇺🇸 美国-合成-01"]);
  assert.deepEqual(resolveGroupNodes(result, "大流量-gw", gwNoUs), ["[gw] 🇭🇰 香港-合成-01"]);

  // Scenario 3: nano has ONLY non-US nodes; gw has US nodes -> 美国·nano rejects, 大流量-nano works.
  const nanoOnlyNonUs = {
    gw: [{ name: "🇺🇸 美国-合成-01", type: "vmess" }],
    nano: [
      { name: "🇯🇵 日本-合成-01", type: "vless" },
      { name: "🇸🇬 新加坡-合成-01", type: "vless" },
    ],
  };
  assert.deepEqual(resolveGroupNodes(result, "美国·nano", nanoOnlyNonUs), ["REJECT"]);
  assert.deepEqual(resolveGroupNodes(result, "美国自动回退", nanoOnlyNonUs), ["[gw] 🇺🇸 美国-合成-01"]);
  assert.deepEqual(resolveGroupNodes(result, "大流量-nano", nanoOnlyNonUs), [
    "[nano] 🇯🇵 日本-合成-01",
    "[nano] 🇸🇬 新加坡-合成-01",
  ]);

  // Scenario 4: BOTH gw and nano have NO US nodes -> every US dynamic group fails closed to REJECT (never DIRECT/COMPATIBLE).
  const bothNoUs = {
    gw: [{ name: "🇭🇰 香港-合成-01", type: "vmess" }, ...infoAndNonProxy],
    nano: [{ name: "🇯🇵 日本-合成-01", type: "vless" }, ...infoAndNonProxy],
  };
  for (const name of ["美国·gw", "美国·nano", "美国自动回退", "Ai测速备用"]) {
    assert.deepEqual(resolveGroupNodes(result, name, bothNoUs), ["REJECT"], name);
  }
  assert.deepEqual(resolveGroupNodes(result, "Ai稳定选择", bothNoUs), [
    "美国自动回退",
    "美国·gw",
    "美国·nano",
  ]);
});

test("multi-source rule routing matches every required host, exception, YouTube, Scholar, Dev split, and private CIDR", () => {
  const main = loadMain();
  const result = main(multisubBase());
  const rules = result.rules;

  const expectations = [
    // 1. Ads / trackers -> REJECT
    ["doubleclick.net", "REJECT", "DOMAIN-SUFFIX,doubleclick.net,REJECT"],
    ["pagead2.googlesyndication.com", "REJECT", "DOMAIN-SUFFIX,googlesyndication.com,REJECT"],
    ["googleadservices.com", "REJECT", "DOMAIN-SUFFIX,googleadservices.com,REJECT"],
    ["sb.scorecardresearch.com", "REJECT", "DOMAIN,sb.scorecardresearch.com,REJECT"],

    // 2. Priority direct -> DIRECT
    [
      "sea-ad-single-cell-profiling.s3.amazonaws.com",
      "DIRECT",
      "DOMAIN,sea-ad-single-cell-profiling.s3.amazonaws.com,DIRECT",
    ],
    ["eutils.ncbi.nlm.nih.gov", "DIRECT", "DOMAIN-SUFFIX,ncbi.nlm.nih.gov,DIRECT"],

    // 3. Download exception (before Google wildcard) -> 大流量
    ["dl.google.com", "大流量", "DOMAIN,dl.google.com,大流量"],

    // 4. YouTube (reference 9 + yt.be + V9 4 Google subdomains) -> 大流量
    ["www.youtube.com", "大流量", null],
    ["youtu.be", "大流量", null],
    ["www.youtube-nocookie.com", "大流量", null],
    ["www.youtubekids.com", "大流量", null],
    ["i.ytimg.com", "大流量", null],
    ["rr1---sn-xxxx.googlevideo.com", "大流量", null],
    ["youtubei.googleapis.com", "大流量", null],
    ["yt3.ggpht.com", "大流量", "DOMAIN,yt3.ggpht.com,大流量"],
    ["yt3.googleusercontent.com", "大流量", "DOMAIN,yt3.googleusercontent.com,大流量"],
    ["yt.be", "大流量", null],
    ["youtube.googleapis.com", "大流量", null],
    ["youtubeembeddedplayer.googleapis.com", "大流量", null],
    ["youtube-ui.l.google.com", "大流量", null],
    ["wide-youtube.l.google.com", "大流量", null],

    // 5. Scholar exact DOMAIN (before google.com) -> Ai+
    ["scholar.google.com", "Ai+", "DOMAIN,scholar.google.com,Ai+"],
    ["scholar.google.com.hk", "Ai+", "DOMAIN,scholar.google.com.hk,Ai+"],

    // 6. Non-YouTube Google & AI -> Ai+
    ["www.ggpht.com", "Ai+", "DOMAIN-SUFFIX,ggpht.com,Ai+"],
    ["lh3.googleusercontent.com", "Ai+", "DOMAIN-SUFFIX,googleusercontent.com,Ai+"],
    ["accounts.google.com", "Ai+", "DOMAIN-SUFFIX,google.com,Ai+"],
    ["gemini.google.com", "Ai+", "DOMAIN-SUFFIX,google.com,Ai+"],
    ["www.googleapis.com", "Ai+", "DOMAIN-SUFFIX,googleapis.com,Ai+"],
    ["services.googleapis.cn", "Ai+", "DOMAIN-SUFFIX,googleapis.cn,Ai+"],
    ["fonts.gstatic.com", "Ai+", "DOMAIN-SUFFIX,gstatic.com,Ai+"],
    ["deepmind.com", "Ai+", "DOMAIN-SUFFIX,deepmind.com,Ai+"],
    ["claude.ai", "Ai+", "DOMAIN-SUFFIX,claude.ai,Ai+"],
    ["chatgpt.com", "Ai+", "DOMAIN-SUFFIX,chatgpt.com,Ai+"],
    ["challenges.cloudflare.com", "Ai+", "DOMAIN-SUFFIX,challenges.cloudflare.com,Ai+"],
    ["grok.com", "Ai+", "DOMAIN-SUFFIX,grok.com,Ai+"],
    ["perplexity.ai", "Ai+", "DOMAIN-SUFFIX,perplexity.ai,Ai+"],
    ["poe.com", "Ai+", "DOMAIN-SUFFIX,poe.com,Ai+"],
    ["alphafoldserver.com", "Ai+", "DOMAIN-SUFFIX,alphafoldserver.com,Ai+"],
    ["synapse.org", "Ai+", "DOMAIN-SUFFIX,synapse.org,Ai+"],
    ["nemoarchive.org", "Ai+", "DOMAIN-SUFFIX,nemoarchive.org,Ai+"],
    ["sure.am", "Ai+", "DOMAIN-SUFFIX,sure.am,Ai+"],

    // 7. Dev split: 8 heavy -> 大流量, 3 retained -> Ai+
    ["github.com", "大流量", "DOMAIN-SUFFIX,github.com,大流量"],
    ["objects.githubusercontent.com", "大流量", "DOMAIN-SUFFIX,githubusercontent.com,大流量"],
    ["github.githubassets.com", "大流量", "DOMAIN-SUFFIX,githubassets.com,大流量"],
    ["user.github.io", "大流量", "DOMAIN-SUFFIX,github.io,大流量"],
    ["huggingface.co", "大流量", "DOMAIN-SUFFIX,huggingface.co,大流量"],
    ["hf.co", "大流量", "DOMAIN-SUFFIX,hf.co,大流量"],
    ["registry-1.docker.io", "大流量", "DOMAIN-SUFFIX,docker.io,大流量"],
    ["hub.docker.com", "大流量", "DOMAIN-SUFFIX,docker.com,大流量"],
    ["sourcegraph.com", "Ai+", "DOMAIN-SUFFIX,sourcegraph.com,Ai+"],
    ["api.githubcopilot.com", "Ai+", "DOMAIN-SUFFIX,githubcopilot.com,Ai+"],
    ["api2.cursor.sh", "Ai+", "DOMAIN-SUFFIX,cursor.sh,Ai+"],

    // 8. Academic -> 学术访问
    ["www.sciencedirect.com", "学术访问", "DOMAIN-SUFFIX,sciencedirect.com,学术访问"],
    ["cdn.sciencedirectassets.com", "学术访问", "DOMAIN-SUFFIX,sciencedirectassets.com,学术访问"],
    ["cdn.els-cdn.com", "学术访问", "DOMAIN-SUFFIX,els-cdn.com,学术访问"],
    ["www.nature.com", "学术访问", "DOMAIN-SUFFIX,nature.com,学术访问"],
    ["www.science.org", "学术访问", "DOMAIN-SUFFIX,science.org,学术访问"],

    // 9. Tailscale & vendor direct -> DIRECT
    ["login.tailscale.com", "DIRECT", "DOMAIN-SUFFIX,tailscale.com,DIRECT"],
    ["node.ts.net", "DIRECT", "DOMAIN-SUFFIX,ts.net,DIRECT"],
    ["100.64.0.1", "DIRECT", "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve"],
    ["fd7a:115c:a1e0::1", "DIRECT", "IP-CIDR6,fd7a:115c:a1e0::/48,DIRECT,no-resolve"],
    ["www.bing.com", "DIRECT", "DOMAIN-SUFFIX,bing.com,DIRECT"],
    ["www.adobe.com", "DIRECT", "DOMAIN-SUFFIX,adobe.com,DIRECT"],

    // 10. Local, loopback, private, link-local -> DIRECT
    ["localhost", "DIRECT", null],
    ["printer.local", "DIRECT", null],
    ["127.0.0.1", "DIRECT", null],
    ["10.0.0.1", "DIRECT", null],
    ["172.16.0.1", "DIRECT", null],
    ["192.168.1.1", "DIRECT", null],
    ["169.254.1.1", "DIRECT", null],
    ["::1", "DIRECT", null],
    ["fc00::1", "DIRECT", null],
    ["fd12:3456::1", "DIRECT", null],
    ["fe80::1", "DIRECT", null],

    // 11. Unmatched -> 漏网之鱼
    ["example.org", "漏网之鱼", "MATCH,漏网之鱼"],
  ];

  for (const [host, expectedTarget, expectedRule] of expectations) {
    const match = evaluateRules(rules, host);
    assert.ok(match, `no rule matched ${host}`);
    assert.equal(
      match.target,
      expectedTarget,
      `${host} matched ${match.rule} -> ${match.target}, expected ${expectedTarget}`,
    );
    if (expectedRule) {
      assert.equal(match.rule, expectedRule, `${host} matched wrong rule`);
    }
  }

  // Dev rules must retain original relative order of the 11 entries.
  const devOrder = [
    "DOMAIN-SUFFIX,github.com,大流量",
    "DOMAIN-SUFFIX,githubusercontent.com,大流量",
    "DOMAIN-SUFFIX,githubassets.com,大流量",
    "DOMAIN-SUFFIX,github.io,大流量",
    "DOMAIN-SUFFIX,sourcegraph.com,Ai+",
    "DOMAIN-SUFFIX,githubcopilot.com,Ai+",
    "DOMAIN-SUFFIX,huggingface.co,大流量",
    "DOMAIN-SUFFIX,hf.co,大流量",
    "DOMAIN-SUFFIX,docker.io,大流量",
    "DOMAIN-SUFFIX,docker.com,大流量",
    "DOMAIN-SUFFIX,cursor.sh,Ai+",
  ];
  const devIndices = devOrder.map((rule) => rules.indexOf(rule));
  for (let i = 0; i < devOrder.length; i += 1) {
    assert.notEqual(devIndices[i], -1, `missing dev rule: ${devOrder[i]}`);
    if (i > 0) {
      assert.ok(
        devIndices[i - 1] < devIndices[i],
        `dev rule order changed between ${devOrder[i - 1]} and ${devOrder[i]}`,
      );
    }
  }
});

test("reverse-order mutation proves evaluator catches misordered exception, YouTube, and Scholar rules", () => {
  const main = loadMain();
  const baseRules = main(multisubBase()).rules;

  function moveAfter(rules, targetRule, anchorRule) {
    const copy = rules.slice();
    const from = copy.indexOf(targetRule);
    assert.notEqual(from, -1, `rule not found: ${targetRule}`);
    copy.splice(from, 1);
    const anchor = copy.indexOf(anchorRule);
    assert.notEqual(anchor, -1, `anchor not found: ${anchorRule}`);
    copy.splice(anchor + 1, 0, targetRule);
    return copy;
  }

  // 1. Reverse exception: dl.google.com moved after google.com -> hijacked to Ai+.
  const badDl = moveAfter(
    baseRules,
    "DOMAIN,dl.google.com,大流量",
    "DOMAIN-SUFFIX,google.com,Ai+",
  );
  const dlMatch = evaluateRules(badDl, "dl.google.com");
  assert.equal(dlMatch.target, "Ai+");
  assert.equal(dlMatch.rule, "DOMAIN-SUFFIX,google.com,Ai+");

  // 2. Reverse YouTube: each Google-hosted YouTube domain moved after its broad Google suffix -> hijacked to Ai+.
  const youtubeShadowPairs = [
    ["youtubei.googleapis.com", "DOMAIN-SUFFIX,googleapis.com,Ai+"],
    ["youtube.googleapis.com", "DOMAIN-SUFFIX,googleapis.com,Ai+"],
    ["youtubeembeddedplayer.googleapis.com", "DOMAIN-SUFFIX,googleapis.com,Ai+"],
    ["youtube-ui.l.google.com", "DOMAIN-SUFFIX,google.com,Ai+"],
    ["wide-youtube.l.google.com", "DOMAIN-SUFFIX,google.com,Ai+"],
    ["yt3.ggpht.com", "DOMAIN-SUFFIX,ggpht.com,Ai+"],
    ["yt3.googleusercontent.com", "DOMAIN-SUFFIX,googleusercontent.com,Ai+"],
  ];
  for (const [host, broadGoogleRule] of youtubeShadowPairs) {
    const original = evaluateRules(baseRules, host);
    assert.equal(original.target, "大流量", `${host} must route to 大流量 initially`);
    const mutated = moveAfter(baseRules, original.rule, broadGoogleRule);
    const hijacked = evaluateRules(mutated, host);
    assert.equal(hijacked.target, "Ai+", `moving ${original.rule} after ${broadGoogleRule} must hijack ${host}`);
    assert.equal(hijacked.rule, broadGoogleRule);
  }

  // 3. Reverse Scholar: scholar.google.com moved after google.com -> loses exact DOMAIN match.
  const badScholar = moveAfter(
    baseRules,
    "DOMAIN,scholar.google.com,Ai+",
    "DOMAIN-SUFFIX,google.com,Ai+",
  );
  const scholarMatch = evaluateRules(badScholar, "scholar.google.com");
  assert.equal(scholarMatch.rule, "DOMAIN-SUFFIX,google.com,Ai+");
  assert.notEqual(scholarMatch.rule, "DOMAIN,scholar.google.com,Ai+");
});

test("multi-source and single-source re-entry are strictly idempotent without propagating tampered warnings", () => {
  const main = loadMain();

  // Multi-source full-object idempotency.
  const multiOnce = main(multisubBase());
  const multiTwice = main(multiOnce);
  assert.deepEqual(plain(multiTwice), plain(multiOnce));
  assert.equal(multiTwice["proxy-providers"].gw.override["additional-prefix"], "[gw] ");
  assert.equal(multiTwice["proxy-providers"].nano.override["additional-prefix"], "[nano] ");

  // Tampered marker text on multi-source re-entry must not be echoed back.
  const tamperedMulti = plain(multiOnce);
  tamperedMulti.__flclashRules.warnings = ["tampered-arbitrary-warning"];
  const cleanedMulti = main(tamperedMulti);
  assert.ok(!cleanedMulti.__flclashRules.warnings.includes("tampered-arbitrary-warning"));

  // Single-source airport without Ai+: strict idempotency preserves fixed auto-create warning only.
  const singleNoAi = {
    proxies: [
      { name: "🇺🇸 美国-合成-01", type: "vless", server: "us.example.test", port: 443 },
      { name: "🇯🇵 日本-合成-01", type: "vless", server: "jp.example.test", port: 443 },
    ],
    "proxy-groups": [
      { name: "自动选择", type: "url-test", proxies: ["🇺🇸 美国-合成-01", "🇯🇵 日本-合成-01"] },
      { name: "漏网之鱼", type: "select", proxies: ["自动选择", "DIRECT"] },
    ],
    "rule-providers": {},
    rules: ["DOMAIN-SUFFIX,synth-keep.example.test,DIRECT", "MATCH,漏网之鱼"],
  };
  const singleOnce = main(singleNoAi);
  const singleTwice = main(singleOnce);
  assert.deepEqual(plain(singleTwice), plain(singleOnce));
  assert.ok(
    singleTwice.__flclashRules.warnings.some((w) => w.includes("Ai+")),
    "fixed auto-created Ai+ warning must survive re-entry for strict idempotency",
  );

  // Tampered arbitrary warning on single-source re-entry must NOT be propagated.
  const tamperedSingle = plain(singleOnce);
  tamperedSingle.__flclashRules.warnings.push("forged-warning-text");
  const cleanedSingle = main(tamperedSingle);
  assert.ok(!cleanedSingle.__flclashRules.warnings.includes("forged-warning-text"));
});

test("unmarked subscription with gw and nano providers stays on single-subscription overlay path", () => {
  const errors = [];
  const main = loadMain(errors);
  const unmarked = {
    "proxy-providers": {
      gw: { type: "file", path: "./gw.yaml" },
      nano: { type: "file", path: "./nano.yaml" },
    },
    "proxy-groups": [
      { name: "自动选择", type: "url-test", use: ["gw", "nano"] },
      { name: "漏网之鱼", type: "select", proxies: ["自动选择", "DIRECT"] },
    ],
    rules: ["DOMAIN-SUFFIX,upstream-keep.example.test,自动选择", "MATCH,漏网之鱼"],
  };

  const result = main(unmarked);
  assert.deepEqual(errors, []);
  assert.equal(result.__flclashRules.applied, true);
  assert.equal(result.__flclashRules.mode, "provider");
  assert.ok(byName(result, "自动选择"), "upstream group must be preserved");
  assert.ok(byName(result, "学术搜索"), "single-source must keep 学术搜索");
  assert.equal(byName(result, "大流量"), undefined, "single-source must not create 大流量");
  assert.equal(byName(result, "美国自动回退"), undefined, "single-source must not create 美国自动回退");
  assert.ok(result.rules.includes("DOMAIN-SUFFIX,upstream-keep.example.test,自动选择"));
  assert.ok(!result.rules.includes("DOMAIN,dl.google.com,大流量"));
  assert.ok(!result.rules.some((rule) => rule.includes("youtube.com,大流量")));
});

test("malformed or invalid marked multi-source configs fail closed to MATCH,REJECT without leaking secrets", () => {
  const invalidCases = [
    ["unknown marker string", multisubBase({ "x-flclash-multisub": "yes" })],
    ["unknown marker number", multisubBase({ "x-flclash-multisub": 1 })],
    ["unknown marker false", multisubBase({ "x-flclash-multisub": false })],
    ["unknown marker object", multisubBase({ "x-flclash-multisub": {} })],
    ["missing proxy-providers", multisubBase({ "proxy-providers": undefined })],
    ["empty proxy-providers", multisubBase({ "proxy-providers": {} })],
    [
      "missing nano",
      multisubBase({ "proxy-providers": { gw: { type: "file", path: "./gw.yaml" } } }),
    ],
    [
      "missing gw",
      multisubBase({ "proxy-providers": { nano: { type: "file", path: "./nano.yaml" } } }),
    ],
    [
      "extra unknown provider key",
      multisubBase({
        "proxy-providers": {
          gw: { type: "file", path: "./gw.yaml" },
          nano: { type: "file", path: "./nano.yaml" },
          third: { type: "file", path: "./third.yaml" },
        },
      }),
    ],
    [
      "wrong provider type inline",
      multisubBase({
        "proxy-providers": {
          gw: { type: "inline", payload: [] },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "duplicate file path",
      multisubBase({
        "proxy-providers": {
          gw: { type: "file", path: "./same.yaml" },
          nano: { type: "file", path: "./same.yaml" },
        },
      }),
    ],
    [
      "normalized duplicate file path",
      multisubBase({
        "proxy-providers": {
          gw: { type: "file", path: "./gw.yaml" },
          nano: { type: "file", path: "gw.yaml" },
        },
      }),
    ],
    [
      "parent traversal file path",
      multisubBase({
        "proxy-providers": {
          gw: { type: "file", path: "../canary-private-marker-999.yaml" },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "absolute file path",
      multisubBase({
        "proxy-providers": {
          gw: { type: "file", path: "/tmp/canary-private-marker-999.yaml" },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "plaintext http url",
      multisubBase({
        "proxy-providers": {
          gw: { type: "http", url: "http://gw.example.test/canary-private-marker-999" },
          nano: { type: "http", url: "https://nano.example.test/b" },
        },
      }),
    ],
    [
      "placeholder .invalid domain",
      multisubBase({
        "proxy-providers": {
          gw: { type: "http", url: "https://gw.invalid/canary-private-marker-999" },
          nano: { type: "http", url: "https://nano.example.test/b" },
        },
      }),
    ],
    [
      "angle-bracket placeholder",
      multisubBase({
        "proxy-providers": {
          gw: { type: "http", url: "<GW订阅地址>" },
          nano: { type: "http", url: "https://nano.example.test/b" },
        },
      }),
    ],
    [
      "duplicate http url differing only by fragment",
      multisubBase({
        "proxy-providers": {
          gw: { type: "http", url: "https://dup.example.test/canary-private-marker-999#gw" },
          nano: { type: "http", url: "https://dup.example.test/canary-private-marker-999#nano" },
        },
      }),
    ],
    [
      "dangerous override proxy-name rename",
      multisubBase({
        "proxy-providers": {
          gw: {
            type: "file",
            path: "./gw.yaml",
            override: { "proxy-name": [{ pattern: ".*", target: "US" }] },
          },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "dangerous override additional-prefix spoof",
      multisubBase({
        "proxy-providers": {
          gw: {
            type: "file",
            path: "./gw.yaml",
            override: { "additional-prefix": "[us] " },
          },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "dangerous override additional-suffix",
      multisubBase({
        "proxy-providers": {
          gw: {
            type: "file",
            path: "./gw.yaml",
            override: { "additional-suffix": " US" },
          },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "dangerous override-expr",
      multisubBase({
        "proxy-providers": {
          gw: {
            type: "file",
            path: "./gw.yaml",
            override: { "override-expr": ["name = 'US'"] },
          },
          nano: { type: "file", path: "./nano.yaml" },
        },
      }),
    ],
    [
      "smuggled inline proxies",
      multisubBase({
        proxies: [
          {
            name: "canary-private-marker-999",
            type: "ss",
            server: "s.example.test",
            port: 443,
          },
        ],
      }),
    ],
    [
      "unexpected upstream rules",
      multisubBase({
        rules: ["DOMAIN-SUFFIX,canary-private-marker-999.example.test,DIRECT", "MATCH,REJECT"],
      }),
    ],
    [
      "non-REJECT base MATCH rule",
      multisubBase({
        rules: ["MATCH,DIRECT"],
      }),
    ],
    [
      "unexpected upstream proxy-groups",
      multisubBase({
        "proxy-groups": [{ name: "上游组", type: "select", proxies: ["DIRECT"] }],
      }),
    ],
    [
      "unexpected upstream rule-providers",
      multisubBase({
        "rule-providers": {
          Upstream: { type: "http", url: "https://rules.example.test/canary-private-marker-999" },
        },
      }),
    ],
  ];

  for (const [label, badConfig] of invalidCases) {
    const errors = [];
    const main = loadMain(errors);
    const result = main(badConfig);
    assertFailClosed(result, label);

    // Re-running on the failed output must stay fail-closed.
    const rerun = main(result);
    assertFailClosed(rerun, `${label} (re-run)`);

    // Console diagnostics must not leak submitted URLs, paths, or canary strings.
    const joined = errors.join("\n");
    assert.doesNotMatch(
      joined,
      /canary-private-marker-999|https?:\/\//i,
      `${label}: error log leaked input details`,
    );
  }

  // Must also fail closed cleanly when console is unavailable.
  const noConsoleMain = loadMainWithoutConsole();
  assertFailClosed(
    noConsoleMain(multisubBase({ "proxy-providers": {} })),
    "no-console malformed multisub",
  );
});

test("dist/override.js contains no network APIs or unapproved URLs", () => {
  const source = fs.readFileSync(scriptPath, "utf8");
  assert.doesNotMatch(
    source,
    /\b(fetch|require|importScripts|XMLHttpRequest|readFileSync)\s*\(/,
  );
  let remaining = source;
  for (const approved of [AI_PROBE_URL, GENERIC_PROBE_URL]) {
    assert.ok(remaining.includes(approved), `missing approved probe ${approved}`);
    remaining = remaining.split(approved).join("");
  }
  assert.doesNotMatch(remaining, /https?:\/\//i);
});
