// FlClash / Clash Verge Rev 客户端覆写脚本。按 Ctrl+F 搜索“自定义 1”看改域名示例，搜“自定义 7”改默认出口。
// 本文件由 python clash.py 生成。分流条件改 rules/，脚本逻辑改 templates/override.js.tpl，直接改生成物会被下次构建覆盖。
// 下方依次是单订阅规则表、多订阅规则表和单订阅缺少出口时的保护名单。添加订阅见“自定义 6”，请勿在这里填写地址或凭据。
// 服务器使用 dist/server-policy.yaml。mihomoctl 1.4.1 即使启用 --flclash-compat 也会拒绝本脚本的 __flclashRules 标记。

const SCRIPT_VERSION = "1.1.1";
const CUSTOM_RULES = [
  "DOMAIN-SUFFIX,doubleclick.net,REJECT",
  "DOMAIN-SUFFIX,googlesyndication.com,REJECT",
  "DOMAIN-SUFFIX,googleadservices.com,REJECT",
  "DOMAIN,sb.scorecardresearch.com,REJECT",
  "DOMAIN,sea-ad-single-cell-profiling.s3.amazonaws.com,DIRECT",
  "DOMAIN-SUFFIX,ncbi.nlm.nih.gov,DIRECT",
  "DOMAIN,scholar.google.com,学术搜索",
  "DOMAIN,scholar.google.com.hk,学术搜索",
  "DOMAIN-SUFFIX,chatgpt.com,Ai+",
  "DOMAIN-SUFFIX,openai.com,Ai+",
  "DOMAIN-SUFFIX,oaistatic.com,Ai+",
  "DOMAIN-SUFFIX,oaiusercontent.com,Ai+",
  "DOMAIN-SUFFIX,oaistatsig.com,Ai+",
  "DOMAIN-SUFFIX,openai.fm,Ai+",
  "DOMAIN-SUFFIX,sora.com,Ai+",
  "DOMAIN-SUFFIX,challenges.cloudflare.com,Ai+",
  "DOMAIN-SUFFIX,sagepub.com,Ai+",
  "DOMAIN,gene-structure.vercel.app,Ai+",
  "DOMAIN-SUFFIX,synapse.org,Ai+",
  "DOMAIN,repo-prod.prod.sagebase.org,Ai+",
  "DOMAIN-SUFFIX,alphafoldserver.com,Ai+",
  "DOMAIN-SUFFIX,google.com,Ai+",
  "DOMAIN-SUFFIX,googleapis.com,Ai+",
  "DOMAIN-SUFFIX,googleapis.cn,Ai+",
  "DOMAIN-SUFFIX,deepmind.com,Ai+",
  "DOMAIN-SUFFIX,gstatic.com,Ai+",
  "DOMAIN-SUFFIX,googleusercontent.com,Ai+",
  "DOMAIN-SUFFIX,ggpht.com,Ai+",
  "DOMAIN-SUFFIX,claude.ai,Ai+",
  "DOMAIN-SUFFIX,claude.com,Ai+",
  "DOMAIN-SUFFIX,anthropic.com,Ai+",
  "DOMAIN-SUFFIX,claudeusercontent.com,Ai+",
  "DOMAIN-SUFFIX,grok.com,Ai+",
  "DOMAIN-SUFFIX,x.ai,Ai+",
  "DOMAIN-SUFFIX,x.com,Ai+",
  "DOMAIN-SUFFIX,perplexity.ai,Ai+",
  "DOMAIN-SUFFIX,poe.com,Ai+",
  "DOMAIN-SUFFIX,nemoarchive.org,Ai+",
  "DOMAIN-SUFFIX,sure.am,Ai+",
  "DOMAIN-SUFFIX,github.com,Ai+",
  "DOMAIN-SUFFIX,githubusercontent.com,Ai+",
  "DOMAIN-SUFFIX,githubassets.com,Ai+",
  "DOMAIN-SUFFIX,github.io,Ai+",
  "DOMAIN-SUFFIX,sourcegraph.com,Ai+",
  "DOMAIN-SUFFIX,githubcopilot.com,Ai+",
  "DOMAIN-SUFFIX,huggingface.co,Ai+",
  "DOMAIN-SUFFIX,hf.co,Ai+",
  "DOMAIN-SUFFIX,docker.io,Ai+",
  "DOMAIN-SUFFIX,docker.com,Ai+",
  "DOMAIN-SUFFIX,cursor.sh,Ai+",
  "DOMAIN-SUFFIX,science.org,学术访问",
  "DOMAIN-SUFFIX,pnas.org,学术访问",
  "DOMAIN-SUFFIX,oup.com,学术访问",
  "DOMAIN-SUFFIX,tandfonline.com,学术访问",
  "DOMAIN-SUFFIX,cell.com,学术访问",
  "DOMAIN-SUFFIX,wiley.com,学术访问",
  "DOMAIN-SUFFIX,nature.com,学术访问",
  "DOMAIN-SUFFIX,springer.com,学术访问",
  "DOMAIN-SUFFIX,springernature.com,学术访问",
  "DOMAIN-SUFFIX,acs.org,学术访问",
  "DOMAIN-SUFFIX,ieee.org,学术访问",
  "DOMAIN-SUFFIX,aps.org,学术访问",
  "DOMAIN-SUFFIX,taylorandfrancis.com,学术访问",
  "DOMAIN-SUFFIX,webofscience.com,学术访问",
  "DOMAIN-SUFFIX,webofknowledge.com,学术访问",
  "DOMAIN-SUFFIX,clarivate.com,学术访问",
  "DOMAIN-SUFFIX,scopus.com,学术访问",
  "DOMAIN-SUFFIX,sciencedirect.com,学术访问",
  "DOMAIN-SUFFIX,sciencedirectassets.com,学术访问",
  "DOMAIN-SUFFIX,els-cdn.com,学术访问",
  "DOMAIN-SUFFIX,elsevier.com,学术访问",
  "DOMAIN-SUFFIX,cellchat.org,学术访问",
  "DOMAIN-SUFFIX,cancerserumatlas.com,学术访问",
  "DOMAIN-SUFFIX,tailscale.com,DIRECT",
  "DOMAIN-SUFFIX,tailscale.io,DIRECT",
  "DOMAIN-SUFFIX,ts.net,DIRECT",
  "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
  "IP-CIDR6,fd7a:115c:a1e0::/48,DIRECT,no-resolve",
  "DOMAIN-SUFFIX,bing.com,DIRECT",
  "DOMAIN-SUFFIX,microsoft.com,DIRECT",
  "DOMAIN-SUFFIX,xboxlive.com,DIRECT",
  "DOMAIN,cc-ext-prod-pkgs.s3.amazonaws.com,DIRECT",
  "DOMAIN-SUFFIX,10xfotolia.com,DIRECT",
  "DOMAIN-SUFFIX,2o7.net,DIRECT",
  "DOMAIN-SUFFIX,acrobat.com,DIRECT",
  "DOMAIN-SUFFIX,adbecrsl.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-aemassets-value.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-audience-finder.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-video-partner-finder.com,DIRECT",
  "DOMAIN-SUFFIX,adobe.com,DIRECT",
  "DOMAIN-SUFFIX,adobe.io,DIRECT",
  "DOMAIN-SUFFIX,adobe.ly,DIRECT",
  "DOMAIN-SUFFIX,adobeaemcloud.com,DIRECT",
  "DOMAIN-SUFFIX,adobeaemcloud.net,DIRECT",
  "DOMAIN-SUFFIX,adobeawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobecc.com,DIRECT",
  "DOMAIN-SUFFIX,adobecce.com,DIRECT",
  "DOMAIN-SUFFIX,adobeccstatic.com,DIRECT",
  "DOMAIN-SUFFIX,adobecontent.io,DIRECT",
  "DOMAIN-SUFFIX,adobecreativityawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobedc.cn,DIRECT",
  "DOMAIN-SUFFIX,adobedc.net,DIRECT",
  "DOMAIN-SUFFIX,adobedemo.com,DIRECT",
  "DOMAIN-SUFFIX,adobedtm.com,DIRECT",
  "DOMAIN-SUFFIX,adobeexchange.com,DIRECT",
  "DOMAIN-SUFFIX,adobeexperienceawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobegov.com,DIRECT",
  "DOMAIN-SUFFIX,adobehiddentreasures.com,DIRECT",
  "DOMAIN-SUFFIX,adobejanus.com,DIRECT",
  "DOMAIN-SUFFIX,adobeku.com,DIRECT",
  "DOMAIN-SUFFIX,adobelanding.com,DIRECT",
  "DOMAIN-SUFFIX,adobelogin.com,DIRECT",
  "DOMAIN-SUFFIX,adobeoobe.com,DIRECT",
  "DOMAIN-SUFFIX,adobeplatinumclub.com,DIRECT",
  "DOMAIN-SUFFIX,adobeprojectm.com,DIRECT",
  "DOMAIN-SUFFIX,adobesc.com,DIRECT",
  "DOMAIN-SUFFIX,adobesign.com,DIRECT",
  "DOMAIN-SUFFIX,adobesigncdn.com,DIRECT",
  "DOMAIN-SUFFIX,adobespark.com,DIRECT",
  "DOMAIN-SUFFIX,adobess.com,DIRECT",
  "DOMAIN-SUFFIX,adobestock.com,DIRECT",
  "DOMAIN-SUFFIX,adobetag.com,DIRECT",
  "DOMAIN-SUFFIX,adobetarget.com,DIRECT",
  "DOMAIN-SUFFIX,adobetcstrialdvd.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcomm.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcommcallback.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcommdemo.com,DIRECT",
  "DOMAIN-SUFFIX,adobexdplatform.com,DIRECT",
  "DOMAIN-SUFFIX,assetsadobe.com,DIRECT",
  "DOMAIN-SUFFIX,authorxml.com,DIRECT",
  "DOMAIN,bam.nr-data.net,DIRECT"
];
const MULTI_RULES = [
  "DOMAIN-SUFFIX,doubleclick.net,REJECT",
  "DOMAIN-SUFFIX,googlesyndication.com,REJECT",
  "DOMAIN-SUFFIX,googleadservices.com,REJECT",
  "DOMAIN,sb.scorecardresearch.com,REJECT",
  "DOMAIN,sea-ad-single-cell-profiling.s3.amazonaws.com,DIRECT",
  "DOMAIN-SUFFIX,ncbi.nlm.nih.gov,DIRECT",
  "DOMAIN,dl.google.com,大流量",
  "DOMAIN-SUFFIX,youtube.com,大流量",
  "DOMAIN-SUFFIX,youtu.be,大流量",
  "DOMAIN-SUFFIX,youtube-nocookie.com,大流量",
  "DOMAIN-SUFFIX,youtubekids.com,大流量",
  "DOMAIN-SUFFIX,ytimg.com,大流量",
  "DOMAIN-SUFFIX,googlevideo.com,大流量",
  "DOMAIN,youtubei.googleapis.com,大流量",
  "DOMAIN,yt3.ggpht.com,大流量",
  "DOMAIN,yt3.googleusercontent.com,大流量",
  "DOMAIN-SUFFIX,yt.be,大流量",
  "DOMAIN,youtube.googleapis.com,大流量",
  "DOMAIN,youtubeembeddedplayer.googleapis.com,大流量",
  "DOMAIN,youtube-ui.l.google.com,大流量",
  "DOMAIN,wide-youtube.l.google.com,大流量",
  "DOMAIN,scholar.google.com,Ai+",
  "DOMAIN,scholar.google.com.hk,Ai+",
  "DOMAIN-SUFFIX,chatgpt.com,Ai+",
  "DOMAIN-SUFFIX,openai.com,Ai+",
  "DOMAIN-SUFFIX,oaistatic.com,Ai+",
  "DOMAIN-SUFFIX,oaiusercontent.com,Ai+",
  "DOMAIN-SUFFIX,oaistatsig.com,Ai+",
  "DOMAIN-SUFFIX,openai.fm,Ai+",
  "DOMAIN-SUFFIX,sora.com,Ai+",
  "DOMAIN-SUFFIX,challenges.cloudflare.com,Ai+",
  "DOMAIN-SUFFIX,sagepub.com,Ai+",
  "DOMAIN,gene-structure.vercel.app,Ai+",
  "DOMAIN-SUFFIX,synapse.org,Ai+",
  "DOMAIN,repo-prod.prod.sagebase.org,Ai+",
  "DOMAIN-SUFFIX,alphafoldserver.com,Ai+",
  "DOMAIN-SUFFIX,google.com,Ai+",
  "DOMAIN-SUFFIX,googleapis.com,Ai+",
  "DOMAIN-SUFFIX,googleapis.cn,Ai+",
  "DOMAIN-SUFFIX,deepmind.com,Ai+",
  "DOMAIN-SUFFIX,gstatic.com,Ai+",
  "DOMAIN-SUFFIX,googleusercontent.com,Ai+",
  "DOMAIN-SUFFIX,ggpht.com,Ai+",
  "DOMAIN-SUFFIX,claude.ai,Ai+",
  "DOMAIN-SUFFIX,claude.com,Ai+",
  "DOMAIN-SUFFIX,anthropic.com,Ai+",
  "DOMAIN-SUFFIX,claudeusercontent.com,Ai+",
  "DOMAIN-SUFFIX,grok.com,Ai+",
  "DOMAIN-SUFFIX,x.ai,Ai+",
  "DOMAIN-SUFFIX,x.com,Ai+",
  "DOMAIN-SUFFIX,perplexity.ai,Ai+",
  "DOMAIN-SUFFIX,poe.com,Ai+",
  "DOMAIN-SUFFIX,nemoarchive.org,Ai+",
  "DOMAIN-SUFFIX,sure.am,Ai+",
  "DOMAIN-SUFFIX,github.com,大流量",
  "DOMAIN-SUFFIX,githubusercontent.com,大流量",
  "DOMAIN-SUFFIX,githubassets.com,大流量",
  "DOMAIN-SUFFIX,github.io,大流量",
  "DOMAIN-SUFFIX,sourcegraph.com,Ai+",
  "DOMAIN-SUFFIX,githubcopilot.com,Ai+",
  "DOMAIN-SUFFIX,huggingface.co,大流量",
  "DOMAIN-SUFFIX,hf.co,大流量",
  "DOMAIN-SUFFIX,docker.io,大流量",
  "DOMAIN-SUFFIX,docker.com,大流量",
  "DOMAIN-SUFFIX,cursor.sh,Ai+",
  "DOMAIN-SUFFIX,science.org,学术访问",
  "DOMAIN-SUFFIX,pnas.org,学术访问",
  "DOMAIN-SUFFIX,oup.com,学术访问",
  "DOMAIN-SUFFIX,tandfonline.com,学术访问",
  "DOMAIN-SUFFIX,cell.com,学术访问",
  "DOMAIN-SUFFIX,wiley.com,学术访问",
  "DOMAIN-SUFFIX,nature.com,学术访问",
  "DOMAIN-SUFFIX,springer.com,学术访问",
  "DOMAIN-SUFFIX,springernature.com,学术访问",
  "DOMAIN-SUFFIX,acs.org,学术访问",
  "DOMAIN-SUFFIX,ieee.org,学术访问",
  "DOMAIN-SUFFIX,aps.org,学术访问",
  "DOMAIN-SUFFIX,taylorandfrancis.com,学术访问",
  "DOMAIN-SUFFIX,webofscience.com,学术访问",
  "DOMAIN-SUFFIX,webofknowledge.com,学术访问",
  "DOMAIN-SUFFIX,clarivate.com,学术访问",
  "DOMAIN-SUFFIX,scopus.com,学术访问",
  "DOMAIN-SUFFIX,sciencedirect.com,学术访问",
  "DOMAIN-SUFFIX,sciencedirectassets.com,学术访问",
  "DOMAIN-SUFFIX,els-cdn.com,学术访问",
  "DOMAIN-SUFFIX,elsevier.com,学术访问",
  "DOMAIN-SUFFIX,cellchat.org,学术访问",
  "DOMAIN-SUFFIX,cancerserumatlas.com,学术访问",
  "DOMAIN-SUFFIX,tailscale.com,DIRECT",
  "DOMAIN-SUFFIX,tailscale.io,DIRECT",
  "DOMAIN-SUFFIX,ts.net,DIRECT",
  "IP-CIDR,100.64.0.0/10,DIRECT,no-resolve",
  "IP-CIDR6,fd7a:115c:a1e0::/48,DIRECT,no-resolve",
  "DOMAIN-SUFFIX,bing.com,DIRECT",
  "DOMAIN-SUFFIX,microsoft.com,DIRECT",
  "DOMAIN-SUFFIX,xboxlive.com,DIRECT",
  "DOMAIN,cc-ext-prod-pkgs.s3.amazonaws.com,DIRECT",
  "DOMAIN-SUFFIX,10xfotolia.com,DIRECT",
  "DOMAIN-SUFFIX,2o7.net,DIRECT",
  "DOMAIN-SUFFIX,acrobat.com,DIRECT",
  "DOMAIN-SUFFIX,adbecrsl.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-aemassets-value.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-audience-finder.com,DIRECT",
  "DOMAIN-SUFFIX,adobe-video-partner-finder.com,DIRECT",
  "DOMAIN-SUFFIX,adobe.com,DIRECT",
  "DOMAIN-SUFFIX,adobe.io,DIRECT",
  "DOMAIN-SUFFIX,adobe.ly,DIRECT",
  "DOMAIN-SUFFIX,adobeaemcloud.com,DIRECT",
  "DOMAIN-SUFFIX,adobeaemcloud.net,DIRECT",
  "DOMAIN-SUFFIX,adobeawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobecc.com,DIRECT",
  "DOMAIN-SUFFIX,adobecce.com,DIRECT",
  "DOMAIN-SUFFIX,adobeccstatic.com,DIRECT",
  "DOMAIN-SUFFIX,adobecontent.io,DIRECT",
  "DOMAIN-SUFFIX,adobecreativityawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobedc.cn,DIRECT",
  "DOMAIN-SUFFIX,adobedc.net,DIRECT",
  "DOMAIN-SUFFIX,adobedemo.com,DIRECT",
  "DOMAIN-SUFFIX,adobedtm.com,DIRECT",
  "DOMAIN-SUFFIX,adobeexchange.com,DIRECT",
  "DOMAIN-SUFFIX,adobeexperienceawards.com,DIRECT",
  "DOMAIN-SUFFIX,adobegov.com,DIRECT",
  "DOMAIN-SUFFIX,adobehiddentreasures.com,DIRECT",
  "DOMAIN-SUFFIX,adobejanus.com,DIRECT",
  "DOMAIN-SUFFIX,adobeku.com,DIRECT",
  "DOMAIN-SUFFIX,adobelanding.com,DIRECT",
  "DOMAIN-SUFFIX,adobelogin.com,DIRECT",
  "DOMAIN-SUFFIX,adobeoobe.com,DIRECT",
  "DOMAIN-SUFFIX,adobeplatinumclub.com,DIRECT",
  "DOMAIN-SUFFIX,adobeprojectm.com,DIRECT",
  "DOMAIN-SUFFIX,adobesc.com,DIRECT",
  "DOMAIN-SUFFIX,adobesign.com,DIRECT",
  "DOMAIN-SUFFIX,adobesigncdn.com,DIRECT",
  "DOMAIN-SUFFIX,adobespark.com,DIRECT",
  "DOMAIN-SUFFIX,adobess.com,DIRECT",
  "DOMAIN-SUFFIX,adobestock.com,DIRECT",
  "DOMAIN-SUFFIX,adobetag.com,DIRECT",
  "DOMAIN-SUFFIX,adobetarget.com,DIRECT",
  "DOMAIN-SUFFIX,adobetcstrialdvd.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcomm.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcommcallback.com,DIRECT",
  "DOMAIN-SUFFIX,adobetechcommdemo.com,DIRECT",
  "DOMAIN-SUFFIX,adobexdplatform.com,DIRECT",
  "DOMAIN-SUFFIX,assetsadobe.com,DIRECT",
  "DOMAIN-SUFFIX,authorxml.com,DIRECT",
  "DOMAIN,bam.nr-data.net,DIRECT",
  "DOMAIN-SUFFIX,localhost,DIRECT",
  "DOMAIN-SUFFIX,local,DIRECT",
  "IP-CIDR,127.0.0.0/8,DIRECT,no-resolve",
  "IP-CIDR,10.0.0.0/8,DIRECT,no-resolve",
  "IP-CIDR,172.16.0.0/12,DIRECT,no-resolve",
  "IP-CIDR,192.168.0.0/16,DIRECT,no-resolve",
  "IP-CIDR,169.254.0.0/16,DIRECT,no-resolve",
  "IP-CIDR6,::1/128,DIRECT,no-resolve",
  "IP-CIDR6,fc00::/7,DIRECT,no-resolve",
  "IP-CIDR6,fe80::/10,DIRECT,no-resolve",
  "MATCH,漏网之鱼"
];
const REJECT_WHEN_UNAVAILABLE = ["Ai+", "学术搜索"];
const MULTI_GITHUB_CONDITIONS = ["DOMAIN-SUFFIX,github.com", "DOMAIN-SUFFIX,githubusercontent.com", "DOMAIN-SUFFIX,githubassets.com", "DOMAIN-SUFFIX,github.io"];

// 【自定义 1】给网站指定出口，或为某个子域名单独分流（CUSTOMIZE 1）
//
// 先看自己使用哪张表。普通订阅走 CUSTOM_RULES，脚本把能生效的自定义规则放在上游规则之前。
// 多源专用配置走 MULTI_RULES，脚本会替换整张规则表，不合并各家订阅的分组和规则。
// 同一个域名出现在两张表里很正常。例如 Scholar 单源走“学术搜索”，多源走 Ai+。
//
// 一条规则怎么读
//   DOMAIN,download.example,大流量              只匹配 download.example 这个主机。
//   DOMAIN-SUFFIX,journal.example,学术访问       同时匹配 journal.example 和它的各级子域名。
//   IP-CIDR,192.168.0.0/16,DIRECT,no-resolve   匹配这个地址段，不为匹配该条规则额外解析域名。
//   MATCH,漏网之鱼                              前面都未命中才走这里，必须放在最后。
// 内核按顺序采用第一条命中的规则。精确域名不会自动优先。若 example 的后缀规则排在前面，
// download.example 就会先命中它。因此排查“改了没效果”时，也要搜索目标域名的上级后缀。
//
// 例一  期刊网站默认走校园网，需要时能手选 Ai+
// 在 rules/academic.yaml 的 payload 下，照相邻条目的缩进添加下面这一行。
//   - DOMAIN-SUFFIX,journal.example
// 这里只填条件。构建器会按 rules/index.yml 的 target 补上“学术访问”。只想匹配期刊首页主机，
// 不想连带改变静态资源子域名时，改用 DOMAIN,journal.example。域名里不要写协议、端口或路径。
//
// 例二  多源下只让某个下载主机走大流量，单源保持原样
// 在 rules/multisub.yaml 的 exceptions 下添加下面这一行。
//   - DOMAIN,download.example
// 构建器会把它放在 Custom-Priority 后面、普通 AI 后缀规则前面。现有 dl.google.com 可作参照。
// 如果条件已在 rules/dev.yaml 且原目标是 Ai+，把原条件原样列到 bulk，多源会原位改目标。
// 不要再往 exceptions 重复添加。private 放本地直连条件，地址段需要 no-resolve，final 保留兜底。
//
// 其他常用入口（路径均相对于本项目的构建目录）
//   rules/reject.yaml     拦截。rules/priority.yaml 放需要优先直连的例外。
//   rules/ai.yaml         AI 服务。rules/scholar.yaml 放学术搜索，和期刊全文访问分开维护。
//   rules/direct.yaml     普通直连。若已被较早的后缀覆盖，先处理匹配顺序。
//   rules/index.yml       决定各文件的顺序、适用产物 artifacts、客户端 target 和服务器 server-target。
//   clash.py              expand_multi_rules 负责多源例外插入、开发服务分流及 Scholar 改目标。
// 修改共享规则前先看 artifacts，避免连带改变服务器。已有条件要换组时先查原位置，避免两个组重复声明。
//
// 修改后，在含本版 clash.py 的目录依次运行
//   python clash.py --check-rules       检查规则格式、重复和顺序遮挡，不写文件。
//   python clash.py                     重新生成客户端脚本和服务器策略。
//   python clash.py --check             核对磁盘产物与当前源码是否一致。
//   node --test tests/*.js              验证规则顺序、组成员和重复执行等行为。
//   python -m unittest discover -s tests
// 用 git diff -- rules dist 检查变化。增删、移动或改目标时，在 RULES-CHANGELOG.md 登记源文件和
// 生成物行号，并核对 tests/test_rule_record.py。最后将新版脚本重新导入客户端，先预览再切换。

// 【自定义 2】策略组名称、Google 组别名和探测地址（CUSTOMIZE 2）
// 规则最后的目标、组的 name 和其他组的 proxies 成员靠名称关联。改显示名也可能断开引用。
// 若要改名，应一起检查 rules/index.yml、clash.py、configureAiGroups、multiGroups 和对应校验。
// SCRIPT_VERSION 是单订阅结果标记，多源版本写在 configureMulti。改版本号不会切换模式。
const AI_GROUP = "Ai+";
const AI_STABLE_GROUP = "Ai稳定选择";
const AI_AUTO_GROUP = "Ai测速备用";
const LEGACY_AI_AUTO_GROUP = "Ai自动选择";
const SCHOLAR_GROUP = "学术搜索";
const ACADEMIC_GROUP = "学术访问";
const FALLBACK_GROUP = "漏网之鱼";
const CREATED_AI_WARNING = `subscription had no ${AI_GROUP} group; created it`;

// 仅限单订阅。假设上游将 Google 分组命名为“Google 服务”，可把下面的数组改成
// ["google", "google 服务"]。比较时去掉两端空格、转成小写，再匹配完整名称，图标也算名称的一部分。
// 命中的整个组都会改用两个 AI 选项。上游自己指向这个组的规则也会受影响。
// 如果只想改某个域名，请回到“自定义 1”改条件，避免改变整个组。
const GOOGLE_GROUP_NAMES = ["google"];

// AI_PROBE_URL 给 AI 组测速，预期 HTTP 200。AI_PROBE_URL_BACKUP 供多源来源和大流量组探测，
// 预期 HTTP 204。名字里有 BACKUP 并不表示第一个地址失败后会自动切到第二个地址。
// 换地址时要同步检查 configureAiGroups、configureSources、multiGroups 中的 expected-status。
// 例如把预期返回 204 的地址填到仍要求 200 的组里，能连通也可能被判失败。还要同步检查
// clash.py 与 tests/override.test.js 中允许的探针地址。探针成功无法证明账号权限或出口位置。
const AI_PROBE_URL = "https://chatgpt.com/cdn-cgi/trace";
const AI_PROBE_URL_BACKUP = "https://www.gstatic.com/generate_204";

// 【自定义 3】识别美国节点、排除公告和流量提示（CUSTOMIZE 3）
// 节点没显示时，先检查名称是否命中 AI_INCLUDE_SOURCE，再检查是否被 AI_EXCLUDE_SOURCE 排除。
// 匹配依据是名称，不能鉴定真实出口。以下示例均为合成名称，测试时也请使用虚构数据。
//   US-01、USA 02、美国-合成-01  应入选。Russia、Australia、Use-Case 不应仅因含有 us 而入选。
// US_TOKEN 负责右边界，AI_INCLUDE_SOURCE 中的 (?:^|[^a-z]) 负责左边界。不要只写裸的 us。
// 新增一种明确的美国标签时，在 AI_INCLUDE_SOURCE 的外层括号内用 | 增加一个备选表达式，
// 同步检查 clash.py 的 AI_INCLUDE_FILTER。这里先经过 JS 字符串解析，匹配字面量点号要写 "\\."。
// 内联节点用带 i 标志的 RegExp，动态来源用 coreFilter 拼上忽略大小写标志。多源还要匹配来源前缀。
// 请同时测试原名、[gw] 前缀、[nano] 前缀及容易误命中的反例，参见 tests/multisub.test.js。
const US_TOKEN = "(?:us|usa)(?:[^a-z]|$)";
const AI_INCLUDE_SOURCE = `(?:🇺🇸|美国|美國|america|united[ -]?states|u\\.s\\.a\\.?|(?:^|[^a-z])${US_TOKEN})`;
// 过滤伪装成节点的套餐说明、剩余流量、到期日期等。该表达式也会影响多源大流量候选。
// 例如要排除“到期 2099-12-31”，要同时检查“美国 永不过期 合成-01”仍能入选。
// 新增关键词时优先匹配明确的分隔符或数字格式，避免误删名字中恰好含相同字词的正常节点。
const AI_EXCLUDE_SOURCE = "(?:🇺🇳|剩余流量|流量剩余|距离下次重置|重置剩余|到期时间|过期时间|套餐到期|套餐提示|订阅信息|(?:^|[\\s|_\\-【】()（）])(?:expire|traffic|sync|reset|官网|套餐|订阅|更新|客服|网址)(?:[\\s:：|_\\-\\d【】()（）]|$)|(?:到期|过期|重置)[:：\\s_|-]*\\d{4}|剩余[:：\\s_|-]*\\d)";

const AI_INCLUDE = new RegExp(AI_INCLUDE_SOURCE, "i");
const AI_EXCLUDE = new RegExp(AI_EXCLUDE_SOURCE, "i");

const coreFilter = (source) => `(?i)${source}`;

// 即便名称含美国标记，直连、拒绝、DNS 等特殊类型也不应作为 AI 出口。
// 这里也会生成多源的 exclude-type。添加类型前确认它应当在这两处同时排除。
const NON_PROXY_TYPES = new Set([
  "direct",
  "reject",
  "reject-drop",
  "pass",
  "pass-name",
  "compatible",
  "dns-out",
  "dns-in",
]);

function groupByName(config, name) {
  const groups = Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [];
  return groups.find((group) => group && group.name === name);
}

function providerNames(config) {
  // 覆写时只能取得动态来源的键名，实际节点要等内核加载。键存在不能证明美国池里有候选。
  const providers = config["proxy-providers"];
  if (!providers || typeof providers !== "object" || Array.isArray(providers)) return [];
  return Object.keys(providers).filter((name) => typeof name === "string" && name);
}

function eligibleAiNodes(config) {
  // 按原订阅顺序筛选，同名候选只保留第一次。这里排序会改变“去重后的第一个手选候选”。
  // 这里只给组生成名称列表，不改写原始 proxies 中的节点定义。
  if (!Array.isArray(config.proxies)) return [];
  const seen = new Set();
  return config.proxies
    .filter((proxy) => proxy && typeof proxy.name === "string" && proxy.name)
    .filter((proxy) => !NON_PROXY_TYPES.has(String(proxy.type || "").toLowerCase()))
    .map((proxy) => proxy.name)
    // 必须命中美国标记且不含公告。名称中同时出现其他地区词时，当前逻辑仍以美国标记为准。
    .filter((name) => AI_INCLUDE.test(name) && !AI_EXCLUDE.test(name))
    .filter((name) => {
      if (seen.has(name)) return false;
      seen.add(name);
      return true;
    });
}

// 单订阅兼容处理。仅当 Apple 与 AppleDev 两个规则来源共用同一非空缓存路径时，
// 为 Apple 单独指定文件，避免缓存冲突。这里处理的是 rule-providers（规则），
// 下面 configureSources 处理的是 proxy-providers（节点），两者不能混用。
function fixProviderPaths(config) {
  const providers = config["rule-providers"];
  if (!providers || typeof providers !== "object") return;
  const apple = providers.Apple;
  const appleDev = providers.AppleDev;
  if (apple && appleDev && apple.path && apple.path === appleDev.path) {
    apple.path = "./providers/rule/Apple.yaml";
  }
}

// 清理旧组前，检查其他组的成员列表、来源列表和上游规则目标中是否还出现这个名称。
// 如果只删除组而保留对它的引用，内核可能因为找不到目标而拒绝加载整份配置。
function isGroupReferenced(config, name) {
  for (const group of Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : []) {
    if (!group || group.name === name) continue;
    if (Array.isArray(group.proxies) && group.proxies.includes(name)) return true;
    if (Array.isArray(group.use) && group.use.includes(name)) return true;
  }
  for (const rule of Array.isArray(config.rules) ? config.rules : []) {
    if (typeof rule !== "string") continue;
    if (ruleTarget(rule) === name) return true;
  }
  return false;
}

// 重复运行时先移除下面四个同名组，再按当前配置重建，避免每次都多一套组。
// 手动改这四个组的生成结果会在下次执行时丢失，长期修改请改 configureAiGroups。
// 旧版的“Ai自动选择”不会重建，只有确认没有其他地方引用它才移除。
function removeGeneratedGroups(config) {
  const removable = new Set([
    AI_STABLE_GROUP,
    AI_AUTO_GROUP,
    SCHOLAR_GROUP,
    ACADEMIC_GROUP,
  ]);
  if (!isGroupReferenced(config, LEGACY_AI_AUTO_GROUP)) {
    removable.add(LEGACY_AI_AUTO_GROUP);
  }
  config["proxy-groups"] = config["proxy-groups"].filter(
    (group) => group && !removable.has(group.name),
  );
}

function insertGroupsBeforeAi(config, groups) {
  const aiIndex = config["proxy-groups"].findIndex(
    (group) => group && group.name === AI_GROUP,
  );
  config["proxy-groups"].splice(aiIndex, 0, ...groups);
}

// 单订阅的 Google 组只保留“Ai稳定选择”和“Ai测速备用”。这里替换整个成员列表，
// 避免客户端沿用旧选项时仍能选到其他出口。不会删除原始节点，也不会新建缺失的 Google 组。
// 要识别不同的组名，修改上方 GOOGLE_GROUP_NAMES。要换成员顺序，还要检查 validateResult。
function configureGoogleGroup(config) {
  const groups = Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [];
  let rewritten = 0;
  for (const group of groups) {
    if (!group || typeof group.name !== "string") continue;
    if (!GOOGLE_GROUP_NAMES.includes(group.name.trim().toLowerCase())) continue;
    group.type = "select";
    group.proxies = [AI_STABLE_GROUP, AI_AUTO_GROUP];
    // 仅替换 proxies 还不够。清掉 use、自动纳入节点的开关和旧默认选择，
    // 防止内核把未经筛选的来源节点再加入这个组。
    for (const key of [
      "include-all",
      "include-all-proxies",
      "include-all-providers",
      "use",
      "filter",
      "exclude-filter",
      "exclude-type",
      "default-selected",
      "empty-fallback",
    ]) delete group[key];
    rewritten += 1;
  }
  return rewritten;
}

// 【自定义 4】单订阅的手选、测速、学术搜索和学术访问（CUSTOMIZE 4）
// 普通订阅只改这里。多源策略组由 multiGroups 单独生成，详见“自定义 7”。
// 修改组成员或默认顺序后，同步核对 clash.py 中的 configure_ai_groups 和下方 validateResult。
// 若构造出的成员顺序不符合校验，main 会返回原输入，预览里可能看不到任何改动。
function configureAiGroups(config, ai, source) {
  // Ai稳定选择用 select，供手动固定节点。Ai测速备用用 url-test，从同一批候选里按延迟选取。
  // 两者在 Ai+ 中是并列选项，手选节点失效时不会因为有“备用”两个字就自动改选测速组。
  // 下方参数只用于测速组。interval 单位是秒，300 表示 5 分钟，改为 600 就是 10 分钟。
  // timeout 是单次探测超时，8000 毫秒即 8 秒。tolerance 是延迟容差，单位也是毫秒。
  // 想减少延迟小幅波动导致的切换，可适当提高 tolerance。它不控制单次请求的超时时间。
  // lazy 为 true 时采用按需探测，不能据此假定闲置期间也严格每 5 分钟发起一次探测。
  const aiStable = {
    name: AI_STABLE_GROUP,
    type: "select",
  };
  const aiAuto = {
    name: AI_AUTO_GROUP,
    type: "url-test",
    url: AI_PROBE_URL,
    interval: 300,
    tolerance: 50,
    lazy: true,
    timeout: 8000,
    "max-failed-times": 2,
    "expected-status": 200,
  };
  if (source.nodes) {
    // 内联订阅已经能枚举候选。分别复制列表，避免后续调整一个组时连带修改另一个组。
    aiStable.proxies = [...source.nodes];
    aiAuto.proxies = [...source.nodes];
  } else {
    // 动态订阅只写来源键名 use 和正反两组过滤条件，由内核加载节点后筛选。
    // 过滤后一个节点都没有时，手选和测速组都必须拒绝连接，避免空池意外走直连。
    const includeFilter = coreFilter(AI_INCLUDE_SOURCE);
    const excludeFilter = coreFilter(AI_EXCLUDE_SOURCE);
    for (const group of [aiStable, aiAuto]) {
      group.use = [...source.providers];
      group.filter = includeFilter;
      group["exclude-filter"] = excludeFilter;
      group["empty-fallback"] = "REJECT";
    }
  }
  // “学术搜索”让 Scholar 跟 AI 共用美国出口。“学术访问”用于期刊全文，首选 DIRECT 以利用校园授权。
  // 临时需要代理时，直接在客户端把“学术访问”切到 Ai+。若在这里调换顺序，则会改变整个组的首选项。
  const scholar = {
    name: SCHOLAR_GROUP,
    type: "select",
    proxies: [AI_STABLE_GROUP, AI_AUTO_GROUP],
  };
  const academic = {
    name: ACADEMIC_GROUP,
    type: "select",
    proxies: ["DIRECT", AI_GROUP],
  };
  insertGroupsBeforeAi(config, [aiStable, aiAuto, scholar, academic]);

  // Ai+ 只负责在两个子组间手选，实际筛选由子组完成。上游即使给了同名测速组，也统一改成 select。
  // 需要默认测速时，要一起检查 Ai+、学术搜索和 Google 三处成员顺序，避免相关服务走不同出口。
  // 不要把未经筛选的来源直接挂在 Ai+ 上。遗留的 use 或 include-all 会绕开子组的美国筛选。
  ai.type = "select";
  ai.proxies = [AI_STABLE_GROUP, AI_AUTO_GROUP];
  for (const key of [
    "include-all",
    "include-all-proxies",
    "include-all-providers",
    "use",
    "filter",
    "exclude-filter",
    "exclude-type",
    "default-selected",
    "empty-fallback",
  ]) delete ai[key];
}

// 单订阅按以下顺序判断模式。排查时可在预览中查看 __flclashRules.mode。
//   degraded   缺少有效的 proxy-groups 数组。跳过建组，仍处理自定义规则。空数组 [] 是有效数组。
//   inline     至少有一个符合条件的内联节点。同时声明动态来源时，优先用合格的内联节点。
//   provider   找不到合格内联节点，但有来源键。此时脚本尚不知道内核最终能筛出几个节点。
//   no-nodes   两者都没有。已有的 Ai+ 改成只拒绝连接，原来缺少的组不会凭空创建。
// 更换订阅时，从完整的原始配置重新生成。只从旧输出里删除节点或来源，会让旧组继续引用已删除的成员。
function configureGroups(config, warnings) {
  if (!Array.isArray(config["proxy-groups"])) {
    warnings.push("subscription has no proxy-groups array; group configuration skipped, rules still applied");
    return "degraded";
  }

  const nodes = eligibleAiNodes(config);
  const providers = providerNames(config);
  let mode;
  let source;
  if (nodes.length) {
    mode = "inline";
    source = { nodes };
  } else if (providers.length) {
    mode = "provider";
    source = { providers };
  } else {
    warnings.push("no usable AI node source");
    if (groupByName(config, AI_GROUP)) {
      // 整组替换可以一并去掉旧动态字段和历史选择。除了下方受保护的自定义条件，
      // 上游其他指向 Ai+ 的规则也会被拒绝。未改写的上游组仍按其原配置运行。
      config["proxy-groups"] = config["proxy-groups"].map((group) =>
        group && group.name === AI_GROUP
          ? { name: AI_GROUP, type: "select", proxies: ["REJECT"] }
          : group,
      );
      warnings.push("upstream rules targeting Ai+ also reject; other upstream groups unchanged");
    }
    return "no-nodes";
  }

  let ai = groupByName(config, AI_GROUP);
  if (!ai) {
    // 有可用来源而上游没有 Ai+ 时，先建空组，再由 configureAiGroups 填入两个选项。
    // 尽量放在“漏网之鱼”前，找不到该组就放在末尾。这只决定组的显示顺序，不改变规则优先级。
    ai = { name: AI_GROUP, type: "select", proxies: [] };
    const groups = config["proxy-groups"];
    const fallbackIndex = groups.findIndex(
      (group) => group && group.name === FALLBACK_GROUP,
    );
    groups.splice(fallbackIndex === -1 ? groups.length : fallbackIndex, 0, ai);
    warnings.push(CREATED_AI_WARNING);
  }

  removeGeneratedGroups(config);
  configureAiGroups(config, ai, source);
  configureGoogleGroup(config);

  const fallback = groupByName(config, FALLBACK_GROUP);
  if (fallback) {
    // 单源只调整上游已有的“漏网之鱼”，把 DIRECT 提到第一位，其他选项保持相对顺序。
    // 上游最后一条 MATCH 若指向别的组，实际兜底仍取决于那条规则。
    const choices = Array.isArray(fallback.proxies) ? fallback.proxies : [];
    fallback.proxies = ["DIRECT", ...choices.filter((choice) => choice !== "DIRECT")];
    delete fallback["default-selected"];
  } else {
    warnings.push(`subscription is missing ${FALLBACK_GROUP}; fallback adjustment skipped`);
  }

  return mode;
}

function ruleTarget(rule) {
  // 只解析本项目生成的常见格式。MATCH 的目标是第 2 项，普通规则的目标是第 3 项。
  // 例如 IP-CIDR 末尾还可能有 no-resolve，不能总取最后一项。增加语法时也要核对
  // clash.py 的 _parse_payload_rule、_rule_match_key 和下方 customRuleKey。
  if (typeof rule !== "string") return null;
  const parts = rule.split(",").map((part) => part.trim());
  if (parts[0] === "MATCH") return parts[1] || null;
  if (parts.length < 3) return null;
  return parts[2];
}

// 【自定义 5】单订阅规则优先级、去重与缺少出口时的处理（CUSTOMIZE 5）
// 想让某组规则在无来源时拒绝连接，修改 rules/index.yml 的 reject-when-unavailable。
// 构建器按客户端目标生成 REJECT_WHEN_UNAVAILABLE。名单里填策略组名，组内新增的规则自动受保护。
// 当前保护 Ai+ 和学术搜索。学术访问需要保留校园网直连能力，缺少该组时沿用跳过逻辑。
// 仅 no-nodes、degraded 在这里改写规则。provider 模式的空池由两个子组的 empty-fallback 处理。
function configureRules(config, warnings, mode) {
  if (!Array.isArray(config.rules)) config.rules = [];

  const groupNames = new Set(
    (Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [])
      .map((group) => group && group.name)
      .filter(Boolean),
  );
  const proxyNames = new Set(
    (Array.isArray(config.proxies) ? config.proxies : [])
      .map((proxy) => proxy && proxy.name)
      .filter(Boolean),
  );
  const builtinTargets = new Set(["DIRECT", "REJECT", "REJECT-DROP", "PASS", "COMPATIBLE"]);
  const allowed = (target) =>
    builtinTargets.has(target) || groupNames.has(target) || proxyNames.has(target);

  const retained = [];
  const skipped = new Set();
  const unavailable = mode === "no-nodes" || mode === "degraded";
  let blockedRules = 0;
  for (const rule of CUSTOM_RULES) {
    const target = ruleTarget(rule);
    // 先保护再检查组是否存在。若先跳过找不到 Ai+ 的规则，后面的 MATCH,DIRECT 可能把流量放行。
    // 例如 DOMAIN,app.example,Ai+ 变成 DOMAIN,app.example,REJECT，匹配条件和位置不变。
    // 其他目标不存在时跳过该条，自定义规则按目标汇总告警，避免每个域名都重复提示。
    if (unavailable && REJECT_WHEN_UNAVAILABLE.includes(target)) {
      const parts = rule.split(",");
      parts[2] = "REJECT";
      retained.push(parts.join(","));
      blockedRules++;
      continue;
    }
    if (target && !allowed(target)) {
      skipped.add(target);
      continue;
    }
    retained.push(rule);
  }
  if (blockedRules) {
    warnings.push("custom AI and Scholar rules reject; unrelated upstream rules keep their targets");
  }
  for (const target of skipped) {
    warnings.push(
      `subscription has no ${target} policy target; custom rules for it were skipped`,
    );
  }

  const custom = new Set(retained);
  // 去重按“规则类型 + 匹配值 + 可选 no-resolve”判断，不把目标组算进键里。
  // 因此同一条件改成 REJECT 后，上游原来的 DIRECT 版本不会再保留。
  // DOMAIN 与 DOMAIN-SUFFIX 即使写了同一域名，匹配范围也不同，仍要靠规则顺序安排优先级。
  const customRuleKey = (rule) => {
    if (typeof rule !== "string") return null;
    const parts = rule.split(",").map((part) => part.trim());
    if (parts.length < 2 || ![
      "DOMAIN",
      "DOMAIN-SUFFIX",
      "DOMAIN-KEYWORD",
      "DOMAIN-WILDCARD",
      "DOMAIN-REGEX",
      "IP-CIDR",
      "IP-CIDR6",
      "SRC-IP-CIDR",
      "DST-PORT",
      "SRC-PORT",
      "PROCESS-NAME",
      "PROCESS-PATH",
      "NETWORK",
      "GEOIP",
      "GEOSITE",
    ].includes(parts[0].toUpperCase())) return null;
    const key = parts.slice(0, 2);
    if (parts[parts.length - 1] === "no-resolve") key.push("no-resolve");
    return key.join(",");
  };
  const customKeys = new Set(retained.map(customRuleKey));
  // 移除重复项和旧版 RULE-SET,Custom- 引用。其余上游规则按原顺序接在自定义规则后面。
  // 若上游指向一个本来就缺失的组，这里不会猜测应当改成哪个出口。
  const original = config.rules.filter(
    (rule) => typeof rule !== "string" || !(
      custom.has(rule) ||
      rule.startsWith("RULE-SET,Custom-") ||
      customKeys.has(customRuleKey(rule))
    ),
  );
  config.rules = [...retained, ...original];
  return { retained, blockedRules };
}

// 单源校验范围。正常模式检查组名唯一、必要的组、候选来源和默认顺序。
// 所有模式都检查实际注入的规则，但不会替上游校验全部自带规则和分组。
// 改首选项时，先明确想要的顺序，再同时更新建组逻辑、这里的预期和对应回归用例。
function validateResult(config, mode, retainedRules) {
  if (mode === "inline" || mode === "provider") {
    const names = config["proxy-groups"].map((group) => group && group.name);
    if (names.some((name, index) => !name || names.indexOf(name) !== index)) {
      throw new Error("proxy group names must be present and unique");
    }

    for (const required of [
      AI_STABLE_GROUP,
      AI_AUTO_GROUP,
      AI_GROUP,
      SCHOLAR_GROUP,
      ACADEMIC_GROUP,
    ]) {
      if (!names.includes(required)) throw new Error(`generated group is missing: ${required}`);
    }
    const stable = groupByName(config, AI_STABLE_GROUP);
    const auto = groupByName(config, AI_AUTO_GROUP);
    if (mode === "inline") {
      if (!stable.proxies.length || !auto.proxies.length) {
        throw new Error("AI stable/backup group is empty");
      }
    } else if (stable["empty-fallback"] !== "REJECT" || auto["empty-fallback"] !== "REJECT" ||
               !Array.isArray(stable.use) || !stable.use.length ||
               !Array.isArray(auto.use) || !auto.use.length) {
      throw new Error("AI stable/backup group does not resolve provider nodes");
    }

    const expectedAiChoices = [AI_STABLE_GROUP, AI_AUTO_GROUP];
    if (JSON.stringify(groupByName(config, AI_GROUP).proxies) !==
        JSON.stringify(expectedAiChoices)) {
      throw new Error("Ai+ does not prefer stable selection");
    }
    if (JSON.stringify(groupByName(config, SCHOLAR_GROUP).proxies) !==
        JSON.stringify(expectedAiChoices)) {
      throw new Error("academic search does not share the stable AI exit");
    }
    if (JSON.stringify(groupByName(config, ACADEMIC_GROUP).proxies) !==
        JSON.stringify(["DIRECT", AI_GROUP])) {
      throw new Error("academic access does not prefer DIRECT with Ai+ backup");
    }

    const fallback = groupByName(config, FALLBACK_GROUP);
    if (fallback && fallback.proxies[0] !== "DIRECT") {
      throw new Error("漏网之鱼 does not prefer DIRECT");
    }

    const google = config["proxy-groups"].find(
      (group) =>
        group &&
        typeof group.name === "string" &&
        GOOGLE_GROUP_NAMES.includes(group.name.trim().toLowerCase()),
    );
    if (google && (
      google.type !== "select" ||
      JSON.stringify(google.proxies) !==
        JSON.stringify([AI_STABLE_GROUP, AI_AUTO_GROUP])
    )) {
      throw new Error("Google group does not use the stable AI exit");
    }
  }

  // 自定义规则必须完整且按声明顺序排在最前面，否则可能被上游宽泛条件提前匹配。
  if (config.rules.length < retainedRules.length ||
      !retainedRules.every((rule, index) => config.rules[index] === rule)) {
    throw new Error("custom rule priority is invalid");
  }
  // 注入的目标必须能在组名、节点名或内置策略中找到，避免生成无法加载的规则。
  const available = new Set([
    ...(Array.isArray(config["proxy-groups"]) ? config["proxy-groups"] : [])
      .map((group) => group && group.name)
      .filter(Boolean),
    ...(Array.isArray(config.proxies) ? config.proxies : [])
      .map((proxy) => proxy && proxy.name)
      .filter(Boolean),
    "DIRECT",
    "REJECT",
    "REJECT-DROP",
    "PASS",
    "COMPATIBLE",
  ]);
  for (const rule of retainedRules) {
    const target = ruleTarget(rule);
    if (target && !available.has(target)) {
      throw new Error(`injected rule references unknown policy target ${target}: ${rule}`);
    }
  }
}

const MULTI_KEY = "x-flclash-multisub";
// 【自定义 6】增加订阅、分配用途、调整优先顺序（CUSTOMIZE 6）
// 复制 base.example.yaml 到仓库外，仅在本机副本里填地址，保留首行布尔开关 true。
// 原来的 gw + nano 不必加策略。普通单订阅要省略开关和策略。新增来源无需修改脚本。
// 同一家有两份订阅时也要给不同的键和地址。例如在 proxy-providers 下分别填 gw1、gw2、nano，
// 再把下面五行去掉注释，放到与 proxy-providers 同级的位置，注意保留子项缩进。
// x-flclash-policy:
//   ai-priority: [gw1, gw2]
//   bulk-default: nano
//   bulk-manual: [nano]
//   bulk-auto-fallback: false
// 此例美国出口先 gw1，故障再尝试 gw2。nano 即使有美国节点也不会加入 AI 组。
// 如需手动借用 gw2 下载，把 bulk-manual 改成 [nano, gw2]。首项必须与 bulk-default 一致。
// 若需 GitHub 在 nano 无可用节点时自动回退到备用来源（故障后自动切回），把 bulk-manual 列出
// 至少两个来源并设 bulk-auto-fallback: true；此时生成 GitHub 组与大流量自动回退，YouTube/HF/Docker
// 仍保留在“大流量”默认测速组，避免不知情消耗 GW 额度，也可在大流量里手选自动回退。
// 每个来源至少列在一张名单里，同一名单内不可重复。更改顺序后从原始基座重新执行覆写。
const POLICY_KEY = "x-flclash-policy";
const POLICY_FIELDS = ["ai-priority", "bulk-default", "bulk-manual", "bulk-auto-fallback"];
const GITHUB_GROUP = "GitHub";
const BULK_FALLBACK_GROUP = "大流量自动回退";
const BULK_FALLBACK_TIMEOUT = 30000;
const MULTI_GITHUB_SET = new Set(MULTI_GITHUB_CONDITIONS);
const RESERVED_SOURCE = /^(?:constructor|prototype|tostring|valueof|hasownproperty|default|direct|reject|reject-drop|pass|pass-rule|compatible|global|con|prn|aux|nul|com[1-9]|lpt[1-9])$/;
const EXCLUDED_TYPES = [...NON_PROXY_TYPES].join("|");
// 仅允许基座需要的字段和脚本上次生成的字段。http 来源比 file 多允许 url、interval 和 proxy。
// 字段在名单内也可能被下方覆盖或进一步校验。自定义 filter、拨号代理等会影响节点或连接路径，
// 因此未识别字段触发整份多源配置拒绝。排查时先与示例对照，相关反例见 tests/sources.test.js。
const SOURCE_FIELDS = new Set([
  "type", "path", "override", "exclude-filter", "exclude-type", "health-check",
]);
const HTTP_FIELDS = new Set([...SOURCE_FIELDS, "url", "interval", "proxy"]);

function requireMulti(condition) {
  // 统一走 main 的多源失败分支。错误消息不拼入地址、路径或原始配置。
  if (!condition) throw new Error("invalid multi-provider configuration");
}

function isMapping(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function readPolicy(config) {
  const providers = config["proxy-providers"];
  requireMulti(isMapping(providers));
  const keys = Object.keys(providers);
  // 键会出现在缓存文件名、组名及正则中。仅允许安全字符，排除内核保留名和 Windows 设备名。
  requireMulti(keys.length >= 2 && keys.length <= 16);
  requireMulti(keys.every((key) => /^[a-z][a-z0-9_-]{0,31}$/.test(key) && !RESERVED_SOURCE.test(key)));
  const custom = Object.prototype.hasOwnProperty.call(config, POLICY_KEY);
  const policy = custom ? config[POLICY_KEY] : {
    "ai-priority": ["gw", "nano"], "bulk-default": "nano",
    "bulk-manual": ["nano", "gw"], "bulk-auto-fallback": false,
  };
  requireMulti(isMapping(policy) && Object.keys(policy).length === POLICY_FIELDS.length &&
    POLICY_FIELDS.every((field) => Object.prototype.hasOwnProperty.call(policy, field)));
  const ai = policy["ai-priority"];
  const bulk = policy["bulk-manual"];
  for (const list of [ai, bulk]) {
    requireMulti(Array.isArray(list) && list.length > 0 && list.length <= keys.length &&
      list.every((key) => keys.includes(key)) && new Set(list).size === list.length);
  }
  const bulkAutoFallback = policy["bulk-auto-fallback"];
  requireMulti(new Set([...ai, ...bulk]).size === keys.length &&
    policy["bulk-default"] === bulk[0] &&
    typeof bulkAutoFallback === "boolean" &&
    (!bulkAutoFallback || bulk.length >= 2));
  // 先消费来源前缀再判断地区，以免 [usa-west] 使日本节点入选。US_TOKEN 处理紧邻前缀的 US。
  // 自定义组的排除式跳过 [gw-sync-1]，保留分隔空格供 Traffic 等词匹配，也不会误删“美国·gw-reset”。
  // 旧双源沿用原过滤式和子组排列，保证 1.2 输出可直接重入。手选菜单始终按 bulk 的顺序显示。
  return {
    keys, ai, bulk, custom, bulkAutoFallback, bulkGroups: custom ? bulk : ai,
    usFilter: coreFilter(`^\\[(?:${ai.join("|")})\\] (?:${US_TOKEN}|.*${AI_INCLUDE_SOURCE})`),
    exclude: custom ? coreFilter(`^\\[(?:${[...keys].sort().join("|")})\\].*${AI_EXCLUDE_SOURCE}`) : coreFilter(AI_EXCLUDE_SOURCE),
  };
}

function configureSources(providers, { keys, custom }) {
  // 所有来源必须同类型。线上使用 type 为 http、地址协议为 HTTPS 的来源。
  // 离线测试使用不同的本地 file 来源。脚本不会读取文件内容，也不会在这里请求订阅。
  const first = providers[keys[0]];
  requireMulti(isMapping(first));
  const paths = new Set();
  const addresses = new Set();
  for (const key of keys) {
    const entry = providers[key];
    requireMulti(isMapping(entry) && entry.type === first.type);
    const fields = entry.type === "http" ? HTTP_FIELDS : SOURCE_FIELDS;
    requireMulti(Object.keys(entry).every((field) => fields.has(field)));
    const prefix = `[${key}] `;
    // 给跨来源的同名节点加不同前缀。再次执行时只接受同样的前缀，不叠加第二次。
    if (entry.override !== undefined) {
      requireMulti(isMapping(entry.override) && Object.keys(entry.override).every(
        (field) => field === "additional-prefix" && entry.override[field] === prefix,
      ));
    }
    if (entry.type === "http") {
      requireMulti(typeof entry.url === "string");
      requireMulti(entry.interval === undefined ||
        (Number.isSafeInteger(entry.interval) && entry.interval > 0));
      const address = /^https:\/\/([a-z0-9.-]+)(?::([0-9]{1,5}))?([/?][^\s<>\\#]*)?(?:#[^\s]*)?$/i.exec(entry.url);
      requireMulti(address && address[1].includes(".") &&
        !/(?:^|\.)invalid\.?$/i.test(address[1]) &&
        address[1].split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label)));
      const port = Number(address[2] || 443);
      requireMulti(port > 0 && port <= 65535);
      // 只在去重时统一主机名大小写、默认 443 端口和缺省的根路径，并忽略片段。
      // 例如 ?a=1 与 /?a=1 视为相同，?a=2 则不同。保留原始地址用于实际加载。
      // 两个不同地址可能返回相同内容，脚本无法仅凭地址判断这一点。
      const resource = address[3] || "/";
      addresses.add(`${address[1].toLowerCase()}:${port}${resource.startsWith("?") ? "/" : ""}${resource}`);
      // 这里的 DIRECT 仅指定内核从哪里获取订阅。访问网站时仍根据分流规则选择策略组。
      // 缓存路径按来源固定分开。不要手写其他 path，也不要让两家共用一个缓存文件。
      // 旧双源继续覆盖原值。显式策略若指定了其他下载代理则拒绝，避免用户误以为走了代理。
      if (custom) requireMulti(entry.proxy === undefined || entry.proxy === "DIRECT");
      entry.proxy = "DIRECT";
      const cache = `./providers/${key}.yaml`;
      requireMulti(entry.path === undefined || entry.path === cache);
      entry.path = cache;
    } else {
      requireMulti(entry.type === "file");
    }
    requireMulti(typeof entry.path === "string" &&
      /^(?:\.\/)?(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.ya?ml$/i.test(entry.path));
    paths.add(entry.path.replace(/^\.\//, "").toLowerCase());
    entry.override = { "additional-prefix": prefix };
    entry["exclude-filter"] = coreFilter(AI_EXCLUDE_SOURCE);
    entry["exclude-type"] = EXCLUDED_TYPES;
    // 三个周期分别控制不同任务，单位都是秒。调慢测速不会自动延长订阅刷新周期。
    //   entry.interval             来源更新周期，在私有基座中填写正整数。
    //   health-check.interval      来源健康探测周期，改本段数值。
    //   multiGroups 内的 interval   各测速组和回退组的探测周期，见“自定义 7”。
    entry["health-check"] = {
      enable: true, url: AI_PROBE_URL_BACKUP, interval: 300, timeout: 5000,
      lazy: false, "expected-status": "204",
    };
  }
  requireMulti(paths.size === keys.length &&
    (first.type === "file" || addresses.size === keys.length));
}

// 【自定义 7】多源默认出口、手动切换和自动回退（CUSTOMIZE 7）
// 修改网站分流看“自定义 1”，分配来源看“自定义 6”。不填策略时沿用下列默认值。
//   AI、Google、Scholar → Ai+ → Ai稳定选择 → 美国自动回退 → 先 gw，后 nano。
//   视频和指定下载服务 → 大流量 → 大流量-nano → 从 nano 的合格节点里测速选择。
//   期刊全文 → 学术访问 → DIRECT。未命中其他规则的请求 → 漏网之鱼 → DIRECT。
// 这些是初始选择。客户端可能保留之前的手选结果，切换配置或重启后请核对界面里的当前选项。
//
// select(组名, 首选, 备选...) 生成手选组。只有把某个选项排第一，才会改变该组的初始选择。
// dynamic(组名, 来源键列表, 是否只选美国, 类型) 生成动态组。use 引用来源键，proxies 引用组或节点。
// 类型缺省为 url-test，按延迟选候选。fallback 按候选顺序回退。select 则留给用户手选。
// 第三个参数 true 启用美国名称筛选，false 允许各地的合格节点。大流量组不能作为 Ai+ 的子组。
function multiGroups(policy) {
  function select(name, ...proxies) {
    return { name, type: "select", proxies };
  }
  function dynamic(name, use, american, type = "url-test", timeoutOverride) {
    // 过滤后没有候选时返回 REJECT，避免退回直连。若列表非空但探测全失败，
    // 回退组仍可能尝试首项。排查时分别看候选列表和健康状态，两种情况的处理不同。
    const group = {
      name, type, use: [...use], "empty-fallback": "REJECT",
      "exclude-filter": policy.exclude, "exclude-type": EXCLUDED_TYPES,
    };
    if (american) group.filter = policy.usFilter;
    // tolerance 只给 url-test，单位是毫秒。改变它不能让 fallback 优先选择延迟更低的来源。
    // 下面的 interval 和 timeout 分别以秒和毫秒计。大流量自动回退单独使用 30000 毫秒失败计数窗口，
    // 避免节点接受连接但不回数据时每次 5 秒超时都被清零计数、拖到 300 秒定时探测才切换。
    if (type === "url-test") group.tolerance = 50;
    if (type !== "select") Object.assign(group, {
      url: american ? AI_PROBE_URL : AI_PROBE_URL_BACKUP,
      "expected-status": american ? "200" : "204",
      interval: 300, lazy: false,
      timeout: timeoutOverride !== undefined ? timeoutOverride : (american ? 8000 : 5000),
    });
    return group;
  }
  const bulkChoices = policy.bulk.map((key) => `大流量-${key}`);
  const bulkSelect = policy.bulkAutoFallback
    ? select("大流量", ...bulkChoices, BULK_FALLBACK_GROUP, "DIRECT")
    : select("大流量", ...bulkChoices, "DIRECT");
  const groups = [
    select(AI_GROUP, AI_STABLE_GROUP, AI_AUTO_GROUP),
    select(ACADEMIC_GROUP, "DIRECT", AI_GROUP),
    // 大流量默认在首来源内测速，不自动跨来源消耗 GW 额度；开启 bulk-auto-fallback 时
    // 追加“大流量自动回退”供手选，同时另设“GitHub”组默认使用自动回退。
    bulkSelect,
    // 若希望未匹配流量默认走“大流量”，将下一行的选项顺序改成 "大流量", "DIRECT", AI_GROUP。
    // 保留 rules/multisub.yaml 末条 MATCH 指向“漏网之鱼”，才能继续在界面切换兜底出口。
    select(FALLBACK_GROUP, "DIRECT", "大流量", AI_GROUP),
  ];
  if (policy.bulkAutoFallback) {
    groups.push(select(GITHUB_GROUP, BULK_FALLBACK_GROUP, ...bulkChoices, "DIRECT"));
  }
  groups.push(
    {
      // proxies 提供自动回退和每个 AI 来源的独立入口，use 再列出允许手选的美国节点。
      ...dynamic(AI_STABLE_GROUP, policy.ai, true, "select"),
      proxies: ["美国自动回退", ...policy.ai.map((key) => `美国·${key}`)],
    },
    // 回退组直接按 ai-priority 检查节点。不要把分来源测速组嵌套在这里，
    // 否则回退组检查的对象会改变，现有的故障切换与恢复测试也不再验证同一路径。
    dynamic("美国自动回退", policy.ai, true, "fallback"),
    dynamic(AI_AUTO_GROUP, policy.ai, true),
    ...policy.ai.map((key) => dynamic(`美国·${key}`, [key], true)),
  );
  if (policy.bulkAutoFallback) {
    // 直接按 bulk-manual 顺序检查节点，不嵌套 url-test；节点挂死时靠 30 秒失败窗口快速触发探测。
    groups.push(dynamic(BULK_FALLBACK_GROUP, policy.bulk, false, "fallback", BULK_FALLBACK_TIMEOUT));
  }
  groups.push(...policy.bulkGroups.map((key) => dynamic(`大流量-${key}`, [key], false)));
  return groups;
}

function multiRules(policy) {
  if (!policy.bulkAutoFallback) return [...MULTI_RULES];
  return MULTI_RULES.map((rule) => {
    const parts = rule.split(",");
    if (parts.length === 3 && parts[2] === "大流量" &&
        MULTI_GITHUB_SET.has(`${parts[0]},${parts[1]}`)) {
      return `${parts[0]},${parts[1]},${GITHUB_GROUP}`;
    }
    return rule;
  });
}

// YAML 保存时可能重排对象字段。按键比较对象，按位置比较数组，保留规则顺序和来源优先级。
function sameConfig(actual, expected) {
  if (actual === expected) return true;
  if (Array.isArray(expected)) {
    return Array.isArray(actual) && actual.length === expected.length &&
      expected.every((item, index) => sameConfig(actual[index], item));
  }
  if (!isMapping(expected) || !isMapping(actual)) return false;
  const keys = Object.keys(expected);
  return Object.keys(actual).length === keys.length && keys.every((key) =>
    Object.prototype.hasOwnProperty.call(actual, key) && sameConfig(actual[key], expected[key]));
}

// 多源校验。从组名沿成员逐层检查，避免重名、引用不存在的组、来源缺失以及循环引用。
// active 记录当前访问路径，遇到同一路径上的组说明形成了环。done 记录已经检查完的组。
// 必须先从 Ai+ 出发执行更严格的检查，否则共用子组可能先被普通检查标为完成，漏掉美国筛选校验。
// Ai+ 下不能直接放 DIRECT 或 REJECT 作为可选成员。动态组的 empty-fallback 是空池保护，
// 仅在没有任何合格候选时使用，因此需要保留 REJECT。
function validateMulti(config, policy) {
  const groups = config["proxy-groups"];
  const graph = new Map(groups.map((group) => [group.name, group]));
  requireMulti(graph.size === groups.length);
  const stable = graph.get(AI_STABLE_GROUP);
  requireMulti(stable.type === "select" && sameConfig(stable.use, policy.ai) &&
    sameConfig(stable.proxies, ["美国自动回退", ...policy.ai.map((key) => `美国·${key}`)]));
  const fallback = graph.get("美国自动回退");
  requireMulti(fallback.type === "fallback" && !fallback.proxies && sameConfig(fallback.use, policy.ai));
  requireMulti(sameConfig(graph.get(AI_AUTO_GROUP).use, policy.ai));
  for (const key of policy.ai) {
    const leaf = graph.get(`美国·${key}`);
    requireMulti(leaf.type === "url-test" && !leaf.proxies && sameConfig(leaf.use, [key]));
  }
  const bulk = graph.get("大流量");
  const bulkChoices = policy.bulk.map((key) => `大流量-${key}`);
  const expectedBulkProxies = policy.bulkAutoFallback
    ? [...bulkChoices, BULK_FALLBACK_GROUP, "DIRECT"]
    : [...bulkChoices, "DIRECT"];
  requireMulti(bulk.type === "select" && !bulk.use &&
    sameConfig(bulk.proxies, expectedBulkProxies));
  if (policy.bulkAutoFallback) {
    const github = graph.get(GITHUB_GROUP);
    requireMulti(github && github.type === "select" && !github.use &&
      sameConfig(github.proxies, [BULK_FALLBACK_GROUP, ...bulkChoices, "DIRECT"]));
    const bulkFallback = graph.get(BULK_FALLBACK_GROUP);
    requireMulti(bulkFallback && bulkFallback.type === "fallback" && !bulkFallback.proxies &&
      sameConfig(bulkFallback.use, policy.bulk) &&
      bulkFallback.filter === undefined && bulkFallback.tolerance === undefined &&
      bulkFallback.url === AI_PROBE_URL_BACKUP &&
      bulkFallback["expected-status"] === "204" &&
      bulkFallback.interval === 300 && bulkFallback.lazy === false &&
      bulkFallback.timeout === BULK_FALLBACK_TIMEOUT);
  } else {
    requireMulti(!graph.has(GITHUB_GROUP) && !graph.has(BULK_FALLBACK_GROUP));
  }
  for (const key of policy.bulk) {
    const leaf = graph.get(`大流量-${key}`);
    requireMulti(leaf.type === "url-test" && !leaf.proxies && sameConfig(leaf.use, [key]));
  }
  const active = new Set();
  const done = new Set();
  function visit(name, american) {
    if (name === "DIRECT" || name === "REJECT") {
      requireMulti(!american);
      return;
    }
    const group = graph.get(name);
    requireMulti(group && !active.has(name));
    if (done.has(name)) return;
    active.add(name);
    requireMulti((group.proxies || []).length || (group.use || []).length);
    if (group.use) {
      const allowed = american ? policy.ai : policy.bulk;
      requireMulti(group.use.every((key) => allowed.includes(key) && config["proxy-providers"][key]));
      requireMulti(group["empty-fallback"] === "REJECT" &&
        group["exclude-type"] === EXCLUDED_TYPES &&
        group["exclude-filter"] === policy.exclude);
      if (american) requireMulti(group.filter === policy.usFilter);
    }
    for (const member of group.proxies || []) visit(member, american);
    active.delete(name);
    done.add(name);
  }
  visit(AI_GROUP, true);
  for (const name of graph.keys()) visit(name, false);
  requireMulti(config.rules[config.rules.length - 1] === "MATCH,漏网之鱼");
  for (const rule of config.rules) visit(ruleTarget(rule), false);
}

function configureMulti(config) {
  requireMulti(config[MULTI_KEY] === true);
  requireMulti(config.proxies === undefined || (Array.isArray(config.proxies) && !config.proxies.length));
  requireMulti(config["rule-providers"] === undefined ||
    (isMapping(config["rule-providers"]) && !Object.keys(config["rule-providers"]).length));
  const policy = readPolicy(config);
  const groups = multiGroups(policy);
  const rules = multiRules(policy);
  const incoming = config["proxy-groups"] === undefined ? [] : config["proxy-groups"];
  // 初次输入要求组为空，规则仅有 MATCH,REJECT。再次执行时，除了成功标记，还要求规则和
  // 分组与本版生成结果完全一致，随后仍会复查来源。这样可防止只靠旧标记跳过校验。
  // 修改脚本、分组或规则后，请从原始私有基座重新预览。旧版输出可能不再通过这里的比较。
  const base = Array.isArray(incoming) && !incoming.length &&
    Array.isArray(config.rules) && config.rules.length === 1 && config.rules[0] === "MATCH,REJECT";
  const prior = config.__flclashRules;
  requireMulti(base || (prior && prior.applied === true && prior.mode === "multi-provider" &&
    sameConfig(config.rules, rules) && sameConfig(incoming, groups)));
  configureSources(config["proxy-providers"], policy);
  config.mode = "rule";
  config["proxy-groups"] = groups;
  config.rules = rules;
  validateMulti(config, policy);
  config.__flclashRules = {
    applied: true, version: "1.4.0", mode: "multi-provider", rules: config.rules.length, warnings: [],
  };
  return config;
}

// 【自定义 8】脚本入口和预览排查（CUSTOMIZE 8）
// 客户端调用 main(config)，返回值就是覆写结果。所有改动都在复制出来的 next 上进行。
// 判断顺序如下，遇到异常请先确认实际走到哪条分支。
//   1. 开关或策略任一出现时，按多源校验。漏写开关、策略不完整或用途冲突时拒绝。
//   2. 两个键都没有时，即便来源恰好叫 gw 和 nano，也按单源叠加。先修缓存路径，再建组、插规则、校验。
//   3. 预览如能显示 __flclashRules，先看 applied 和 mode，再看 warnings、rules、blockedRules。
//   4. 预期是多源却看到 provider 时，检查基座开关是否传入。看到 rejected 时，检查占位值、
//      来源数量、类型、额外字段和缓存路径。仅余 MATCH,REJECT 时请先切回原配置。
//   5. 预览没有标记时，检查脚本是否已重新导入并绑定到当前配置，再核对分组和实际规则。
//      缺少标记时不能仅凭脚本文件存在就认定保护已生效。
function main(config) {
  const original = config;
  const warnings = [];
  let multi = false;
  try {
    if (!config || typeof config !== "object") throw new Error("invalid subscription config");
    multi = MULTI_KEY in config || POLICY_KEY in config;
    if (multi) {
      requireMulti(Object.prototype.hasOwnProperty.call(config, MULTI_KEY) && config[MULTI_KEY] === true);
      if (POLICY_KEY in config) requireMulti(Object.prototype.hasOwnProperty.call(config, POLICY_KEY) &&
        isMapping(config[POLICY_KEY]));
    }
    const next = JSON.parse(JSON.stringify(config));
    if (multi) return configureMulti(next);
    const prior = next.__flclashRules;
    delete next.__flclashRules;
    fixProviderPaths(next);
    const mode = configureGroups(next, warnings);
    const { retained, blockedRules } = configureRules(next, warnings, mode);
    validateResult(next, mode, retained);
    // 第一次自动创建 Ai+ 后，再运行时该组已经存在。只补回已知的固定提示，
    // 保证重复执行时结果一致，同时避免把来自上游的任意警告文本写回结果。
    if ((mode === "inline" || mode === "provider") &&
        prior && prior.applied === true && prior.version === SCRIPT_VERSION &&
        prior.mode === mode && prior.rules === retained.length &&
        Array.isArray(prior.warnings) && prior.warnings[0] === CREATED_AI_WARNING &&
        !warnings.includes(CREATED_AI_WARNING)) {
      warnings.unshift(CREATED_AI_WARNING);
    }
    // 单源 applied 为 true 也可能处于退化模式。rules 只统计这次注入的规则，不包括后面的上游规则。
    // blockedRules 只统计因缺少出口而改写成 REJECT 的条数，不含原本就要拦截的广告规则。
    // 没有改写时这个字段会省略。这些数字都不能代表可用节点数或实际拦截的请求次数。
    next.__flclashRules = {
      applied: true,
      version: SCRIPT_VERSION,
      mode,
      rules: retained.length,
      ...(blockedRules ? { blockedRules } : {}),
      warnings,
    };
    return next;
  } catch (error) {
    // 多源失败会丢弃来源，只留下拒绝全部流量的兜底。单源异常则返回原输入，本次保护未生效。
    // 不要把原配置、来源地址或异常原文打印到日志。只保留下面的固定诊断信息。
    if (multi) return {
      [MULTI_KEY]: true, mode: "rule", rules: ["MATCH,REJECT"],
      __flclashRules: { applied: false, mode: "rejected", rules: 1, warnings: ["invalid multi-provider configuration"] },
    };
    if (typeof console !== "undefined" && typeof console.error === "function") {
      const diagnostic = new Error("extension skipped at main");
      console.error(diagnostic.stack || diagnostic.message);
    }
    return original;
  }
}
