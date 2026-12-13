# Astra 独立验证记录

2026-12-13，北京时间。工作分支 `feat/multisub-astra`，比较基线 `v1.1.1-pre-cleanup`（`e400378`）。这是阶段 4 的中间记录。单订阅安全变更尚待 minimax 复核，不能据本轮结果认定完成验收。

## 可复现范围

在原仓库根目录用 PowerShell 设置下列环境后切入隔离工作树。只运行已确认的本机内核程序。测试在临时目录生成合成节点和文件来源，控制器和探针均使用本机回环地址。未使用真实来源、客户端配置或订阅缓存。

```powershell
$env:MIHOMO_BIN = (Resolve-Path 'local/tools/mihomo.exe').Path
$env:PYTHONUTF8 = 1
Set-Location .worktrees/multisub
python clash.py --check-rules
python clash.py --check
node --test tests/*.js
python -m unittest discover -s tests
python tools/scan_secrets.py
git diff --check v1.1.1-pre-cleanup
git diff --exit-code v1.1.1-pre-cleanup -- dist/server-policy.yaml
```

## 两轮结果

环境为 Node.js 24.19.0、Python 3.9.7、PyYAML 6.0 和 Mihomo Meta v1.19.34。首次运行内核模拟时，测试代理没有响应 CONNECT 握手。修正本机测试代理后重跑，保留了原断言。

| 检查 | 首轮 `c536af6` | 修复后 `16b2d94` |
|---|---|---|
| 规则编译与生成物一致性 | 两项通过 | 两项通过，单源 131 条，多源 157 条 |
| Node | 30 通过，0 失败，0 跳过 | 33 通过，0 失败，0 跳过 |
| Python | 51 通过，0 失败，含内核 4 项 | 55 通过，0 失败，0 跳过，含内核 6 项 |
| 历史与跟踪文件特征扫描 | 325 个对象，44 个跟踪文件，0 命中 | 51 个历史及当前唯一路径，352 个对象，47 个跟踪文件，非浅克隆，0 命中 |
| 空白错误与服务器策略 | 未见差异或错误 | `git diff --check` 通过，服务器策略与基线无差异 |

### 多来源结果

- `tests/test_rule_record.py` 比较原始 `CUSTOM_RULES`、当前 `CUSTOM_RULES` 和 `MULTI_RULES`，逐项核对 [规则变更](../RULES-CHANGELOG.md) 中的条件、目标、顺序和物理行号。单源 131 条不变，多源新增 26 条、改目标 10 条、删除 0 条、原规则相对移动 0 条。独立规则提交为 `c540ff2`。[neon 首轮报告](NEON.md) 给出了非实现者的单独比对结果。
- `tests/multisub.test.js` 在内存中把下载、视频和学术搜索例外移到宽泛后缀后面，确认首次命中的条件或目标随之改变。正常输入还检查了策略图引用、环、美国白名单和重复执行的完整对象。
- 对首轮 F1、F2 和自定义缓存路径补充 `tests/sources.test.js`，旧产物上 3 项均失败，`d17172b` 修复后均通过。F3 移除了前瞻断言，保留带来源前缀的 US 开头名称匹配。具体输入限制见 [设计偏离](../DESIGN-DELTA.md)。
- `tests/test_multisub_kernel.py` 以 `mihomo -t` 验证合成文件配置可以解析。另启动隔离内核，通过本机控制器核对双源无美国节点时拒绝、仅 nano 有美国节点时选 nano、跨源同名隔离、gw 探针失败后转 nano 和恢复后回到 gw。
- 新增两项大流量测试。nano 只有公告时，`大流量-nano` 只有 `REJECT`，上层仍选 nano。nano 有普通候选时，让其大流量探针返回 503，两次收到失败探针后均确认上层仍选 nano，gw 保留手动候选。验证覆盖组选择和候选列表，未测公网流量或真实账单。
- `b89f622` 将私有路径检查置于历史内容扫描之前。两项测试验证公开路径分类和历史或索引含疑似私有路径时立即中止。特征扫描无法确认所有旧样例的来源，也不包含未跟踪资料、远端其他副本及不可达 Git 对象。

### 单订阅复核前的风险

在 `16b2d94` 用 Node `vm` 加载生成脚本，以 `MATCH,DIRECT` 收尾，仅传入合成对象。`CUSTOM_RULES` 中有 42 条以 `Ai+` 为目标，2 条以 `学术搜索` 为目标。

| 输入 | 当前实测 | 复核关注点 |
|---|---|---|
| 缺少组数组 | `degraded`，注入 64 条 | 44 条受保护条件未注入，可落到原兜底 |
| 空组且无来源 | `no-nodes`，注入 64 条 | 同上 |
| 无来源且上游提供 Ai+、Google、学术搜索、学术访问四个直连组 | `no-nodes`，注入 131 条 | 44 条仍指向原有 AI 和搜索组 |
| 声明文件来源，空组 | `provider`，注入 131 条 | 两个动态叶组均未显式声明空池拒绝 |

四种输入重复调用的序列化结果均一致。幂等不代表路由安全。待三方一致后，须单独复核上述 44 条的退化目标、原有同名组的动态字段、学术访问的校园直连边界、警告和 Python 客户端的一致性，再重跑整合测试。当前未改变单订阅退化路径。

## 验证限制

未连接外部订阅，未验证实际出口地理位置、真实探针状态码、FlClash 图形界面导入、混合成员展示或重启记忆。未改动已安装客户端，未删除或归档原始资料，未合并或推送。V1–V9 的证据起点见 [对账表](../reviews/CONSENSUS.md)。
