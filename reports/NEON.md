# 阶段 4 首轮独立验证报告（agy neon）

> 验证角色：`agy neon`
> 验证时间：2026-12-13
> 验证对象：`.worktrees/multisub` 分支 `feat/multisub-astra`，整合提交 `c536af6`
> 对比基线：`v1.1.1-pre-cleanup`（`e400378`）
> 内核与工具：`Mihomo Meta v1.19.34`（`D:\Desktop\技术\FlClash\local\tools\mihomo.exe`）、`node v24.19.0`、`Python 3.9.7`
> 安全边界：未访问网络、未读取任何私有订阅/凭据/客户端数据、内核测试仅使用 `127.0.0.1` 回环模拟、未修改或提交任何仓库既有文件。

---

## 1. 必跑验证命令实测结果

在单次 PowerShell 会话中设置 `$env:MIHOMO_BIN` 并切入 `.worktrees/multisub` 依次执行全部 5 项检查，结果如下：

| 序号 | 命令 | 退出码 | 实测输出摘要 | 结论 |
|---|---|---|---|---|
| 1 | `python clash.py --check-rules` | `0` | `Rule validation passed: 131 single, 157 multi` | 通过 |
| 2 | `python clash.py --check` | `0` | `Extension and server policy validation passed: 131 rules` | 通过 |
| 3 | `node --test tests/*.js` | `0` | `tests 30, pass 30, fail 0, skipped 0 (422.36ms)`（含 `baseline.test.js`、`multisub.test.js`、`override.test.js`、`topology.test.js`） | 通过 |
| 4 | `python -m unittest discover -s tests` | `0` | `Ran 51 tests in 8.889s OK`（含 `mihomo -t` 离线校验与 `test_multisub_kernel.py` 回环模拟：空池 `REJECT`、单源空池切换、同名节点前缀隔离与双向故障恢复） | 通过 |
| 5 | `python tools/scan_secrets.py` | `0` | `objects=325 tracked=44 shallow=False matches=0` | 通过 |

---

## 2. 独立规则、产物与 `RULES-CHANGELOG.md` 逐项核对

通过直接提取 `git show v1.1.1-pre-cleanup:dist/override.js`、`git show v1.1.1-pre-cleanup:dist/server-policy.yaml` 与当前 `c536af6` 产物及规则源文件进行独立比对：

| 核对项 | 实测结果 | 结论 |
|---|---|---|
| `dist/server-policy.yaml` vs `v1.1.1-pre-cleanup` | 归一化换行后逐字节完全一致（`True`） | 通过（零回归） |
| `CUSTOM_RULES` vs 基线 `CUSTOM_RULES` | 均为 **131 条**，逐项、顺序、目标完全一致（`True`） | 通过（零回归） |
| `MULTI_RULES` vs `CUSTOM_RULES` | 共 **157 条**：新增 **26 条**（15 条前置例外/视频 + 10 条私网直连 + 1 条 `MATCH,漏网之鱼`）、改目标 **10 条**（2 条 Scholar `学术搜索 -> Ai+` + 8 条大流量开发 `Ai+ -> 大流量`）、删除 **0 条**、原有 131 条相对顺序变化 **0 条** | 通过 |
| `RULES-CHANGELOG.md` 物理行号核验 | 逐条校验全部 **36 行**（26 新增 + 10 改目标）：`rules/multisub.yaml`、`rules/scholar.yaml`、`rules/dev.yaml` 源行号与 `dist/override.js` 物理行号 **0 误差**（`mismatches: 0`，条件集合与实际 diff 完全一致） | 通过 |
| `tests/test_multisub_rules.py` 错序/遮挡编译期拦截 | 实测 `clash.expand_multi_rules` 拒绝跨目标遮挡（`google.com` 置前）、同目标 Scholar 遮挡、缺失映射、重复项及缺 `no-resolve` 的 IP 规则 | 通过 |

---

## 3. 独立对抗性测试（畸形输入、同名、空源、重入、错序）

在内存中用 Node 对 `dist/override.js` 额外执行 23 项对抗探针（不写磁盘、不联网），并结合 `test_multisub_kernel.py` 回环内核实测核对：

| 类别 | 对抗用例 | 实测行为 | 结论 |
|---|---|---|---|
| 畸形输入 | `null`、`undefined`、`42`、`[]` | 不抛未捕获异常，安全回退原值 | 通过 |
| 循环引用 | 带 `x-flclash-multisub: true` 的循环引用对象 | `JSON.stringify` 异常被捕获，fail-closed 返回 `MATCH,REJECT`、`applied: false` | 通过 |
| 原型污染防御 | `Object.create({ "x-flclash-multisub": true })` 继承标记 | `hasOwnProperty` 忽略原型链标记，按普通单订阅 `inline` 处理 | 通过 |
| 混合来源类型 | `gw: http` + `nano: file` | 拒绝并返回 fail-closed `MATCH,REJECT` | 通过 |
| URL 严格校验 | `userinfo`（`u:p@`）、端口 `0`/`70000`、尾点域名 `gw.example.test.`、大小写+`:443`+`#frag` 重复链、HTTP 相同缓存 `path` | 全部拒绝并返回 fail-closed `MATCH,REJECT`，日志无 URL 泄漏 | 通过 |
| 路径严格校验 | 反斜杠 `.\gw.yaml`、大小写重名 `./GW.yaml` vs `gw.yaml`、路径穿越 `../`、绝对路径 | 全部拒绝并返回 fail-closed `MATCH,REJECT` | 通过 |
| 重入篡改防御 | 重入时篡改 `rules[0]` 或往 `proxy-groups[0].proxies` 塞入 `DIRECT` | 严格结构比对拦截篡改，拒绝并返回 fail-closed `MATCH,REJECT` | 通过 |
| 完整幂等 | `http` 多源 `main(main(x))`、失败多源 `main(main(bad))`、无 `Ai+` 单源 `main(main(x))` | 全部严格深度相等（含 `warnings`） | 通过 |
| 同名节点与空源 | 单源重复内联节点名去重；多源 `gw`/`nano` 同名 `"fixture US 01"` 在 Mihomo 回环内核中经 `[gw] `/`[nano] ` 隔离并完成 `gw -> nano -> gw` 故障切换；单源/双源空美国池均落为 `REJECT` | 全部通过 | 通过 |
| 错序保护 | `multisub.test.js` 反向移动 `dl.google.com`、7 条 Google 域下视频规则、`scholar.google.com` 至 Google 通配后 + `clash.py` 编译期遮挡检查 | 全部按预期捕获 | 通过 |
| **发现 A（对抗命中）** | 标记多源 `proxy-providers.gw` 夹带额外字段 `filter: "(?i)hk"` 与 `"dialer-proxy": "DIRECT"` | **`main()` 未拒绝且原样保留了 `filter` 与 `dialer-proxy`**（返回 `applied: true, mode: "multi-provider"`） | **需关注（重要）** |
| **发现 B（对抗命中）** | `gw.url = "https://gw.example.test?a=1"` 与 `nano.url = "https://gw.example.test/?a=1"` | **`main()` 未识别为重复 URL**（返回 `applied: true, mode: "multi-provider"`） | **需关注（建议）** |

---

## 4. 独立审核发现与边界声明

### F1（重要）：多源 `configureSources` 未校验/禁止 `proxy-providers.<key>` 上夹带的 `filter`、`dialer-proxy` 等字段
- **位置**：`templates/override.js.tpl:519-560`（同步反映在 `dist/override.js`）
- **问题**：`configureSources` 仅校验了 `override` 的键集合并禁止了 `payload` 与 `override-expr`，但未拒绝或清理 provider 顶层的 `filter`、`dialer-proxy`、`interface-name`、`routing-mark` 等字段。实测传入 `gw: { type: "file", path: "./gw.yaml", filter: "(?i)hk", "dialer-proxy": "DIRECT" }` 后，脚本仍返回 `applied: true` 且保留了这两个字段。
- **风险**：若用户私有基座残留 `filter`，会在加前缀前直接滤空美国节点；若残留 `dialer-proxy`，会改变底层拨号路径，偏离 `DESIGN.md §2`“严格校验来源、拒绝非受控变换”的安全边界。
- **建议**：在 `configureSources` 对 `proxy-providers.<key>` 实施字段白名单校验（如仅允许 `type`、`url`、`path`、`interval`、`proxy`、`header`、`override`、`exclude-filter`、`exclude-type`、`health-check`，或至少显式拒绝 `filter`、`dialer-proxy`、`interface-name`、`routing-mark`）。

### F2（建议）：HTTP URL 去重未归一化 `?query` 前缺省 `/`
- **位置**：`templates/override.js.tpl:541`
- **问题**：`addresses.add(\`${address[1].toLowerCase()}:${port}${address[3] || "/"}\`)` 在 `address[3]` 为 `"?a=1"` 时未补前导 `/`，导致 `https://gw.example.test?a=1` 与 `https://gw.example.test/?a=1` 生成不同归一化键而绕过重复来源检测。
- **建议**：将路径归一化改为 `!address[3] ? "/" : address[3].startsWith("?") ? "/" + address[3] : address[3]`。

### F3（建议）：`US_FILTER` 使用正则正向先行断言 `(?= )`，与文件顶部 Go RE2 注释存在口径不一致
- **位置**：`templates/override.js.tpl:56,508`
- **问题**：第 508 行 `US_FILTER = coreFilter("^\\[(?:gw|nano)\\](?= ).*" + AI_INCLUDE_SOURCE)` 使用了正向先行断言 `(?= )`，而第 56 行注释仍声明核心使用不支持 lookahead 的 Go RE2。
- **实测说明**：在本地 `Mihomo Meta v1.19.34`（采用 `dlclark/regexp2`）上实测通过 `mihomo -t` 与回环内核过滤验证；但在严格 RE2 引擎下不可编译。建议更新注释明确多源需要 Mihomo `regexp2`，或改写为无 lookahead 的等价 RE2 表达式。

### F4（未验收阻塞声明）：单源安全变更目前待 `minimax` 复核，**不算已验证**
- **实测核对**：对抗探针 `single_nonodes_upstream_ai_current` 证实当前 `c536af6` 仍保持基线行为——单源 `no-nodes` 且上游自带 `Ai+: ["🇭🇰 HK-Synth-01", "DIRECT"]` 时，原样保留上游 `Ai+` 且继续注入 `DOMAIN-SUFFIX,claude.ai,Ai+`；单源 `provider` 两叶组亦未加 `empty-fallback: "REJECT"`。
- **状态**：符合 `DESIGN.md §1` 与 `DESIGN-DELTA.md` 约定——单源安全加固变更需待 `minimax` 完成三方复核后单列实施与验证，**本轮报告明确将其列为未实施、不算已验证**。

---

## 5. 本轮结论

- **多订阅核心交付（`c536af6`）**：5 项自动化检查全部通过（`check-rules`、`check`、30 项 Node 测试、51 项 Python 测试含 Mihomo `v1.19.34` 回环内核演练、`scan_secrets` 0 命中）；单订阅 131 条 `CUSTOM_RULES` 与 `dist/server-policy.yaml` 零回归；`MULTI_RULES`（157 条）及 `RULES-CHANGELOG.md` 36 行物理行号 100% 精确吻合。
- **建议修复项**：建议进入收口前修复 **F1**（`configureSources` 禁止 `filter`/`dialer-proxy` 等非受控字段）与 **F2**（`?query` 前导 `/` URL 去重归一化），并酌情对齐 **F3** 注释/正则。
- **未验证边界**：① **单源安全变更目前待 `minimax` 复核，不算已验证**；② 本轮未连接真实订阅或操作已安装 FlClash GUI 客户端，真实网络探针返回码（V8）与 FlClash 图形界面展示/选择记忆（V5）仍须由用户本机实机确认。
