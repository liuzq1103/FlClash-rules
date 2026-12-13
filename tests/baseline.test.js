const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const child = require("node:child_process");

const root = path.resolve(__dirname, "..");
const baseline = child.spawnSync("git", ["show", "v1.1.1-pre-cleanup:dist/override.js"], {
  cwd: root, encoding: "utf8",
});
const load = (src) => vm.runInNewContext(src + "\n;({main, CUSTOM_RULES})");
const current = load(fs.readFileSync(path.join(root, "dist/override.js"), "utf8"));
const plain = (value) => JSON.parse(JSON.stringify(value));

test("single subscription differs from the pre-cleanup commit only as documented", {
  skip: baseline.status === 0 ? false : "local pre-cleanup tag unavailable",
}, () => {
  const old = load(baseline.stdout);
  assert.deepStrictEqual(plain(current.CUSTOM_RULES), plain(old.CUSTOM_RULES));
  for (const source of [
    { proxies: [{ name: "fixture US 001", type: "http" }] },
    { "proxy-providers": { fixture: { type: "file", path: "./fixture.yaml" } } },
    { "proxy-providers": { gw: {}, nano: {} } },
    { proxies: [{ name: "fixture JP 001", type: "http" }] },
    { "proxy-groups": undefined },
  ]) {
    const input = { "proxy-groups": [], rules: ["MATCH,DIRECT"], ...source };
    const result = plain(current.main(input));
    const expected = plain(old.main(input));
    if (expected.__flclashRules.mode === "provider") {
      for (const name of ["Ai稳定选择", "Ai测速备用"]) {
        expected["proxy-groups"].find(group => group.name === name)["empty-fallback"] = "REJECT";
      }
    }
    const marker = expected.__flclashRules;
    if (["no-nodes", "degraded"].includes(marker.mode)) {
      const baselineRules = plain(old.CUSTOM_RULES);
      const protectedRules = baselineRules.filter(rule => /,(Ai\+|学术搜索)$/.test(rule));
      assert.equal(protectedRules.length, 44);
      const retained = baselineRules.filter(rule => !rule.endsWith(",学术访问"));
      assert.deepEqual(retained.filter(rule => !protectedRules.includes(rule)),
        expected.rules.slice(0, marker.rules));
      const expectedPrefix = retained.map(rule => rule.replace(/,(Ai\+|学术搜索)$/, ",REJECT"));
      expected.rules = [...expectedPrefix, ...expected.rules.slice(marker.rules)];
      marker.rules = expectedPrefix.length;
      marker.blockedRules = protectedRules.length;
      marker.warnings = [
        marker.mode === "no-nodes" ? "no usable AI node source" : marker.warnings[0],
        "custom AI and Scholar rules reject; unrelated upstream rules keep their targets",
        "subscription has no 学术访问 policy target; custom rules for it were skipped",
      ];
    }
    assert.deepStrictEqual(result, expected);
    assert.deepStrictEqual(plain(current.main(result)), result);
  }
});

test("upstream names cannot restore a direct AI exit or override protected rules", () => {
  const upstream = ["学术搜索", "Google", "学术访问"].map(name =>
    ({ name, type: "select", proxies: ["DIRECT"] }));
  const input = {
    "proxy-groups": [
      { name: "Ai+", type: "url-test", use: ["fixture"], filter: ".*",
        "include-all": true, "include-all-providers": true, "include-all-proxies": true,
        "exclude-filter": "fixture", "default-selected": "DIRECT", "empty-fallback": "DIRECT",
        proxies: ["DIRECT"] },
      ...upstream,
    ],
    rules: ["DOMAIN-SUFFIX,openai.com,DIRECT", "DOMAIN,fixture.example.test,Ai+", "MATCH,Google"],
  };
  const result = plain(current.main(input));
  assert.equal(result.__flclashRules.mode, "no-nodes");
  assert.equal(result.__flclashRules.blockedRules, 44);
  assert.deepEqual(result["proxy-groups"], [
    { name: "Ai+", type: "select", proxies: ["REJECT"] }, ...upstream,
  ]);
  assert.deepEqual(result.rules, [
    ...plain(current.CUSTOM_RULES).map(rule => rule.replace(/,(Ai\+|学术搜索)$/, ",REJECT")),
    ...input.rules.slice(1),
  ]);
  assert.match(result.__flclashRules.warnings.join(" "), /upstream rules targeting Ai\+ also reject/);
  assert.deepEqual(plain(current.main(result)), result);
  assert.deepEqual(input["proxy-groups"][0].proxies, ["DIRECT"]);
});
