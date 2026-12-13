# Astra 独立审核 · 2026-12-13

## A. 盘点

原目录即 Git 根。`git ls-remote --heads --tags origin` 只见 main `e4003783974be6f3c755512796334fc04fc1e9de`、v1.1.1 `383b36f7727500b08c70732344bf11baf28e7ca4`。本地还有 feat/per-artifact-policy-and-airport-switch、fix/claude-us-whitelist-provider-support、fix/info-line-filter-precision、fix/review-findings。保留全部引用。`git ls-files` 与 `git ls-tree -r --name-only origin/main`、旧标签路径均为以下 25 项。历史另有已移除的 webui.py、static/index.html 和 tests/test_webui.py，不恢复。

原目录 README、忽略表、CI 有未提交改动。已在当前 main 建本地 v1.1.1-pre-cleanup，另建 `.worktrees/multisub`（feat/multisub-astra），三方按文件分工。Node v24.19.0，git 2.46.0.windows.1，python 3.9.7，python3 为 Windows 占位符，退出 9009。PATH 无内核，`local/tools/mihomo.exe -v` 为 Meta v1.19.34 windows amd64。未读取客户端目录。

现有疑似配置、缓存、私有输入及 YAML/JSON 只看路径和元数据。下表对规则和生成物的判断来自公开 JS、生成器、测试和说明，不代表已核对私有内容。表中“待定”均指“不确定（需用户判断）”，默认保留。

|路径|跟踪|用途|判断依据|建议|风险|
|---|---|---|---|---|---|
|.github/workflows/validate.yml|是|CI|docs/RELEASING.md 指明 push/PR 校验，原目录另有修改|保留|勿覆盖用户 CI|
|.gitignore|是|排除私密输入|main 缺 base.yaml，原目录另有修改|保留|误入库|
|LICENSE|是|MIT 条款|README 引用|保留|许可丢失|
|README.md|是|使用入口|原目录开头引用未跟踪的另一套产物|保留|仅分支更新|
|clash.py|是|编译及检查|972–1008 同时输出两套产物|保留|避免改坏服务端|
|dist/override.js|是|日用客户端脚本|858–872 渲染，模板回填与现有 JS 一致|保留|手改会被重建覆盖|
|dist/server-policy.yaml|是|服务器策略|clash.py:875、989 检查，疑似配置未打开|保留|删除会破坏检查|
|docs/RELEASING.md|是|发布门禁|README 引用，对应旧发布流程|保留|本次不发布|
|docs/releases/v1.1.1.md|是|历史说明|记载旧标签兼容边界|保留|不能充当新说明|
|docs/服务器Mihomo维护说明.md|是|独立服务说明|README 引用，解释 server-target|保留|已有用户可能依赖|
|examples/server-provider.example.yaml|是|服务端示例|tests/test_server_example.py:22，疑似配置未打开|保留|不可填真实内容|
|requirements.txt|是|PyYAML 依赖|clash.py:10|保留|构建需要|
|rules/index.yml|是|顺序与产物映射|clash.py:15、223、311|保留|丢路由约束|
|rules/academic.yaml|是|期刊规则|README 日常修改、JS:58 起|保留|机构访问|
|rules/ai.yaml|是|AI 与 Google|README 规则优先级、JS:16 起|保留|遮挡例外|
|rules/dev.yaml|是|开发服务|tests/test_clash.py:207、243|保留|服务端目标不同|
|rules/direct.yaml|是|厂商直连|README 目录、JS:86 起|保留|用户自维护|
|rules/priority.yaml|是|优先直连|tests/test_clash.py:231、JS:12|保留|覆盖顺序|
|rules/reject.yaml|是|广告拦截|README 分环境产物、JS:8|保留|客户端专用|
|rules/scholar.yaml|是|学术搜索|tests/test_clash.py:132、JS:14|保留|先于 Google|
|rules/tailscale.yaml|是|尾网域名和网段|README 日常修改、JS:81|保留|保留 no-resolve|
|templates/override.js.tpl|是|JS 源模板|clash.py:16、863 替换唯一占位|保留|不可只改 dist|
|tests/override.test.js|是|JS 回归|直接运行生成物，271 固定版本|保留|升级要同步版本断言|
|tests/test_clash.py|是|编译与合并回归|103、436、684 三类测试|保留|含跨产物约束|
|tests/test_server_example.py|是|服务端示例组合|22、47 校验拼接与缓存路径|保留|不得误读私有文件|

`git ls-files --others --exclude-standard` 扣除新工作树有 16 项。两参考目录均为普通目录，未见联接、运行时缓存或应用数据路径，未验证是否被其他程序引用。保留原目录，均不纳入分支。

|路径|跟踪|用途|判断依据|建议|风险|
|---|---|---|---|---|---|
|FlClash/README.md|否|原生操作手册|要求自定义配置|保留|与 JS 绑定不同|
|FlClash/custom.yaml|否|原生配置|同目录说明，未打开|待定|疑似含敏感信息|
|Mihomo/README.md|否|旧多源脚本说明|分离私有输入，含下载组|保留|策略已过时|
|Mihomo/base.example.yaml|否|旧入口|同目录说明，未打开|待定|疑似含敏感信息|
|Mihomo/override.js|否|旧多源脚本|unified.py:254 发布路径，未直接打开|待定|可能私改|
|Mihomo/topology.html|否|离线示例|六个页签、80 ms|保留|需要在分支另做新版|
|docs/FlClash多订阅.md|否|旧操作说明|涉及本地快照|待定|本机信息|
|docs/FlClash核查与验证.md|否|旧验证记录|有过去的现场说明|待定|疑似敏感，不发布|
|flclash-multisub-design.md|否|参考输入|附录 B、§14 待决|保留|不直接当规范|
|policy.yaml|否|旧策略|unified.py:57，未打开|待定|疑似含敏感信息|
|templates/multi.js.tpl|否|旧模板|unified.py:242 使用|待定|旧产物再生成需要|
|tests/multi.test.js|否|旧 JS 测试|30、62 期待替换、直连回退|待定|与新约定冲突|
|tests/test_unified.py|否|旧快照测试|26、157 覆盖私有边界|待定|依赖旧流程|
|tests/test_unified_kernel.py|否|旧模拟内核|145–171 多路径|待定|不能运行现场流程|
|unified.py|否|旧构建和快照服务|309、331 另有本机逻辑|待定|不可执行|
|总体目标.md|否|早期方案|引用已移除 webui|保留|不纳入新设计|

忽略项按目录同处置，避免公开备份内部标识。`git ls-files --others --ignored --exclude-standard` 的结果如下。

|路径|跟踪|用途|判断依据|建议|风险|
|---|---|---|---|---|---|
|local/|否|私有工作区|358 项，含 backups/ 87、topology-preview-profile/ 243、tools/mihomo.exe 及根层 27 项|待定|疑似含敏感信息，禁止复制|
|订阅来源/|否|原始输入|3 个 YAML，仅元数据|待定|疑似含敏感信息|
|output/|否|旧发布包和评审|48 项，RELEASING 提及，含 JSON、归档|待定|可能是唯一审核证据|
|.pytest_cache/|否|测试缓存|5 项，忽略表命中|待定|疑似含敏感信息|
|__pycache__/|否|编译缓存|2 项，含已删除模块|待定|可能是唯一旧副本|
|tests/__pycache__/|否|测试缓存|5 项，同上|待定|疑似含敏感信息|

原生版值得借鉴的是按名称引用、来源隔离和健康检查提示。自定义配置在下述 FlClash 提交中不执行该脚本。Mihomo 版值得借鉴的是占位时拒绝、来源前缀、分离手选与回退、离线拓扑。放弃对上游无条件清空、单独下载组、全量地理分类和本地服务。没有足够依据删除受跟踪资产或动原目录。

## B. 发现

### F1：发布标签与当前基线分叉
- 严重度：阻塞
- 位置：参考 §2、§13，dist/override.js:31、46、294
- 问题：同版本号并非同脚本。回退到发布标签会改变用户规则。
- 证据：`git diff v1.1.1 main -- dist/override.js` 中 main 多 googleapis.cn、sure.am 和 Google 组改写。Node VM 计得 131 条，分布为 4 拒绝、60 直连、2 搜索、42 AI、23 学术。
- 建议：按用户指定的现用 dist 和 pre-cleanup 回归。两条既有增量不计本次改动。

### F2：空池可能走直连
- 严重度：阻塞
- 位置：参考 §7–8、§12，dist/override.js:350
- 问题：只挂 filter 不能保证空结果拒绝。外部来源加载后才知道哪些节点命中，美国节点数无法靠 provider 键推断。
- 证据：[组解析 74–82](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/parser.go#L74)、[空组 227](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/groupbase.go#L227)、[NewCompatible 返回 Direct](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outbound/direct.go#L96)。Node VM 传两空定义仍得 provider。单订阅无节点却自带 Ai+ 指向直连时仍保留 106 条。
- 建议：多源动态叶组明确 empty-fallback 为 REJECT，排除伪节点类型。按名称白名单验候选，不能断言地理位置。单源既有空池行为变更需另获同意。

### F3：单源与多源不能共用已改写的规则表
- 严重度：阻塞
- 位置：参考 §9.5、§10，dist/override.js:480、537，clash.py:223–356
- 问题：把新增 YouTube 规则回落到 Ai+ 会改变单源。旧校验强制学术搜索，删除它会使 main 整体回退。按数字文件名排序会丢失 artifacts、server-target 和 route-constraints。
- 证据：clash.py:603、858、932 分产物展开。tests/test_clash.py:108、132、243 固定原契约。
- 建议：原 CUSTOM_RULES 不动，多源在构建时从同一基础表派生，定向替换 8+2 条，新增例外。独立校验生成的多源图和目标。

### F4：只测目标会漏掉 Scholar 被遮挡
- 严重度：重要
- 位置：参考 §9、§12.2，clash.py:285
- 问题：Scholar 与 Google 同目标，普通目标断言看不出错序。google.com.hk 也不属于 google.com 后缀。现有编译器跳过异目标遮挡。
- 证据：dist/override.js:14–15、29–35，clash.py:176、285–290。
- 建议：测试首条匹配条件与索引，分别反转 dl、YouTube、Scholar。编译器跨目标检查，保留原表相对顺序。

### F5：测速子组与外层健康状态不等价
- 严重度：重要
- 位置：参考 §7，Mihomo outboundgroup/fallback.go:105
- 问题：外层按其测试 URL 选首个健康成员，全失败会尝试第一项。内层任一节点健康不等价于外层健康。
- 证据：[fallback](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/fallback.go#L105)、[静态成员独立检查](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/parser.go#L155)。
- 建议：自动回退直接按顺序 use 来源。单家测速另作手选，减少空组和探测延迟的影响。

### F6：默认入口和错误日志需保护
- 严重度：重要
- 位置：参考 §6.2，dist/override.js:633–666
- 问题：占位 Ai+ 指 DIRECT 会使未绑定或失败配置直连。原脚本回显异常详情，且第一次自动建组的警告二次消失。
- 证据：Node VM 使用空 groups、有两个 provider 的合成输入，第一次 2 条提示，第二次 1 条。tests/override.test.js:583 检查错误堆栈。
- 建议：私有入口 MATCH,REJECT。静态报错不拼接配置。仅复用受控常量提示，勿盲信 marker。重入验证全结构。

### F7：来源前缀也会参与匹配
- 严重度：重要
- 位置：参考 §6，Mihomo provider/override.go:85
- 问题：任意来源 ID、后缀或重命名可能使非美国节点命中，大小写折叠会产生歧义。
- 证据：见 V2。Mihomo groupbase 使用 regexp2，旧注释中的 Go RE2 说法不适用于此版本。
- 建议：固定可信前缀，拒绝折叠冲突和危险改名。保留实际键供 use，不让未知源进入回退组。

## C. 独立方案

保留单订阅入口、原始规则和上游组。独立本地文件用 gw、nano 两个外部 provider，带空分组列表、MATCH,REJECT，仅对此文件绑定。至少两项有效且来源明确才构建多源，缺组按旧 degraded。保留 DNS/TUN。来源信息留在本机，公共脚本只依赖键、类型和命名策略。私有入口失败时拒绝。普通已有单源不清空。脚本运行时不读文件、不联网。

多源 Ai+ → Ai稳定选择 / Ai测速备用，前者默认美国自动回退（直接 use gw、nano），可另选各来源美国测速及符合白名单的单节点。大流量 → 大流量自动（nano、gw）、分源测速、DIRECT。学术访问 → DIRECT、Ai+。漏网之鱼 → DIRECT、大流量、Ai+。自动回退以首个健康节点为准，代价是默认不保证同来源最低延迟。沿用 50 ms。四个业务组，其余均为出口控制。

保留原索引，新增只供多源构建的规则差量源，优先直连后插入 dl 精确例外、显式视频域名，再接 Scholar 和原表后续。只在多源把 Scholar 两条改指 Ai+、附录八条改指大流量。补 V9 四个 Google 子域，保留普通 ggpht。最后单独 MATCH,漏网之鱼。对比两组实际输出，记录原条件、目标、物理行、相对次序，区分插入导致的行号平移和搬动。Q1–8 推荐参考默认值，仅多源取消搜索，单源天然保留，Q3 需强调额度风险。

## V1–V9 结论

范围限定为 FlClash deba70d80d2a、Mihomo v1.19.34 源码，不代表用户安装版本。实际操作只用合成数据。

|项|结论|依据与边界|
|---|---|---|
|V1|未验证（定时更新）|[scripts.dart:295–328](https://github.com/chen08209/FlClash/blob/deba70d80d2a/lib/views/config/scripts.dart#L295) 支持 URL 和文件导入，97–109 有手动更新。未证明定时更新。|
|V2|已验证|[provider.go:416–449](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/provider/provider.go#L416) 先按原名作 provider 过滤，[override.go:85](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/provider/override.go#L85) 加前缀，[groupbase.go:156、200](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/groupbase.go#L156) 组按新名匹配。Node 合成样本两种前缀均未误伤，公告仍排除。|
|V3|已验证|[profiles.dart:206](https://github.com/chen08209/FlClash/blob/deba70d80d2a/lib/providers/actions/profiles.dart#L206) 用普通文件导入，[setup.dart:593–626](https://github.com/chen08209/FlClash/blob/deba70d80d2a/lib/providers/actions/setup.dart#L593) 先读配置执行脚本后注入，custom 分支无脚本。只有外部来源的输入不能依赖 proxies 枚举。|
|V4|已验证|F5 源码验证外层按直接成员的探针状态选取。真实故障时间未测。|
|V5|未验证（客户端端到端）|[parser.go:132–184](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/adapter/outboundgroup/parser.go#L132) 静态在前，[profiles.dart:13](https://github.com/chen08209/FlClash/blob/deba70d80d2a/lib/providers/actions/profiles.dart#L13) 保存组选择。混合显示及重启恢复未实测。|
|V6|已验证（解析路径）|[main.go:175](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/main.go#L175) 测试走 Parse，[executor.go:327](https://github.com/MetaCubeX/mihomo/blob/v1.19.34/hub/executor/executor.go#L327) provider 初始化在应用阶段。不能据此承诺任意配置解析都不联网，也不能用 -t 证明已加载节点。|
|V7|已验证（源码资源）|[assets/data](https://github.com/chen08209/FlClash/tree/deba70d80d2a/assets/data) 有 GEOIP.dat、GEOSITE.dat，安装包状态未验证，不依赖它们。|
|V8|未验证|不使用真实来源或请求其探针，合成测试不能代表实际返回码。|
|V9|与设计不符|[上游清单](https://github.com/MetaCubeX/meta-rules-dat/blob/87817e7477e76c6f6ce55a6ea29c44ac0279fc1c/geo/geosite/youtube.list) 178 行，含整个 ggpht.com、大量地区域名以及 youtube.googleapis.com、youtubeembeddedplayer.googleapis.com、youtube-ui.l.google.com、wide-youtube.l.google.com。只取明确相关子集。|
