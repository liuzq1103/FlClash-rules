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
