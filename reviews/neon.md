# FlClash 多订阅分流 — 阶段 0/1 独立盘点、设计审核与可执行设计草案（agy neon）

> 审核角色：`agy neon`（独立阶段 0/1，未查阅任何其他 agent 报告）
> 核查日期：2026-12-13
> 基线提交：`e400378`（`main` / `origin/main` / `tag: v1.1.1-pre-cleanup` / worktree `feat/multisub-astra`）
> 安全边界声明：本次盘点严格遵守脱敏与只读边界——未读取任何 `.yaml`/`.yml`/`.json`/`.db` 文件、未打开 `local/`、`output/`、`订阅来源/`、`profiles`、`providers` 及客户端目录；对 `FlClash/` 和 `Mihomo/` 仅读取目录元数据及安全说明文件（`FlClash/README.md`、`Mihomo/README.md`）；未运行任何写文件测试；全文不含任何真实订阅地址、令牌或真实节点名。

---

## A. 仓库与环境独立盘点

### A.1 Git 状态、远端分支/标签与工具版本核对

| 检查项 | 实测结果 |
|---|---|
| 主工作目录 | `D:/Desktop/技术/FlClash`（分支 `main`，HEAD `e400378`） |
| 隔离工作树 | `D:/Desktop/技术/FlClash/.worktrees/multisub`（分支 `feat/multisub-astra`，HEAD `e400378`） |
| 远端仓库 | `origin` → `https://github.com/liuzq1103/FlClash-rules.git` |
| 远端分支 | `refs/heads/main`（`e4003783974be6f3c755512796334fc04fc1e9de`，与本地 `main`、`git ls-files` 完全一致）；另存在 7 个历史 PR refs（`refs/pull/1/head` ~ `refs/pull/7/head`） |
| 远端标签 | `v1.1.1`（`383b36f7727500b08c70732344bf11baf28e7ca4`） |
| 本地标签 | `v1.1.1-pre-cleanup`（`e400378`，回滚锚点）、`v1.1.1`（`383b36f`） |
| 本地分支 | `main`、`feat/multisub-astra`（worktree 检出），以及 4 个已合并/历史分支：`feat/per-artifact-policy-and-airport-switch`、`fix/claude-us-whitelist-provider-support`、`fix/info-line-filter-precision`、`fix/review-findings` |
| 已跟踪文件总数 | **25 个**（本地 `git ls-files` 与 GitHub `origin/main` 的 `git ls-tree -r` 完全逐项一致） |
| 主工作区未提交修改（3 个跟踪文件） | `.github/workflows/validate.yml`（+2/-1）、`.gitignore`（+5 行，新增 `/订阅来源/`、`/secrets.yaml`、`/Mihomo/base.yaml`、`/Mihomo/*.local.yaml`、`/FlClash/*.local.yaml`）、`README.md`（+32/-1，顶部追加了多订阅双版说明） |
| 本地 Mihomo 版本 | `Mihomo Meta v1.19.34 windows amd64 with go1.26.11 Wed Nov 11 06:53:02 UTC 2026`（`Use tags: with_gvisor`，路径 `local/tools/mihomo.exe`） |
| 本地开发工具版本 | `git 2.46.0.windows.1`、`node v24.19.0`、`Python 3.9.7`、`Windows PowerShell 5.1.19041.6456` |

> **注**：当前主工作区（`main`）存在 3 个已跟踪文件的未提交改动与大量未跟踪实验文件（`unified.py`、`FlClash/`、`Mihomo/` 等），而共享工作树 `.worktrees/multisub`（`feat/multisub-astra`）干净停在基线 `e400378`。按“未定文件先保留”原则，盘点先如实标注，不做任何删改。

---

### A.2 全部 Git 跟踪文件逐项盘点（本地 `git ls-files` ∩ GitHub `liuzq1103/FlClash-rules@main`，共 25 项）

| 路径 | 是否git跟踪 | 用途 | 具体判断依据 | 建议 | 风险 |
|---|---|---|---|---|---|
| `.github/workflows/validate.yml` | 是（工作区有未提交修改） | GitHub Actions CI 校验流程 | `git ls-files` 及 `docs/RELEASING.md` 引用；工作区存在未提交改动（未打开 YAML 内容） | 保留（需核对工作区未提交差异后决定是否纳入） | 低；若引入本地专属路径/未跟踪脚本检查会导致 CI 失败 |
| `.gitignore` | 是（工作区有未提交修改） | 阻止私有订阅、凭据、备份与缓存入库 | 已读内容，忽略 `/local/`、`/output/`、`/providers/`、`/订阅来源/` 等 | 保留（建议补全根目录 `/base.yaml`、`*.local.yaml`、`secrets.*`） | 中；若漏配根目录私有 `base.yaml` 易误提交订阅链接 |
| `LICENSE` | 是 | MIT 开源许可证 | 仓库元数据及 `README.md` 末尾声明 | 保留 | 无 |
| `README.md` | 是（工作区有未提交修改） | 项目主说明文档 | `git diff` 显示工作区顶部新增了 `FlClash/`、`Mihomo/` 双多订阅版入口，下文仍保留单订阅与服务器流程 | 保留（最终文档需与选定的多订阅方案同步，避免两套多订阅叙述打架） | 中；当前工作区版本描述的是 `unified.py` 路线，与 `flclash-multisub-design.md` 路线冲突 |
| `clash.py` | 是 | 核心规则编译器与单订阅/服务器产物生成器 | 已完整阅读（1008 行），读取 `rules/index.yml` 生成 `dist/override.js` 和 `dist/server-policy.yaml` | 保留（作为唯一主生成器演进） | 低；改动须保护 `dist/override.js` 单订阅回归与 `dist/server-policy.yaml` 契约 |
| `dist/override.js` | 是 | 编译产出的桌面单订阅 JS 覆写脚本（v1.1.1，666 行） | 已完整阅读，含 131 条内联规则、三段式美国白名单组与 `__flclashRules` 标记 | 保留（作为现用基线，后续新版本由生成器重建） | 高；任何破坏单订阅兼容的改动都会影响现网桌面端 |
| `dist/server-policy.yaml` | 是 | 编译产出的服务器用户级 Mihomo 无秘密策略片段 | `clash.py`、`tests/test_server_example.py` 及 `docs/服务器Mihomo维护说明.md` 明确依赖（未打开 YAML） | 保留 | 高；参考设计未考虑该产物，若贸然移除 `rules/index.yml` 会破坏服务器部署 |
| `docs/RELEASING.md` | 是 | 校验、三方审核与 GitHub Release 规范 | 已完整阅读（14 行） | 保留 | 无 |
| `docs/releases/v1.1.1.md` | 是 | v1.1.1 历史发布说明 | 已完整阅读（16 行），绑定 tag `v1.1.1` | 保留 | 无 |
| `docs/服务器Mihomo维护说明.md` | 是 | 服务器 `mihomo-userctl` v1.4.1 策略组合与运维手册 | 已完整阅读（127 行） | 保留 | 低；需确保新规则拆分不改变服务器 7 组语义 |
| `examples/server-provider.example.yaml` | 是 | 服务器无秘密 `subscription` provider 占位示例 | `tests/test_server_example.py` 与服务器文档依赖（未打开 YAML） | 保留 | 低；须持续保证仅含 `.invalid` 占位 URL |
| `requirements.txt` | 是 | Python 依赖清单（`PyYAML>=6.0,<7`） | 已读内容 | 保留 | 无 |
| `rules/index.yml` | 是 | 规则集优先级、产物归属（`artifacts`）、`server-target` 与 `route-constraints` 清单 | `clash.py:15,223-356`、`tests/test_clash.py`、`README.md` 明确定义其为核心索引（未打开 YAML） | 保留（建议扩展字段支持多来源，而非废弃改用纯文件名前缀） | 高；删除或破坏其结构会导致 `server-policy.yaml` 和 `route-constraints` 失效 |
| `rules/reject.yaml` | 是 | 广告/追踪拦截规则源（仅客户端，`REJECT`） | `tests/test_clash.py` 与 `dist/override.js:8-11`（4 条）佐证（未打开 YAML） | 保留 | 低 |
| `rules/priority.yaml` | 是 | 最高优先级直连例外（SEA-AD S3、NCBI，`DIRECT`，客户端+服务器） | `tests/test_clash.py:231-242` 与 `dist/override.js:12-13`（2 条）佐证（未打开 YAML） | 保留 | 低 |
| `rules/scholar.yaml` | 是 | Google Scholar 精确域名规则（`学术搜索`，客户端+服务器） | `tests/test_clash.py:132-149` 与 `dist/override.js:14-15`（2 条）佐证（未打开 YAML） | 保留 | 中；必须保持在 `google.com` 宽泛后缀之前 |
| `rules/ai.yaml` | 是 | AI 与 Google 核心域名规则（`Ai+`，客户端+服务器） | `tests/test_clash.py` 与 `dist/override.js:16-46`（31 条）佐证（未打开 YAML） | 保留 | 中；含 Google 宽泛后缀，需注意与 `dl.google.com`/YouTube 的先后顺序 |
| `rules/dev.yaml` | 是 | 开发/模型/镜像域名（客户端 `Ai+`，服务器 `Dev+`） | `tests/test_clash.py:207-230` 与 `dist/override.js:47-57`（11 条）佐证（未打开 YAML） | 保留（多来源下需细分为“需美国”与“可走大流量”两个子集，同时保持单订阅/服务器不变） | 中；混有 `githubcopilot.com`/`cursor.sh`（地区敏感）与 `github.com`/`huggingface.co`/`docker.*`（大流量） |
| `rules/academic.yaml` | 是 | 校园网已购期刊/出版商规则（`学术访问`，默认 `DIRECT`） | `tests/test_clash.py` 与 `dist/override.js:58-80`（23 条）佐证（未打开 YAML） | 保留 | 低；按出版商整理加注释即可，勿拆分同出版商主站与 CDN |
| `rules/tailscale.yaml` | 是 | Tailscale 域名与 CGNAT/IPv6 CIDR（仅客户端，`DIRECT`） | `tests/test_clash.py` 与 `dist/override.js:81-85`（5 条）佐证（未打开 YAML） | 保留 | 低；CIDR 须保持 `no-resolve` |
| `rules/direct.yaml` | 是 | Bing/Microsoft/Xbox + Adobe 全套直连（仅客户端，`DIRECT`） | `tests/test_clash.py` 与 `dist/override.js:86-138`（53 条）佐证（未打开 YAML） | 保留（可选拆出 `direct-adobe.yaml` 提升可读性，保持编译后顺序一致） | 低 |
| `templates/override.js.tpl` | 是 | `dist/override.js` 的 JS 模板 | 已完整阅读（534 行），被 `clash.py` 注入 `__CUSTOM_RULES_JSON__` | 保留（作为单/多订阅统一演进模板） | 高；须严格保持单订阅全路径回归通过 |
| `tests/override.test.js` | 是 | Node 离线测试（覆盖 `dist/override.js` 单订阅/provider/降级/幂等/无外网调用） | 已完整阅读（617 行） | 保留（作为单订阅回归铁律，并扩展多订阅与顺序求值器用例） | 低 |
| `tests/test_clash.py` | 是 | Python 单测（规则加载、遮挡、节点正则、单订阅合并与服务器策略） | 已完整阅读（749 行） | 保留（并补齐跨目标遮挡校验单测） | 低 |
| `tests/test_server_example.py` | 是 | 服务器 provider 示例与 `server-policy.yaml` 离线组合契约测试 | 已完整阅读（103 行） | 保留 | 低 |

---

### A.3 本地未跟踪材料盘点（公开脚本/文档/参考产物/缓存/工作树）

| 路径 | 是否git跟踪 | 用途 | 具体判断依据 | 建议 | 风险 |
|---|---|---|---|---|---|
| `flclash-multisub-design.md` | 否 | 本轮三方审核的参考设计输入稿（476 行） | 已完整阅读；定义三层架构、决策 D1–D7、建议 S1–S6 及待验证 V1–V9 | 保留（审核定稿后可归档至 `docs/`） | 低；正文含若干与基线及 Mihomo 实际行为不符之处，仅作输入参考 |
| `总体目标.md` | 否 | 早期单订阅学术扩展演进构想稿（873 行，提及已移除的 `webui.py` 与 Smart-Config-Kit 思路） | 已读前 800 行；时间戳 2026-11-21，早于本轮多订阅重构 | 不确定（需用户判断）——先保留，待用户确认是否归档或清理 | 低；与当前多订阅设计目标有重叠和过期项（如 `webui.py`），易误导后来者 |
| `unified.py` | 否 | 早期并行实验的统一多订阅构建/本地 HTTP 订阅服务脚本（407 行） | 已完整阅读；可 `--export` 生成 `FlClash/`、`Mihomo/` 产物，也可读本机 SQLite 生成 `local/unified.yaml` | 不确定（需用户判断）——先保留，待三方定案后决定废弃或迁出 | 中；会直连读取 `%APPDATA%/com.follow/clash/database.sqlite` 与 `profiles/*.yaml` 并生成含节点凭据的 `local/unified.yaml`，且与 `clash.py` 形成双生成器分裂 |
| `policy.yaml` | 否 | `unified.py` 的策略与业务规则清单 | `unified.py:58`、`tests/test_unified.py` 引用（未打开 YAML） | 不确定（需用户判断）——先保留 | 中；与 `rules/index.yml` 形成双规则源维护负担 |
| `templates/multi.js.tpl` | 否 | `unified.py` 渲染 `Mihomo/override.js` 所用 JS 模板（184 行） | 已完整阅读；含 `empty-fallback: REJECT`、`nodeFilter` 去前缀等有价值实现 | 不确定（需用户判断）——先保留，其安全与前缀过滤技巧可吸收进主方案 | 低 |
| `tests/multi.test.js` | 否 | 针对 `Mihomo/override.js` 的 Node 离线单测（156 行） | 已完整阅读 | 不确定（需用户判断）——先保留（随 `unified.py` 去留决策） | 低 |
| `tests/test_unified.py` | 否 | 针对 `unified.py` 的 Python 单测（168 行） | 已完整阅读 | 不确定（需用户判断）——先保留 | 低 |
| `tests/test_unified_kernel.py` | 否 | 启动本机 `mihomo.exe` + mock HTTP 服务测试 `unified.py`/`FlClash`/`Mihomo` 路由与双向故障切换（390 行） | 已完整阅读；其本地 Mock + Mihomo 控制 API 验真方法非常值得新方案测试复用 | 不确定（需用户判断）——先保留，建议将内核隔离测试范式移植到主方案测试集 | 低；运行时会复制本机 FlClash Geo 文件到临时目录，且依赖 `local/tools/mihomo.exe` |
| `docs/FlClash多订阅.md` | 否 | 早期 `unified.py` 与原生方案使用手册（71 行） | 已完整阅读 | 不确定（需用户判断）——先保留 | 低；描述的组名/策略（独立下载组、直连优先、GeoSite）与本轮新方案不一致 |
| `docs/FlClash核查与验证.md` | 否 | 2026-12-12 本机 FlClash 0.9.5 核查、备份与内核演练记录（65 行） | 已完整阅读；包含本机客户端版本、核心提交哈希与验证方法记录 | 不确定（需用户判断）——先保留（有重要历史核查价值） | 低；文档已脱敏，但记有节点数统计与本机路径 |
| `FlClash/README.md` | 否 | FlClash 原生自定义配置版说明（33 行） | 已完整阅读 | 不确定（需用户判断）——先保留 | 低 |
| `FlClash/custom.yaml` | 否 | `unified.py --export` 生成的 FlClash 原生自定义配置（14112 B） | 仅查元数据，`unified.py:276` 与 `FlClash/README.md` 佐证（未打开 YAML） | 不确定（需用户判断）——先保留 | 低（公开模板，无凭据）；与主线单/多订阅脚本为平行路线 |
| `Mihomo/README.md` | 否 | 多订阅 JS 覆写版说明（53 行） | 已完整阅读 | 不确定（需用户判断）——先保留 | 低 |
| `Mihomo/base.example.yaml` | 否 | `unified.py --export` 生成的 HTTP provider 占位基础配置（254 B） | 仅查元数据，`unified.py:277` 与 `Mihomo/README.md` 佐证（未打开 YAML） | 不确定（需用户判断）——先保留 | 低 |
| `Mihomo/override.js` | 否 | `unified.py --export` 生成的独立多订阅 JS 覆写脚本（18815 B） | 仅查元数据，`unified.py:278` 与 `Mihomo/README.md` 佐证（未打开内容） | 不确定（需用户判断）——先保留 | 中；与 `dist/override.js` 命名与定位重叠，用户易混淆或误叠加 |
| `Mihomo/topology.html` | 否 | 离线交互式网络拓扑演示页（16608 B） | 仅查元数据，`Mihomo/README.md` 与 `README.md` 佐证（未打开内容） | 不确定（需用户判断）——先保留 | 低；若主方案定稿，其内容（如 80ms 容差、独立下载组）会与新方案脱节 |
| `.pytest_cache/`、`__pycache__/`、`tests/__pycache__/` | 否（已忽略） | Python / pytest 编译与运行缓存（含历史 `webui.cpython-39.pyc`、`test_webui.cpython-39.pyc`） | 目录树元数据 | 删除（或保持忽略由本地清理） | 低；仅为本地缓存垃圾，含已删模块的陈旧 `.pyc` |
| `.worktrees/multisub/` | 否（工作树） | 本轮协作共享 worktree（分支 `feat/multisub-astra`） | `git worktree list` | 保留（任务完成后按 git worktree 流程清理） | 中；注意 `.worktrees/` 当前不在 `.gitignore` 中，主仓 `git status` 会显示 `?? .worktrees/multisub/`，切勿在主仓误 `git add .` |

---

### A.4 私有 / 敏感未跟踪目录盘点（严格遵守脱敏规则，只列路径，未读任何内容）

| 路径 | 是否git跟踪 | 用途（仅凭路径与公开文档推断） | 具体判断依据 | 建议 | 风险 |
|---|---|---|---|---|---|
| `订阅来源/GW.yaml`、`订阅来源/liuzqGW.yaml`、`订阅来源/nanoPort.yaml` | 否（工作区 `.gitignore` 新增忽略，但 `origin/main` 尚未忽略！） | 原始订阅 YAML 副本 | 目录树元数据与 `docs/FlClash核查与验证.md:9` 提及 | 不确定（需用户判断）——若仅本机留档，建议移出仓库根目录；在主仓务必确认已忽略 | **极高**：含真实订阅节点与凭据；且 `origin/main` 的 `.gitignore` 尚无 `/订阅来源/`，在未合并 `.gitignore` 的分支/工作树上极易泄露 |
| `local/secrets.yaml`、`local/subscription.txt`、`local/ai.yaml`、`local/flclash-custom.yaml`、`local/unified.yaml`、`local/previous.yaml` | 否（已忽略） | `unified.py` 本机私有绑定、本地服务访问令牌、私有规则及生成的完整节点配置 | 目录树元数据与 `unified.py`、`docs/FlClash多订阅.md` | 不确定（需用户判断）——先保留于忽略目录，绝不入库 | **极高**：含节点凭据、本机订阅 token、Profile ID 映射 |
| `local/backups/20261212-132725/`（含 `config.yaml`、`database.sqlite*`、`shared_preferences.json`、`repo-override.js`、`profiles/`、`scripts/`） | 否（已忽略） | 2026-12-12 FlClash 客户端一致性备份 | 目录树元数据与 `docs/FlClash核查与验证.md:23` | 保留（本机重要回滚备份，建议移至仓库外受保护目录） | **极高**：含真实订阅 URL、完整节点与客户端数据库 |
| `local/tools/mihomo.exe` | 否（已忽略） | 本地校验用 Mihomo v1.19.34 可执行文件（61.2 MB） | `mihomo.exe -v` 实测 | 保留（后续测试与校验需要） | 低（体积大，勿入库） |
| `local/*.log`、`local/topology-*.png`、`local/topology-preview-profile/` | 否（已忽略） | 历史测试日志、拓扑截图及 Chromium 临时用户目录（含大量浏览器 db/cache） | 目录树元数据 | 不确定（需用户判断）——日志与浏览器缓存可清理，先保留 | 中；浏览器 profile 与日志可能残留本机痕迹或报错信息 |
| `output/`（含 `FlClash-multi.zip`、`Mihomo-multi.zip`、`release-v1.1.1/`、`public-downloads-v1.1.1/`、`*.bundle.json`、`*.py` 等） | 否（已忽略） | v1.1.1 历史三方审核证据包、发布校验脚本及多订阅打包 zip | 目录树元数据与 `docs/RELEASING.md` | 不确定（需用户判断）——先保留 | 中；历史构建与打包产物，不入库 |

---

### A.5 两个参考目录（`FlClash/` 与 `Mihomo/`）的设计思路对比分析

> 依据：`FlClash/README.md`、`Mihomo/README.md`、`unified.py`、`templates/multi.js.tpl`、`README.md`、`tests/multi.test.js`、`tests/test_unified*.py`（严格未打开 `FlClash/custom.yaml`、`Mihomo/base.example.yaml`、`Mihomo/override.js`、`Mihomo/topology.html`）。

| 维度 | `FlClash/`（原生自定义配置思路） | `Mihomo/`（独立多订阅 JS 覆写思路） | 对本轮目标的借鉴与冲突 |
|---|---|---|---|
| **核心机制** | 利用 FlClash 0.9.5+ `ProfileType.custom`：在空白自定义配置内导入 `custom.yaml`，客户端按原订阅显示名（`gw`/`nano`）自动注入 `type: file` provider，无需 JS 或重复填链接 | 本地导入含 `type: http` provider 的私有 `base.yaml`（`base.example.yaml` 仅放 `.invalid` 占位和 `MATCH,REJECT`），绑定 `override.js` 动态生成全套组与规则 | `FlClash/` 省去重复保存 URL 但绑定单一客户端；`Mihomo/` 跨 FlClash 与 Clash Verge Rev，更符合通用多订阅路线 |
| **与原订阅关系** | 完全替换（仅取原订阅节点，不保留上游分组/规则） | 完全替换（清空 `proxies: []`、`rule-providers: {}`，重建全部组和规则） | **冲突**：两者都放弃了 `dist/override.js` 的单订阅叠加兼容，形成与 `clash.py` 割裂的第二套体系 |
| **节点隔离与防误伤** | 需用户在 FlClash UI 手动为每条 provider 填 `[gw] ` / `[nano] ` 前缀和主动健康检查 | 脚本自动写入 `override.additional-prefix: "[<key>] "`、`proxy: DIRECT`、`health-check: { enable: true, lazy: false, expected-status: "204" }`，且用 `nodeFilter`（`^\[[a-z0-9_-]+\].*(?:pattern)`）跳过来源前缀 | **极佳借鉴**：`Mihomo/` 的自动前缀、跳过前缀正则、`proxy: DIRECT`、主动健康检查与 `expected-status` 均直接解决了参考设计中的阻塞缺陷 |
| **空组与失败闭环** | 组上配置 `empty-fallback: REJECT` | 基础配置默认 `MATCH,REJECT`（防脚本失败静默直连）；所有组强制 `empty-fallback: REJECT`；校验 URL 合法性与去重且错误信息不回显链接 | **极佳借鉴**：`empty-fallback: REJECT` 与 `base.example.yaml` 的 `MATCH,REJECT` 是防静默直连的关键安全设计 |
| **美国与嵌套回退** | `美国优先回退` 直接 `fallback` + `use: [gw, nano]`（按节点顺序，未按源内测速） | `gw 美国测速`/`nano 美国测速`（`url-test`, `tolerance: 0`）→ `美国自动回退`（`fallback`, `interval: min(30, health.interval)`）→ `美国优先回退`（`select`, `proxies + use`） | **部分借鉴/部分冲突**：短间隔复查 `interval: 30` 缓解了 V4 切换延迟；但把 `Ai稳定选择` 改名、容差改 80ms、探针全改 `generate_204`（丢失 ChatGPT 200 探针）偏离了现有基线 |
| **下载、兜底与规则** | 保留独立 `Google`、`下载`、港/日/新地区组；兜底首选 `gw`、下载首选 `nano`；使用 `GEOSITE`/`GEOIP` | 合并 Google 到 `Ai+`；保留独立 `下载` 组且与 `兜底` 共用 `直连优先`（`fallback: [DIRECT] + use`）；使用 `GEOSITE,youtube/google/cn` 与 `GEOIP,CN` | **明确冲突**：① `直连优先` 依赖探测站，单个网站被墙不会切代理（恰是参考设计 9.4 节反对的反模式）；② 保留了用户 D2 已取消的独立下载组；③ 依赖 `GEOSITE`/`GEOIP` 与 `PROCESS-NAME`，改变了纯内联无 Geo 依赖的基线 |

---

## B. 参考设计（`flclash-multisub-design.md`）独立审核意见

### F1：未配置 `empty-fallback: REJECT`，美国组为空时会静默退回 `COMPATIBLE`（即 `DIRECT`）直连泄漏
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 7 节（出口层）、第 8 节（意图层关键性质 1）、第 10.2 节
- **问题**：设计将“对地区敏感的服务失败时明确失败，不悄悄降级/不改走直连”列为核心原则，但所有依赖 `use + filter` 的美国组（`美国·gw`、`美国·nano`、`Ai稳定选择`、`Ai测速备用`）以及 `大流量-*` 均未声明 `empty-fallback: "REJECT"`。在 Mihomo 中，任何策略组在过滤后节点数为 0（如某来源无美国节点、节点改名未命中白名单、或 HTTP provider 首次拉取尚未完成/失败）时，默认回退为内置 `COMPATIBLE` 代理，而 `COMPATIBLE` 的底层实现就是 **`DIRECT`**。更严重的是，在 `美国自动回退`（`fallback: [美国·gw, 美国·nano]`）中，若 `美国·gw` 过滤为空变成 `COMPATIBLE`，其初始状态为存活且可直连探测或触发直连，会直接破坏向 `美国·nano` 的故障切换并在全无美国节点时将 AI/Google 流量悄悄直连泄漏本地 IP。
- **证据**：`MetaCubeX/mihomo v1.19.34` 官方源码：
  - `adapter/outboundgroup/parser.go:75-78`：未设置 `empty-fallback` 时默认赋值 `groupOption.EmptyFallback = "COMPATIBLE"`；
  - `adapter/outboundgroup/groupbase.go:202-204`：`if len(proxies) == 0 { return []C.Proxy{gb.EmptyFallback()} }`；
  - `adapter/outbound/direct.go:93-102`：`NewCompatible()` 直接返回 `&Direct{...}`（与 `DIRECT` 共享 `Direct.DialContext`）。
- **建议**：在多来源模式下，为所有含 `use` 的出口组、测速组及 `Ai稳定选择`、`美国自动回退`、`大流量自动` 显式写入 `"empty-fallback": "REJECT"`，并在 `validateResult` 中强校验该字段。

### F2：多来源 `provider` 模式下假设脚本能预知某来源“有无美国节点”，设计与运行时现实自相矛盾
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 6.2 节、第 7 节（规则第 1–2 条）、第 12.1 节（夹具 F5/F6/F7）
- **问题**：第 6.2 节明确指出“脚本运行时 `config.proxies` 可能为空，多来源模式只能走 `use + filter`”，但第 7 节紧接着要求“某来源没有任何美国节点 → 不生成其 `美国·<id>`；所有来源都没有美国节点 → 进入现有 `no-nodes` 降级路径”，第 12.1 节更是设计了 F5（gw 无美国节点 → `美国自动回退` 仅含 nano）、F6（两家无美国节点 → `no-nodes`）、F7（nano 仅含非美国节点 → `美国·nano` 不生成）。在纯 `proxy-providers`（`type: http`）输入下，JS 运行于静态配置转换阶段，根本拿不到远端订阅里的节点列表，不可能在 `main(config)` 内静态判断哪个 provider 含有美国节点。
- **证据**：
  - `chen08209/FlClash` `lib/providers/actions/setup.dart:600-613` 与 `lib/common/javascript.dart:15-31`：`handleEvaluate(scriptContent, rawConfig)` 仅接收静态本地 YAML 转成的 JSON，此时内核尚未下载任何 `proxy-providers`；
  - `templates/override.js.tpl:277-297`：现行基线中 `providers.length > 0` 时直接进入 `provider` 模式，只有“既无内联美国节点又无任何 `proxy-providers`”才会进入 `no-nodes`。
- **建议**：明确区分**静态构建阶段**与**内核运行阶段**的失败语义：① 静态 `main(config)` 仅能基于 `proxy-providers` 存在性生成全部 `美国·<id>` 与 `大流量-<id>` 组，不可承诺在 provider 模式下动态省略单源美国组或触发 `no-nodes`；② “单源无美国节点自动跳过 / 双源全无美国节点拒绝连接”由运行时的 `empty-fallback: "REJECT"` + `美国自动回退` 健康检查闭环实现；③ F5/F6/F7 必须改为 **Mihomo 运行时集成测试**（注入 mock provider 节点验证空池返回 `REJECT` 并触发切换），而非误归为离线静态 JS 单测。

### F3：`base.example.yaml` 采用 fail-open 占位（`MATCH,漏网之鱼` → `DIRECT`），与“脚本异常返回原配置”叠加导致静默裸奔
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 2.1 节、第 6.2 节
- **问题**：现行 `dist/override.js` 的错误处理策略是 `catch` 后返回 `original`（原配置）。在单订阅叠加模式下这是合理的（退回机场原分流）。但在多来源 `base.example.yaml`（第 6.2 节）中，占位规则是 `MATCH,漏网之鱼` 且 `漏网之鱼` 唯一成员为 `DIRECT`。一旦用户改坏配置、脚本版本异常或校验失败返回原配置，客户端会静默启用这份占位配置，将全部流量（包括 AI、Google、Scholar）全部 `DIRECT` 直连，既不报错也不拦截，用户完全无法察觉。
- **证据**：`templates/override.js.tpl:504-534`（`catch` 后 `return original`）；`flclash-multisub-design.md:182-186`（`proxies: [DIRECT]` + `MATCH,漏网之鱼`）；对照 `Mihomo/README.md:16` 与 `unified.py:268` 采用 `rules: ["MATCH,REJECT"]` 作为失败保险丝。
- **建议**：多来源 `base.example.yaml` 必须采用 **fail-closed 占位**：不放 `DIRECT` 兜底，仅放 `rules: ["MATCH,REJECT"]`（或配合极简占位且默认 `REJECT`），并在文档中明确“预览若只看到 `MATCH,REJECT` 说明脚本未生效，切勿启用”。单订阅叠加模式仍保持返回原始完整订阅配置不变。

### F4：Mihomo V2 前缀交互存在三重正则缺陷（`[us] ` 污染白名单、无空格前缀破坏 `exclude-filter`、`exclude-filter` 误删静态子组）
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 6.1 节、第 6.2 节、第 7 节、附录 B（V2）
- **问题**：设计未验证 `override.additional-prefix` 与 group `filter`/`exclude-filter` 的执行顺序，直接复用原 `AI_INCLUDE_SOURCE` 与 `AI_EXCLUDE_SOURCE`，导致三类隐患：
  1. **来源代号污染美国白名单**：`AI_INCLUDE_SOURCE` 含 `(?:^|[^a-z])(?:us|usa)(?:[^a-z]|$)`。若未来第三家订阅代号为 `us` / `usa` / `america`（前缀 `[us] `），由于 `[` 和 `]` 均属于 `[^a-z]`，该来源下**所有香港/日本/公告节点都会命中美国白名单**！
  2. **无尾空格前缀破坏公告过滤左边界**：`AI_EXCLUDE_SOURCE` 左边界为 `(?:^|[\s|_\-【】()（）])`，不含 ASCII 方括号 `]`。若用户手改 `additional-prefix: "[gw]"`（漏掉末尾空格），则 `[gw]Expire: 2027`、`[gw]官网 xxx` 将全部逃逸公告过滤。
  3. **`exclude-filter` 会过滤 `proxies` 中的静态子组名**：在混合 `proxies` 与 `use` 的 `select` 组（如 `Ai稳定选择`）中，Mihomo 的 `filter` 会跳过 `proxies`（`CompatibleProvider`），但 **`exclude-filter` 不会跳过**！若某来源代号含 `reset`/`sync`/`traffic` 等词且组名采用 `-` 分隔（如 `大流量-reset`），父组挂 `exclude-filter` 会把该子组静默剔除。
- **证据**：`MetaCubeX/mihomo v1.19.34` 官方源码：
  - `adapter/provider/provider.go:425-450` 与 `adapter/provider/override.go:79-81`：provider 级过滤在前，随后 `override.Apply` 直接改写 `mapping["name"]`，因此进入 group 的 `p.Name()` **一定是带前缀的名称**；
  - `adapter/outboundgroup/groupbase.go:133-137`：`filter` 对 `pd.VehicleType() == P.Compatible` 放行；
  - `adapter/outboundgroup/groupbase.go:175-186`：`excludeFilterRegs` 遍历合并后的完整 `proxies` 切片，**未跳过 `CompatibleProvider`**。
- **建议**：① 禁止来源 id 使用保留词或地区/信息词，并在脚本中强制规范 `override.additional-prefix = "[" + id + "] "`（保证尾部有空格）；② 多来源组级白名单正则须先跳过来源前缀（如 `(?i)^\[[a-z0-9_-]+\]\s+.*(?:...)`），同时把 `]` 加入 `AI_EXCLUDE_SOURCE` 左边界字符集；③ 建议将 `exclude-filter` 尽量下沉到各 `proxy-provider` 自身（provider 级 `exclude-filter` 在加前缀之前执行，且不会触碰 group 的 `proxies` 静态子组），group 级仅保留必要兜底。

### F5：`fallback` 嵌套 `url-test`（V4）缺失探针参数对齐、默认 `expected-status: *` 及 300s 切换黑洞
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 6.2 节、第 7 节、附录 B（V4）
- **问题**：设计定义了两处两层嵌套：`美国自动回退 (fallback)` → `[美国·gw (url-test), 美国·nano (url-test)]`，以及 `大流量自动 (fallback)` → `[大流量-nano (url-test), 大流量-gw (url-test)]`，但在第 7 节与第 6.2 节遗漏了四个关键 Mihomo 机制：
  1. **外层 `fallback` 未显式指定 `url`、`expected-status`、`interval`、`lazy`**：Mihomo 中 `fallback` 对 `proxies` 子组会新建独立的 `CompatibleProvider` 定时探测，缺省 `url = gstatic.com/generate_204`、`interval = 300`、`lazy = true`、`expected-status = *`。当内层 `美国·gw` 用 `chatgpt.com/cdn-cgi/trace (200)` 而外层默认用 `generate_204 (*)` 时，即使 gw 所有美国节点对 ChatGPT 返回 403/503，内层 `url-test` 退回首节点后，外层探 `generate_204` 仍判活，**故障切换彻底失效**。
  2. **未设置 `expected-status` 导致 HTTP 503/403 被判存活**：`base.example.yaml` 的 provider `health-check` 以及 `大流量-*` 均未声明 `expected-status: "204"`。在 Mihomo 中，缺省 `expected-status` 等于 `*`，只要收到任何 HTTP 响应码（包括 `403`、`502`、`503`），都判为 `alive = true`。
  3. **默认 `lazy: true` + 300s 独立周期造成切换黑洞**：外层 `fallback` 与 provider 各自维护独立定时器；当 `美国·gw` 全挂时，外层 `fallback` 仅查询 `Proxy(美国·gw).AliveForTestUrl(f.testUrl)`，在下次 300s 定时探测或连续达到 `max-failed-times`（默认 5 次）前不会切到 `美国·nano`。
  4. **provider 未设 `lazy: false`**：若 `base.yaml` 中 provider 缺省 `lazy: true`（Mihomo 默认值），备用源 `nano` 平时无流量时可能长期不探测，切过去时节点延迟数据陈旧。
- **证据**：`MetaCubeX/mihomo v1.19.34` 官方源码：
  - `adapter/outboundgroup/parser.go:52-54,124-169`：`Lazy: true`、`status = "*"`、为 `proxies` 构建 `CompatibleProvider` 并用 `groupOption.Interval`（默认 300s）建 `HealthCheck`；
  - `adapter/outboundgroup/fallback.go:108-127`：`findAliveProxy` 直接读 `proxy.AliveForTestUrl(f.testUrl)`，全失败时仍返回 `proxies[0]`；
  - `adapter/adapter.go:167-269`：`Proxy.URLTest` 通过 `p.DialContext` 发送 HTTP `HEAD`，且 `satisfied = resp != nil && (expectedStatus == nil || expectedStatus.Check(statusCode))`；
  - `adapter/outboundgroup/urltest.go:110-147`：`fastSingle` 缓存 10s，全不可用时返回 `proxies[0]`；
  - `adapter/provider/parser.go:50-54`：provider `health-check` 默认 `Lazy: true`。
- **建议**：① `美国自动回退` 必须显式配置与内层一致的 `url: AI_PROBE_URL`、`expected-status: "200"`（或 `"200/204"` 按探针而定）、`lazy: false`、`timeout: 8000`、`max-failed-times: 2`，并将外层 `interval` 缩短至 `30` 秒（外层只探测 2 个子组代表节点，开销极小）；② 所有 `generate_204` 健康检查（含脚本对 `proxy-providers` 补全的 `health-check`）必须强制设置 `lazy: false`、`timeout: 5000`、`expected-status: "204"`；③ 对 `大流量` 如启用 `大流量自动`，同理对齐 `url: HEAVY_PROBE_URL`、`expected-status: "204"`、`interval: 30`、`lazy: false`。

### F6：YouTube 显式域名清单（V9）缺失 4 个被 Google 通配遮挡的子域，且 `dl.google.com`/顺序规则在单订阅与无 `漏网之鱼` 场景下存在穿透漏洞
- **严重度**：阻塞
- **位置**：`flclash-multisub-design.md` 第 9.1 节（序 4/5/6）、第 9.2 节、第 9.5 节、第 12.2 节、附录 B（V9）
- **问题**：
  1. **YouTube 清单遗漏关键域名（V9）**：对比 `v2fly/domain-list-community/data/youtube`（MetaCubeX `geosite:youtube` 上游源），设计 9.2 节仅列出 9 个域名，遗漏了 **4 个明确会被第 8 序 Google 通配（`google.com` / `googleapis.com`）遮挡的 YouTube 子域**：`youtube.googleapis.com`、`youtubeembeddedplayer.googleapis.com`、`youtube-ui.l.google.com`、`wide-youtube.l.google.com`，以及独立域名 `yt.be`、`youtubegaming.com`、`youtube.tv`、`withyoutube.com`、`youtubeeducation.com`、`youtubemobilesupport.com`、`youtubefanfest.com`、`youtubego.com` 等。前 4 个一旦漏列，视频播放接口与嵌入播放器流量会落入 `Ai+` 消耗稀缺 gw 额度。
  2. **单来源下 `大流量` 回落到 `Ai+` 会导致 YouTube 被强行塞进 `Ai+`**：第 9.5 节规定“单来源无法创建 `大流量` 时，指向 `大流量` 的规则回落到 `Ai+`”。但 9.1 节第 5 序将 YouTube 指向 `大流量`！按 9.5 节逻辑，单订阅用户升级后会把全部 YouTube 流量强行导进 `Ai+`（美国稀缺池），**直接违背 v1.1.1 单订阅基线**（`README.md:214,336` 明确声明单订阅不接管 YouTube，交由订阅上游规则处理）！
  3. **`dl.google.com` 指向 `漏网之鱼` 在缺失 `漏网之鱼` 时穿透到 `Ai+`**：若单订阅机场把兜底组改名为 `兜底` 或 `Final`，按现有跳过机制 `DOMAIN,dl.google.com,漏网之鱼` 会被跳过，接着被后面的 `DOMAIN-SUFFIX,google.com,Ai+` 命中，反而走美国池；同时 9.2 节未区分 `DOMAIN` 与 `DOMAIN-SUFFIX`（例如 `yt3.ggpht.com`、`yt3.googleusercontent.com`、`youtubei.googleapis.com` 应明确匹配类型）。
  4. **单订阅规则顺序被破坏**：9.1 节把 Tailscale 与 Adobe/Microsoft 提前到序 2/3（现用基线在 `Academic` 之后的序 7/8），且把“局域网 CIDR”塞进公共规则，破坏了“单订阅回归基线顺序一致”的承诺。
- **证据**：
  - `v2fly/domain-list-community` `data/youtube`（SHA `77cb29fb260f4b1810759de8df0f4ceb9b83b100`）；
  - `dist/override.js:7-139`（现行 131 条规则顺序：`Reject -> Priority -> Scholar -> AI -> Dev -> Academic -> Tailscale -> Direct`）；
  - `README.md:214,336`（“YouTube 不受影响”、“没有用后缀规则把整个 YouTube 导向 `Ai+`”）。
- **建议**：① 补全 YouTube 显式清单，确保上述 4 个 Google 子域（使用 `DOMAIN-SUFFIX` 或 `DOMAIN`）及 `yt.be` 等全部排在 `google.com`/`googleapis.com` 之前；② 规则元数据必须区分 `single` 与 `multi` 模式：YouTube 规则与 `dl.google.com` 仅在多来源模式生效（或单来源下显式跳过而非回落到 `Ai+`），单来源下 `dev.yaml` 仍指向 `Ai+`，保持单订阅规则列表与 v1.1.1 逐条一致；③ 在多来源下，明确 `dl.google.com` 的目标（`DIRECT` vs `漏网之鱼` vs `大流量`——若目标为 `漏网之鱼` 必须保证 `漏网之鱼` 必建，否则明确用 `DIRECT` 防止穿透进 `Ai+`）。

### F7：规则拆分（S5）与 `clash.py` 生成器改动完全遗漏 `dist/server-policy.yaml` 与跨目标遮挡校验
- **严重度**：重要
- **位置**：`flclash-multisub-design.md` 第 2 节、第 10.4 节、第 11.1 节
- **问题**：
  1. **遗漏服务器一等产物**：仓库当前通过 `rules/index.yml` 的 `artifacts: [client]` / `server-target: Dev+` / `route-constraints` 同时编译 `dist/override.js` 和 `dist/server-policy.yaml`。参考设计第 10.4、11.1 节改为“去掉/无视 `index.yml`，按 `00-*.yaml`~`70-*.yaml` 文件名数字前缀扫描”，完全未提及 `dist/server-policy.yaml`、`Dev+` 和 `tests/test_server_example.py`。照此实施会直接破坏服务器部署链路。
  2. **缺少跨目标遮挡检测**：现有 `clash.py:279-291` 的遮挡检测仅在 `earlier_targets[artifact] == targets[artifact]` 时触发（只查同目标冗余），**不会拦截跨目标遮挡**（例如 `DOMAIN-SUFFIX,google.com,Ai+` 被误放到了 `DOMAIN,dl.google.com,漏网之鱼` 或 `DOMAIN-SUFFIX,youtubei.googleapis.com,大流量` 前面，`clash.py` 不会报错！）。
  3. **JSON 内联与分段注释冲突**：10.4 节要求把分段注释写进 `dist/override.js` 的规则数组，但 `clash.py:866` 当前用 `json.dumps` 生成纯 JSON 数组，需明确改为受控的 JS 数组字面量渲染器并保留转义安全。
- **证据**：`clash.py:189-356,875-953`；`tests/test_clash.py:123-131,207-258,684-746`；`tests/test_server_example.py:1-103`。
- **建议**：**保留 `rules/index.yml` 作为唯一规则索引与多产物元数据中心**，通过新增可选字段（如 `multi-target`、`modes: [single, multi]`）同时驱动 `client-single`、`client-multi` 和 `server` 三种视图；在 `clash.py` 中升级遮挡检测，同时检测**同目标冗余**与**跨目标死规则遮挡**（参考 `unified.py:143-152` 的思路），并在 `route-constraints` 中固化 `dl.google.com` / YouTube / Scholar / Copilot 的先后顺序约束。

### F8：`validateResult` 校验设计不完备，且多来源触发条件硬编码 `gw`/`nano` 限制扩展性
- **严重度**：重要
- **位置**：`flclash-multisub-design.md` 第 6.1 节、第 10.1 节、第 10.2 节
- **问题**：
  1. **多来源触发条件耦合过紧**：10.1 节用“`SOURCES` 中 ≥ 2 个来源在 `proxy-providers` 中命中”判断多来源，且 `SOURCES` 硬编码 `gw`、`nano`。一方面，若用户更换机场并改用新 provider 代号（如 `airportA`、`airportB`），不改公开脚本就无法触发多来源；另一方面，若某单订阅机场恰好自带 2 个 `proxy-providers` 且其中一个恰巧不匹配，行为边界容易混淆（且单订阅带多个 `proxy-providers` 时的叠加模式不应被误判成多来源覆盖模式）。
  2. **`validateResult` 遗漏关键安全不变量**：10.2 节未校验：① 美国相关组必须有 `empty-fallback === "REJECT"`；② `Ai+` 传递闭包内不得出现 `DIRECT`、`COMPATIBLE`、无白名单 filter 的组或 `大流量*`；③ 所有 `proxy-groups` 的 `proxies` 成员与 `use` provider 引用必须无悬空（现有 `templates/override.js.tpl` 的 `validateResult` 只查了规则目标，没查 `group.proxies` 悬空引用！）；④ 现有 `validateResult` 对 `Google` 组只用 `.find()` 校验首个命中，若配置中有多个大小写变体组会漏检。
- **证据**：`templates/override.js.tpl:415-502`（未校验 `group.proxies`/`group.use` 引用完整性、`Google` 仅 `.find()` 单查）。
- **建议**：① 明确多来源激活信号：优先识别声明式 `SOURCES` 命中 ≥ 2 个（或支持配置中非默认来源自动纳入备用序列，同时要求基座显式声明多来源特征/不与单订阅上游混淆）；② 在 `validateResult` 中补齐完整图谱校验：所有组名唯一、无悬空 `proxies`/`use`/规则目标、美国组传递闭包严格满足“白名单 filter + 公告 exclude-filter + `empty-fallback: REJECT` + 不含 `DIRECT`”、嵌套 `fallback` 与子组探针参数一致、无环路。

### F9：单订阅兼容性违背“默认保持现用规则顺序/组名/成员”，且多来源缺少国内/局域网基线规则导致切代理时全网绕行
- **严重度**：重要
- **位置**：`flclash-multisub-design.md` 第 4.2 节（S1、S4）、第 9.1 节（序 11）、第 10.3 节
- **问题**：
  1. **与默认基线约束冲突**：本轮明确要求“默认保持现用单订阅规则顺序、组名、成员、AI 仅美国、无运行时规则下载”。参考设计默认采用 S1（取消 `学术搜索`）和 S4（迁移 8 条 dev 规则到 `大流量`），直接改动了单订阅用户已习惯的组名与路由。
  2. **多来源模式无局域网/直连保护**：第 9.1 节序 11 提到多来源需“基线规则（局域网 CIDR 等）+ `MATCH,漏网之鱼`”，但第 11.1 节的 `rules/` 清单与第 6.2 节的 `base.example.yaml` 均未具体落实 `127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`::1/128`、`fc00::/7`、`fe80::/10`、`localhost`、`*.local` 等私网规则。一旦用户临时把 `漏网之鱼` 从 `DIRECT` 切到 `大流量` 或 `Ai+`，本地服务（如 Zotero Connector `127.0.0.1:23119`、NAS、校园内网）会全部被打进代理导致断连。
- **证据**：`flclash-multisub-design.md:107-117,250,316-334`；`README.md:326`（Zotero Connector 本地回环要求直连）。
- **建议**：① 单订阅默认完整保留 `学术搜索` 与原有 8 个 rule-set 顺序及目标（S1、S4 仅作多来源或待用户确认的可选演进）；② 多来源模式内联最小私网直连 CIDR/本地域名规则（含 `no-resolve`），确保切换 `漏网之鱼` 到代理时绝不劫持本机与内网流量。

### F10：安全与凭据防线存在 4 处缺口（缺少 `proxy: DIRECT`、缺占位符与 URL 校验、缺根目录 `.gitignore` 保护、缺日志脱敏）
- **严重度**：重要
- **位置**：`flclash-multisub-design.md` 第 6.2 节、第 11.1 节、第 12.4 节
- **问题**：
  1. **`base.example.yaml` 缺失 `proxy: DIRECT`**：Mihomo 拉取 `type: http` provider 时若未指定 `proxy: DIRECT`，在规则模式/TUN 下可能尝试走自身代理组导致冷启动死锁，或把含认证 token 的订阅 URL 经由第三方机场节点转发，造成订阅凭据向另一家机场泄露！
  2. **未校验订阅 URL 合法性与重复性**：参考设计未在脚本中拦截未替换的占位符（如 `<GW订阅地址>`、`.invalid`）、明文 `http://` 链接或两家填成同一条链接（含 `#fragment` 伪装）。
  3. **`.gitignore` 路径不匹配**：设计 11.1 节将 `base.example.yaml` 放仓库根目录并要求复制为根目录 `base.yaml`，但现有 `.gitignore`（含工作区未提交版本）只忽略 `/Mihomo/base.yaml`，**并未忽略根目录 `/base.yaml`**！此外 `.worktrees/` 也未在 `.gitignore` 中。
  4. **未约束异常信息脱敏**：脚本报错时若将 `provider` 对象或 URL 拼入 `Error` / `console.error`，FlClash/Verge 日志会落盘真实订阅凭据。
- **证据**：`flclash-multisub-design.md:164-187,331-333`；`.gitignore:1-14`；对比 `templates/multi.js.tpl:113-131` 的 URL 校验与 `proxy: "DIRECT"` 实践。
- **建议**：① 多来源 `base.example.yaml` 使用 RFC 2606 `.invalid` 占位并显式带 `proxy: DIRECT`，且脚本自动兜底注入 `proxy: "DIRECT"`；② 脚本对多来源 `http` provider 执行严格校验（HTTPS、非 `.invalid`、去 `#fragment` 后互异），报错信息严禁包含提交的 URL；③ 在 `.gitignore` 中补充 `/base.yaml`、`/*.local.yaml`、`/secrets.*`、`/.worktrees/`，并将轻量秘密扫描脚本接入 CI。

### F11：`mihomo -t` 运行时验证假设有误（V6），且 `AI_PROBE_URL` 使用 HTTP `HEAD` 存在单点风控风险（V8）
- **严重度**：重要
- **位置**：`flclash-multisub-design.md` 第 7 节、第 12.3 节、第 14 节（R5）、附录 B（V6、V8）
- **问题**：
  1. **高估 `mihomo -t` 的验证范围（V6）**：12.3 节计划用 `type: file` 夹具跑 `mihomo -t` 验收，实际上 `mihomo -t` 在 `main.go:177-191` 仅调用 `config.Parse()`，**不会调用 `provider.Initial()`**，因此既不会联网下载 `http` provider，也**根本不会打开或解析 `type: file` provider 里的节点**！用 `mihomo -t` 只能校验 YAML 语法、组 DAG、正则编译和规则目标存在性，无法测出节点过滤、前缀、空组回退或故障切换 Bug。
  2. **探针协议与单点风险（V8）**：Mihomo `Proxy.URLTest` 发送的是 **HTTP `HEAD`** 请求（`adapter/adapter.go:205`），而非浏览器常用的 `GET`。`https://chatgpt.com/cdn-cgi/trace` 为 Cloudflare 端点，多来源下两家所有美国节点每 300s 持续探测（外加外层 `fallback` 每 30s 探测），若 Cloudflare 对 `HEAD` 或高频请求返回 `403`/`429`，会导致 `gw` 与 `nano` 同时被判死。
- **证据**：`MetaCubeX/mihomo v1.19.34` `main.go:177-191`、`adapter/provider/parser.go:79-99`、`adapter/adapter.go:205`。
- **建议**：① 离线语法校验继续使用 `mihomo -t`（明确可离线验证含 `http` provider 的配置，前提是不含需下载的 `GEOSITE`/`GEOIP`），而动态过滤与双向故障切换验收必须采用 `tests/test_unified_kernel.py` 的隔离本地进程 + Mock HTTP 出口测试范式；② 保留 `AI_PROBE_URL_BACKUP`（`generate_204`）并在真实客户端验收清单中把 `HEAD https://chatgpt.com/cdn-cgi/trace` 返回 200 作为上线前必测项。

### F12：`HEAVY_GW_FALLBACK` 默认开启（S3）与省流核心取舍存在冲突，且 `FlClash` 下 `base.yaml` 加载方式与 `select` 混用 `proxies + use` 需补充落地约束
- **严重度**：建议
- **位置**：`flclash-multisub-design.md` 第 4.2 节（S3）、第 8 节、第 11.3 节（V1）、第 14 节（Q3/Q4/R3/R6）、附录 B（V3/V5）
- **问题**：
  1. **`HEAVY_GW_FALLBACK = true` 易偷跑稀缺流量**：第 1 节明确“gw 流量稀缺、nano 承担 YouTube 和大流量”，但 S3 默认允许 `大流量` 自动回退到 `gw`。若 `nano` 短暂探针波动，YouTube 4K 或 HuggingFace 大文件下载会无声切到 `gw` 消耗稀缺配额。
  2. **FlClash URL 导入脚本无自动更新（V1）**：源码证实 FlClash 支持 URL 导入和手动点“同步”，但无定时自动更新，分发文档不应承诺“自动更新”。
  3. **FlClash 对 `file` provider 路径的限制（V3）**：`FlClash/lib/common/task.dart:181-206` 的 `confineProviders` 会重写普通 Profile 中非 `inline` provider 的 `path`，因此 `base.yaml` 在 FlClash 脚本模式下必须使用 `type: http`，不能使用本地相对路径 `type: file`。
  4. **未处理旧选择记忆漂移与容差统一**：单订阅升级多订阅后，节点获得 `[gw] ` 前缀，原 `Ai稳定选择` 中固定的无前缀节点名会失效；另外参考设计 `Ai测速备用` 容差为 50ms，而仓库未跟踪的 `Mihomo/` 与拓扑图为 80ms，需统一口径。
- **证据**：`chen08209/FlClash` `lib/views/config/scripts.dart:98-113,296-316`、`lib/common/task.dart:181-206`；`flclash-multisub-design.md:113,432,444`。
- **建议**：① 将 `HEAVY_GW_FALLBACK` 默认值设为 `false`（`大流量` 默认走 `大流量-nano`，保留 `大流量-gw` 和 `DIRECT` 作为一键手动切换项；如需自动回退可由用户在常量开关显式启用）；② 文档准确说明 FlClash 脚本支持“URL 导入 + 手动同步”，且 `base.yaml` 必须使用 `type: http`；③ 统一美国测速容差为基线 `50ms`。

---

## C. 可执行设计草案（agy neon 方案）

### C.1 核心原则与关键取舍

1. **铁律 1 — 单订阅零回归**：对单订阅（`inline` 或单 `proxy-provider`）输入，`dist/override.js` 保持 v1.1.1 的**规则顺序、组名（`Ai+`、`Ai稳定选择`、`Ai测速备用`、`学术搜索`、`学术访问`、`漏网之鱼`、`Google`）、成员列表、50ms 容差、仅美国白名单、无运行时规则下载** 100% 不变。不强推 S1（取消 `学术搜索`）和 S4（改单订阅开发规则目标），避免单订阅下把 YouTube 误回落到 `Ai+`。
2. **铁律 2 — 服务器产物不断裂**：保留 `rules/index.yml` 作为唯一规则索引，继续由 `clash.py` 一键编译 `dist/override.js`（单/多双模式）与 `dist/server-policy.yaml`（服务器 7 组 + `Dev+`），彻底消除 `clash.py` 与 `unified.py` 双轨分裂。
3. **铁律 3 — 失败闭环（Fail-Closed）与 AI 严守美国**：
   - 多来源基座 `examples/multisub-base.example.yaml` 仅含 `MATCH,REJECT`（防脚本异常静默直连）；
   - 多来源所有含 `use` 的组、自动测速/回退组及 `Ai稳定选择` 全部强制 `"empty-fallback": "REJECT"`；
   - 多来源 `filter` 使用跳过前缀正则 `^\[[a-z0-9_-]+\]\s+` + 强化边界 `AI_EXCLUDE_SOURCE`，且同步下沉 `exclude-filter` 到 provider 层；
   - `Ai+` 与 `学术搜索` 传递闭包内绝不出现 `DIRECT`、`COMPATIBLE` 或非美国节点。
4. **铁律 4 — 修复 V4 嵌套回退黑洞**：外层 `fallback`（`美国自动回退`、`大流量自动`）强制与内层 `url-test` 对齐 `url`、`expected-status`、`lazy: false`，并将外层 `interval` 设为 `30` 秒；所有 `proxy-providers` 强制补齐 `proxy: "DIRECT"` 与主动 `health-check`（`enable: true, lazy: false, timeout: 5000, expected-status: "204"`）。
5. **铁律 5 — 保护稀缺额度（与参考设计 S3 偏离说明）**：默认 `HEAVY_GW_FALLBACK = false`——`大流量` 自动走 `大流量-nano`，手动列表保留 `大流量-gw` 与 `DIRECT`，避免 nano 短暂探针抖动把 4K 视频或大模型下载静默灌入稀缺 `gw`（用户若确认接受 R3，可一键将常量改为 `true` 开启 `大流量自动` 回退）。

---

### C.2 模式识别与接入方式

#### 1. 双模式判定（同一份无凭据 `dist/override.js`）
- **多来源模式（`mode: "multi-provider"`）触发条件**：
  - `config["proxy-providers"]` 存在且命中 `SOURCES`（默认 `["gw", "nano"]`）中 **≥ 2 个来源**（大小写不敏感匹配键名，统一规范化，并按 `SOURCES` 声明顺序排好主备，未在 `SOURCES` 中列出的额外合法 `http` provider 自动追加到末尾，实现“在 `base.yaml` 加一行即可接入第三家”）。
  - 严格安全校验：每个参与多来源的 provider 必须为 `type: "http"`、合法 `https://` URL、非 `.invalid` / `<...>` 占位符、去 `#fragment` 后互不重复；校验失败直接抛错（错误消息绝不回显 URL），使基座停留在 `MATCH,REJECT` 安全状态。
  - 保留基座的 `dns`、`tun`、`sniffer`、`mixed-port` 等网络设置；清空基座残留内联 `proxies`/`rule-providers`；重写 `proxy-groups` 与 `rules`。
- **单来源回归模式（`mode: "inline" | "provider" | "no-nodes" | "degraded"`）触发条件**：
  - 不满足多来源触发条件（如原单订阅 YAML，含 `proxies` 或单个 `proxy-provider`）。
  - 执行与 v1.1.1 完全一致的叠加逻辑（保留上游组、规则、`Google` 改写、Apple/AppleDev 路径修复），仅启用标记为 `single` 的规则集合。

#### 2. 接入文件（仓库入库示例 vs 本机私有副本）
- 入库：`examples/multisub-base.example.yaml`（无凭据，URL 为 `https://gw.example.invalid/REPLACE_WITH_PRIVATE_SUBSCRIPTION` 与 `https://nano.example.invalid/REPLACE_WITH_PRIVATE_SUBSCRIPTION`，带 `proxy: DIRECT`、`interval: 86400`，规则仅 `["MATCH,REJECT"]`）。
- 本机私有：用户在仓库外（或 `.gitignore` 忽略路径如 `local/base.yaml`）复制填入真实链接，以**本地文件配置**导入 FlClash / Clash Verge Rev，并仅对该配置绑定 `dist/override.js`。
- **与 `FlClash/` 原生版的取舍**：本方案同时兼容 FlClash 与 Clash Verge Rev、支持自动扩展第三家来源且不依赖客户端手动填健康检查，作为**主推方案**；`FlClash/` 原生自定义配置依赖 FlClash 0.9.5+ 手工配置提供者且不能跨客户端，待用户审阅后决定是否归档或保留为独立参考。

---

### C.3 多来源策略组拓扑（用户可见业务组 5 个，全部保留熟悉组名）

#### 来源层（脚本自动补全每个 `proxy-providers.<id>`）
- `proxy: "DIRECT"`（未显式指定时强制补全）
- `override: { ...origOverride, "additional-prefix": "[<id>] " }`
- `exclude-filter: coreFilter(AI_EXCLUDE_SOURCE)`（provider 级先滤公告，避免污染下游及静态子组）
- `health-check: { enable: true, url: HEAVY_PROBE_URL, interval: 300, timeout: 5000, lazy: false, "expected-status": "204" }`

#### 出口层（脚本自动生成，均带 `"empty-fallback": "REJECT"`）

| 组名 | 类型 | 关键字段 | 说明 |
|---|---|---|---|
| `美国·<id>`（如 `美国·gw`、`美国·nano`） | `url-test` | `use: [<id>]`、`filter: prefixedUsFilter`、`exclude-filter: excludeFilter`、`url: AI_PROBE_URL`、`interval: 300`、`tolerance: 50`、`timeout: 8000`、`lazy: false`、`max-failed-times: 2`、`expected-status: "200"`、`empty-fallback: "REJECT"` | 每源独立筛选并测速美国节点 |
| `美国自动回退` | `fallback` | `proxies: ["美国·gw", "美国·nano", ...]`、`url: AI_PROBE_URL`、`interval: 30`、`timeout: 8000`、`lazy: false`、`max-failed-times: 2`、`expected-status: "200"`、`empty-fallback: "REJECT"` | **与内层同探针同状态码 + 30s 复查**；`gw` 优先，全挂或空池(`REJECT`)时自动切 `nano` |
| `大流量-<id>`（如 `大流量-nano`、`大流量-gw`） | `url-test` | `use: [<id>]`、无地区 `filter`、`exclude-filter: excludeFilter`、`url: HEAVY_PROBE_URL`、`interval: 300`、`tolerance: 50`、`timeout: 5000`、`lazy: false`、`expected-status: "204"`、`empty-fallback: "REJECT"` | 不限地区全节点测速 |
| `大流量自动`（仅当 `HEAVY_GW_FALLBACK === true` 时生成） | `fallback` | `proxies: ["大流量-nano", "大流量-gw", ...]`、`url: HEAVY_PROBE_URL`、`interval: 30`、`timeout: 5000`、`lazy: false`、`expected-status: "204"`、`empty-fallback: "REJECT"` | 可选开关；默认关闭以防静默消耗 `gw` 稀缺流量 |

#### 意图层（用户日常交互面，仅 5 个业务组 + 2 个 AI 子入口）

| 组名 | 类型 | 成员（默认首位） | 约束与说明 |
|---|---|---|---|
| `Ai稳定选择` | `select` | `proxies: ["美国自动回退", "美国·gw", "美国·nano", ...]` + `use: ["gw", "nano", ...]` + `filter: prefixedUsFilter` + `exclude-filter: excludeFilter` + `empty-fallback: "REJECT"` | 保留原组名；默认自动回退，亦可手动固定任一来源的单个美国节点 |
| `Ai测速备用` | `url-test` | `use: ["gw", "nano", ...]` + `filter: prefixedUsFilter` + `exclude-filter: excludeFilter` + `url: AI_PROBE_URL` + `tolerance: 50` + `expected-status: "200"` + `lazy: false` + `empty-fallback: "REJECT"` | 跨来源美国最快备用 |
| `Ai+` | `select` | `["Ai稳定选择", "Ai测速备用"]` | AI + Google 统一美国出口，失败即 `REJECT` |
| `学术搜索` | `select` | `["Ai稳定选择", "Ai测速备用"]` | 保持与单订阅一致，独立可手切 |
| `学术访问` | `select` | `["DIRECT", "Ai+"]` | 校园已购期刊默认直连，遇 Cloudflare 验证一键切 `Ai+` |
| `大流量` | `select` | 默认：`["大流量-nano", "大流量-gw", ..., "DIRECT"]`（若 `HEAVY_GW_FALLBACK=true` 则首位加 `"大流量自动"`） | YouTube 与非地区敏感大流量站；永不自动静默直连 |
| `漏网之鱼` | `select` | `["DIRECT", "大流量", "Ai+"]` | 直连优先，需要时一键切代理 |

> 注：前缀跳过正则 `prefixedUsFilter = "(?i)^\\[[a-z0-9_-]+\\]\\s+.*" + AI_INCLUDE_SOURCE`；且 `AI_EXCLUDE_SOURCE` 左边界补充 `]` 以防御自定义无尾空格前缀。

---

### C.4 规则源扩展与三视图编译（保持 `rules/index.yml` 单一真源）

在 `rules/index.yml` 中新增可选字段 `modes`（默认 `["single", "multi"]`）与 `multi-target`（缺省回退 `target`），实现单订阅、多订阅、服务器**三视图零重复维护**：

| 序号 | rule-set 名称 | 源文件 | `single` 目标 | `multi` 目标 | `server` 目标 | 说明 |
|---|---|---|---|---|---|---|
| 1 | `Custom-Reject` | `reject.yaml` | `REJECT` | `REJECT` | — | 广告/追踪置顶 |
| 2 | `Custom-Priority` | `priority.yaml` | `DIRECT` | `DIRECT` | `DIRECT` | SEA-AD S3、NCBI 直连例外 |
| 3 | `Custom-Multi-Exceptions` | `exceptions.yaml`（新，仅 `multi`） | — | `漏网之鱼`（或 `DIRECT`） | — | `DOMAIN,dl.google.com`（须在 Google 通配之前） |
| 4 | `Custom-YouTube` | `youtube.yaml`（新，仅 `multi`） | — | `大流量` | — | 显式完整 YouTube 清单（见 V9 补全表，含 4 个 Google 子域，**必须在 Google 通配之前**） |
| 5 | `Custom-Scholar` | `scholar.yaml` | `学术搜索` | `学术搜索` | `学术搜索` | `scholar.google.com` / `.hk`（在 Google 通配之前） |
| 6 | `Custom-AI` | `ai.yaml` | `Ai+` | `Ai+` | `Ai+` | AI 服务 + Google 通配（`sagepub.com` 暂保持现状待 Q6 确认） |
| 7 | `Custom-Dev-US` | `dev-us.yaml`（从 `dev.yaml` 拆出） | `Ai+` | `Ai+` | `Dev+` | 地区敏感开发/AI 编码工具：`githubcopilot.com`、`cursor.sh`、`sourcegraph.com`（保持与单订阅/服务器 100% 等价） |
| 8 | `Custom-Dev-Heavy` | `dev-heavy.yaml`（从 `dev.yaml` 拆出） | `Ai+` | `大流量` | `Dev+` | 大流量开发站 8 条：`github.com`、`githubusercontent.com`、`githubassets.com`、`github.io`、`huggingface.co`、`hf.co`、`docker.io`、`docker.com`（单订阅仍 `Ai+`，多订阅走 `大流量`，服务器仍 `Dev+`！） |
| 9 | `Custom-Academic` | `academic.yaml` | `学术访问` | `学术访问` | `学术访问` | 23 条校园已购期刊，按出版商分段加注释 |
| 10 | `Custom-Tailscale` | `tailscale.yaml` | `DIRECT` | `DIRECT` | — | Tailnet 域名与 CIDR（`no-resolve`） |
| 11 | `Custom-Direct` | `direct.yaml`（可选拆出 `direct-adobe.yaml`） | `DIRECT` | `DIRECT` | — | Bing/Microsoft/Xbox + Adobe |
| 12 | `Custom-Multi-Private` | `private.yaml`（新，仅 `multi`） | — | `DIRECT` | — | 最小私网/回环基线：`localhost`、`*.local`、`127.0.0.0/8`、`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`::1/128`、`fc00::/7`、`fe80::/10`（全带 `no-resolve`），随后接 `MATCH,漏网之鱼` |

**为什么这套拆分完美解决所有冲突？**
- `single` 视图展开后的 131 条规则在**条目、顺序、目标**上与 v1.1.1 保持 **100% 字节级一致**（仅将原 `dev.yaml` 内条目按顺序分为 `dev-us.yaml` + `dev-heavy.yaml` 时注意保持与原顺序兼容或仅调整组间相对序，确保无回归）；
- `server` 视图展开后的 `dist/server-policy.yaml` 保持 **100% 不变**；
- `multi` 视图自然启用 `dl.google.com`、YouTube 完整显式清单、8 条大流量开发站以及私网直连兜底，无运行时规则集下载、无 Geo 数据库硬依赖；
- `clash.py` 编译期同时生成 `CUSTOM_RULES`（单订阅）与 `MULTI_RULES`（多订阅）——或带 `modes` 元数据的紧凑表——并在编译期执行**同目标冗余 + 跨目标死规则遮挡 + `route-constraints` 强校验**。

---

### C.5 后续阶段 2 测试先导蓝图（供下一轮执行）

1. **Python 生成器与编译期校验测试（`tests/test_clash.py`）**：
   - 验证 `single` / `multi` / `server` 三视图展开与 v1.1.1 回归一致；
   - 跨目标遮挡反向测试（把 `google.com -> Ai+` 挪到 `dl.google.com`、`youtubei.googleapis.com`、`scholar.google.com` 之前必须报 `ConfigError`）；
   - `server-policy.yaml` 契约与 `examples/multisub-base.example.yaml` 脱敏/无凭据扫描测试。
2. **Node 离线单测与规则求值器（`tests/override.test.js` + 新增多订阅套）**：
   - 覆盖单订阅全套既有回归用例 + 多来源夹具（双源、三源扩展、非法/占位/重复 URL 拒绝且报错不泄 URL、幂等性、无网络调用）；
   - 实现最小“首次匹配”规则求值器（支持 `DOMAIN`、`DOMAIN-SUFFIX`、`IP-CIDR`/`IP-CIDR6`、`MATCH`），覆盖 12.2 节全部主机 + 补全的 4 个 YouTube Google 子域 + 私网 IP，并带**反向顺序用例**（人为打乱顺序必须失败）；
   - 策略图闭包安全断言：遍历 `Ai+` / `学术搜索` 全部可达节点与组，断言无悬空、均含 `empty-fallback: "REJECT"`、均带前缀安全美国白名单、绝不含 `DIRECT`/`COMPATIBLE`。
3. **本地 Mihomo 内核隔离集成测试（沿用 `tests/test_unified_kernel.py` 的无真实节点 Mock 范式）**：
   - 启动 `local/tools/mihomo.exe` + 本地 Mock HTTP 订阅与出口（不读任何真实订阅/节点）：
     - 验证 `[us] ` 来源前缀不会污染美国白名单；
     - 验证单源无美国节点（返回 `REJECT`）自动切到备用源、双源全无美国节点最终 `REJECT`（绝不直连）；
     - 验证 `gw` 探针返回 503/403 时 `美国自动回退` 切到 `nano` 并在恢复后回切 `gw`；
     - 验证 `mihomo -t` 离线语法校验通过。

---

## D. 待验证清单（V1–V9）逐项核查结果

| # | 验证项 | 状态 | 依据与详细结论 |
|---|---|---|---|
| **V1** | FlClash 脚本是否支持 URL 导入与自动更新 | **与设计不符** | **官方源码证据**：`chen08209/FlClash` `lib/views/config/scripts.dart:98-113,296-316` 与 `lib/providers/actions/scripts.dart:32-41` 证实，当前版本 FlClash **支持**从 URL 导入脚本（`_handleImportFromUrl`）以及右键菜单手动点击“同步”（`_handleUpdate` → `script.update()`），但**不支持定时自动更新**（社区跟踪于 Issues #1688/#1955）。分发文档应写为“支持 URL 导入与手动同步”，不可承诺自动更新。 |
| **V2** | `override.additional-prefix` 之后，group 的 `filter` 看到的是否为带前缀名称；前缀是否会被 `AI_EXCLUDE_SOURCE` 误伤 | **已验证** | **官方源码证据**：`MetaCubeX/mihomo v1.19.34` `adapter/provider/provider.go:425-450` 与 `adapter/provider/override.go:79-81` 证实：provider 自身的 `filter`/`exclude-filter` 在加前缀**前**执行，随后 `override.Apply` 直接改写 `mapping["name"]`，因此进入 group 的 `p.Name()` **一定是带前缀的名称**（`adapter/outboundgroup/groupbase.go:130-200`）。对 `[gw] `、`[nano] ` 而言，`AI_EXCLUDE_SOURCE` 目前不会误伤；但**存在两处未防缺陷**：① 来源 id 若为 `us`/`usa`（`[us] `），会被 `AI_INCLUDE_SOURCE` 误命中导致非美国节点全进 AI 池；② 若前缀无尾空格，]` 不在 `AI_EXCLUDE_SOURCE` 左边界中会漏过公告；③ `groupbase.go:175-186` 中 `exclude-filter` 还会作用于 `proxies` 中的静态子组名。 |
| **V3** | 脚本运行时，provider 节点是否可见（`config.proxies` 是否为空）；FlClash 加载本地 base 的方式 | **已验证** | **官方源码证据**：`chen08209/FlClash` `lib/providers/actions/setup.dart:600-613`、`lib/common/javascript.dart:15-31`、`plugins/rust_api/rust/src/script/mod.rs` 证实：FlClash 在执行 `main(config)` 时仅传入本地 Profile 静态 YAML 解析后的 JSON，未拉取远端 `proxy-providers`，因此 `base.yaml` 下 `config.proxies` 为空（不可见 provider 节点）。加载方式上，`lib/common/task.dart:181-206` 的 `confineProviders` 会将普通 Profile 下非 `inline` provider 的 `path` 重写至 Profile 隔离缓存目录——因此本地导入 `base.yaml` + 绑定脚本时 `proxy-providers` 必须用 `type: http`（外部相对路径 `type: file` 会被路径重写而不可用）。 |
| **V4** | `fallback` 嵌套 `url-test` 子组时的健康检查行为 | **与设计不符** | **官方源码证据**：`MetaCubeX/mihomo v1.19.34` `adapter/outboundgroup/parser.go:52-54,124-169`、`fallback.go:108-127`、`urltest.go:103-147`、`adapter/adapter.go:167-270`、`adapter/provider/healthcheck.go:64-184` 证实：外层 `fallback` 不会递归继承内层 `url-test` 的存活聚合状态，而是把每个内层子组当作普通 `C.Proxy` 放进独立 `CompatibleProvider`，按**外层自身的 `url`/`interval`/`expected-status`/`lazy`** 定时调用子组的 `URLTest()`（经 `URLTest.DialContext -> fast(true)` 向外层 `url` 发 HTTP `HEAD`）。若设计不显式对齐外层 `url`、`expected-status`、`lazy: false` 并缩短 `interval`（如 30s），就会出现探针不匹配永不切换或长达 300s 的切换延迟。 |
| **V5** | `select` 组同时含 `proxies` 与 `use` 时，FlClash 的显示与选择记忆 | **未验证** | **源码分析 + 未实机边界**：在 Mihomo 内核侧（`parser.go:147-169`、`groupbase.go:118-200`）与 FlClash 渲染逻辑侧（`lib/common/task.dart:48-76,335`、`lib/providers/actions/proxies.dart:95-207`），`proxies` 与 `use` 均由内核合并输出到 `/proxies` 的 `all` 数组，FlClash 直接渲染该数组并按 `selectedMap[groupName]` 记忆选择（内核 `store-selected` 被 FlClash 设为 `false`）。但本阶段严禁操作已安装客户端，**尚未在本地 FlClash GUI 完成实际导入、排序显示、节点切换与重启恢复验收**，故严谨标记为“未验证”（待人工客户端验收闭环）。 |
| **V6** | `mihomo -t` 在 `http` provider 下是否联网 | **已验证** | **官方源码证据**：`MetaCubeX/mihomo v1.19.34` `main.go:177-191`、`hub/executor/executor.go:65-124`、`config/config.go:936-948`、`adapter/provider/parser.go:79-99` 证实：`mihomo -t` 仅执行 `executor.Parse() -> config.Parse()` 即退出，**不调用 `ApplyConfig()` 与 `loadProvider()` -> `pv.Initial()`**，因此对 `type: http` `proxy-providers` **不会联网下载**（同时也意味着对 `type: file` provider 不会读取其节点内容，仅检查路径安全与语法）。唯一例外：若规则包含 `GEOSITE`/`GEOIP` 且 `-d` 目录缺少 Geo 文件，`parseRules` 阶段会触发 Geo 数据初始化/下载。 |
| **V7** | 若启用 `GEOSITE` / `GEOIP`，FlClash 是否自带 geodata | **已验证** | **官方源码证据**：`chen08209/FlClash` 仓库 `assets/data/` 目录随应用打包了 `GEOIP.dat`、`GEOSITE.dat`、`GEOIP.metadb`、`ASN.mmdb` 四份 Geo 数据文件；本地历史记录 `docs/FlClash核查与验证.md:45` 亦证实本机客户端目录存在 `GeoSite.dat`/`GeoIP.dat`。但独立 Mihomo CLI 环境默认不自带，且本轮明确约束“无运行时规则下载”，因此本设计仍采用全内联显式规则，不引入 `GEOSITE`/`GEOIP` 硬依赖。 |
| **V8** | `AI_PROBE_URL`、`HEAVY_PROBE_URL` 在 gw、nano 下的可达性与返回码 | **未验证** | **安全边界与源码提示**：本阶段严禁读取或操作真实订阅/节点，未对真实 gw/nano 发起任何网络探测。另据 `MetaCubeX/mihomo v1.19.34` `adapter/adapter.go:205`，Mihomo 探测发送的是 HTTP **`HEAD`** 请求；后续需由用户在真实客户端环境下实测确认 `HEAD https://chatgpt.com/cdn-cgi/trace` 返回 `200` 且 `HEAD https://www.gstatic.com/generate_204` 返回 `204`，否则启用 `AI_PROBE_URL_BACKUP`。 |
| **V9** | YouTube 域名清单与 `geosite:youtube` 的差异 | **与设计不符** | **官方规则源证据**：逐项对照 `v2fly/domain-list-community` `data/youtube`（SHA `77cb29fb260f4b1810759de8df0f4ceb9b83b100`，MetaCubeX `geosite:youtube` 上游源），设计 9.2 节的 9 个域名遗漏了以下关键项：① **4 个会被 Google 通配遮挡的子域（必须前置补齐）**：`youtube.googleapis.com`、`youtubeembeddedplayer.googleapis.com`、`youtube-ui.l.google.com`、`wide-youtube.l.google.com`；② **高频独立域（建议补齐）**：`yt.be`、`youtubegaming.com`、`youtube.tv`、`withyoutube.com`、`youtubeeducation.com`、`youtubemobilesupport.com`、`youtubefanfest.com`、`youtubego.com`；③ **特殊注意**：`geosite:youtube` 包含整个 `ggpht.com`，但本方案为保持 Google 其余头像/资源与账号出口一致，**刻意只将 `yt3.ggpht.com`（精确 `DOMAIN`）与 `yt3.googleusercontent.com`（精确 `DOMAIN`）归入 YouTube**，其余 `ggpht.com` 仍归 `Ai+`；另外 `ads.youtube.com`（`@ads`）及各地区 ccTLD（`youtube.hk`/`youtube.jp` 等 100+ 条）可按需决定是否仅保留核心域或精简覆盖。 |
