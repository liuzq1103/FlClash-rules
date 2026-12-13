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
