# FlClash 多订阅设计

2026-12-16 更新至 1.4.0。多源策略由 Astra、neon 与 Claude (minimax group) 商议并交叉复核，见 [设计与验证记录](DESIGN-DELTA.md)。此前双源设计见 [对账记录](reviews/CONSENSUS.md)。

## 1. 兼容边界

只交付一个 `dist/override.js`。普通配置沿用 `v1.1.1-pre-cleanup` 的单订阅流程，即使上游恰有 gw 和 nano。保留上游、131 条 `CUSTOM_RULES` 的顺序和内容、原有组成员、Google 改写和 Apple 路径修复。首次标记版本沿用 1.1.1。重复调用须复核输入，仅复用固定建组提示，不传播任意标记文本。错误日志仅输出固定诊断和安全调用位置。

用户同意两项单源加固，以三方复核为实施条件。动态 AI 叶组在空池时拒绝。无可用来源时禁止把 AI 和搜索流量交给上游直连，包括上游恰有同名组以及没有组的输入。拟用显式拒绝规则覆盖受保护条件，避免跳过规则后仍由上游直连。相关行为变化先记入 `DESIGN-DELTA.md`，路由变化须单列规则提交。未达成三方一致前不启用，并在验收报告列为阻塞项。

## 2. 多源入口与重入

`base.example.yaml` 提供双源与三源两份示例。用户在私有副本填写来源，以普通文件配置导入。保留首行开关，值必须为布尔值 `true`。开关与 `x-flclash-policy` 都缺省时走普通单订阅。仅有策略、来源不合规、夹带内联节点或非预期上游规则时拒绝。失败结果无可执行来源，只含 `MATCH,REJECT`，可重复运行。成功结果 `__flclashRules.mode` 为 `multi-provider`，版本为 `1.4.0`。保留无关 DNS、TUN 设置。重入时重新推导组和规则，对象字段按键比较，数组按位置比较。

省略策略只接受 `gw` 和 `nano`，保留旧版分组顺序和过滤器。显式策略接受 2–16 份来源，键符合 `^[a-z][a-z0-9_-]{0,31}$`，排除脚本、内核和 Windows 保留名。`ai-priority` 决定 AI 来源和回退顺序。`bulk-manual` 决定大流量手选与自动回退顺序，第一项须与 `bulk-default` 相同。`bulk-auto-fallback` 为布尔值：`false` 时保持 1.3.0 兼容行为（不自动回退、不拆组）；`true` 时要求 `bulk-manual` 至少 2 个来源，生成 `GitHub` 顶层组和 `大流量自动回退`。只接受这四个字段，两张名单各自非空且无重复，允许重叠，并集必须恰好覆盖全部来源。

线上统一使用 `type: http` 配合 HTTPS。隔离测试使用 `type: file` 和相异的本地相对路径。禁止把真实地址、节点或异常原文写进脚本、报告或日志。脚本不联网、不读文件。来源由内核以 `proxy: DIRECT` 获取，节点按 `[来源键] ` 隔离重名。来源级排除公告和非代理类型。自定义组识别前缀后才扫描原名，避免键名中的地区或公告关键词干扰过滤。美国白名单不能证明实际地理位置。

## 3. 策略图

下表为兼容模式（`bulk-auto-fallback: false`）。自定义时，AI 相关组仅使用 `ai-priority`，每个入选来源生成一个 `美国·<键>`。大流量仅按 `bulk-manual` 生成 `大流量-<键>`，保留最后的手选 `DIRECT`。开启 `bulk-auto-fallback: true` 时，新增 `大流量自动回退`（直接 `use: bulk-manual` 的 `fallback`，`timeout: 30000` 失败计数窗口）和顶层 `GitHub`（`select`，首项为 `大流量自动回退`，随后是各 `大流量-<键>` 与 `DIRECT`），同时在 `大流量` 中追加 `大流量自动回退` 供手选（位于 `DIRECT` 之前，默认首项仍为 `大流量-<bulk-default>` 测速组，避免视频/HF/Docker 误烧 GW）。即使各名单只有一个来源（仅 `false` 模式），也保留同一层级的组。

| 组 | 类型与成员，首项为默认 |
|---|---|
| Ai+ | select，Ai稳定选择、Ai测速备用 |
| Ai稳定选择 | select，美国自动回退、美国·gw、美国·nano，再列两源合格的美国节点 |
| 美国自动回退 | fallback，直接 `use` gw、nano，按顺序选首个健康美国节点，避免嵌套探测 |
| 美国·gw、美国·nano | url-test，各自来源的美国节点 |
| Ai测速备用 | url-test，跨来源美国节点 |
| 学术访问 | select，DIRECT、Ai+ |
| 大流量 | select，大流量-nano、大流量-gw、DIRECT。后两项只能手选 |
| 大流量-nano、大流量-gw | url-test，各自来源全部合格地区 |
| 漏网之鱼 | select，DIRECT、大流量、Ai+ |

全部动态组显式 `empty-fallback: REJECT`。测速容差 50 ms。美国使用基线 AI 探针和 200，普通流量及来源使用基线 204 探针和 204，每 300 秒主动检查。空池拒绝，全不健康时内核仍可能尝试首项。验证唯一名称、规则目标、组成员、来源、环和 Ai+ 传递闭包。不因存在来源键推断美国节点存在。

## 4. 编译与路由

保留 `rules/index.yml` 的顺序、产物选择和服务器约束。单源 `CUSTOM_RULES` 与服务器输出保持原样。`rules/multisub.yaml` 记录多源增量，构建时生成 `MULTI_RULES`。域名按首次匹配，编译检查重复、跨目标遮挡、缺失映射和非法目标。

1. 沿用拦截、优先直连。精确 `dl.google.com` 和视频清单转大流量，置于 Google 的四类宽泛后缀之前。
2. 视频包括参考九项、`yt.be` 及 V9 的四个 Google 子域。仅将 `yt3.ggpht.com` 和 `yt3.googleusercontent.com` 两个头像主机列入，保留普通 `www.ggpht.com` 走 Ai+。
3. 两条 Scholar 精确规则归 Ai+，位于 Google 通配之前。保留 AI 和 Google 其他规则。按原序将 GitHub、Hugging Face、Docker 八项转大流量，含 `github.io`，保留 Copilot、Sourcegraph 和 Cursor 走 Ai+。开启 `bulk-auto-fallback: true` 时，运行时将 `rules/multisub.yaml` 中 `github` 列表的 4 条 GitHub 规则目标改写为 `GitHub`，Hugging Face 和 Docker 留在 `大流量`。
4. 沿用学术访问、Tailscale、厂商直连。增加本地域名、回环、私网和链路本地直连，IP 规则带 `no-resolve`。最后 `MATCH,漏网之鱼`。不新增 Geo、运行时规则下载、通用最快或下载组。

## 5. 验收和参考稿差异

入口改为显式启用，私有基座失败拒绝。按用户决定取消多源搜索组、禁止大流量自动转 gw、下载例外优先 nano。单源不应用多源例外。分源测速单独供手选，不依赖嵌套组探针。用 Git 基线比较首轮，二次运行比较完整对象。对例外、视频和搜索分别制造反向错序，核对首次命中条件和目标。按新增、删除、相对移动、改目标逐条记录 YAML 与生成物物理行号。

来源过滤、空池及切换由合成运行期夹具验证。`mihomo -t` 只用于隔离的文件来源配置检查。禁止探测真实来源和操作客户端。官方源码版本和 V1–V9 边界见 [Astra](reviews/astra.md) 与 [neon](reviews/neon.md)。不把 CLI 或模拟结果当作 FlClash 图形界面验收。
