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
    if (expected.__flclashRules.mode === "no-nodes") {
      expected.__flclashRules.warnings[0] = "no usable AI node source";
    }
    assert.deepStrictEqual(result, expected);
    assert.deepStrictEqual(plain(current.main(result)), result);
  }
});
