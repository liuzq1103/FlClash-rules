const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

test("offline route simulation distinguishes empty pools and failed health checks", () => {
  const page = fs.readFileSync(path.join(__dirname, "../topology.html"), "utf8");
  assert.doesNotMatch(page, /(?:https?:\/\/|<script\s+src|<link\b|\bfetch\()/i);
  const script = page.match(/<script>([\s\S]*?)<\/script>/)[1];
  const route = vm.runInNewContext(script.slice(0, script.indexOf("function render()")) + "\nresolve");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "us", "us").exit, "gw · 美国节点");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "down", "us").exit, "nano · 美国节点");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "other", "empty").exit, "REJECT");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "down", "empty").exit, "无健康候选");
  assert.equal(route("bulk", "大流量-nano", "us", "empty").exit, "REJECT");
  assert.equal(route("bulk", "大流量-gw", "us", "empty").exit, "gw · 全地区测速");
  assert.equal(route("academic", "DIRECT", "empty", "empty").exit, "DIRECT");
  assert.equal(route("other", "大流量", "us", "other").exit, "nano · 全地区测速");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "down", "us", "us").exit, "gw2 · 美国节点");
  assert.equal(route("ai", "Ai稳定选择 · 自动回退", "empty", "us", "other").exit, "REJECT");
  assert.equal(route("ai", "美国·gw2", "us", "us", "empty").exit, "REJECT");
  assert.equal(route("bulk", "大流量-nano", "us", "empty", "us").exit, "REJECT");
  const triple = vm.runInNewContext(script.slice(0, script.indexOf("function render()")) + "\noptions(true)");
  assert.deepEqual([...triple.bulk], ["大流量-nano", "DIRECT"]);
  assert.deepEqual([...triple.ai], ["Ai稳定选择 · 自动回退", "美国·gw1", "美国·gw2", "Ai测速备用"]);

  const tripleFb = vm.runInNewContext(script.slice(0, script.indexOf("function render()")) + "\noptions('triple-fb')");
  assert.deepEqual([...tripleFb.github], ["大流量自动回退", "大流量-nano", "大流量-gw1", "大流量-gw2", "DIRECT"]);
  assert.deepEqual([...tripleFb.bulk], ["大流量-nano", "大流量-gw1", "大流量-gw2", "大流量自动回退", "DIRECT"]);
  assert.equal(route("github", "大流量自动回退", "us", "other", "us", true).exit, "nano · 首个存活节点");
  assert.equal(route("github", "大流量自动回退", "us", "empty", "us", true).exit, "gw1 · 首个存活节点");
  assert.equal(route("github", "大流量自动回退", "down", "down", "other", true).exit, "gw2 · 首个存活节点");
  assert.equal(route("github", "大流量自动回退", "empty", "empty", "empty", true).exit, "REJECT");
  assert.equal(route("bulk", "大流量-nano", "us", "empty", "us", true).exit, "REJECT");
  assert.equal(route("bulk", "大流量-nano", "us", "down", "us", true).exit, "无健康候选");
});
