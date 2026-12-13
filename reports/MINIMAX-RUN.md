# minimax 独立运行记录摘录

2026-12-13，`feat/multisub-astra`，`99f63e1`。minimax 在本机独立执行了下列命令并记录退出码。Astra 从该轮 Paseo 工具输出整理本页。minimax 已复核阶段 2 和单源方案，后续因额度限制中断，未出具阶段 4 的书面签核。

## 整套命令

运行前已设置 `MIHOMO_BIN` 指向本机测试内核。运行前后 Git 均无待提交变更。下表来自同一次执行，测试数未与其他人的结果累加。

| 命令 | 退出码 | 记录 |
|---|---|---|
| `python clash.py --check-rules` | 0 | 单源 131，多源 157 |
| `python clash.py --check` | 0 | 脚本与服务器策略校验通过，131 条 |
| `node --test tests/*.js` | 0 | 34 通过，0 失败，0 跳过 |
| `python -m unittest discover -s tests` | 0 | 58 项，OK，无跳过标记 |
| `python tools/scan_secrets.py` | 0 | 53 条路径，395 个对象，49 个跟踪文件，非浅克隆，0 命中 |
| `git diff --check v1.1.1-pre-cleanup` | 0 | 无异常输出 |
| `git diff --quiet v1.1.1-pre-cleanup -- dist/server-policy.yaml` | 0 | 服务器策略不变 |

扫描针对当时的本机可达历史与已跟踪内容。新报告尚未纳入当次扫描。仅凭特征扫描无法鉴定历史样例来源。

## 附加探针

- P1–P5、P7、P9–P10 记录了内联首轮与基线相同、动态组仅两处空池出口变化、44 条保护与预期一致、上游同名组处理及重入结果。P6 的固定告警未回显探针输入，P13 未记录脚本错误。
- P8 的输入缺少原规则所指向的两个组。P11 和 P12 主动删除已处理配置的来源或节点。分别观察到 2 条缺组规则、2 个组引用缺失来源、3 个组引用缺失成员。
- minimax 后续用于比较这些异常输入与基线的临时探针把函数当作带 `main` 属性的对象调用，打印 `TypeError` 后进程返回 0。该次比较无有效结论。Astra 另用最小合成输入完成[基线补验](ASTRA.md)，结果独立列示。

## 追溯

下表为本地 Paseo 中三次工具调用的标识及其 `detail.output.output` 文本摘要。计算 SHA-256 前移除回车字符，按 UTF-8 编码，不附加换行。可用原运行记录核对，无需在仓库中保存整段会话。

| 记录 | 调用 | SHA-256 |
|---|---|---|
| 整套命令 | `call_function_7ts49wzy0dau_1` | `333c3ff79bc3f8f93e76c2df0b2089529d81efd7dadee9858c4899eb29728442` |
| 附加探针 | `call_function_bv1l22egmw9p_1` | `1b901c959057f14051f8c417e766bd929bd58bd1cdbeb606f0135c8db0dd4a3f` |
| 未完成的对照 | `call_function_vw0okg18xy7g_1` | `96213fe6c2e621d641a77fd39b34bd424b80183a01e2d670e5cb4eb73e57e3a5` |
