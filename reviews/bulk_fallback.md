# 1.4.0 大流量 / GitHub 自动回退协同设计与互审记录

2026-12-16。参与方：Antigravity（设计协调、实现与本机验证）与 Claude（`group/minimax-first[1m]`，独立架构分析、Mihomo 源码核查、对抗审查与全量复测）。双方均严格遵守隐私边界：不打开、不打印私有订阅地址，仅使用公开仓库代码与本机合成回环夹具验证。

## 议题背景

此前 1.3.0 中 GitHub、Hugging Face、Docker、YouTube 与 `dl.google.com` 统一走 `大流量 → 大流量-nanoport`（`url-test`，`empty-fallback: REJECT`），且 `bulk-auto-fallback` 锁死为 `false`。当 `nanoport` 空池或全部节点探测失败时，GitHub 随之不可用；若强行让全部 `大流量` 自动切到 GW，又会导致 YouTube / HF / Docker 被动烧毁 GW 额度并丧失 `nanoport` 内最快节点选择。

## 协同设计收敛（两轮）

1. **Mihomo v1.19.34 实测前置验证**：本机合成回环实验证实嵌套 `fallback(proxies: [url-test-a, url-test-b])` 在内层全挂或空池变为 `REJECT` 时外层仍卡死且报 `alive=True`；直接 `fallback(use: [nano, gw])` 则在全挂/空池时自动切换至 `gw`、恢复后自动回切 `nano`、全空池失败关闭为 `REJECT`。
2. **精简版方案 C' 定稿**：
   - 保持 `x-flclash-policy` 严格 4 个字段，解锁 `bulk-auto-fallback` 为布尔值：`false`（含旧双源省略策略）保持与 1.3.0 完全一致并兼容旧产物重入；`true` 要求 `bulk-manual` 至少 2 个来源。
   - 开启 `bulk-auto-fallback: true` 时新增直接 `use: bulk-manual` 的 `大流量自动回退`（`fallback`，204 探针，`empty-fallback: REJECT`）和第 5 位顶层 `GitHub` 组（首项 `大流量自动回退`，后接各 `大流量-<键>` 与 `DIRECT`）。
   - 仅将 `rules/multisub.yaml` 中 `github` 列表的 4 条 GitHub 域名在运行期改指 `GitHub`；HF / Docker / YouTube / `dl.google.com` 留在 `大流量`（默认保持首源 `url-test`，末尾 `DIRECT` 前追加 `大流量自动回退` 供手选）。
3. **第二轮对抗审查采纳的关键修正**：
   - **`timeout: 30000` 实测修正（高）**：minimax 核对 Mihomo v1.19.34 `groupbase.go:onDialFailed` 与 `healthcheck.go:registerHealthCheckTask` 并实测证实，当节点接受 TCP 但挂死不回数据（单次超时约 5.2 s）时，若回退组沿用 `timeout: 5000`，每次失败均超过 5 秒窗口清空 `failedTimes`，会拖到约 315.6 s 定时探测才切换；将 `大流量自动回退` 失败窗口设为 `timeout: 30000`（不改变来源 5000 ms 探测超时）后，第 6 次失败约 33.3 s 触发探测并切换。
   - **`tools/refresh_merge.py` 可选目标守卫**：拆分 `CORE_TARGETS` 与 `OPTIONAL_TARGETS = ("GitHub",)`，在 `read_extras` 校验目标组已实际生成（`--force` 不可绕过），并补充策略翻转叠加手改文件体时的提示。
   - **构建与规则台账不变量**：新常量注入在 `dist/override.js` 第 300 行（守住第 299 行 `REJECT_WHEN_UNAVAILABLE`）；`rules/multisub.yaml` 的 `github` 置于 `final` 之后、`rules/dev.yaml` 注释保持原行数，守住 `RULES-CHANGELOG.md` 全部源行号与 `dist/server-policy.yaml` 零变更；`base.example.yaml` 注释置于 `# x-flclash-multisub: true` 之前，避免测试解注释陷阱。

## 第三轮独立复测与对抗验收结论

minimax 对全部 17 个改动文件执行只读代码审计、50+ 项 `dist/override.js` VM 篡改对抗测试及全量命令复跑：

- `python clash.py --check-rules`：通过（131 single, 157 multi）
- `python clash.py --check`：通过（131 rules）
- `node --test tests/*.js`：40/40 通过
- `MIHOMO_BIN=local/tools/mihomo.exe python -m unittest discover -s tests`：99/99 通过（含新增 3 项 `test_bulk_auto_fallback_*` 内核实测）
- `python tools/scan_secrets.py`：0 命中（`paths=59 objects=474 tracked=55 shallow=False matches=0`）
- 结论：**0 Blocker，0 Major，签收「可提交推送」**。3 条 Minor 文案细节（`README.md` 三源复制起点与单/多订阅表述、`topology.html` 探测全失败提示语）已一并修正。

## 边界与未验证项

- `private/Merge.yaml` 仅由实现方在本机通过 `tools/refresh_merge.py` 更新并验证 `--check` 通过，未向审查方暴露内容，亦不进入 Git。
- FlClash 客户端图形界面导入、`store-selected` 记忆行为、真实订阅节点下“首个存活”与“最快”延迟差异、`timeout: 30000` 对 UDP/握手类协议的影响未实测。
