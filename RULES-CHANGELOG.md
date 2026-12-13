# 规则变更记录

## 2026-12-13 多订阅

基线为 `v1.1.1-pre-cleanup:dist/override.js`。单订阅 `CUSTOM_RULES` 仍为 131 条，逐项相同，服务器策略无变化。多订阅 `MULTI_RULES` 共 157 条，相对基线新增 26 条，改目标 10 条，删除 0 条，原有条件的相对顺序变化 0 条。下表的旧值指原显式条件的目标，新增表示此前没有该条件。插入导致的行号平移不计作移动。IP 规则均带 `no-resolve`。

| 规则 | 来源文件与行号 | dist/override.js 行号 | 旧 | 新 | 原因 |
|---|---|---|---|---|---|
| DOMAIN,dl.google.com | rules/multisub.yaml:2 | 147 | 新增 | 大流量 | 用户指定下载优先 nano |
| DOMAIN-SUFFIX,youtube.com | rules/multisub.yaml:3 | 148 | 新增 | 大流量 | 视频主站 |
| DOMAIN-SUFFIX,youtu.be | rules/multisub.yaml:4 | 149 | 新增 | 大流量 | 视频短链接 |
| DOMAIN-SUFFIX,youtube-nocookie.com | rules/multisub.yaml:5 | 150 | 新增 | 大流量 | 嵌入播放器 |
| DOMAIN-SUFFIX,youtubekids.com | rules/multisub.yaml:6 | 151 | 新增 | 大流量 | 儿童视频 |
| DOMAIN-SUFFIX,ytimg.com | rules/multisub.yaml:7 | 152 | 新增 | 大流量 | 视频图像 |
| DOMAIN-SUFFIX,googlevideo.com | rules/multisub.yaml:8 | 153 | 新增 | 大流量 | 视频媒体 |
| DOMAIN,youtubei.googleapis.com | rules/multisub.yaml:9 | 154 | 新增 | 大流量 | 先于 Google API |
| DOMAIN,yt3.ggpht.com | rules/multisub.yaml:10 | 155 | 新增 | 大流量 | 仅视频头像 |
| DOMAIN,yt3.googleusercontent.com | rules/multisub.yaml:11 | 156 | 新增 | 大流量 | 仅视频头像 |
| DOMAIN-SUFFIX,yt.be | rules/multisub.yaml:12 | 157 | 新增 | 大流量 | V9 短链接 |
| DOMAIN,youtube.googleapis.com | rules/multisub.yaml:13 | 158 | 新增 | 大流量 | V9 视频接口 |
| DOMAIN,youtubeembeddedplayer.googleapis.com | rules/multisub.yaml:14 | 159 | 新增 | 大流量 | V9 嵌入接口 |
| DOMAIN,youtube-ui.l.google.com | rules/multisub.yaml:15 | 160 | 新增 | 大流量 | V9 视频界面 |
| DOMAIN,wide-youtube.l.google.com | rules/multisub.yaml:16 | 161 | 新增 | 大流量 | V9 视频服务 |
| DOMAIN,scholar.google.com | rules/scholar.yaml:3 | 162 | 学术搜索 | Ai+ | Q1 合并搜索出口 |
| DOMAIN,scholar.google.com.hk | rules/scholar.yaml:4 | 163 | 学术搜索 | Ai+ | Q1 合并搜索出口 |
| DOMAIN-SUFFIX,github.com | rules/dev.yaml:12、rules/multisub.yaml:18 | 195 | Ai+ | 大流量 | Q5 仓库 |
| DOMAIN-SUFFIX,githubusercontent.com | rules/dev.yaml:13、rules/multisub.yaml:19 | 196 | Ai+ | 大流量 | Q5 文件 |
| DOMAIN-SUFFIX,githubassets.com | rules/dev.yaml:14、rules/multisub.yaml:20 | 197 | Ai+ | 大流量 | Q5 静态资源 |
| DOMAIN-SUFFIX,github.io | rules/dev.yaml:15、rules/multisub.yaml:21 | 198 | Ai+ | 大流量 | Q5 托管页 |
| DOMAIN-SUFFIX,huggingface.co | rules/dev.yaml:22、rules/multisub.yaml:22 | 201 | Ai+ | 大流量 | Q5 模型 |
| DOMAIN-SUFFIX,hf.co | rules/dev.yaml:23、rules/multisub.yaml:23 | 202 | Ai+ | 大流量 | Q5 模型 |
| DOMAIN-SUFFIX,docker.io | rules/dev.yaml:24、rules/multisub.yaml:24 | 203 | Ai+ | 大流量 | Q5 镜像 |
| DOMAIN-SUFFIX,docker.com | rules/dev.yaml:25、rules/multisub.yaml:25 | 204 | Ai+ | 大流量 | Q5 容器服务 |
| DOMAIN-SUFFIX,localhost | rules/multisub.yaml:27 | 287 | 新增 | DIRECT | 本机服务 |
| DOMAIN-SUFFIX,local | rules/multisub.yaml:28 | 288 | 新增 | DIRECT | 局域网名称 |
| IP-CIDR,127.0.0.0/8 | rules/multisub.yaml:29 | 289 | 新增 | DIRECT | 回环 |
| IP-CIDR,10.0.0.0/8 | rules/multisub.yaml:30 | 290 | 新增 | DIRECT | 私网 |
| IP-CIDR,172.16.0.0/12 | rules/multisub.yaml:31 | 291 | 新增 | DIRECT | 私网 |
| IP-CIDR,192.168.0.0/16 | rules/multisub.yaml:32 | 292 | 新增 | DIRECT | 私网 |
| IP-CIDR,169.254.0.0/16 | rules/multisub.yaml:33 | 293 | 新增 | DIRECT | 链路本地 |
| IP-CIDR6,::1/128 | rules/multisub.yaml:34 | 294 | 新增 | DIRECT | 回环 |
| IP-CIDR6,fc00::/7 | rules/multisub.yaml:35 | 295 | 新增 | DIRECT | 私网 |
| IP-CIDR6,fe80::/10 | rules/multisub.yaml:36 | 296 | 新增 | DIRECT | 链路本地 |
| MATCH | rules/multisub.yaml:37 | 297 | 新增 | 漏网之鱼 | 仅在多源构建成功后启用 |

## 2026-12-13 单订阅无可用来源

仅在 `no-nodes` 和 `degraded` 生效。`rules/index.yml:1` 声明受保护目标，生成到 `dist/override.js:299`，`configureRules` 在匹配上游目标前按名称改写。表中脚本行号定位到不变的 `CUSTOM_RULES` 条件。旧列为常量目标，原来没有同名目标时会跳过，有同名目标时则沿用该目标。新列是两种退化模式实际注入的目标。

这里有 44 条条件变化，原条件无增删或相对移动。没有同名目标时新增注入 44 条，有全部同名目标时改目标 44 条。与多源 36 条分开计算，两种模式互斥。`Ai+` 已存在时组成员也改为仅 `REJECT`，其余上游组不改。`学术访问` 照旧按目标存在与否保留或跳过。

| 规则 | 来源文件与行号 | dist/override.js 行号 | 旧 | 新 | 原因 |
|---|---|---|---|---|---|
| DOMAIN,scholar.google.com | rules/scholar.yaml:3 | 14 | 学术搜索 | REJECT | 搜索无安全出口 |
| DOMAIN,scholar.google.com.hk | rules/scholar.yaml:4 | 15 | 学术搜索 | REJECT | 搜索无安全出口 |
| DOMAIN-SUFFIX,chatgpt.com | rules/ai.yaml:4 | 16 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,openai.com | rules/ai.yaml:5 | 17 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,oaistatic.com | rules/ai.yaml:6 | 18 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,oaiusercontent.com | rules/ai.yaml:7 | 19 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,oaistatsig.com | rules/ai.yaml:8 | 20 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,openai.fm | rules/ai.yaml:9 | 21 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,sora.com | rules/ai.yaml:10 | 22 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,challenges.cloudflare.com | rules/ai.yaml:11 | 23 | Ai+ | REJECT | 验证服务与 AI 同出口 |
| DOMAIN-SUFFIX,sagepub.com | rules/ai.yaml:14 | 24 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN,gene-structure.vercel.app | rules/ai.yaml:15 | 25 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN-SUFFIX,synapse.org | rules/ai.yaml:16 | 26 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN,repo-prod.prod.sagebase.org | rules/ai.yaml:17 | 27 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN-SUFFIX,alphafoldserver.com | rules/ai.yaml:18 | 28 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN-SUFFIX,google.com | rules/ai.yaml:24 | 29 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,googleapis.com | rules/ai.yaml:25 | 30 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,googleapis.cn | rules/ai.yaml:29 | 31 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,deepmind.com | rules/ai.yaml:30 | 32 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,gstatic.com | rules/ai.yaml:31 | 33 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,googleusercontent.com | rules/ai.yaml:32 | 34 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,ggpht.com | rules/ai.yaml:33 | 35 | Ai+ | REJECT | 防止 Google 流量直连 |
| DOMAIN-SUFFIX,claude.ai | rules/ai.yaml:39 | 36 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,claude.com | rules/ai.yaml:40 | 37 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,anthropic.com | rules/ai.yaml:41 | 38 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,claudeusercontent.com | rules/ai.yaml:42 | 39 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,grok.com | rules/ai.yaml:45 | 40 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,x.ai | rules/ai.yaml:46 | 41 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,x.com | rules/ai.yaml:47 | 42 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,perplexity.ai | rules/ai.yaml:50 | 43 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,poe.com | rules/ai.yaml:51 | 44 | Ai+ | REJECT | 防止无来源时直连 |
| DOMAIN-SUFFIX,nemoarchive.org | rules/ai.yaml:52 | 45 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN-SUFFIX,sure.am | rules/ai.yaml:53 | 46 | Ai+ | REJECT | 保持 Ai+ 的出口限制 |
| DOMAIN-SUFFIX,github.com | rules/dev.yaml:12 | 47 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,githubusercontent.com | rules/dev.yaml:13 | 48 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,githubassets.com | rules/dev.yaml:14 | 49 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,github.io | rules/dev.yaml:15 | 50 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,sourcegraph.com | rules/dev.yaml:16 | 51 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,githubcopilot.com | rules/dev.yaml:17 | 52 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,huggingface.co | rules/dev.yaml:22 | 53 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,hf.co | rules/dev.yaml:23 | 54 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,docker.io | rules/dev.yaml:24 | 55 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,docker.com | rules/dev.yaml:25 | 56 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
| DOMAIN-SUFFIX,cursor.sh | rules/dev.yaml:28 | 57 | Ai+ | REJECT | 单源开发规则随 Ai+ 拒绝 |
