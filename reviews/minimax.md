# minimax 独立盘点 / 审核 / 设计草案（阶段 0/1）

- 角色：Claude minimax，独立执行，不查看其他 agent 的报告。
- 产出：本文件是本轮唯一写入。分支 `feat/multisub-astra`（工作树 `.worktrees/multisub`），未切分支、未提交、未推送、未改动其他文件。
- 日期：2026-12-13。

## 0. 方法与边界

做了：

- 目录树元数据（名称、字节数、行数、修改时间），`git ls-files`、`git ls-remote`、`git status`、`git diff --stat`、`git tag`、`git branch -vv`、`git worktree list`。
- 通读：`flclash-multisub-design.md`（476 行）、`README.md`、`总体目标.md`、`clash.py`、`templates/override.js.tpl`、`dist/override.js` 的规则段、`tests/test_clash.py` 前 262 行、`FlClash/README.md`、`Mihomo/README.md`、`.gitignore`。
- 未跟踪脚本只读结构（函数名、常量、测试名、网络/写文件调用点）：`unified.py`、`templates/multi.js.tpl`、`tests/multi.test.js`、`tests/test_unified.py`、`tests/test_unified_kernel.py`。
- 外部源码只读核对：MetaCubeX/mihomo `v1.19.34`、v2fly/domain-list-community `master`、chen08209/FlClash `main`。
- 工具版本：`local/tools/mihomo.exe -v`。

没做（按约束）：

- 没有打开任何 YAML / JSON / db、缓存、`local/`、`output/`、`订阅来源/`、profiles、providers。`rules/*.yaml`、`policy.yaml`、`FlClash/custom.yaml`、`Mihomo/base.example.yaml`、`dist/server-policy.yaml`、`examples/server-provider.example.yaml`、`.github/workflows/validate.yml` 只取元数据。
- 没有读取、请求、猜测或写入任何订阅地址、令牌、真实节点名。私有目录只列目录路径与文件数/字节数，不列文件名（文件名可能含来源名）。
- 没有运行任何测试或生成器（避免写文件）。规则条数与目标分布由已编译的公开产物 `dist/override.js` 的 `CUSTOM_RULES` 逐条计数得到，并用 `tests/test_clash.py` 的断言交叉核对。
- 没有操作已安装客户端。
- 没有读：`docs/FlClash多订阅.md`、`docs/FlClash核查与验证.md`（文件名像核查报告，按要求不查看）、`Mihomo/override.js`、`Mihomo/topology.html`、`.worktrees/multisub/reviews/astra.md`。

---

## A. 资产盘点

### A.0 仓库、远端、工具核对

| 项 | 结果 |
|---|---|
| 本地 `main` | `e400378`，与 `origin/main` 同 SHA |
| 远端分支 | 只有 `refs/heads/main`（`e400378`） |
| 远端标签 | 只有 `refs/tags/v1.1.1`（`383b36f`） |
| 本地标签 | `v1.1.1`（同上）、`v1.1.1-pre-cleanup`（指向 `e400378`，仅本地，回滚点） |
| 本地分支 | 4 个分支的上游已 `gone`：`feat/per-artifact-policy-and-airport-switch`、`fix/claude-us-whitelist-provider-support`、`fix/info-line-filter-precision`、`fix/review-findings` |
| 工作树 | `feat/multisub-astra` → `.worktrees/multisub`。我开始时在 `e400378`；工作期间被另一 agent 提交到 `487b4ab`（新增 `reviews/astra.md`，146 行）。我只看了 commit 的 `--stat`，没有读内容 |
| GitHub 仓库 | `liuzq1103/FlClash-rules` 为公开仓库（API：`private=false`，`default_branch=main`，`pushed_at=2026-11-21`）。远端 `main` 与本地同 SHA，所以"GitHub 实际跟踪文件"就是本地 `git ls-files` 的 25 个文件 |
| 工具 | git 2.46.0.windows.1；Python 3.9.7；Node v24.19.0；`Mihomo Meta v1.19.34 windows amd64 with go1.26.11`，`with_gvisor` |

工作区未提交的跟踪文件修改（3 个）：`.github/workflows/validate.yml`（+3/-1，内容未读）、`.gitignore`（+5）、`README.md`（+33/-1）。

### A.1 已跟踪文件（本地 = GitHub，25 个）

| 路径 | git 跟踪 | 用途 | 判断依据 | 建议 | 风险 |
|---|---|---|---|---|---|
| `.github/workflows/validate.yml` | 是 | push/PR 校验 CI | `docs/RELEASING.md:3` | 保留 | 工作区有未提交修改；YAML 未读，内容未核 |
| `.gitignore` | 是 | 凭据与缓存忽略 | 全文；`git diff` 显示新增 `/订阅来源/`、`/secrets.yaml`、`/Mihomo/base.yaml`、`/Mihomo/*.local.yaml`、`/FlClash/*.local.yaml` | 保留 | 未忽略 `.worktrees/`、`FlClash/`、`Mihomo/base.example.yaml`、`policy.yaml`；`git add -A` 会带入未跟踪文件（见 F15） |
| `LICENSE` | 是 | MIT | 文件名与 `README.md:395-397` | 保留 | 无 |
| `README.md` | 是 | 项目说明（单订阅 + 服务器 + 多订阅） | 全文；`git diff` 显示新增多订阅章节 | 保留 | 未提交；`README.md:347` 的"`githubcopilot.com` 移到 `direct.yaml`"是历史记录，与现状不符（该规则在 `dev.yaml` → `Ai+`，见 `tests/test_clash.py:214,249`） |
| `clash.py` | 是 | 生成器：`rules/*.yaml` → `dist/override.js` + `dist/server-policy.yaml` | `clash.py:223-356,603-621,858-952,972-1004` | 保留 | 一个生成器同时产出客户端与服务器产物，改动会同时影响两者（F1） |
| `dist/override.js` | 是 | 客户端覆写脚本 v1.1.1（663 行，含 131 条内联规则） | `dist/override.js:6-139` | 保留 | 生成物，须与源一致（`clash.py --check`）；设计稿写"666 行"，实际 663 行 |
| `dist/server-policy.yaml` | 是 | 服务器无秘密策略片段 | `clash.py:875-952`；`README.md:89-109` | 保留 | YAML 未读；含长正则，PyYAML 折行会插空格（`clash.py:943-952`） |
| `docs/RELEASING.md` | 是 | 发布与三方审核门禁 | 全文（`docs/RELEASING.md:3,10-11`） | 保留 | 提到 `review-records.json`，仓库内不存在此文件 |
| `docs/releases/v1.1.1.md` | 是 | v1.1.1 发布说明 | 文件名 | 保留 | 未读（历史文档） |
| `docs/服务器Mihomo维护说明.md` | 是 | 服务器部署维护指南 | `README.md:374` | 保留 | 自述"按 mihomoctl v1.4.1 源码核对，未执行生产部署" |
| `examples/server-provider.example.yaml` | 是 | 服务器 provider 示例 | `README.md:374`；`tests/test_server_example.py` 测试名 | 保留 | YAML 未读；测试断言其无节点、无运行时凭据 |
| `requirements.txt` | 是 | Python 依赖 | 文件名（15 字节） | 保留 | 无 |
| `rules/index.yml` | 是 | rule-set 顺序、目标、`artifacts`、`server-target`、`route-constraints` | `clash.py:223-356`；`tests/test_clash.py:108-121` | 保留 | YAML 未读；是顺序的唯一来源 |
| `rules/reject.yaml` | 是 | `Custom-Reject` → `REJECT`，4 条 | `dist/override.js:8-11`；`tests/test_clash.py:254-255` | 保留 | YAML 未读 |
| `rules/priority.yaml` | 是 | `Custom-Priority` → `DIRECT`，2 条（SEA-AD S3、ncbi），客户端+服务器 | `dist/override.js:12-13`；`tests/test_clash.py:231-241` | 保留 | YAML 未读 |
| `rules/scholar.yaml` | 是 | `Custom-Scholar` → `学术搜索`，2 条 | `dist/override.js:14-15`；`tests/test_clash.py:132-149` | 保留 | YAML 未读 |
| `rules/ai.yaml` | 是 | `Custom-AI` → `Ai+`，31 条 | `dist/override.js:16-46` | 保留 | YAML 未读 |
| `rules/dev.yaml` | 是 | `Custom-Dev` → 客户端 `Ai+` / 服务器 `Dev+`，11 条 | `dist/override.js:47-57`；`tests/test_clash.py:207-229,246-249` | 保留 | YAML 未读 |
| `rules/academic.yaml` | 是 | `Custom-Academic` → `学术访问`，23 条 | `dist/override.js:58-80` | 保留 | YAML 未读 |
| `rules/tailscale.yaml` | 是 | `Custom-Tailscale` → `DIRECT`，5 条，仅客户端 | `dist/override.js:81-85`；`tests/test_clash.py:256-257` | 保留 | YAML 未读 |
| `rules/direct.yaml` | 是 | `Custom-Direct` → `DIRECT`，53 条（Adobe 约 50、bing/microsoft/xboxlive），仅客户端 | `dist/override.js:86-138`；`tests/test_clash.py:251-253` | 保留 | YAML 未读 |
| `templates/override.js.tpl` | 是 | 客户端脚本模板（535 行） | 全文 | 保留 | 过滤器常量必须与 `clash.py` 同步（`README.md:296`）；注释称内核用 Go RE2，与源码不符（F13） |
| `tests/override.test.js` | 是 | 客户端脚本测试（17 个用例） | 测试名列表 | 保留 | 未运行 |
| `tests/test_clash.py` | 是 | 生成器测试（39 个用例） | 测试名列表 | 保留 | 未运行；用 `tempfile` 写临时目录，本轮按要求不跑 |
| `tests/test_server_example.py` | 是 | 服务器示例测试（5 个用例） | 测试名列表 | 保留 | 未运行 |

规则合计：4 + 2 + 2 + 31 + 11 + 23 + 5 + 53 = **131 条**；按目标：`REJECT` 4、`DIRECT` 60、`学术搜索` 2、`Ai+` 42、`学术访问` 23。与设计稿 §2.2 的数字一致。

设计稿 §2.1 对现状的描述逐条核对：属实（131 条 `unshift` 到最前并保留上游组和规则；`Ai稳定选择`/`Ai测速备用`/`学术搜索`/`学术访问` 与 `Ai+` 改写；`Google` 组改写为 `[Ai稳定选择, Ai测速备用]`；`漏网之鱼` 首项 `DIRECT`；四种模式；目标不存在则跳过；校验失败返回原配置；`__flclashRules` 标记）。两处偏差：行数（666 → 663）；"Go RE2"（F13）。

### A.2 未跟踪材料

公开或半公开（可读代码/文档，已按允许范围读取）：

| 路径 | git 跟踪 | 用途 | 判断依据 | 建议 | 风险 |
|---|---|---|---|---|---|
| `flclash-multisub-design.md` | 否 | 多订阅设计草案 v1（待审核） | 全文 | 保留为输入 | 与下面的已有实现重叠且命名不一致（F16） |
| `policy.yaml` | 否 | 多订阅维护者策略（来源代号、首选、地区、业务条件） | `README.md:16`（YAML 未读，1515 字节） | 不确定（需用户判断） | 与设计稿的 `SOURCES` 表功能重叠；内容未核 |
| `unified.py` | 否 | 多订阅生成器：`policy.yaml` + `rules/` → `FlClash/custom.yaml`、`Mihomo/override.js` 等；无参数时生成 `local/` 私有快照 | 函数清单；`unified.py:23-33,72,282-305,309-336,378` | 不确定（需用户判断） | **无参数运行会读已安装客户端目录 `%APPDATA%/com.follow/clash`、写 `local/`，`serve()` 启动 127.0.0.1:17893 本地服务**。本轮未运行 |
| `templates/multi.js.tpl` | 否 | 脚本版模板，顶部 `STRATEGY` 配置 | 结构；`templates/multi.js.tpl:3-48,101-106` | 不确定（需用户判断） | 已有实现；所有组统一 `empty-fallback: REJECT` |
| `tests/multi.test.js` | 否 | 脚本版测试（6 个） | 测试名 | 不确定 | 未运行 |
| `tests/test_unified.py` | 否 | 生成器测试（11 个） | 测试名 | 不确定 | 未运行 |
| `tests/test_unified_kernel.py` | 否 | 内核运行期测试（8 个，含空美国池、来源前缀） | 测试名 | 不确定 | 未运行；需要 mihomo 与模拟订阅 |
| `总体目标.md` | 否 | 早期总体目标与架构建议（2026-11-21） | 全文 | 保留或归档 | 部分建议已被现行实现否定（"排除港澳台"→ 正向白名单 `clash.py:64-73`；"容差 80"→ 50 `templates/override.js.tpl:208`） |
| `FlClash/README.md` | 否 | 原生版多订阅说明 | 全文 | 不确定 | 声明"尚未在客户端界面完成导入验收"（`FlClash/README.md:33`） |
| `FlClash/custom.yaml` | 否 | 原生版多订阅配置（仅分组和规则） | `FlClash/README.md:3`（YAML 未读，14112 字节） | 不确定 | 位于未跟踪目录且未被 `.gitignore` 覆盖，最容易被 `git add -A` 误提交 |
| `Mihomo/README.md` | 否 | 脚本版多订阅说明 | 全文 | 不确定 | 自述客户端界面、真实订阅下载未验证（`Mihomo/README.md:53`） |
| `Mihomo/base.example.yaml` | 否 | 脚本版基础配置示例 | `Mihomo/README.md:15-16`（YAML 未读，254 字节） | 不确定 | 未被 `.gitignore` 覆盖；真实 `base.yaml` 已被忽略 |
| `Mihomo/override.js` | 否 | 脚本版产物 | `README.md:10`（未读，18815 字节） | 不确定 | 由 `unified.py` 生成 |
| `Mihomo/topology.html` | 否 | 离线交互拓扑演示 | `README.md:5`（未读，16608 字节） | 不确定 | 可能含示例节点名，未读 |
| `docs/FlClash多订阅.md` | 否 | `README.md:28` 称"本机迁移与快照手册" | 未读 | 不确定（需用户判断） | 可能含本机订阅显示名 |
| `docs/FlClash核查与验证.md` | 否 | 文件名像核查/验证报告 | 未读 | 不确定（需用户判断） | 按要求不查看其他 agent 报告 |
| `.worktrees/multisub/` | 否 | 工作树 `feat/multisub-astra` | `git worktree list` | 保留 | 与其他 agent 共享；本轮只写本文件 |

私有与缓存（已被 `.gitignore` 忽略，只列路径，不列文件名）：

| 路径 | 文件数 | 字节数 | 建议 | 风险 |
|---|---|---|---|---|
| `local/` | 358 | 73,654,749 | 保留（忽略） | 含 `local/tools/mihomo.exe`；未读 |
| `output/` | 48 | 1,781,907 | 保留（忽略） | 未读 |
| `订阅来源/` | 3 | 336,362 | 保留（忽略） | 订阅来源，未读 |
| `.pytest_cache/`、`__pycache__/`、`tests/__pycache__/` | — | — | 可删（缓存） | 不影响仓库 |

### A.3 两个参考目录的思路

**`FlClash/`（原生版）**：不用脚本。FlClash 里保留两条 URL 订阅（显示名 `gw`、`nano`），另建一个空白"自定义配置"导入 `custom.yaml`（只含分组和规则），在"提供者"里给两条来源设置名称前缀 `[gw] ` / `[nano] ` 和健康检查（`gstatic/generate_204`、300 秒、超时 5000、懒惰关闭、期望 204）。`google.com` 与兜底走 gw 优先，`youtube.com` 与 `dl.google.com` 走 nano 优先，国内分类直连；AI 与学术搜索在美国候选里选，学术访问默认直连。文档强调"请为两条提供者启用健康检查，仅在组上设置测速时，模拟故障未能触发预期回退"（`FlClash/README.md:12-21`）。按 FlClash `0.9.5+2026112607` 设计，用 Mihomo 模拟客户端注入文件提供者后的运行配置测过，**未在客户端界面验收**。

**`Mihomo/`（脚本版）**：私有 `base.yaml` 里放两个 HTTP `proxy-providers`（`gw`、`nano`），脚本重建全部分组和规则，清空内联节点和规则集。顶部 `STRATEGY` 声明来源顺序、默认路线、可选地区组、美国筛选、探测参数和规则。"下载"与"兜底"共用"直连优先"（按探测结果先直连，失败先用 nano，再试 gw）；"美国自动回退"每 30 秒复查各家当前选中的美国出口。所有生成组带 `empty-fallback: REJECT`。基础配置本身是 `MATCH,REJECT`，脚本成功前不切换（`Mihomo/README.md:16`）。仓库测试用隔离 JS 环境执行脚本，另用本机 HTTP 模拟订阅和 Mihomo 测首次拉取、分流与双向故障切换；客户端界面与真实订阅未验证。

两者共同点：都以"两条订阅只当节点源、分组和规则完全自建"为前提，都把美国候选与普通大流量分开，都用名称前缀区分来源。两者的主要差别是原生版把控制交给客户端的自定义配置，脚本版把控制交给一份可生成的 JS。

---

## B. 参考设计独立审核

严重度：阻塞 = 按现稿无法实施或会造成产物回归，必须先解决；重要 = 会造成行为错误、失败路径不闭环或验收缺口；建议 = 表述、文档或可维护性问题。

### F1（阻塞）服务器产物与 `index.yml` 机制在设计中消失

- 位置：设计 §10.4、§11.1、§9.1、附录 A。
- 问题：现状是 `rules/index.yml` 的有序 `rule-sets` 同时驱动客户端 `dist/override.js` 和服务器 `dist/server-policy.yaml`（`artifacts`、`server-target`）。设计改成"按文件名数字前缀排序"，目标结构里没有 `index.yml`，也没有任何服务器目标。新目标 `大流量` 在服务器策略里不存在（服务器只有 `PROXY`、`Ai稳定选择`、`Ai测速备用`、`Ai+`、`Dev+`、`学术搜索`、`学术访问`）。
- 证据：`clash.py:189-220`（`_rule_set_targets`）、`clash.py:223-356`（`load_rule_sets`）、`clash.py:603-621`（按 artifact 展开）、`clash.py:875-940`（服务器规则目标校验）、`clash.py:972-998`（`--check` 同时校验两个产物）、`README.md:89-109`、`tests/test_clash.py:108-130,243-257`。
- 建议：保留 `index.yml` 为顺序与目标的唯一声明，文件名可带数字前缀只作可读性；为每个新 rule-set 声明服务器目标（YouTube / 大流量 → `PROXY` 或 `Dev+`），或明确写"本轮服务器产物不动，改动限制在客户端产物"并让生成器在服务器产物上零差异。

### F2（重要）脚本失败时基础配置全量直连

- 位置：设计 §6.2、§10.2、§12.1。
- 问题：现有 `main()` 在任何异常时返回原配置。设计的基础配置占位是 `Ai+ → [DIRECT]`、`漏网之鱼 → [DIRECT]`、`MATCH,漏网之鱼`。脚本一旦校验失败、未绑定或被客户端拒绝，全部流量静默直连，且没有标记可看。参考实现用 `MATCH,REJECT` 作哨兵。
- 证据：`templates/override.js.tpl:504-534`；设计 §6.2；`Mihomo/README.md:16,18`。
- 建议：基础配置的兜底改成 `MATCH,REJECT`、占位组成员用 `REJECT`，成功时由脚本改写为 `MATCH,漏网之鱼`；加一条测试断言脚本失败时输出仍是哨兵。

### F3（重要）`dl.google.com` 指向 `漏网之鱼` 与 D2 自相矛盾

- 位置：设计 §9.1 序 4、§12.2、§8。
- 问题：多来源下 `漏网之鱼 = [DIRECT, 大流量, Ai+]`，指向它就是默认直连。D2 与摘要写的是"少数必须代理的站点用规则指向大流量"。两份参考实现都把 `dl.google.com` 走 nano。基线 131 条里没有这条规则，所以这是新增规则，目标应由用户确认。"例外：`dl.google.com` 等"里的"等"没有清单。
- 证据：设计 §1、§4.1 D2、§8、§9.1、§12.2；`dist/override.js:8-138`（无 `dl.google.com`）；`Mihomo/README.md:38`；`FlClash/README.md:25`。
- 建议：目标改为 `大流量`（单来源回落时丢弃，见 C.7），并把例外清单写全；测试期望同步改。设计稿称"国内可直连"时再保留原目标并注明理由。

### F4（重要）"无美国节点"在脚本期不可判定，空组的运行期行为未定义

- 位置：设计 §7、§12.1（F5/F6/F7、断言 5）。
- 问题：设计称"某来源没有美国节点 → 不生成其 `美国·<id>`"、"所有来源都没有美国节点 → 进入 `no-nodes`"。基础配置只有 `proxy-providers`、没有 `proxies`，脚本期看不到节点，这两条都无法执行。运行期 filter 无匹配时，内核不会跳过该组，而是返回 `empty-fallback`（缺省 `COMPATIBLE`）。断言 5"`Ai+` 的所有后代节点都匹配美国白名单"在 provider 夹具上不可测。
- 证据：mihomo v1.19.34 `adapter/outboundgroup/parser.go:74-83`（`empty-fallback` 缺省 `COMPATIBLE`，且禁止填组）、`adapter/outboundgroup/groupbase.go:122-235`（filter 无匹配 → 返回 `EmptyFallback()`）；设计 §6.2、§7、§12.1；`templates/multi.js.tpl:106`（参考实现统一 `empty-fallback: REJECT`）。
- 未核实：`COMPATIBLE` 在未配置 compatible provider 时的具体行为（`adapter/outbound/compatible.go` 未取到）。
- 建议：删掉"脚本期不生成"的表述，改为运行期语义；所有生成组显式 `empty-fallback: REJECT`；F5/F7 改成 mihomo 运行期测试（`type: file` provider）；断言 5 改为静态校验（filter / exclude-filter 字符串、成员引用）。

### F5（重要）回退组没有探测地址，默认探针与子组不一致

- 位置：设计 §7 表、§8。
- 问题：`美国自动回退` 是 fallback，成员是 url-test 子组。fallback 按自己的 `testUrl` 的存活记录选成员；子组作为成员时由子组的 `URLTest` 逐个探测自己的成员。设计没有给回退组 `url`，内核缺省是 `https://www.gstatic.com/generate_204`，而子组用 ChatGPT trace。于是"gw 的美国节点能通 gstatic、但被 OpenAI 封"时，回退仍会选 gw，`Ai+` 失败而不回退 nano。
- 证据：mihomo v1.19.34 `adapter/outboundgroup/fallback.go:105-124`、`adapter/outboundgroup/groupbase.go:237-263`、`constant/adapters.go:65`（`DefaultTestURL`）。
- 未核实：回退组健康检查如何写入成员存活记录（`healthcheck.go` 未读，按函数命名推断）。
- 建议：明确 `美国自动回退.url = AI_PROBE_URL`、`expected-status: 200`；`大流量自动` 用 gstatic + `204`；写进测试。

### F6（重要）幂等重建未定义

- 位置：设计 §10.1-10.3、§12.1 断言 2。
- 问题：现有脚本只清理 4 个自有组和无人引用的 `Ai自动选择`，并用引用检查避免悬空目标。设计新增 7 个组（6 个出口组 + `大流量`），没有说明二次运行如何清理。`Ai稳定选择` 引用 `美国自动回退` 等；清理顺序错了会留下重名组，`validateResult` 抛错，脚本返回基础配置（叠加 F2 就是全量直连）。
- 证据：`templates/override.js.tpl:135-160,415-502`；`clash.py:411-438`。
- 建议：写明"先删意图层、再删出口层"的清理顺序和引用检查；加 `main(main(x))` 测试。

### F7（重要）模式矩阵缺两格

- 位置：设计 §10.1、§6.1。
- 问题：现有模式判定是"有内联美国节点 → inline，否则有 provider → provider"。多来源的触发条件只看 `proxy-providers` 命中数。两格缺失：① 输入同时有内联节点和两个 provider；② provider 键名不在 `SOURCES` 里（现有单订阅的 provider 名就是这种情况），此时 `use` 用哪些来源。
- 证据：`templates/override.js.tpl:271-297`；设计 §6.1、§10.1。
- 建议：补全为：命中 0 → v1.1.1 原样；命中 1 → v1.1.1（`use` 仅该来源）；命中 ≥ 2 → 多来源；存在内联节点时来源组仍只用 `use`，内联节点不进多来源组并记 warning。

### F8（重要）未确认的建议被写成"用户已接受"，现有测试会因 S1/S4 失败

- 位置：设计 §10.3、§4.2、§10.2、附录 A。
- 问题：S1、S4 在 §4.2 标为"[建议] 用户未明确确认"，§10.3 却写"除第 4.2 节中用户已接受的建议项（S1、S4）"。S1 使 `学术搜索` 规则目标变成 `Ai+`，`test_scholar_rules_precede_every_ai_rule` 会失败（它要求 scholar 规则排在其余 `Ai+` 规则之前，而 `first_ai` 现在就是 scholar 自己）。S4 使 `test_development_traffic_lives_in_dev_rule_set` 与 `override.test.js` 的三条 `github.com/githubcopilot.com/huggingface.co → Ai+` 断言失败。§10.2 只列 `validateResult`，没有列 Python/JS 测试。
- 证据：设计 §4.2、§10.2、§10.3；`tests/test_clash.py:132-149,207-229,243-257`；`tests/override.test.js:234-236`。
- 建议：改为"待用户确认"；在 §10.2 增加"需同步修改的现有测试"清单；S1 落地时把 scholar 顺序测试改成"在 `google.com` 通配之前"。

### F9（重要）S3 默认允许大流量回退到 gw

- 位置：设计 §4.2 S3、§7、§14 R3/Q3。
- 问题：`大流量自动 = [大流量-nano, 大流量-gw]`，nano 不可用时 YouTube 等静默走稀缺额度的 gw。设计自己把它列为 R3，默认值仍是 `true`，也没有让用户看见"正在用 gw"的手段。
- 证据：设计 §4.2、§7、§14；`Mihomo/README.md:41`（参考实现同样会落到 gw，是既有取舍）。
- 建议：默认 `false`，由用户按额度决定；或保留 `true` 但在 `__flclashRules.warnings` 与文档里写明。

### F10（重要）编译期检查与现有机制不衔接

- 位置：设计 §10.4、§11.1、§9.1。
- 问题：设计要求编译期检查"顺序 4/5/6、重复规则、目标组属于已知集合"。现有生成器已有重复规则检查、"同目标遮蔽"检查和 `route-constraints`。遮蔽检查只在同一 artifact、同一目标之间生效，而 4/5/6 恰好是跨目标遮蔽，需要新检查；设计没有说明用 `route-constraints` 还是新机制，也没有说明文件名排序后如何保留分段注释。
- 证据：`clash.py:176-186`（`_rule_shadows`）、`clash.py:266-296`、`clash.py:311-355`（`route-constraints`）。
- 建议：沿用 `index.yml` + `route-constraints`，把"必须在 `google.com` 通配之前"写成显式约束；跨目标遮蔽只在"前者更宽、后者目标不同"时报警。

### F11（建议）规则顺序调整在现有 131 条上行为等价，但"顺序一致"的表述不准确；新增规则未列入附录 A

- 位置：设计 §9.1、§10.3、附录 A。
- 问题：设计把本地/厂商直连（序 2、3）提到 Scholar/AI 之前，基线里它们在 `Ai+` 之后。我逐条核对了 131 条：两组域名互不包含、互不为后缀，所以首匹配结果不变。但 §10.3 写"规则顺序保持一致"在字面上不成立。另外序 2 的"局域网 CIDR"是基线没有的新增规则，附录 A 没有列。
- 证据：`dist/override.js:8-138`（逐条核对）；设计 §9.1、§10.3、附录 A。
- 建议：把"顺序一致"改成"首匹配结果一致"；附录 A 列出全部新增规则及目标。

### F12（建议）`validateResult` 改动清单不完整

- 位置：设计 §10.2。
- 问题：现有校验还硬编码了 `学术搜索`、`学术访问`、`Google` 组、`漏网之鱼` 首项和 `Ai测速备用` 的 provider 形态。设计只列 4 条，没有说明：S1 关闭兼容开关时 `学术搜索` 校验如何处理；多来源下没有上游 `Google` 组；`Ai测速备用` 的 filter 校验。
- 证据：`templates/override.js.tpl:415-474`；`clash.py:784-831`。
- 建议：逐项给出"保留 / 改写 / 删除"。

### F13（建议）"Go RE2"的表述与 v1.19.34 源码不符

- 位置：设计 §2.1；`templates/override.js.tpl:54-55`；`clash.py:95-96`。
- 问题：源码里 provider 与 group 的 `filter` / `exclude-filter` 都用 `regexp2` 编译，支持前瞻/后顾。现有正则同时兼容 RE2，行为不受影响，但"不得使用前瞻/后顾"的约束已不成立，注释会误导后续维护。
- 证据：mihomo v1.19.34 `adapter/provider/provider.go:352,362`、`adapter/outboundgroup/groupbase.go:67,75`。
- 建议：注释改为"保持 RE2 兼容以兼顾旧内核"；不要因此引入依赖 regexp2 的写法。

### F14（建议）provider 健康检查参数不全

- 位置：设计 §6.2。
- 问题：示例只给 `health-check: {enable, url, interval}`。原生版文档的实测结论是"仅在组上设置测速时，模拟故障未能触发预期回退"，并设置了超时 5000、懒惰关闭、期望状态码 204。
- 证据：设计 §6.2；`FlClash/README.md:12-21`。
- 建议：示例补 `lazy: false`、`timeout: 5000`、`expected-status: 204`，并把"必须启用提供者健康检查"写进验收。该实测结论针对原生版，脚本版是否同样成立未验证。

### F15（建议）秘密扫描与忽略边界

- 位置：设计 §12.4、§11.1。
- 问题："对仓库全文及历史扫描"无法由 pre-commit 完成（历史需要专门工具），`token=` / `key=` 扫描会在测试代码上误报。更现实的风险是未跟踪文件被 `git add -A` 带入：`.gitignore` 没有覆盖 `.worktrees/`、`FlClash/`、`Mihomo/base.example.yaml`、`policy.yaml`；`FlClash/custom.yaml` 在未跟踪目录里，是最可能被误提交的文件。
- 证据：`.gitignore` 全文；`git status --short`；目录元数据。
- 建议：入库前按 `README.md:376-391` 的约定复核 `git status --short` 与 `git ls-files`；对 `FlClash/`、`Mihomo/` 明确"入库或忽略"，不要停在中间状态。

### F16（重要）设计与工作区已有的未跟踪实现重叠，命名分叉

- 位置：设计全文、§2。
- 问题：工作区已有一套未跟踪的多订阅实现（`policy.yaml` + `unified.py` + `templates/multi.js.tpl` → `Mihomo/override.js`、`FlClash/custom.yaml`），组名和结构是"gw 优先 / nano 优先 / 直连优先 / 下载 / 兜底"；设计是"美国·gw / 大流量 / 漏网之鱼"。设计 §2"现状资产"没有提到这套实现。未提交的 `README.md` 描述的也是已有实现。
- 证据：`README.md:1-28`；`unified.py` 函数清单；`templates/multi.js.tpl:3-48,101-106`；`Mihomo/README.md`；`FlClash/README.md`；设计 §2。
- 建议：由用户决定基线：① 以设计为准重写；② 以已有实现为准，只吸收设计里的规则与顺序修正。两者并存会让组名和文档分叉。

### F17（重要）`base.yaml` 如何进入 FlClash 没有写

- 位置：设计 §6.2、§11.3。
- 问题：设计只说"本机私有、禁止入库"，没有导入与绑定步骤，而这是多来源路径的前提。参考实现写的是"以本地文件配置导入，再在该配置的覆写设置里绑定脚本"，但那是参考目录的文档，我没有在 FlClash 源码里找到脚本执行位置，也没有操作客户端。另外示例里的 `mixed-port: 7890` 很可能被客户端的端口补丁覆盖。
- 证据：设计 §6.2、§11.3；`Mihomo/README.md:15-18`；chen08209/FlClash `core/config.go`、`core/profile_base.go`、`core/lib.go`、`lib/providers/config.dart` 检索无脚本执行代码；`lib/models/profile.dart:79` 只有 `scriptId`；`lib/providers/config.dart:82-99` 有 `mixed-port` 补丁逻辑。
- 建议：补"导入 → 绑定 → 预览确认标记 → 启用"四步，把"预览里看到 `__flclashRules.applied`"作为验收条件；示例删掉 `mixed-port`；URL 导入按不支持处理。

---

## C. 可执行设计草案（minimax）

目标是：在不改变任何现用行为的前提下，增加一条可回滚的多订阅路径。

### C.1 不变量

1. `dist/override.js`、`dist/server-policy.yaml`、131 条规则的顺序、目标、组名、成员全部不动。
2. 多订阅是**独立产物** `dist/override-multisub.js`（模板 `templates/override-multisub.js.tpl`），与 `dist/override.js` 互不叠加，用户二选一。
3. 规则仍由 `rules/*.yaml` → `clash.py` 内联编译；无运行时 rule-provider、无 GEOSITE/GEOIP、无网络请求、无凭据。
4. AI 仅美国，沿用 `AI_INCLUDE_SOURCE` / `AI_EXCLUDE_SOURCE`。
5. 服务器产物本轮零改动。

### C.2 `index.yml` 的唯一扩展

顺序仍由 `rule-sets` 列表决定。新增三个可选字段，缺省行为不变：

- `multisub-only: true`：只在多订阅产物里出现。
- `multisub-target`：整组在多订阅产物里的目标。
- `multisub-rule-targets`：规则 → 目标的映射（用于 `Custom-Dev` 里只迁 8 条）。

### C.3 组（多来源模式）

出口层，全部带 `empty-fallback: REJECT`：

| 组名 | 类型 | 成员 / 来源 | 探测 |
|---|---|---|---|
| `美国·gw` | url-test | `use:[gw]` + 美国白名单 + 公告过滤 | `AI_PROBE_URL`，`expected-status: 200`，interval 300，tolerance 50，lazy，timeout 8000，`max-failed-times: 2` |
| `美国·nano` | url-test | `use:[nano]`，同上 | 同上 |
| `美国自动回退` | fallback | `[美国·gw, 美国·nano]` | `AI_PROBE_URL`，`expected-status: 200` |
| `大流量-nano` | url-test | `use:[nano]`，仅公告过滤 | gstatic `generate_204`，`expected-status: 204`，interval 300，timeout 5000 |
| `大流量-gw` | url-test | `use:[gw]`，同上 | 同上；仅在 `HEAVY_GW_FALLBACK=true` 时生成 |
| `大流量自动` | fallback | `[大流量-nano]`（开启回退时加 `大流量-gw`） | gstatic，`204` |

意图层：

| 组名 | 类型 | 成员 |
|---|---|---|
| `Ai+` | select | `[Ai稳定选择, Ai测速备用]` |
| `Ai稳定选择` | select | `proxies:[美国自动回退]` + `use:[gw, nano]` 美国节点 |
| `Ai测速备用` | url-test | `use:[gw, nano]` 美国节点（与基线 provider 模式同形） |
| `学术搜索` | select | `[Ai稳定选择, Ai测速备用]` |
| `学术访问` | select | `[DIRECT, Ai+]` |
| `大流量` | select | `[大流量自动, 大流量-nano, DIRECT]`（开启回退时加 `大流量-gw`） |
| `漏网之鱼` | select | `[DIRECT, 大流量, Ai+]` |

`Ai稳定选择` 同时含 `proxies` 与 `use` 是 V5 的门槛；若客户端显示或记忆有问题，去掉 `use`，只留自动回退，并在文档写明"不能固定单节点"。

### C.4 规则（多订阅产物的顺序）

| 序 | rule-set | 目标 | 说明 |
|---|---|---|---|
| 1 | `Custom-Reject` | `REJECT` | 4 条，不变 |
| 2 | `Custom-Priority` | `DIRECT` | 2 条，不变 |
| 3 | `Custom-Scholar` | `学术搜索` | 2 条，不变；仍在所有 `Ai+` 规则之前 |
| 4 | `Custom-YouTube`（multisub-only） | `大流量` | 见下 |
| 5 | `Custom-Exception`（multisub-only，待用户确认） | `大流量` | `dl.google.com` |
| 6 | `Custom-AI` | `Ai+` | 31 条，不变 |
| 7 | `Custom-Dev` | 8 条 → `大流量`；`sourcegraph.com`、`githubcopilot.com`、`cursor.sh` 仍 `Ai+` | `multisub-rule-targets` |
| 8 | `Custom-Academic` | `学术访问` | 23 条，不变 |
| 9 | `Custom-Tailscale` | `DIRECT` | 5 条，不变 |
| 10 | `Custom-Direct` | `DIRECT` | 53 条，不变 |
| 11 | 基础配置 | — | `MATCH,REJECT` → 脚本成功后改为 `MATCH,漏网之鱼` |

YouTube 清单（在 `google.com` / `googleapis.com` / `ggpht.com` / `googleusercontent.com` 通配之前）：`youtube.com`、`youtu.be`、`yt.be`、`youtube-nocookie.com`、`youtubekids.com`、`ytimg.com`、`googlevideo.com`、`youtubei.googleapis.com`、`youtubeembeddedplayer.googleapis.com`、`youtube-ui.l.google.com`、`wide-youtube.l.google.com`、`yt3.ggpht.com`、`yt3.googleusercontent.com`。`ggpht.com` 整域不进，`www.ggpht.com` 仍走 `Ai+`。

### C.5 接入

`base.example.yaml`（入库，无凭据）：

```yaml
mode: rule
proxy-providers:
  gw:
    type: http
    url: "<gw 订阅地址>"
    interval: 3600
    path: ./providers/gw.yaml
    health-check: { enable: true, url: "https://www.gstatic.com/generate_204", interval: 300, lazy: false, timeout: 5000, expected-status: 204 }
    override: { additional-prefix: "[gw] " }
  nano:
    type: http
    url: "<nano 订阅地址>"
    interval: 3600
    path: ./providers/nano.yaml
    health-check: { enable: true, url: "https://www.gstatic.com/generate_204", interval: 300, lazy: false, timeout: 5000, expected-status: 204 }
    override: { additional-prefix: "[nano] " }
proxy-groups:
  - { name: "Ai+", type: select, proxies: [REJECT] }
  - { name: "漏网之鱼", type: select, proxies: [REJECT] }
rules:
  - MATCH,REJECT
```

步骤：复制为仓库外的私有 `base.yaml` 并填两条地址 → 以本地文件配置导入 → 只给这份配置绑定多订阅脚本 → 预览确认 `__flclashRules = { applied: true, mode: "multisub", sources: ["gw", "nano"], rules: N }`、上表组齐全、最后一条为 `MATCH,漏网之鱼` → 切规则模式 → 按验收清单逐项核对。回滚：切回原订阅配置并取消脚本绑定。

### C.6 与参考设计的取舍差异

| 项 | 参考设计 | 本草案 | 理由 |
|---|---|---|---|
| `学术搜索` | 取消（S1） | 保留 | 默认保持现用组名与成员；现有测试和服务器产物依赖 |
| 8 条开发规则 | 迁到 `大流量`（S4） | 只在多订阅产物改目标，v1.1.1 不变 | 不动单订阅 |
| `dl.google.com` | `漏网之鱼` | `大流量`（待确认） | D2；两份参考实现都走 nano |
| 大流量回退 gw | 默认允许（S3） | 默认关闭 | gw 稀缺 |
| 空组 | 未定义 | `empty-fallback: REJECT` | `parser.go:74-83` |
| 回退组探针 | 未定义 | 与子组一致 | `fallback.go:105-124` |
| 脚本失败 | 全量直连 | `MATCH,REJECT` 哨兵 | 失败路径闭环 |
| 服务器产物 | 未提 | 本轮不改 | 避免回归 |
| `index.yml` | 改为文件名排序 | 保留并扩展可选字段 | 生成器与兼容 |
| 规则拆分 | 10 个数字前缀文件 | 不拆，只新增 2 个 multisub-only 文件 | 最小改动；拆分可后续单独做 |

### C.7 失败路径

- 脚本异常或校验失败 → 返回基础配置（`MATCH,REJECT`），不走直连。
- 来源命中 < 2 → `mode: "single"`，组形态退回 v1.1.1，不建 `大流量`；`Custom-Dev` 的 8 条目标为 `Ai+`（与 v1.1.1 相同），multisub-only 规则丢弃（v1.1.1 没有 YouTube 与例外规则），warning 记录。
- 某来源无美国节点 → 该组空 → `REJECT`；`美国自动回退` 按列表顺序选第一个对回退探针存活的成员；都不可用 → `Ai+` 失败，不直连。
- 两来源都无美国节点 → 运行期 `Ai+` 全部失败；脚本期不可知，只在标记里提示"美国池可能为空"。
- provider 下载失败 → 节点为空 → 同上。
- 客户端记忆的旧选择：沿用组名的成员列表整体替换（现有做法）；新增组名没有旧选择。

### C.8 校验（多来源分支）

组名唯一；上表 7 个意图组和 6 个出口组存在；`Ai+`、`学术搜索`、`学术访问`、`漏网之鱼` 首项、`大流量` 首项符合上表；美国相关组的 `filter` / `exclude-filter` 与常量逐字符相等且 `use` 非空；`大流量自动` 成员不含任何 `美国·` 组；注入规则在头部且目标都存在；最后一条为 `MATCH,漏网之鱼`。幂等：按名字集合先删意图层、再删出口层，然后重建。

### C.9 测试

- Node：多来源 provider、缺 nano、无 `proxy-groups`、校验失败返回哨兵、幂等、无悬空目标、组名唯一。
- 顺序求值器：`scholar.google.com → 学术搜索`、`accounts.google.com → Ai+`、`www.youtube.com / youtubei.googleapis.com / yt3.ggpht.com → 大流量`、`www.ggpht.com → Ai+`、`dl.google.com → 大流量`、`api.githubcopilot.com → Ai+`、`github.com → 大流量`、未命中 → `漏网之鱼`；加反向用例。
- 运行期（下一阶段允许写临时目录时）：mihomo + `type: file` provider，验证 gw 无美国节点时回退 nano、两家都无时 `Ai+` 失败而非直连、空组 `REJECT`。
- 本轮没有运行任何测试。

---

## D. V1–V9 逐项

| # | 内容 | 结论 | 证据 |
|---|---|---|---|
| V1 | FlClash 脚本页是否支持 URL 导入与更新 | 未验证 | `lib/models/profile.dart:79` 的 Profile 以 `scriptId` 关联脚本，未见脚本 URL 字段；`core/config.go`、`core/profile_base.go`、`core/lib.go`、`lib/providers/config.dart` 未找到脚本执行代码；未操作客户端。按"不支持、手动粘贴"设计 |
| V2 | `additional-prefix` 之后 group 的 `filter` 看到的是否为带前缀名称 | 已验证（源码） | provider 自身的 filter 作用于原始名，`override.Apply` 在其后执行（`adapter/provider/provider.go:398-444`；`adapter/provider/override.go:85-87`）；group 的 filter / exclude-filter 作用于最终名（`adapter/outboundgroup/groupbase.go:154-208`）。`[gw] ` / `[nano] ` 不含 `us`/`usa`/`expire` 等词，`[^a-z]` 边界仍成立，不会误伤 |
| V3 | 脚本运行时 provider 节点是否可见；FlClash 加载本地 base 的方式 | 与设计表述有出入 / 未验证 | 基础配置本身不含 `proxies`，`config.proxies` 为空是构造使然，与 FlClash 行为无关；"加载本地 base 的方式"未验证（F17） |
| V4 | fallback 嵌套 url-test 子组的健康检查行为 | 已验证（源码） | fallback 按自身 `testUrl` 的存活记录选成员，全不存活时返回列表首项（`fallback.go:105-124`）；子组 `URLTest` 并发探测全部成员，至少一个成功才算成功（`groupbase.go:237-263`）。回退组健康检查的写入路径未读。设计未给回退组探针（F5） |
| V5 | select 组同时含 `proxies` 与 `use` 时 FlClash 的显示与选择记忆 | 未验证 | 内核侧选择按名称记忆（`selector.go:83-89`），`all` 来自 `GetProxies`（`selector.go:56-60`）；静态成员与 provider 成员的合并顺序没有读到源码。基线 provider 模式已在 select 上用 `use`+`filter`（`clash.py:483-500`），但两者并存是新组合 |
| V6 | `mihomo -t` 在 http provider 下是否联网 | 已验证（源码，未实测） | `-t` 只调用 `executor.Parse` → `config.Parse`（`main.go:175-189`；`hub/executor/executor.go:64-81`）；provider 的 `Initial()` 在 `ApplyConfig` 里调用（`executor.go:327`）；`NewProxySetProvider` 只在有 `payload` 时本地解析，否则只建 Fetcher（`provider.go:193-221`）。结论：`-t` 阶段不联网 |
| V7 | 启用 GEOSITE / GEOIP 时 FlClash 是否自带 geodata | 与设计无关 | 基线 131 条无 GEOSITE / GEOIP（`dist/override.js:8-138`），基础配置示例也不含；设计非目标已排除。FlClash 是否自带 geodata 未验证 |
| V8 | `AI_PROBE_URL`、`HEAVY_PROBE_URL` 在 gw、nano 下的可达性 | 未验证 | 需要真实节点，按约束不接触。可确认两者都是现值（`templates/override.js.tpl:28-29`；`clash.py:48-50`），服务器 `PROXY` 组在用 gstatic 探针 |
| V9 | YouTube 域名清单与 `geosite:youtube` 的差异 | 已验证（对照清单） | v2fly/domain-list-community `data/youtube`（183 行）。设计 9 条全部在 geosite 内。geosite 另有而设计没有的：`yt.be`、`youtube-ui.l.google.com`、`wide-youtube.l.google.com`、`youtubeembeddedplayer.googleapis.com`、`withyoutube.com`、`youtubego.*`、`youtubeeducation.com`、`youtubefanfest.com`、`youtubegaming.com`、`youtubemobilesupport.com`、`ggpht.cn`、`ggpht.com`（整域）、大量 `youtube.*` ccTLD 变体、`ads.youtube.com` |

---

## E. 限制

- 所有 YAML 未读；规则内容来自已编译的公开产物 `dist/override.js` 和测试断言。`rules/*.yaml` 的注释、分段和 `index.yml` 的 `route-constraints` 实际内容未核。
- Mihomo 行为是源码核对（v1.19.34，与本机二进制同版本），没有运行期实测；本机二进制只执行了 `-v`。
- FlClash 的脚本执行位置没有在源码中找到，V1/V3/V5 及 F17 的客户端部分都需要在客户端确认。
- 工作树分支在我工作期间被另一 agent 推进到 `487b4ab`；我没有读其内容，也没有基于它调整结论。
