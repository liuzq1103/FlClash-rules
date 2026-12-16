const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../dist/override.js"), "utf8");
const main = vm.runInNewContext(source + "\nmain");

function configure(gw, nano) {
  return main({
    "x-flclash-multisub": true,
    "proxy-providers": { gw, nano },
    rules: ["MATCH,REJECT"],
  });
}

function rejected(result) {
  assert.equal(result.__flclashRules.mode, "rejected");
  assert.equal(result["proxy-providers"], undefined);
  assert.deepEqual([...result.rules], ["MATCH,REJECT"]);
  assert.deepEqual(main(result), result);
}

test("equivalent HTTPS root paths are one source, distinct queries remain distinct", () => {
  const gw = { type: "http", url: "https://GW.example.test:443?fixture=1" };
  rejected(configure(gw, { type: "http", url: "https://gw.example.test/?fixture=1#label" }));
  const result = configure(gw, { type: "http", url: "https://gw.example.test/?fixture=2" });
  assert.equal(result.__flclashRules.mode, "multi-provider");
  assert.equal(result["proxy-providers"].gw.url, gw.url);
  assert.deepEqual(main(result), result);
});

test("HTTPS sources cannot redirect cache writes or add provider controls", () => {
  const gw = { type: "http", url: "https://gw.example.test/a", interval: 86400, proxy: "DIRECT" };
  const nano = { ...gw, url: "https://nano.example.test/b" };
  for (const change of [
    { path: "./base.yaml" }, { path: "./providers/nano.yaml" }, { interval: -1 },
    { interval: "1" }, { filter: "HK" }, { "dialer-proxy": "DIRECT" }, { "override-expr": [] },
  ]) {
    rejected(configure({ ...gw, ...change }, nano));
  }
  const result = configure(gw, nano);
  assert.equal(result["proxy-providers"].gw.path, "./providers/gw.yaml");
  assert.equal(result["proxy-providers"].nano.path, "./providers/nano.yaml");
  assert.deepEqual(main(result), result);
  result["proxy-providers"].gw.filter = "HK";
  rejected(main(result));
});

test("local test providers reject extra filters, dialer settings and mixed sources", () => {
  const gw = { type: "file", path: "./gw.yaml" };
  const nano = { type: "file", path: "./nano.yaml" };
  rejected(configure({ ...gw, filter: "HK" }, nano));
  rejected(configure(gw, { ...nano, "dialer-proxy": "DIRECT" }));
  rejected(configure(gw, { type: "http", url: "https://nano.example.test/a" }));
});

const switchKey = fs.readFileSync(path.join(__dirname, "../base.example.yaml"), "utf8").split(":")[0];
const policyKey = "x-flclash-policy";

function custom(ai = ["gw1", "gw2"], bulk = ["nano"], bulkAutoFallback = false) {
  const keys = [...new Set([...bulk, ...ai])];
  return {
    [switchKey]: true,
    [policyKey]: {
      "ai-priority": ai,
      "bulk-default": bulk[0],
      "bulk-manual": bulk,
      "bulk-auto-fallback": bulkAutoFallback,
    },
    "proxy-providers": Object.fromEntries(keys.map(key => [key, { type: "file", path: `./${key}.yaml` }])),
    "proxy-groups": [], rules: ["MATCH,REJECT"],
  };
}

test("custom roles control every dynamic group, including shared and single-member roles", () => {
  for (const input of [custom(), custom(["a"], ["b"]), custom(["gw2", "gw1"], ["nano", "gw1"])]) {
    const before = structuredClone(input);
    const output = main(input);
    assert.deepEqual(input, before);
    assert.equal(output.__flclashRules.version, "1.4.0");
    assert.deepEqual(main(output), output);
    const groups = Object.fromEntries(JSON.parse(JSON.stringify(output["proxy-groups"])).map(group => [group.name, group]));
    const ai = input[policyKey]["ai-priority"];
    const bulk = input[policyKey]["bulk-manual"];
    assert.equal(Object.keys(groups).length, 7 + ai.length + bulk.length);
    assert.equal(groups["GitHub"], undefined);
    assert.equal(groups["大流量自动回退"], undefined);
    assert.deepEqual(groups["Ai稳定选择"].proxies, ["美国自动回退", ...ai.map(key => `美国·${key}`)]);
    for (const name of ["美国自动回退", "Ai稳定选择", "Ai测速备用"]) {
      assert.deepEqual(groups[name].use, ai);
    }
    for (const key of ai) assert.deepEqual(groups[`美国·${key}`].use, [key]);
    assert.equal(groups["大流量"].type, "select");
    assert.deepEqual(groups["大流量"].proxies, [...bulk.map(key => `大流量-${key}`), "DIRECT"]);
    for (const key of bulk) assert.deepEqual(groups[`大流量-${key}`].use, [key]);
    for (const group of Object.values(groups)) {
      if (group.use) assert.equal(group["empty-fallback"], "REJECT");
    }
  }
});

test("bulk-auto-fallback splits GitHub into a resilient group while keeping bulk default unchanged", () => {
  const input = custom(["gw1", "gw2"], ["nano", "gw1", "gw2"], true);
  const output = main(input);
  assert.equal(output.__flclashRules.applied, true);
  assert.equal(output.__flclashRules.version, "1.4.0");
  assert.deepEqual(main(output), output);

  // Legacy 1.3.0 output (bulk-auto-fallback: false) still re-enters 1.4.0 cleanly.
  const legacy130 = main(custom());
  legacy130.__flclashRules.version = "1.3.0";
  const reentered = main(legacy130);
  assert.equal(reentered.__flclashRules.applied, true);
  assert.equal(reentered.__flclashRules.version, "1.4.0");

  const plainOutput = JSON.parse(JSON.stringify(output));
  const groups = Object.fromEntries(plainOutput["proxy-groups"].map(group => [group.name, group]));
  assert.equal(plainOutput["proxy-groups"].length, 9 + 2 + 3);
  assert.deepEqual(plainOutput["proxy-groups"].slice(0, 5).map(g => g.name), [
    "Ai+", "学术访问", "大流量", "漏网之鱼", "GitHub",
  ]);
  assert.equal(groups["GitHub"].type, "select");
  assert.equal(groups["GitHub"].use, undefined);
  assert.deepEqual(groups["GitHub"].proxies, [
    "大流量自动回退", "大流量-nano", "大流量-gw1", "大流量-gw2", "DIRECT",
  ]);
  assert.deepEqual(groups["大流量"].proxies, [
    "大流量-nano", "大流量-gw1", "大流量-gw2", "大流量自动回退", "DIRECT",
  ]);
  const fb = groups["大流量自动回退"];
  assert.equal(fb.type, "fallback");
  assert.equal(fb.proxies, undefined);
  assert.equal(fb.filter, undefined);
  assert.equal(fb.tolerance, undefined);
  assert.deepEqual(fb.use, ["nano", "gw1", "gw2"]);
  assert.equal(fb["empty-fallback"], "REJECT");
  assert.equal(fb["expected-status"], "204");
  assert.equal(fb.interval, 300);
  assert.equal(fb.lazy, false);
  assert.equal(fb.timeout, 30000);

  // Only the 4 GitHub domains move to GitHub; HF/Docker/YouTube stay on 大流量; Copilot stays on Ai+.
  assert.equal(output.rules.length, 157);
  for (const domain of ["github.com", "githubusercontent.com", "githubassets.com", "github.io"]) {
    assert.ok(output.rules.includes(`DOMAIN-SUFFIX,${domain},GitHub`), domain);
    assert.ok(!output.rules.includes(`DOMAIN-SUFFIX,${domain},大流量`), domain);
  }
  for (const domain of ["huggingface.co", "hf.co", "docker.io", "docker.com", "youtube.com"]) {
    assert.ok(output.rules.includes(`DOMAIN-SUFFIX,${domain},大流量`), domain);
  }
  assert.ok(output.rules.includes("DOMAIN-SUFFIX,githubcopilot.com,Ai+"));

  // Ai+ transitive closure remains strictly isolated from GitHub and bulk groups.
  const aiVisited = new Set();
  const queue = ["Ai+"];
  while (queue.length) {
    const name = queue.shift();
    if (aiVisited.has(name)) continue;
    aiVisited.add(name);
    for (const member of groups[name].proxies || []) {
      assert.ok(!["GitHub", "大流量", "大流量自动回退", "DIRECT", "REJECT"].includes(member), member);
      if (groups[member]) queue.push(member);
    }
  }
  assert.deepEqual([...aiVisited].sort(), [
    "Ai+", "Ai测速备用", "Ai稳定选择", "美国·gw1", "美国·gw2", "美国自动回退",
  ]);

  // Tampering with fallback output or flipping policy in-place is rejected.
  for (const mutate of [
    cfg => cfg["proxy-groups"].find(g => g.name === "GitHub").proxies.reverse(),
    cfg => cfg["proxy-groups"].find(g => g.name === "GitHub").proxies.shift(),
    cfg => { cfg["proxy-groups"].find(g => g.name === "GitHub").use = ["nano"]; },
    cfg => { cfg["proxy-groups"].find(g => g.name === "大流量").proxies.unshift("大流量自动回退"); },
    cfg => { cfg["proxy-groups"].find(g => g.name === "大流量自动回退").timeout = 5000; },
    cfg => { cfg["proxy-groups"].find(g => g.name === "大流量自动回退").use.reverse(); },
    cfg => { cfg.rules[cfg.rules.indexOf("DOMAIN-SUFFIX,github.com,GitHub")] = "DOMAIN-SUFFIX,github.com,大流量"; },
    cfg => { cfg.rules[cfg.rules.indexOf("DOMAIN-SUFFIX,huggingface.co,大流量")] = "DOMAIN-SUFFIX,huggingface.co,GitHub"; },
    cfg => { cfg[policyKey]["bulk-auto-fallback"] = false; },
  ]) {
    const modified = structuredClone(output);
    mutate(modified);
    rejected(main(modified));
  }
});

test("source labels cannot trigger country or announcement matching", () => {
  const output = main(custom(["usa-west", "gw-sync-1", "gw-reset"]));
  const stable = output["proxy-groups"].find(group => group.name === "Ai稳定选择");
  const include = new RegExp(stable.filter.replace(/^\(\?i\)/, ""), "i");
  const exclude = new RegExp(stable["exclude-filter"].replace(/^\(\?i\)/, ""), "i");
  assert.doesNotMatch(include.source + exclude.source, /\(\?[=!<]/);
  assert.doesNotMatch("[usa-west] 香港", include);
  assert.doesNotMatch("[nano] US-01", include);
  assert.match("[usa-west] US", include);
  assert.match("[gw-sync-1] USA-02", include);
  assert.doesNotMatch("[gw-sync-1] USA-02", exclude);
  assert.doesNotMatch("美国·gw-reset", exclude);
  for (const name of ["Traffic: 12 GB", "Expire20991231", "官网 synth.invalid", "US 剩余流量: 12 GB"]) {
    assert.match(`[gw-sync-1] ${name}`, exclude);
  }
});

test("policy cannot silently become single-source or omit an explicit role", () => {
  const missing = custom();
  delete missing[switchKey];
  rejected(main(missing));
  rejected(main({ ...custom(), [switchKey]: false }));
  const inherited = custom(["gw"], ["nano"]);
  Object.setPrototypeOf(inherited, { [policyKey]: inherited[policyKey] });
  delete inherited[policyKey];
  rejected(main(inherited));
  for (const field of Object.keys(custom()[policyKey])) {
    const input = custom();
    delete input[policyKey][field];
    rejected(main(input));
  }
  for (const change of [
    { unknown: 1 }, { "ai-priority": [] }, { "bulk-manual": [] }, { "ai-priority": "gw1" },
    { "ai-priority": ["gw1"] }, { "ai-priority": ["gw1", "gw2", "missing"] },
    { "ai-priority": ["gw1", "gw2", "gw1"] }, { "bulk-manual": ["nano", "nano"] },
    { "bulk-manual": ["gw2", "nano"] }, { "bulk-default": "gw2" },
    ...[true, "false", "true", 0, null].map(value => ({ "bulk-auto-fallback": value })),
  ]) {
    const input = custom();
    Object.assign(input[policyKey], change);
    rejected(main(input));
  }
  // true with >= 2 bulk sources passes; true with mismatched bulk-default fails.
  const ok = custom(["gw1", "gw2"], ["nano", "gw1"], true);
  assert.equal(main(ok).__flclashRules.applied, true);
  const badDefault = custom(["gw1", "gw2"], ["nano", "gw1"], true);
  badDefault[policyKey]["bulk-default"] = "gw1";
  rejected(main(badDefault));
});

test("source key syntax, reserved names and count limits", () => {
  for (const key of [
    "default", "direct", "reject", "pass", "reject-drop", "pass-rule", "compatible", "global",
    "__proto__", "constructor", "prototype", "toString", "valueOf", "hasOwnProperty",
    "con", "aux", "nul", "prn", "com1", "lpt9", "GW", "gw.x", "gw|other", "1gw", "a".repeat(33),
  ]) rejected(main(custom([key])));
  const keys = Array.from({ length: 16 }, (_, index) => `src_${index}`);
  rejected(main(custom(["nano"])));
  rejected(main(custom(keys)));
  assert.equal(main(custom(keys.slice(1))).__flclashRules.applied, true);
  assert.equal(main(custom(["a".repeat(32)])).__flclashRules.applied, true);
});

test("custom providers enforce independent caches, unique URLs and strict re-entry", () => {
  const input = custom();
  const sources = input["proxy-providers"];
  sources.gw2.path = "GW1.yaml";
  rejected(main(input));
  for (const key of Object.keys(sources)) {
    sources[key] = { type: "http", url: `https://fixture.example.test?account=${key}` };
  }
  const output = main(input);
  assert.deepEqual(main(output), output);
  for (const [key, provider] of Object.entries(output["proxy-providers"])) {
    assert.equal(provider.path, `./providers/${key}.yaml`);
    assert.equal(provider.override["additional-prefix"], `[${key}] `);
  }
  for (const mutate of [
    config => config[policyKey]["ai-priority"].reverse(),
    config => config["proxy-groups"].reverse(),
    config => config["proxy-groups"].find(group => group.name === "Ai稳定选择").proxies.reverse(),
    config => { config["proxy-groups"][0].extra = true; },
    config => config["proxy-groups"].find(group => group.name === "美国自动回退").use.push("nano"),
    config => config.rules.pop(),
    config => config.rules.reverse(),
    config => { config["proxy-providers"].gw2.proxy = "Ai+"; },
    config => { config["proxy-providers"].gw2.path = "./providers/gw1.yaml"; },
  ]) {
    const modified = structuredClone(output);
    mutate(modified);
    rejected(main(modified));
  }
  sources.gw2.url = "https://fixture.example.test/?account=gw1";
  rejected(main(input));
  sources.gw2 = { type: "file", path: "gw2.yaml" };
  rejected(main(input));
});
