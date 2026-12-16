# FlClash 单订阅与多订阅分流

1.4.0 使用一份 [dist/override.js](dist/override.js) 支持单订阅和 2–16 份订阅。原 `gw + nano` 配置可以原样使用。三家订阅或同一家有两个账号时，按[多订阅填写示例](#多订阅填写示例)设置来源和用途，并可按需开启 `bulk-auto-fallback: true` 让 GitHub 在主大流量来源不可用时自动回退到备用来源。脚本不会读取其他已安装订阅。

> 请先预览并保留原配置。实际客户端导入、重启后的选择恢复、真实来源的探测结果尚未验证。若脚本未成功执行，请勿依赖本文的保护措施。

## 安装到 FlClash

1. 保留现有配置和脚本。新建一份脚本，从本地导入 `dist/override.js` 或粘贴其全文并保存。后续更新脚本需重新导入或手动同步。
2. **单订阅**直接使用原订阅。**多订阅**从 [base.example.yaml](base.example.yaml) 选择一份示例，复制到仓库外的私有目录，命名为 `base.yaml`。仅在个人设备上将每个 `REPLACE_…` 占位值换成各自的 HTTPS 来源，保留引号。不要分享私有文件、预览、缓存或包含它们的截图。
3. 多订阅时将 `base.yaml` 作为普通文件配置导入，不选自定义配置。打开目标配置的覆写设置，选“脚本”，绑定新脚本并保存。不要同时叠加两套覆写。不同版本的菜单名称可能不同。
4. 切换前预览。普通订阅应保留上游组和末尾规则。多订阅应有 `Ai+`、`学术访问`、`大流量`、`漏网之鱼`，末条为 `MATCH,漏网之鱼`。若预览可见标记，应为 `__flclashRules.applied = true`，多源模式为 `multi-provider`。若只看到 `MATCH,REJECT`、来源缺失或组不匹配，**不要启用**。检查脚本绑定、标记、来源键名及占位值。
5. 使用规则模式。切换后检查 `大流量` 是否选中指定来源，`Ai+` 是否选中 `Ai稳定选择`，后者默认 `美国自动回退`。客户端可能记住上一次手选结果。下表说明不填策略时的 `gw + nano` 默认配置。

| 多源流量 | 默认路径 | 可手动选择 |
|---|---|---|
| AI、Google、Scholar | gw 美国节点，故障时尝试 nano 美国节点 | 分来源美国测速、指定美国节点、跨来源美国测速 |
| YouTube、`dl.google.com`、八项开发服务 | 大流量-nano | 大流量-gw 或 DIRECT，禁止自动转 gw |
| 学术访问 | DIRECT | Ai+ |
| 未匹配 | DIRECT | 大流量或 Ai+ |

美国节点按名称白名单筛选，不能保证实际地理位置。多源过滤后空池拒绝连接，所有候选都探测失败时内核可能重试首项。探针成功也不能证明特定账号可用。多源仅使用来源节点，不继承上游分组和规则。Google 登录和视频出口可能不同。查看 [离线拓扑](topology.html) 可模拟切换。

## 多订阅填写示例

**两个 GW 账号加 nano**。在 [base.example.yaml](base.example.yaml) 末尾从 `# x-flclash-multisub: true` 一行起复制三源示例，每行去掉开头的 `# `，保留缩进。用 `gw1`、`gw2`、`nano` 各填一个不同的地址。不要写两次 `gw`，解析 YAML 时可能只留下最后一个。节点会显示为 `[gw1] US-01` 和 `[gw2] US-01`，两份缓存也各自独立。

以下策略与 `proxy-providers` 同级。保留示例第一行的启用开关、空分组和末条 `MATCH,REJECT`。只需修改本机 YAML，无需调整脚本。

```yaml
x-flclash-policy:
  ai-priority: [gw1, gw2]
  bulk-default: nano
  bulk-manual: [nano]
  bulk-auto-fallback: false
```

- **AI、Google 和 Scholar** 优先使用 `gw1` 的健康美国节点，再尝试 `gw2`。两个来源都没有合格节点时拒绝连接。即便 `nano` 有美国节点，也不会借用。
- **视频与大流量下载** 默认使用 `nano`。只在 `nano` 内测速，空池拒绝，仍可手选 `DIRECT`。若偶尔想手选第二个 GW，把 `bulk-manual` 改为 `[nano, gw2]`。这不会开启自动切换。
- **GitHub 自动回退（可选）**：当 `nano` 不稳定、空池或全部节点探测失败时，若希望 GitHub 自动切到备用 GW 并在 `nano` 恢复后自动切回，将 `bulk-manual` 列出至少两个来源（例如 `[nano, gw1, gw2]`）并把 `bulk-auto-fallback` 设为 `true`。此时脚本会生成顶层 `GitHub` 组和 `大流量自动回退`：4 条 GitHub 域名（`github.com`、`githubusercontent.com`、`githubassets.com`、`github.io`）改走 `GitHub`（默认 `大流量自动回退`，正常时按顺序选 `nano` 内首个存活节点，不比较延迟，也可在 `GitHub` 组手选 `大流量-nano` 测速）；YouTube、`dl.google.com`、Hugging Face 和 Docker 仍留在 `大流量`（默认仍是 `大流量-nano` 测速，不会自动消耗 GW，但多了一个手选的 `大流量自动回退`）。升级并重新导入后请核对客户端中 `大流量` 与 `GitHub` 的当前选项。
- **三家不同服务商** 也按同样方式填写。比如把 `gw2` 换成 `backup`，须同时修改 `proxy-providers` 的键和所有引用。若第三家只用于下载，把它放入 `bulk-manual` 即可。若只有两份 GW，可用 `ai-priority: [gw1, gw2]`、`bulk-default: gw2`、`bulk-manual: [gw2]`，删除 `nano` 来源，保留 `bulk-auto-fallback: false`。
- **增加或移除来源** 时从原始基座改起，随后重新预览。已生成结果里的组与策略必须一致。直接改输出中的列表会被拒绝。

**检查填写是否有效**

1. 每个来源键长 1–32 位，以小写英文字母开头，后续只用小写字母、数字、`-`、`_`。避开 `default`、`direct`、`con` 等保留名。完整限制见脚本 `RESERVED_SOURCE`。
2. 策略四项都必填。两张名单各自非空、内部不重复，可互相重叠，合起来必须正好覆盖全部来源。`bulk-default` 必须等于 `bulk-manual` 首项，`bulk-auto-fallback` 为布尔值：`false` 保持不自动回退，`true` 时 `bulk-manual` 须至少列出 2 个来源。不填整个策略时只接受 `gw` 和 `nano`。
3. 线上来源统一使用 `type: http` 和 HTTPS 地址。`interval` 如有设置，须为正整数秒。内核直连获取订阅，使用 `./providers/<来源键>.yaml` 缓存。自定义策略下 `proxy` 只能省略或写 `DIRECT`。不要自定义路径、过滤条件、请求头或代理链。
4. 地址去重忽略主机名大小写、默认端口和片段，补齐缺省根路径，保留查询参数差异。脚本不联网，无法识别不同地址背后是否为同一服务。

## 不绑定脚本：单文件导入

不想在客户端里维护脚本时，用 `tools/refresh_merge.py` 把当前脚本的分组和规则直接写进一份私有文件。该文件按普通本地文件使用，不需要绑定脚本。

1. 在仓库根目录新建 `private/`，参照 [base.example.yaml](base.example.yaml) 写 `private/Merge.yaml`：启用开关、可选的策略和来源，随后是空分组和单条 `MATCH,REJECT`。地址仍只写在私有副本里，每个来源的 `url` 单独占一行，可以带引号和行尾注释。
2. 执行 `python tools/refresh_merge.py`。工具在本机运行 `dist/override.js`，把结果写到 `proxy-providers:` 之后，摘要里的来源数应与文件一致。
3. 把 `private/Merge.yaml` 作为普通文件配置导入，不选自定义配置，也不绑定脚本。预览里应有 `Ai+`、`学术访问`、`大流量`、`漏网之鱼`（开启 `bulk-auto-fallback: true` 时另有 `GitHub`），`__flclashRules.applied` 为 `true`、`mode` 为 `multi-provider`，末条为 `MATCH,漏网之鱼`。

文件分三段。`proxy-providers:` 之前是文件头，原样保留；从它到下一个顶层键是来源，地址所在行原样保留，其余由工具整理；再往后是分组和规则，全部由工具生成。前两段由使用者维护，第三段不要手改。生成之后在来源段里加的整行注释和空行同样不会保留，工具会停下并指出行号，说明请写在文件头。改了 `rules/` 或脚本后先执行 `python clash.py`，再重新生成并在客户端重新导入。`python tools/refresh_merge.py --check` 只检查是否最新，过期时返回 1，不写入。

**个人附加规则**写在文件头的 `x-flclash-extra-rules`。它们排在全部脚本规则之后、末条 `MATCH` 之前，不会遮蔽公共规则。

```yaml
x-flclash-extra-rules:
  - DOMAIN-SUFFIX,example.com,DIRECT
  - DOMAIN-SUFFIX,example.net,Ai+
  - IP-CIDR,203.0.113.0/24,REJECT,no-resolve
```

每条写成「类型,值,目标」。类型可用 `DOMAIN`、`DOMAIN-SUFFIX`、`DOMAIN-KEYWORD`、`IP-CIDR`、`IP-CIDR6`；目标须为 `Ai+`、`学术访问`、`大流量`、`漏网之鱼`、`GitHub`（仅开启 `bulk-auto-fallback: true` 时有效）、`DIRECT` 或 `REJECT`，不能指向 `美国自动回退`、`大流量自动回退` 这样的内部子组。IP 规则须带掩码，只有 IP 规则可以带 `no-resolve`。域名只用 ASCII 字母、数字、点、连字符和下划线，每段以字母、数字或下划线开头和结尾；国际化域名写成 Punycode（`xn--…`）。关键字不能含空格或不可见字符。落盘时域名统一小写，网段写成网络地址。取值不合法、目标组未在当前策略下生成、已被在前的脚本规则或另一条附加规则覆盖、条件与另一条附加规则重复的条目都会被拒绝，文件保持不变，原因直接打印在终端。判断覆盖时不区分域名大小写。

**手工改动不会被悄悄覆盖。** 分组和规则在上次生成之后被改过时，工具停止并列出差异：手工加的规则、被删除或改动的脚本规则、被改动的分组、被调整的先后顺序，以及这一段里的注释、空行和写法改动（指出行号）。要保留的规则写进 `x-flclash-extra-rules` 后重试；确认可以丢弃时加 `--force`。脚本、来源或策略有变化而分组和规则没人动过时直接重新生成，两边都变过时同样要求 `--force`。唯一自动处理的是完全相同的重复规则行：它们不携带新信息，重新生成时并成一条，并在摘要里注明。文件里有重复的键（例如同一个来源写了两遍），或者同一个映射里写了两个 `<<` 合并键时，工具也会停止，不会像 YAML 默认那样悄悄丢掉前一个；合并多个锚点请写成 `<<: [*a, *b]`。

文件末尾的 `__flclashMerge` 标记记录附加规则和指纹，工具靠它判断文件体有没有被手改；它被改动过（夹了注释、多了键或换了写法）时工具同样停止。文件头删掉或改掉附加规则、文件体里对应的那一行也一并删掉或改掉时不需要 `--force`；只改一处则停下。标记里记录、文件头已经删掉的附加规则，只有文件体自上次生成后没被改过时才直接去掉，否则按手工规则处理。

含附加规则的文件通不过脚本的重入校验：给它绑定脚本后只剩 `MATCH,REJECT`，全部连接被拒绝，解除绑定即可恢复。`private/` 已被 Git 忽略，工具不联网。出错时会把误写进规则的地址、账号和令牌换成 `<已隐去>`（包括 IP 加端口加路径、去掉协议头的订阅路径和分段的长令牌）；带 `=`、`@` 等字符的条目和完全不像规则的文本不回显；仍不要分享该文件或其预览。

## 单订阅缺少可用出口时

若预览显示 `no-nodes` 或 `degraded`，脚本会拒绝原本发往 `Ai+` 或 `学术搜索` 的自定义条件，避免落到直连兜底。当前共 44 条，含 Google、Scholar、开发服务及其他原本归入 `Ai+` 的域名。实际数量见 `__flclashRules.blockedRules`，逐项见 [规则变更](RULES-CHANGELOG.md)。请检查分组结构、来源和节点名称，恢复后重新执行脚本。

无来源时，上游已有的 `Ai+` 组也会被限制为 `REJECT`。上游其他组如 `Google`、`学术搜索` 保持原样，未列入自定义条件的流量仍可能按上游规则直连。`学术访问` 有对应目标时保留，缺失时跳过。若有动态来源但美国池过滤后为空，两组美国候选都拒绝连接。脚本不能预先得知动态来源里的节点，此时预览仍会显示 `provider`。

**更换或移除来源时，请从完整的原始订阅重新生成。** 如果只从已覆写的结果中删除节点或来源，旧组可能仍引用它们。上游本身指向不存在分组的规则也可能保留。若预览出现找不到组、节点或来源的提示，请先切回原配置，修复缺失引用再启用。`blockedRules` 只统计受保护条件，不能证明整个配置可加载。

## 构建与测试

已有脚本可以直接安装。修改规则或程序时，在仓库根目录使用 Python、Node.js 和 Git。开发环境使用 Python 3.9、PyYAML 6 和 Node.js 24。Windows PowerShell 命令如下。

```powershell
python -m pip install -r requirements.txt
python clash.py --check-rules
python clash.py
python clash.py --check
node --test tests/*.js
python -m unittest discover -s tests
python tools/scan_secrets.py
```

可选内核测试使用 PATH 中的 `mihomo`，也可先把环境变量 `MIHOMO_BIN` 设为可信内核的绝对路径。没有内核时内核测试跳过。测试只在临时目录使用合成文件来源与本机回环代理。`-t` 只验证配置解析。跨版本回归需要本地 `v1.1.1-pre-cleanup` 标签，缺少时对应测试跳过。历史扫描范围限本机 Git 可达对象，浅克隆不能代表完整历史。

安全扫描先检查 Git 跟踪路径和历史路径。遇到疑似私有路径、未列入公开范围的 YAML 或工作树中的链接时停止，不能将中止视为通过。扫描不遍历本地未跟踪文件。零命中只说明未匹配已知特征，无法判断历史样例的真实来源。

## 维护规则

- `rules/index.yml` 确定公共规则顺序和客户端、服务器目标。编辑相应 `rules/*.yaml` 的 `payload`，例如在 `rules/academic.yaml` 中增加 `- DOMAIN-SUFFIX,journal.example`。不要在 payload 里写目标组。
- `rules/index.yml` 的 `reject-when-unavailable` 只影响单源退化路径。新增以这些组为目标的规则时也须核对退化结果，并同步更新规则日志与测试。
- `rules/multisub.yaml` 只影响多源。`exceptions` 在 Google 通配前转大流量，`bulk` 必须逐字对应 `rules/dev.yaml` 中已有的开发条件，`github` 为 `bulk` 的子集（开启 `bulk-auto-fallback: true` 时运行时改指 `GitHub` 组），`private` 放本地直连，`final` 是最后兜底。Scholar 在多源统一归入 Ai+。
- `templates/override.js.tpl` 与 `clash.py` 是构建源。修改后重新构建并运行测试，检查 `git diff -- rules dist`。手改 `dist/override.js` 会在下次构建时被覆盖。
- 将规则新增、删除、改目标和移动逐条记录在 [RULES-CHANGELOG.md](RULES-CHANGELOG.md)，写明源文件、生成物行号和原因。只暂存对应规则、生成物与规则日志，独立使用 `rules:` 提交。不要将私有配置纳入 Git。
- `tests/` 保存回归与内核夹具，`reviews/` 保存独立审核与对账，`reports/` 保存清理与验证记录。详见 [设计](DESIGN.md)、[变更记录](CHANGELOG.md) 和 [设计偏离](DESIGN-DELTA.md)。

### 自定义修改速查

在 `dist/override.js` 中按 `Ctrl+F` 搜索“自定义 1”至“自定义 8”或下表的 `CUSTOMIZE` 编号，即可找到中文注释和示例。只想临时换出口时，直接在客户端手选。长期修改请编辑规则源或 `templates/override.js.tpl` 的同名位置，再从包含本版 `clash.py` 的目录重新构建。

| 想改什么 | 搜索 | 修改时注意 |
|---|---|---|
| 为网站指定出口 | `CUSTOMIZE 1` | 单个主机用 `DOMAIN`，包含子域用 `DOMAIN-SUFFIX`。更具体的例外排在宽泛规则前。 |
| Google 组别名、测速地址 | `CUSTOMIZE 2` | 别名按完整组名匹配。更换探针要同时核对预期的 HTTP 状态码。 |
| 美国节点识别、公告过滤 | `CUSTOMIZE 3` | 同步 `clash.py` 的过滤条件，用合成名称测试带前缀与不带前缀的情况。 |
| 单订阅手选、测速、学术访问 | `CUSTOMIZE 4` | 核对 `configureAiGroups` 和 `validateResult` 对成员顺序的约定。 |
| 单订阅缺组时哪些规则拒绝连接 | `CUSTOMIZE 5` | 在 `rules/index.yml` 按目标组声明，数量由脚本计算。 |
| 多源接入、优先顺序与缓存 | `CUSTOMIZE 6` | 在私有基座中用 `ai-priority` 设置美国自动回退顺序，`bulk-manual` 设置大流量可选来源。 |
| 多订阅大流量、漏网之鱼与自动回退 | `CUSTOMIZE 7` | 在 `multiGroups` 查看各组首选项。大流量保持手选，避免故障时自动消耗 gw 额度。 |
| 判断脚本是否生效 | `CUSTOMIZE 8` | 在预览中查看 `__flclashRules` 的模式、警告及拒绝条数。 |

## 回滚

多源故障时，先切回原订阅。只解除多源脚本绑定会留下拒绝所有流量的占位规则。单源可恢复原脚本或解除绑定。需要取回原版脚本时，在含回滚标签的本地仓库执行以下命令，随后从新目录导入旧文件。

```powershell
git worktree add --detach ../FlClash-rollback v1.1.1-pre-cleanup
```

回滚点对应现用 131 条规则。公开旧标签 `v1.1.1` 只有 129 条，不能互换。合并前先保存原目录中未提交的 README、CI 和忽略表改动。不要对有未保存资料的目录执行强制重置。

## 单订阅与服务器参考

以下沿用原项目单订阅和服务器说明。有关 `学术搜索`、上游组和原始末条规则的描述仅适用于单订阅。

本项目把代理订阅当作动态节点源，把自定义规则同时编译成 Clash Verge Rev / FlClash 可用的 **JavaScript 扩展脚本**，以及服务器用户级 Mihomo 可用的**无秘密策略片段**。客户端或服务器 provider 更新后都会基于最新节点工作，仓库不复制、不保存完整订阅配置。

> FlClash 使用“脚本”覆写模式。不要使用“自定义 → 一键填入”保存整套节点和策略组，后者是静态副本，节点名称变化后容易失效。

> 项目边界：本仓库只负责规则源与 PC/服务器策略生成物。服务器端用户服务和 Shell 控制器
> 位于独立仓库 [mihomo-userctl](https://github.com/liuzq1103/mihomo-userctl)。
> 前者决定 Mihomo 内部如何分流，后者决定某个服务器 Shell/命令是否进入 Mihomo；
> 不要把两个项目的源码或 Git 历史混在一起。

## 工作方式

```text
原始订阅（自动更新节点）
  → 订阅级 dist/override.js
  → 动态 AI/学术策略组 + 个性化规则
  → Mihomo 运行配置

服务器 subscription provider
  → dist/server-policy.yaml
  → PROXY/Ai+/Dev+/学术策略组 + 服务器专属规则 + MATCH,DIRECT
  → 服务器用户级 Mihomo
```

- 原始订阅继续负责节点、DNS、通用 provider 和基础分流。
- `rules/*.yaml` 是自定义规则的唯一来源；`rules/index.yml` 决定优先级，并为每个 rule-set 声明客户端 / 服务器各自的策略目标（见「分环境产物」）。
- `clash.py` 将分类规则展开为普通 Mihomo 规则，并生成 `dist/override.js` 与 `dist/server-policy.yaml`。
- 两个生成物都不联网、不读取 GitHub、不包含订阅地址、Listener 凭据或节点内容。
- 脚本在副本上修改并完成自检，成功后在配置上留下可见标记 `__flclashRules = { applied: true, mode, rules, warnings }`；在客户端「预览」里检查该字段即可区分"覆写成功"和"覆写崩溃返回原配置"。

### 换机场时如何适配

脚本对机场的假设只有三条，其余按下表降级处理；自检可发现引用等结构问题，但不能代替客户端或核心的实际校验：

1. 内联节点（`proxies`）或 `proxy-providers` 至少有一个可用来取节点；
2. 节点名能命中美国白名单（`AI_INCLUDE`）；
3. 订阅里存在 `漏网之鱼`（仅用于把 DIRECT 放第一项）。

对应行为如下。遇到退化请查看 `__flclashRules.mode` 和 `__flclashRules.warnings`。

| 情况 | 行为 |
|---|---|
| 有可用来源和分组数组，但没有 `Ai+` 组 | 新建 `Ai+`，有 `漏网之鱼` 时放在它之前 |
| 机场把 `Ai+` 定义成 url-test 或带 `use`+`filter` | 强制改回 `select` 并清掉 `use`/`filter`（否则未过滤的 provider 节点会混进 `Ai+`），再挂稳定组与测速组 |
| 只有 `proxy-providers` | 同样建三段式组，用 `use` + `filter` 让内核运行时拉取美国节点，人工仍可在 `Ai稳定选择` 挑选 |
| 无匹配内联节点且无来源 | 不新建组。已有 `Ai+` 组仅保留拒绝，AI 和搜索自定义规则显式拒绝 |
| 订阅仍引用旧的 `Ai自动选择` 组 | 该组**保留不删**（只有没人引用时才清理），避免留下悬空引用导致整个订阅加载失败 |
| 没有 `漏网之鱼` | 跳过兜底调整，其余照做 |
| 整个 `proxy-groups` 缺失 | AI 和搜索自定义条件改为拒绝，其余条件按目标是否存在保留 |
| 订阅自带 `Google` 分组 | 成功建组时改写为 `[Ai稳定选择, Ai测速备用]`，与 `Ai+` 共用候选组 |
| 组名重复等无法修复的问题 | 单源返回原始配置，控制台可用时只记录固定诊断和调用位置 |

`AI_EXCLUDE` 专门剔除机场塞进来的信息行，已覆盖多家机场的写法：`剩余流量: 876.18 GB`、`距离下次重置剩余：24 天`、`套餐到期：2027-10-08`、`过期时间：...`、`官网 xxx.invalid 群组 t.me/...`、`【官网】xxx.invalid`、`Expire20270818`、`Expire:`、`Traffic:`、`Sync:`、`🇺🇳 官网 …`。

`到期` / `过期` / `重置` 只在**成词**（`套餐到期`、`过期时间`、`距离下次重置`）或**后面跟年份数字**时才判为信息行，所以 `香港 永不过期 01`、`日本 到期专线 01` 这类营销命名的真实节点会保留。真实节点名（含 `| DDNSv4`、`(Fallback)` 之类后缀）同样不受影响。

## 分环境产物

同一份 `rules/*.yaml` 编译出两份产物，`rules/index.yml` 用两个可选字段区分：

- `server-target`：服务器产物使用的策略目标，缺省与 `target` 相同；
- `artifacts`：该 rule-set 进入哪些产物，缺省两个都要。

当前用法：

| rule-set | 客户端 | 服务器 |
|---|---|---|
| `Custom-Reject`（广告） | `REJECT` | 不生成 |
| `Custom-Priority`（必须最先的直连例外） | `DIRECT` | `DIRECT` |
| `Custom-Scholar` | `学术搜索` | `学术搜索` |
| `Custom-AI` | `Ai+` | `Ai+` |
| `Custom-Dev`（GitHub / HF / Docker / Cursor） | `Ai+` | `Dev+` |
| `Custom-Academic` | `学术访问` | `学术访问` |
| `Custom-Tailscale` | `DIRECT` | 不生成 |
| `Custom-Direct`（Adobe / Microsoft） | `DIRECT` | 不生成 |

服务器不需要 Adobe / Microsoft / 广告拦截 / Tailscale，因此这些 rule-set 不进入 `dist/server-policy.yaml`。

## 目录

```text
FlClash/
├── clash.py
├── requirements.txt
├── rules/
│   ├── index.yml       # 优先级、文件、各环境策略目标
│   ├── reject.yaml     # 广告拦截（仅客户端）
│   ├── priority.yaml   # 必须最先命中的直连例外
│   ├── ai.yaml         # AI 服务与 Google 系
│   ├── dev.yaml        # GitHub / HuggingFace / Docker / Cursor
│   ├── scholar.yaml    # Google Scholar 稳定出口
│   ├── academic.yaml   # 已确认需要直连的学术平台
│   ├── tailscale.yaml  # Tailscale 域名与地址段（仅客户端）
│   └── direct.yaml     # Adobe / Microsoft 等明确直连（仅客户端）
├── templates/
│   └── override.js.tpl
├── dist/
│   ├── override.js          # 生成后粘贴到客户端
│   └── server-policy.yaml   # 服务器 Mihomo 无秘密策略片段
├── tools/
│   ├── refresh_merge.py     # 把分组和规则编译进私有单文件
│   └── scan_secrets.py      # 检查跟踪文件和历史里的隐私信息
├── docs/
│   └── 服务器Mihomo维护说明.md
├── tests/
├── .github/workflows/validate.yml
```

## 首次部署到 Clash Verge Rev

安装依赖并生成脚本：

```powershell
python -m pip install -r requirements.txt
python clash.py --check-rules
python clash.py
python clash.py --check
```

然后：

1. 在 Clash Verge Rev 中保留并更新自己的原始订阅配置。
2. 给这条订阅配置“扩展脚本”，粘贴 `dist/override.js` 的完整内容。
3. 不要把脚本放到“全局扩展脚本”；全局扩展配置也保持为空。
4. 先使用“预览”确认存在 `Ai稳定选择`、`Ai测速备用`、`学术搜索`、`学术访问`，规则仍以原订阅的 `MATCH` 结束，且配置上有 `__flclashRules: { applied: true }` 标记。
5. 启用订阅后，在 `Ai稳定选择` 中固定一个可正常打开 ChatGPT 的美国节点；`Ai+` 和 `学术搜索` 会共同使用它。

如果扩展后出现网络异常，直接禁用这条订阅的扩展脚本即可恢复原始订阅。

## 部署到 FlClash

`dist/override.js` 使用标准的 `function main(config) { ... return config; }` 入口，可直接作为 FlClash 的覆写脚本使用：

1. 打开“配置”，进入当前订阅的“更多 → 覆写”。
2. 覆写模式选择 **脚本**，不要选择“标准”或“自定义”。
3. 新建脚本，例如命名为 `FlClash 个性化规则`，粘贴 `dist/override.js` 全文并保存。
4. 回到该订阅，在“覆写脚本”中选中刚创建的脚本。
5. 点“预览”，确认存在 `Ai稳定选择`、`Ai测速备用`、`学术搜索`、`学术访问`，确认最后一条仍为原订阅的 `MATCH`，且配置上有 `__flclashRules: { applied: true }` 标记。
6. 启用该订阅；在 `Ai稳定选择` 选择可用的美国节点，在 `学术访问` 选择 `DIRECT`。

FlClash 的脚本是与订阅关联的，不要只在“工具 → 进阶配置 → 脚本”中保存后就结束；必须回到订阅覆写页面选中它。订阅更新后脚本会重新应用，不需要重新粘贴。

如果脚本模式导致“代理/规则”页面消失或预览失败，先取消关联脚本即可恢复原订阅；这属于部分 FlClash 版本的脚本模式兼容问题，不要改用静态“自定义”覆写。Windows 端优先升级到最新稳定版；仍异常时继续使用 Clash Verge Rev。

## 策略组

### `Ai稳定选择`

每次加载订阅时读取当前 `proxies`，用**正向白名单**只保留美国节点（`🇺🇸` / `美国` / `美國` / `America` / `United States` / `U.S.A` / 有界 `US`、`USA`），同时剔除：

- 流量、到期、重置、同步、套餐、官网和客服等提示节点；
- `DIRECT`、`REJECT`、`DNS` 等内置非代理节点。

日、新、德、芬兰等节点大概率被 OpenAI / Anthropic 判地域限制，因此不进 AI 池（订阅原有的全局 `自动选择` 完全不修改，普通业务仍可用它们）。命中白名单的节点即使名字里混有"香港"字样也会保留，防止机场改名误伤。Google 系（`google.com` 全后缀、`googleapis`、`gstatic`、`googleusercontent`、`ggpht`）也走这一组，以换取 Docs / Drive / Gemini 会话全程同一出口 IP。将来要放宽到"美国+日本"之类，改模板里的 `AI_INCLUDE_SOURCE` 即可，不要退回成排除式。

该组使用 `select` 并作为 `Ai+` 的默认出口。客户端会按组名记住人工选择，避免浏览过程中因延迟变化切换公网 IP。

### `Ai测速备用`

备用组用主探针 `https://chatgpt.com/cdn-cgi/trace` 检查候选节点，要求 HTTP `200`，只在人工稳定节点失效时手动切换使用。[Mihomo 的 `expected-status` 说明](https://wiki.metacubex.one/en/config/proxy-groups/)

**探针说明**：

- 主探针检查 ChatGPT trace 端点能否返回 HTTP 200；它可能发现该端点的访问失败，但不能保证登录、地区权限、会话或完整 ChatGPT 业务可用，且存在端点单点风险。
- 备用探针 `https://www.gstatic.com/generate_204` 只验证基础连通性，**不能**发现 OpenAI 的 IP 封禁；主探针失效或被 Cloudflare 收紧时才切换到它。
- **修改任何探针 URL 前，请先用浏览器/直连环境确认端点可访问**，再改 `templates/override.js.tpl` 中的 `AI_PROBE_URL` 并重新生成。

### `Ai+`

只包含 `Ai稳定选择` 和 `Ai测速备用`，前者默认优先。不会引用可能间接选中香港节点的原始“手动选择”组。

### `Google`（订阅自带分组）

机场订阅通常自带一个 `Google` 分组（`RULE-SET,Google,Google` 指向它），默认走机场自己的“手动选择 / 自动选择”，出口 IP 与 Gemini 不一致。覆写脚本会把它**原地改写**为 `[Ai稳定选择, Ai测速备用]`：

- 脚本替换原成员列表。启用后请核对当前选择，尚未在客户端验证重启后的恢复行为。
- 旧出口仍然保留在订阅自带的 `手动选择` / `自动选择` 里，需要时可手动切回，只是 Google 分组不再指向它们。
- 该组原有的 `use` / `filter` / `include-all*` 会一并删除，否则内核会在运行时把 provider 节点重新并进分组，Google 出口可能退回到非美国节点。
- 只有在 `Ai稳定选择` 确实生成时才会改写。订阅里没有可用美国节点时（降级模式）保持原样，避免留下悬空成员让 mihomo 拒绝整个订阅。

### `学术搜索`

仅接管 `scholar.google.com` 和 `scholar.google.com.hk`，并与 `Ai+` 共用 `Ai稳定选择`，避免搜索过程中频繁切换出口 IP。

在单源正常建组时，`google.com`、`googleapis.com`、`gstatic.com`、`googleusercontent.com`、`ggpht.com`、`deepmind.com` 等后缀指向 `Ai+`。Scholar 的精确规则排在通配之前，仍然进入 `学术搜索`。单源没有多源的视频例外。共用候选组不能保证会话期间公网 IP 不变。

机场自带的 Google 规则集可能覆盖比上表更多的域名（例如 `googleapis.cn`、`gvt1.com`、`blogspot` 一类）。这部分流量命中机场原始规则后进入 `Google` 分组，因此也被改写后的分组接管，最终与上面这些域名共用同一个 `Ai稳定选择` 出口。机场把 `services.googleapis.cn` 指向 `全球代理` 一类的自定义规则会被本项目的 `DOMAIN-SUFFIX,googleapis.cn` 提前命中（自定义规则排在订阅原始规则之前），同样走 `Ai+`。

### `学术访问`

接管 `rules/academic.yaml` 中的出版社和期刊平台，固定提供两个选项：

1. `DIRECT`（默认）：保留本地或机构公网 IP，适用于 Science、Oxford、Elsevier 等订阅识别场景。
2. `Ai+`（备用）：直连遇到地区限制、连接失败或 Cloudflare 验证循环时一键切换。

这是人工 `select`，不会因一次 HTTP 状态码或延迟波动自行改变出口。Mihomo 的自动健康检查没有浏览器 Cookie，而 Science 的无 Cookie 请求可能直接返回 Cloudflare `403`，用它做自动切换会把“可验证访问”误判为“线路不可用”。

`challenges.cloudflare.com` 是多个网站共用的验证域名，规则引擎无法知道它来自 ChatGPT 还是 Science，因此继续固定走 `Ai+` 以保护 ChatGPT。平时 `学术访问` 保持 `DIRECT`；若 Science 出现验证循环，将 `学术访问` 切到 `Ai+` 后刷新，主站与验证请求便会使用同一代理出口。这个切换不影响 Tailscale、普通 Google 或其他直连规则。

## 服务器策略组

服务器产物（`dist/server-policy.yaml`）与客户端同构，另外多两个组：

| 组 | 类型 | 用途 |
|---|---|---|
| `PROXY` | url-test | 全地区最快节点，`use: [subscription]`，仅剔除信息行，探针 `generate_204` |
| `Ai稳定选择` | select | 美国节点人工锁定 |
| `Ai测速备用` | url-test | 美国节点 + ChatGPT 探针 + `expected-status: 200` |
| `Ai+` | select | `[Ai稳定选择, Ai测速备用]` |
| `Dev+` | select | 开发流量（GitHub / HuggingFace / Docker / Cursor），可用美国或香港节点，默认项 `PROXY` |
| `学术搜索` | select | `[Ai+, DIRECT]` |
| `学术访问` | select | `[DIRECT, Ai+]` |

`Dev+` 的 filter 在美国白名单基础上加香港节点：开发流量不受地域限制，大文件下载和 CI 用近端出口更快；AI 与 Google 系流量不走这个组。

## 规则优先级

`rules/index.yml` 从上到下就是最终优先级：

1. 广告 `REJECT`（仅客户端）
2. 必须最先命中的直连例外 `DIRECT`
3. Google Scholar `学术搜索`
4. AI 服务 `Ai+`
5. 开发服务 `Ai+`（服务器为 `Dev+`）
6. 已确认学术平台 `学术访问`（默认 `DIRECT`，`Ai+` 备用）
7. Tailscale `DIRECT`（仅客户端）
8. 其他明确直连 `DIRECT`（仅客户端）
9. 原始订阅规则

Scholar 的两条精确 `DOMAIN` 规则排在**所有** `Ai+` 规则之前是防御性设计：mihomo 首个匹配生效，`DOMAIN-SUFFIX,google.com` 因此不会遮蔽它们。两个组的默认成员相同（`Ai稳定选择`/`Ai测速备用`），实际出口一致；区别仅在于手动切换互相独立——为 ChatGPT 换 `Ai+` 节点时不会连带影响 Scholar。

GitHub、Copilot、HuggingFace、Docker、Cursor 归在 `dev.yaml`：单订阅下客户端与 AI 同走美国出口（GitHub API 限额更高、HF/Docker 更稳），多订阅下 GitHub/HF/Docker 按 `rules/multisub.yaml` 分别走 `大流量` 或 `GitHub`，服务器走 `Dev+` 可用香港或最快节点。

## 日常修改

分类文件使用 Mihomo classical payload，只写匹配条件，目标策略由 `index.yml` 管理。

添加优先直连、必要时可一键代理的学术站：

```yaml
# rules/academic.yaml
payload:
  - DOMAIN-SUFFIX,new-publisher.example
```

添加需要代理的科研服务：

```yaml
# rules/ai.yaml
payload:
  - DOMAIN-SUFFIX,special-research.example
```

如果新增学术站偶尔出现 Cloudflare Challenge，仍放在 `academic.yaml`，先保持 `学术访问 = DIRECT`；验证循环时临时切换 `学术访问 = Ai+`。只有明确要求长期使用代理、且不依赖本地机构 IP 的科研服务才加入 `ai.yaml`。

需要代理的开发服务（GitHub / HuggingFace / Docker / Cursor）放 `dev.yaml`；单订阅下客户端走 `Ai+`（多订阅下按 `rules/multisub.yaml` 分流），服务器走 `Dev+`，无需两处维护。

想让某个 rule-set 只进客户端或只进服务器，改 `index.yml` 的 `artifacts`；想让服务器用不同的策略组，改 `server-target`：

```yaml
- name: Custom-Dev
  file: dev.yaml
  target: Ai+
  server-target: Dev+
```

修改节点筛选规则时，`clash.py` 与 `templates/override.js.tpl` 必须同步改：白名单 `AI_INCLUDE_FILTER` / `AI_INCLUDE_SOURCE`、信息行 `AI_EXCLUDE_FILTER` / `AI_EXCLUDE_SOURCE`、服务器 `Dev+` 的 `DEV_INCLUDE_FILTER`。

换机场后如果新订阅的 Google 分组不叫 `Google`（大小写不敏感），在 `clash.py` 与 `templates/override.js.tpl` 里同步给 `GOOGLE_GROUP_NAMES` 加上新组名；不改的话该机场的 Google 分组会保持原样，只有本项目显式列出的 Google 域名走 `Ai+`。

修改 Tailscale：

```yaml
# rules/tailscale.yaml
payload:
  - DOMAIN-SUFFIX,ts.net
  - IP-CIDR,100.64.0.0/10,no-resolve
  - IP-CIDR6,fd7a:115c:a1e0::/48,no-resolve
```

修改后执行：

```powershell
python clash.py --check-rules
python clash.py
python clash.py --check
python -m unittest discover -s tests -v
node --test tests/*.js
```

再把更新后的 `dist/override.js` 粘贴到该订阅的扩展脚本。规则没有变化时，代理订阅日常更新不需要重新运行 Python。

## 学术与 Zotero 原则

- 只为实际使用且确有需要的平台添加规则，不默认强制整个 `*.edu.cn` 直连。
- Zotero 使用系统代理/TUN并按目标域名分流，不把整个 Zotero 进程强制到单一代理组。
- Zotero Connector 的 `127.0.0.1:23119` 是本地通信，应保持回环直连。
- Mihomo 嗅探只帮助从 HTTP/TLS/QUIC 流量恢复域名，不能修复下载到 99% 中断等传输问题。
- Cambridge、JSTOR、bioRxiv、medRxiv、Crossref/DOI、ORCID、OpenAlex 等作为候选平台，确认真实访问需求后再逐项启用。

## 本次清理和补充

- Tailscale 使用明确的 `tailscale.com`、`tailscale.io`、`ts.net`，并覆盖 Tailnet IPv4/IPv6。
- Oxford 更新为 `oup.com`；补齐 Elsevier CDN、Springer Nature、Clarivate/Web of Science 依赖。
- 补齐 Claude、Grok、Copilot、Docker 和 Hugging Face 的当前服务域名。
- 删除 `DOMAIN-KEYWORD,google`、`216.239.0.0/16`、`example.com`、重复条目和被父域完整覆盖的子域。
- 广告规则置顶；没有用后缀规则把整个 Google、YouTube 导向 `Ai+`。仅将 Gemini 必需的 Google 根域、登录和初始化端点固定到同一 AI 出口，避免会话中途更换公网 IP。
- 修复原订阅 `Apple` 与 `AppleDev` provider 缓存路径冲突。
- `漏网之鱼` 将 `DIRECT` 放在第一项，但保留原有其他选择。
- ChatGPT 核心域名由本项目明确接管，不再完全依赖订阅的远程 OpenAI provider。
- 订阅自带的 `Google` 分组被原地改写为 `[Ai稳定选择, Ai测速备用]`：机场 Google 规则集命中的域名不再走机场的“手动选择”，与 Gemini / Docs / Drive 共用同一美国出口；成员列表整体替换，避免客户端记住的旧选择继续生效。
- Science、PNAS、Oxford Academic、Taylor & Francis 和 Cell 改为 `学术访问`：默认恢复直连和机构 IP，需要处理 Cloudflare Challenge 时可一键切到 `Ai+`，不再永久占用代理出口。
- 原 `Ai自动选择` 被替换为“人工稳定出口优先、ChatGPT 测速备用”，避免只因 Google 延迟变化切换 AI 公网 IP。
- Claude 修复：补齐 `claude.ai`（Anthropic 主域/网页入口，此前实测直连会跳转 `claude.com/app-unavailable-in-region`）、`anthropic.com`、`claudeusercontent.com`；旧注释“订阅已覆盖 claude.ai”是错误的，已删除。
- AI 节点选择从“排除港澳台”改为“正向美国白名单”（`AI_INCLUDE`）；`AI_EXCLUDE` 收窄为只剔除机场信息行（Expire/Traffic/Sync/官网等）。
- 覆写脚本支持 `proxy-providers` 型订阅（`Ai+` 带运行时 filter），并在成功/降级时留下 `__flclashRules` 标记；缺组只降级不再整体放弃。
- 测速探针增加备用端点说明（`gstatic.com/generate_204`）及主/备筛选能力差异文档。
- 删除实测无代理收益的 `default.exp-tas.com`、`intercom.io`、`roboflow.com`，删除被 `googleapis.com` 覆盖的 `generativelanguage.googleapis.com`；`githubcopilot.com` 移到 `direct.yaml`。
- `direct.yaml` 中的 Adobe 域名保留并注明理由：多数是独立注册域，无法无损压缩为 `adobe.com`/`adobe.io` 后缀。
- `tailscale.yaml` 增加共享服务器 CGNAT 警告；本仓库主要面向 Windows/macOS 单用户桌面。
- `fixProviderPaths` 的 Apple/AppleDev 路径修正已标注为特定订阅专用 hack，换订阅需重新评估。

## 命令

```text
python clash.py                         生成 override.js 和 server-policy.yaml
python clash.py --check                 检查规则及两个生成物是否一致
python clash.py --check-rules           只检查 rules/，不读取订阅
```

## 服务器用户级 Mihomo

`dist/server-policy.yaml` 只提供策略组和规则。完整服务器配置中的 subscription URL、认证 Listener、provider 缓存和节点内容只能保存在服务器权限收紧的目录，不得进入本仓库。

服务器策略固定为：

- `Ai+`：通过 `Ai稳定选择` / `Ai测速备用` 间接使用 `subscription` provider；美国筛选在这两个下层组执行；
- `学术搜索`：默认 `Ai+`，保留 `DIRECT`；
- `学术访问`：默认 `DIRECT`，保留 `Ai+`；
- SEA-AD S3：精确 `DIRECT`；
- 未命中规则：`MATCH,DIRECT`。

服务器优先使用 YAML 策略片段。mihomoctl **1.4.1 不直接兼容**桌面脚本默认返回的 `__flclashRules` 标记，`--flclash-compat` 也未处理它；不要手工删除生成物标记作为长期方案。

无秘密 [provider 示例](examples/server-provider.example.yaml)、本地组合、完整策略导入及保存/启动/重启流程见 [服务器 Mihomo 维护说明](docs/服务器Mihomo维护说明.md)；该指南按 mihomoctl v1.4.1 源码核对，未执行生产部署。正式发布与三方审核门禁见 [发布规范](docs/RELEASING.md)。

## GitHub 同步与隐私

仓库只同步规则、构建工具、测试、README 和生成的无敏感信息脚本。无论公开使用还是自行派生，提交前都应检查：

```powershell
git status --short
git ls-files
```

`git ls-files` 不应出现 `local/`、订阅 YAML、节点服务器、UUID、密码、订阅令牌、provider 缓存或合并成品。

使用 `git diff --cached` 复查暂存差异。仅在确认需要同步时由仓库维护者推送。

`Loyalsoldier/clash-rules` 等公共项目提供通用的国内外、广告、GFW 和 IP 分类；代理订阅通常已经包含同类 provider。本项目只维护明确的学术、AI 与 Tailscale 分流诉求，避免整套重复引入造成冲突。

## 许可证

本项目采用 [MIT License](LICENSE)。使用、修改或分发前，请自行确认代理订阅服务条款及所在地区的法律要求；本仓库不提供订阅、节点或网络服务。
