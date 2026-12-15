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

function custom(ai = ["gw1", "gw2"], bulk = ["nano"]) {
  const keys = [...new Set([...bulk, ...ai])];
  return {
    [switchKey]: true,
    [policyKey]: {
      "ai-priority": ai, "bulk-default": bulk[0], "bulk-manual": bulk, "bulk-auto-fallback": false,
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
    assert.equal(output.__flclashRules.version, "1.3.0");
    assert.deepEqual(main(output), output);
    const groups = Object.fromEntries(JSON.parse(JSON.stringify(output["proxy-groups"])).map(group => [group.name, group]));
    const ai = input[policyKey]["ai-priority"];
    const bulk = input[policyKey]["bulk-manual"];
    assert.equal(Object.keys(groups).length, 7 + ai.length + bulk.length);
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
    ...[true, "false", 0, null].map(value => ({ "bulk-auto-fallback": value })),
  ]) {
    const input = custom();
    Object.assign(input[policyKey], change);
    rejected(main(input));
  }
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
