# 设计偏离与兼容性变更

## 2026-12-16 · 1.4.0 GitHub 故障自动回退（可选 `bulk-auto-fallback`）

### 协同设计与对抗审查

针对“GitHub 经大流量走 `nanoport`，当 `nanoport` 不稳定或无可用节点时无法连通”的问题，与 Claude (`group/minimax-first[1m]`) 完成两轮设计对账与内核源码/实测验证后，确立精简方案 C'：

- **保持 4 个策略字段不变**：解锁 `bulk-auto-fallback` 为布尔值。为 `false`（含省略策略的旧双源）时，分组与规则与 1.3.0 完全一致，旧 1.3.0 输出可直接重入。为 `true` 时要求 `bulk-manual` 至少 2 个来源。
- **按业务拆分容错与测速**：开启 `bulk-auto-fallback: true` 时新增直接 `use: bulk-manual` 的 `大流量自动回退`（`fallback`，`empty-fallback: REJECT`，204 探针）和第 5 位顶层 `GitHub` 组（默认首项 `大流量自动回退`，随后各 `大流量-<键>` 与 `DIRECT`）。仅将 `rules/multisub.yaml` 的 `github` 4 条规则在运行时改写为 `GitHub`；YouTube、`dl.google.com`、Hugging Face 和 Docker 仍留在 `大流量`（默认首项仍为 `大流量-<bulk-default>` 测速组，末尾 `DIRECT` 前追加 `大流量自动回退` 供手选），避免重度下载被动烧 GW 且保留最快节点测速。
- **回退组 `timeout: 30000` 实测依据**：minimax 核对 Mihomo v1.19.34 `groupbase.go:onDialFailed` 与 `healthcheck.go:registerHealthCheckTask` 并实测证实，当节点接受 TCP 但挂死不回数据时，单次失败约 5.2 秒，若回退组沿用 `timeout: 5000` 会每次清空 `failedTimes` 计数、拖到约 315 秒定时探测才切换；改为 `timeout: 30000` 后仅扩大失败计数窗口（不改变来源 5000 ms 探测超时），第 6 次失败约 33 秒即触发探测并切至备用来源。
- **运行期改写与工具边界**：`MULTI_RULES` 157 条与 `dist/override.js` 第 299 行不变量均保持不变，单源 131 条和 `dist/server-policy.yaml` 保持不变；因为 `RULES-CHANGELOG.md` 的表由 `test_rule_record.py` 按 `dist/override.js` 中的 `MULTI_RULES` 逐行核对，运行期条件改写记录于本文与 `CHANGELOG.md`。`tools/refresh_merge.py` 区分必选 `CORE_TARGETS` 与可选 `OPTIONAL_TARGETS`（`GitHub`），`read_extras` 校验附加规则目标组已实际生成。
- **已知取舍与未验证项**：`fallback` 按顺序选首个存活节点而非延迟最低，开启后 GitHub 正常路径从“首源最快”变为“首源首个存活”，可在 `GitHub` 组手选 `大流量-<首源>` 切回测速。FlClash 图形界面 `store-selected` 与真实订阅节点延迟表现未验证。

## 2026-12-14 · 1.3.0 多订阅策略

### 双方定稿

Astra 提议分开配置 AI 和大流量。neon 指出来源名可能误触公告过滤、漏填开关会混用来源、默认项与手选顺序可能冲突。双方在实施前确认以下约定。

- 用独立键表示每份订阅，同一服务商的两个账号也可分开配置。每个键对应独立前缀和 HTTPS 缓存。限制为 2–16 个来源，键长 1–32 位，约束生成的组数和过滤器长度。
- 只有未填策略的 `gw + nano` 使用旧双源默认值。显式策略须同时提供开关和四个字段。AI 与大流量可以各自独占来源，也可显式共用。大流量首项必须与默认项一致，禁止跨来源自动切换。
- 来源级过滤检查原名。自定义组级过滤跳过来源前缀，保留分隔空格以匹配以公告词开头的名称。`gw-sync-1` 不应清空整组，`美国·gw-reset` 不能被当成公告，`usa-west` 不能使香港节点命中美国筛选。

### 互审与验证

neon 的首轮独立合成检查中，13 组有 12 组通过。仅改变对象字段顺序后重入会误拒绝。Astra 用 PyYAML 排序保存再加载复现，修正为按键比较对象、按位置比较数组。额外字段、篡改规则和列表调序仍拒绝。自定义来源拒绝非 `DIRECT` 下载代理，旧双源继续强制写入 `DIRECT`。补充美国回退、手选和分来源组的顺序检查。neon 再次检查脚本、来源测试和示例往返，确认三项均已关闭。

Astra 使用 Mihomo v1.19.34 和合成回环代理验证首选来源故障切换、恢复、带公告词键名、AI 空池不借用大流量来源、大流量故障不转 GW。`tests/sources.test.js` 检查来源边界、角色重叠、互斥、重入及失败输出。`tests/test_multisub_kernel.py` 直接加载公开双源与三源示例，替换为合成地址并校验 YAML 往返。双源和三源的离线演示见 `topology.html`。

对比 `28b4d9a`，保留单源 131 条、多源 157 条规则、服务器策略和单源版本标记。未访问真实订阅，未验收客户端导入、重启后选择记忆和真实探针状态。

## 2026-12-13

参考稿到最终设计的取舍已在 `reviews/CONSENSUS.md` 记录。

### 多源输入收紧

- 章节为 `DESIGN.md` 第 2 节。
- 原设计要求来源无冲突且名称变换受控，未规定可附带的全部字段和 HTTPS 缓存路径。
- 实际做法为仅接收示例字段及脚本生成所需字段，按来源固定 HTTPS 缓存路径，更新间隔如有设置须为正整数。比较来源时将省略根路径的查询写法与显式根路径视为相同，保留原始输入地址。美国过滤器去掉前瞻断言，单独匹配前缀后紧跟的 US 或 USA。
- 理由与证据见 `reports/NEON.md` 的 F1–F3 和 `tests/sources.test.js`。在 `c536af6` 的产物上，额外过滤条件、指向基座的缓存路径和同址查询两种写法都能通过校验。
- 影响为自定义 HTTP 缓存路径或额外来源字段可能触发拒绝。公开示例用法、单源行为和两张规则表不变。

### 单源安全边界（三方复核通过，实施前记录）

- 章节为 `DESIGN.md` 第 1 节。
- 原设计要求三方一致后才启用空美国池拒绝和无可用来源时的防直连保护。
- 实际做法经用户授权和三方确认。客户端 `provider` 模式只给 `Ai稳定选择`、`Ai测速备用` 添加 `empty-fallback: REJECT`。不根据来源键推断节点是否可用。`inline` 首轮、服务器策略和常规 `CUSTOM_RULES` 保持原样。
- 在 `no-nodes` 和 `degraded` 下，按目标将自定义 `Ai+` 和 `学术搜索` 条件改为 `REJECT` 后再去重，优先于上游同条件和兜底。现有 42 + 2 条，运行时计算并写入 `__flclashRules.blockedRules`。使用固定警告，不回显配置。无同名组时保留的自定义规则由 64 条变为 108 条。`学术访问` 目标存在时照常保留，否则跳过。
- `no-nodes` 时已有的 `Ai+` 组整体替换为仅有 `REJECT` 的 `select`，移除原有动态成员和选择字段。原上游其他指向该组的规则也会被阻断。不新建缺失组。上游 `Google`、`学术搜索` 和其他组本身不改写，未被自定义条件覆盖的上游规则仍可走其原目标。保护仅限上述范围，不能覆盖所有未知域名或脚本未成功执行的情况。
- 理由与证据见 `reviews/CONSENSUS.md` 第 4 节、`reports/ASTRA.md` 单源复现和 `reports/NEON.md` F4。缺少目标时跳过规则会落入原直连兜底，上游同名组可能含直连。minimax 依据 Mihomo v1.19.34 `adapter/outboundgroup/parser.go:74` 和 `groupbase.go:226` 复核空池默认出口。三方同意上述限定范围。
- 影响为单源在两个退化模式下有 44 项条件目标差异，逐项列入 `RULES-CHANGELOG.md`。没有变动正常路径的规则顺序或目标。测试对允许差异逐项核对，并验证完整重入。
