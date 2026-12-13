# 阶段 4 最终交叉验证报告（agy neon）

> 验证角色：`agy neon`
> 验证时间：2026-12-13
> 验证对象：`.worktrees/multisub` 分支 `feat/multisub-astra`，整合提交 `99f63e1`
> 对比基线：`v1.1.1-pre-cleanup`（`e400378`）
> 内核与工具：`Mihomo Meta v1.19.34`（`D:\Desktop\技术\FlClash\local\tools\mihomo.exe`，隔离回环测试）、`node v24.19.0`、`Python 3.9.7`（`PYTHONUTF8=1`）
> 安全边界：未访问任何私有文件、真实订阅或真实节点；未访问网络；未操作客户端；未修改或提交仓库既有文件；仅新建本报告文件。

---

## 1. 必跑整套命令复测结果（全部退出码 0）

| 序号 | 命令 | 退出码 | 实测输出摘要 | 结论 |
|---|---|---|---|---|
| 1 | `python clash.py --check-rules` | `0` | `Rule validation passed: 131 single, 157 multi` | 通过 |
| 2 | `python clash.py --check` | `0` | `Extension and server policy validation passed: 131 rules` | 通过 |
| 3 | `node --test tests/*.js` | `0` | `tests 34, pass 34, fail 0, skipped 0 (450.25ms)` | 通过 |
| 4 | `python -m unittest discover -s tests` | `0` | `Ran 58 tests in 17.783s OK`（含 3 项 `mihomo -t` 及仅回环模拟内核测试） | 通过 |
| 5 | `python tools/scan_secrets.py` | `0` | `paths=53 objects=395 tracked=49 shallow=False matches=0` | 通过 |
| 6 | `git diff --check v1.1.1-pre-cleanup` | `0` | 无空白错误或冲突标记输出 | 通过 |

---

## 2. 基线对比与 `RULES-CHANGELOG.md` 双表独立核对

直接对比 `git show v1.1.1-pre-cleanup:dist/override.js`、`git show v1.1.1-pre-cleanup:dist/server-policy.yaml` 与 `99f63e1` 产物，并逐行核验 `RULES-CHANGELOG.md` 两张变更表：

| 核对项 | 实测结果 | 结论 |
|---|---|---|
| `dist/server-policy.yaml` vs 基线 | 归一化换行后逐字节完全一致（`True`） | 通过 |
| `CUSTOM_RULES` vs 基线 | 均为 **131 条**，逐项、顺序、目标完全一致（`True`） | 通过 |
| `MULTI_RULES` vs `CUSTOM_RULES` | 共 **157 条**：新增 **26 条**、删除 **0 条**、改目标 **10 条**、原有 131 条相对顺序变化 **0 条**（`True`） | 通过 |
| 受保护退化目标声明 | `rules/index.yml:1` 为 `reject-when-unavailable: [Ai+, 学术搜索]`；生成至 `dist/override.js:299` 为 `const REJECT_WHEN_UNAVAILABLE = ["Ai+", "学术搜索"];` | 通过 |
| `RULES-CHANGELOG.md` 第一表（多订阅 36 项） | 逐项核对全部 **36 行**（26 新增 + 10 改目标）：旧/新目标、规则条件、`rules/multisub.yaml` / `rules/scholar.yaml` / `rules/dev.yaml` 源行号、`dist/override.js` 物理行号全部精确匹配（`exact_set=True`, `mismatches=0`） | 通过 |
| `RULES-CHANGELOG.md` 第二表（单订阅无可用来源 44 项） | 逐项核对全部 **44 行**（2 条 Scholar `学术搜索 -> REJECT` + 31 条 AI + 11 条 Dev `Ai+ -> REJECT`）：旧/新目标、规则条件、`rules/scholar.yaml` / `rules/ai.yaml` / `rules/dev.yaml` 源行号、`dist/override.js` 物理行号（第 14–57 行）顺序与内容全部精确匹配（`exact_seq=True`, `mismatches=0`） | 通过 |

---

## 3. 原 F1–F4 及同名上游、无组、重入独立复核

在内存中以合成夹具对 `99f63e1` 的 `dist/override.js` 逐项复测，原首轮报告 `reports/NEON.md` 的 F1–F4 全部已修复并关闭：

| 编号 | 复核项目 | 实测输入与行为 | 状态 |
|---|---|---|---|
| **F1** | 多源 `proxy-providers` 顶层字段白名单与缓存路径收紧 | 分别注入 `file` 夹带 `filter: "(?i)hk"`、`dialer-proxy: "DIRECT"` 及 `http` 夹带 `interface-name`、自定义 `path: "./custom.yaml"`、非法 `interval: 0`，5 项全部被拒绝并返回 fail-closed `MATCH,REJECT`（`applied: false`） | **已关闭（通过）** |
| **F2** | HTTP URL 缺省根路径查询去重 | 注入 `gw.url = "https://gw.example.test?a=1"` 与 `nano.url = "https://gw.example.test/?a=1"`，实测按同址去重拒绝并返回 fail-closed `MATCH,REJECT`（`applied: false`） | **已关闭（通过）** |
| **F3** | `US_FILTER` 去除 lookahead 与正则精确性 | 实测 `US_FILTER` 不含 `(?=`/`(?!`/`(?<`（纯 RE2/regexp2 兼容），正确匹配 `[gw] US-01`、`[gw] US`、`[nano] USA-02`、`[gw] 🇺🇸 美国-合成-01`、`[nano] America-Synth-01`，拒绝 `[us] 🇭🇰 香港-01`、`[usa] 🇯🇵 日本-01`、`[gw] Russia-01`、`[gw] Australia-01`、`[gw] Use-Case-01` | **已关闭（通过）** |
| **F4-a** | 单源 `provider` 两叶组空池拒绝 | 单源 `provider` 下 `Ai稳定选择` 与 `Ai测速备用` 均设置 `empty-fallback: "REJECT"`，且 `main(main(x))` 严格深度相等 | **已关闭（通过）** |
| **F4-b** | 单源 `no-nodes` 含同名上游 `Ai+`（夹带动态字段与 `DIRECT`） | 上游 `Ai+`（含 `type: "url-test"`、`use`、`filter`、`include-all`、`default-selected`、`DIRECT`）被整体替换为 `{ name: "Ai+", type: "select", proxies: ["REJECT"] }`；44 条 `Ai+`/`学术搜索` 规则改写为 `REJECT`（`blockedRules: 44`）并去重上游同条件 `DIRECT`；上游 `Google` 与 `学术访问` 组保留原样；`main(main(x))` 严格深度相等 | **已关闭（通过）** |
| **F4-c** | 单源 `no-nodes` 无同名组 | 注入 108 条规则（64 常规 + 44 `REJECT`，`blockedRules: 44`），不新建 `Ai+`，跳过缺失的 `学术访问`，去重上游同条件 `DIRECT`，`main(main(x))` 严格深度相等 | **已关闭（通过）** |
| **F4-d** | 单源 `degraded`（无 `proxy-groups`） | 注入 108 条规则（64 常规 + 44 `REJECT`，`blockedRules: 44`），跳过 `学术访问`，保留末条 `MATCH,DIRECT`，`main(main(x))` 严格深度相等 | **已关闭（通过）** |
| **重入** | 多源 `file` / `http` 完整重入 | `file` 与 `http` 多源基座 `main(main(x))` 均与首次输出逐字段深度相等 | **通过** |

---

## 4. 最终签核结论与边界声明

- **验证结论**：**通过（无未解决阻塞项）**。提交 `99f63e1` 上全部 6 项构建/测试/秘密扫描/格式检查退出码为 0，单源/多源/服务器三视图规则与 `RULES-CHANGELOG.md` 两表（36 + 44 项）均 0 误差匹配，首轮发现 F1–F4 全部验证关闭。
- **既定离线边界**：本轮严格离线执行，未连接真实订阅、未实测真实网络探针返回码（V8）、未操作已安装 FlClash GUI 图形界面（V5）；该两项按 `DESIGN.md` 第 5 节留待用户本机人工验收，不计作自动化已测范围。
