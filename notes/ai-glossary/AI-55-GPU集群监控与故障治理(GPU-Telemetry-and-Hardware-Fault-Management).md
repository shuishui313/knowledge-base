**AI-55**

## 面试在问什么

一家虚构的香港量化对冲基金与 AI 平台团队维护着 8 台 8 卡 H100 节点（共 64 卡），白天跑 70B 投研问答推理，晚上跑多机微调。某天下午，70B 推理的 P99 延迟突然从 1.8 秒飙到 6 秒，但看面板上 `nvidia-smi` 的 `GPU-Util` 全在 95% 以上；同一晚，一个 32 卡训练任务跑了 4 小时后无故卡死（NCCL timeout），内核日志里夹着一行 `NVRM: Xid 79: GPU has fallen off the bus`。两起事故的共同点是：团队只建了应用层监控，没有建起 **GPU 硬件遥测、错误分级和自动隔离自愈** 的防线。

应用层的 Prompt 追踪与 Token 成本看 [可观测性](AI-16-可观测性(Observability).md)，作业排队与拓扑调度看 [GPU 集群调度与编排](AI-49-GPU集群调度与编排(GPU-Cluster-Scheduling-and-Orchestration).md)，多卡通信链路看 [GPU 互联与集合通信](AI-50-GPU互联与集合通信(GPU-Interconnect-and-Collective-Communication).md)，单次性能压测与定位看 [推理基准测试与性能剖析](AI-52-推理基准测试与性能剖析(Inference-Benchmarking-and-Profiling).md)，训练层的 Checkpoint 与弹性重启看 [分布式训练与容错](AI-53-分布式训练与容错(Distributed-Training-and-Fault-Tolerance).md)。本篇聚焦最底层的硬件健康：**怎么看懂 GPU 真实状态、区分代码 bug 和硬件坏卡，并把故障节点自动摘出集群**。

公开面经里的常见问法包括：

- 为什么 `nvidia-smi` 里的 `GPU-Util` 经常失真？生产环境怎么用 **DCGM（Data Center GPU Manager）** 看真实算力、显存带宽和互联健康度？
- 遇到 **ECC 显存报错（SBE / DBE）** 和 **NVIDIA Xid 错误**（例如 Xid 31、48、74、79、94/95）怎么分级？哪些是用户代码问题，哪些必须立刻隔离换卡？
- 集群里出现**热降频慢节点（Straggler）**或**静默数据损坏（SDC）**时，怎么发现并做成 Kubernetes 自动 `cordon / drain` + 入队前体检（Pre-flight Check）的自愈闭环？

在香港的 AI 原生公司、大厂云与平台、咨询系统集成以及有严格运维韧性要求的金融甲方，面试官考这道题是在看你有没有真正管过生产 GPU——买卡只是开始，稳态可用率（Effective Goodput over Time）决定集群到底能产出多少有效算力。

## 定义

**GPU 集群监控与故障治理（GPU Telemetry and Hardware Fault Management）**，是指在硬件与节点层持续采集 GPU 算力、显存、温度、功耗、ECC、Xid 和高速互联（NVLink / InfiniBand）指标，结合错误分级规则与主动体检，自动完成**故障发现 → 节点隔离 → 业务迁移 → 硬件修复或替换**的运维闭环。

它和 [可观测性](AI-16-可观测性(Observability).md) 的分工很清楚：应用可观测性回答「模型答得对不对、花了多少 Token」，硬件监控与故障治理回答「底下的卡和网络有没有暗病、会不会把整个推理副本或训练作业拖垮」。

## 核心机制与工程权衡

### 别被 nvidia-smi 骗了：DCGM 指标体系与真利用率

生产排障第一个常见误区，是把 `nvidia-smi` 的 `GPU-Util` 当成「算力打满了」。实际上，`GPU-Util` 只统计过去采样窗口内**至少有一个 CUDA kernel 在跑的时间占比**。只要有很小的 kernel 频繁启动，或者算子被显存带宽卡死在空等数据，`GPU-Util` 依然会显示 95%–100%，但 Tensor Core 可能只忙了 20%。

生产集群通常部署 **NVIDIA GPU Operator + DCGM Exporter**，把硬件计数暴露给 Prometheus，重点盯四组指标：

1. **真实计算与访存（Profiling Counters）**：`SM_ACTIVE` / `SM_OCCUPANCY`（流多处理器活跃度与占用率）、`PIPE_TENSOR_ACTIVE`（Tensor Core 真实利用率）、`DRAM_ACTIVE`（HBM 显存带宽占比）。看清瓶颈到底在算力还是显存。
2. **健康与错误计数**：ECC 单位错/双位错（SBE/DBE）、Row Remapping 状态、Xid 错误码、NVLink CRC/Replay 错误、InfiniBand 端口错包与降速。
3. **热与功耗状态**：GPU 温度、显存结温、实时功耗、SM 时钟频率以及 `CLOCK_THROTTLE_REASONS`（是否正在因过热或供电上限降频）。
4. **节点级关联**：把指标按 `node`、`gpu_uuid`、`pod`、`namespace` 打上标签，出事时能直接反查影响了哪个业务副本。

工程权衡在于**采集开销与计数器复用**：基础健康/温度/ECC/Xid 指标开销极低，适合每 10–15 秒全量采集；深层 Profiling 计数器（如 Tensor Core、DRAM 细分指标）会占用有限的硬件性能计数器且有轻微开销，通常按节点池开启，或在排查性能退化时按需拉高频率。

### 读懂硬件报错：ECC 显存错误与 Xid 错误分级

GPU 出错时，最怕两件事：把用户代码 bug 当硬件故障乱换卡，或者把致命硬件故障当偶发抖动放回集群继续害人。

先看 **ECC（Error-Correcting Code，纠错码）显存错误**：

- **SBE（Single-Bit Error，可纠正单位错）**：硬件自动纠正，不中断当前任务。偶发一两条正常；但如果某张卡的 SBE 在几小时内持续攀升，往往是 HBM 颗粒老化的前兆，应触发预警并排期下线体检。
- **DBE（Double-Bit Error，不可纠正双位错）**：数据已经损坏，当前进程通常直接失败。现代数据中心 GPU 支持 **Row Remapping（行重映射）**，把坏行映射到冗余行（多数情况需要重置 GPU 或重启节点后生效）；一旦重映射表耗尽或出现 `Row Remapping Failure`，这张卡必须彻底隔离并走硬件报修（RMA）。

再看内核 `dmesg` 和 DCGM 上报的 **NVIDIA Xid 错误**，常见分级如下：

| Xid 码 | 典型含义 | 常见根因 | 建议处置 |
|--------|----------|----------|----------|
| **31 / 43** | MMU Fault（非法显存访问）/ GPU 停止处理 | 多数是应用层 bug（越界、自定义 kernel、OOM 后遗症） | 先核对同镜像是否在多节点复现，不急着报修硬件 |
| **48** | Double Bit ECC Error | HBM 出现不可纠正双位错 | 立刻隔离节点，排空后做显存体检与行重映射核验 |
| **63 / 64** | ECC 页退役 / Row Remapping 失败 | 坏行过多或重映射表已满 | 永久隔离该节点，直接换实例或走 RMA |
| **74** | NVLink Error | 卡间高速互联异常或物理接触/链路退化 | 隔离节点，重测 NVLink 带宽与错包，排查硬件链路 |
| **79** | GPU has fallen off the bus | 供电异常、主板/PCIe 插槽故障或严重过热 | 最高优先级告警，立刻隔离并重启/替换节点 |
| **94 / 95** | Contained / Uncontained ECC Error | 94 仅杀掉受影响进程；95 污染全局状态 | 94 记录频次并择机体检；95 立刻隔离重置整个节点 |

### 隐性杀手：降频、慢节点与静默数据损坏

比直接宕机更难查的，是「没报错但拖慢或污染全组」的暗病：

- **热降频与功耗降频（Thermal / Power Throttling）**：机房冷通道风道受阻、风扇老化或液冷流量不足，会让单张卡在 85°C+ 自动把 SM 时钟从 1800 MHz 压到 1100 MHz。因为没有 Xid 报错，容器探针全绿；但在 Tensor Parallel（如 TP=8）推理或同步分布式训练里，每一步 All-Reduce 都要等最慢的那张卡——**一张慢卡（Straggler）就能把整台 8 卡机器甚至整组 64 卡作业拖慢 40%**。
- **互联退化**：NVLink 频繁 Replay 或 InfiniBand 网卡从 400 Gbps 降速到 100 Gbps，会让通信耗时暴涨，在监控里表现为 `GPU-Util` 掉坑或通信等待拉长。
- **静默数据损坏（SDC, Silent Data Corruption）**：极少数老化或边缘供电异常的芯片在矩阵乘里出现偶发位翻转，既不抛 ECC 也不报 Xid，表现为训练 loss 无故尖刺/变 NaN、或同输入推理结果异常漂移。工程上靠**周期性确定性矩阵乘自检**与**黑名单节点追踪**（统计哪些节点反复出现在失败训练的参与列表里）把它揪出来。

### 闭环自愈：体检、隔离与替换

在大规模集群里，靠人工半夜 ssh 登录看 `dmesg` 根本来不及，标准做法是把监测与编排接成四步闭环：

1. **被动监测（Passive）**：节点跑 DCGM Exporter + Kubernetes **Node Problem Detector（NPD）**，持续监听 Xid、ECC、NVLink/IB 错包与降频标志，转换成节点 `Condition` 与 Prometheus 告警。
2. **自动隔离（Quarantine）**：一旦命中致命硬件规则（如 Xid 48/63/64/79/95 或连续热降频），控制器立刻给节点执行 `cordon`（打不可调度污点，阻止新任务落上来）。无状态推理副本先由网关摘流再优雅 `drain`；分布式训练通知编排器从最近 Checkpoint 弹性恢复。
3. **主动体检（Active Health Check）**：故障节点排空后，以及任何新节点/维修节点入队前（**Pre-flight Check**），自动跑一套短时间体检（如 `dcgmi diag -r 3` 校验显存与算力，加 1 分钟 `all_reduce_perf` 核验 NVLink/RDMA 带宽），不达标绝不放回调度池。
4. **分级修复与替换**：偶发驱动卡死先试 GPU reset / 节点重启，过体检再解除 `cordon`；硬件实锤则云上直接调用 Auto-Repair / Replace 换新实例，本地机房自动提单切换备机并进入 RMA 流程。

## 会在哪里坏

硬件故障治理最容易坏在「看错指标」和「隔离做错」：

1. **把 `GPU-Util` 当成真实算力**：采样窗口里只要有 kernel 在跑，利用率就可以显示 95% 以上，Tensor Core 却可能很闲。延迟升高而面板全绿时，要改看 DCGM 的 SM 活跃度、Tensor Core 利用率、显存带宽和降频原因。
2. **把代码错误当成坏卡**：Xid 31 / 43 多数来自非法显存访问或应用 bug。同一镜像只在部分任务上报错、同节点的官方镜像正常时，先查代码，不要立刻换卡。
3. **把致命硬件错误当成偶发抖动**：Xid 48、63/64、79、95，或连续 DBE 加上行重映射失败，说明这张卡已经不可靠。放回调度池，会再次拖垮训练或推理。
4. **漏掉没有报错的慢卡**：热降频、功耗降频、NVLink 重放或 InfiniBand 降速不一定产生 Xid。在 TP=8 这类同步并行里，一张慢卡会让同组其他卡一起等。
5. **静默数据损坏没有对照手段**：loss 无故尖刺、变成 NaN，或同一输入的推理结果漂移时，ECC 和 Xid 都可能是空的。没有周期性确定性自检和失败节点统计，很难定位到具体节点。
6. **自动隔离没有容量上限**：小集群里如果出现误报或机房整体升温，连续 `drain` 可能把仅剩的推理副本一起摘掉。要限制同时隔离的节点数，并准备降级方案。
7. **维修或重启后不体检就归队**：节点能重新启动，不等于显存和互联已经恢复。入队前不过体检，坏卡会再次进入流量。

## 香港落地例子

一家虚构的香港持牌虚拟银行在本地混合云机房部署了 4 台 8 卡 H100（共 32 卡）：其中 2 台跑 70B 粤语/英语客服与合规问答推理（每台一个 TP=8 副本，共 2 个副本），另 2 台跑夜间微调与评测。

周二上午 10:15 业务高峰期，客服助手的 P99 首字延迟（TTFT）从 0.9 秒涨到 3.4 秒，但应用层无报错，两个推理副本的 `nvidia-smi` `GPU-Util` 都在 92%–98%。平台工程师没有盲目扩容，而是切到 DCGM 面板按 `gpu_uuid` 对比 16 张推理卡：

- 副本 B 所在节点 2 的 `GPU-3` 温度飙到 86°C，`CLOCK_THROTTLE_REASONS` 持续亮起 `HW_THERMAL_SLOWDOWN`，SM 频率掉到正常值的 62%，同时 `NVLINK_CRC_FLIT_ERROR` 在 10 分钟内涨了 40 多条；
- 因为 70B 用了 TP=8 同步张量并行，节点 2 上其余 7 张健康卡每算一层都要等 `GPU-3` 同步，导致整台节点吞吐腰斩，把网关一半流量拖进了高延迟队列。

处置动作分两步：立刻在大模型网关上把节点 2 摘流（流量切到副本 A，并从训练池临时借一台冷备节点起副本 C），同时自动 `cordon` + `drain` 节点 2；排空后跑 `dcgmi diag` 确认是机箱风道风扇故障叠加链路报错，转机房运维换件。事后团队补了三条硬门禁：① 任意卡连续 3 分钟热降频或时钟低于基线 80% 自动摘流告警；② `Xid 48/63/64/74/79/95` 自动 `cordon`；③ 节点重启归队前必过 3 分钟显存与 NVLink 带宽体检。

## 四类香港雇主怎么看

| 雇主类型 | 核心关注点 | 面试常追问 |
|----------|------------|------------|
| **AI 原生 / 产品公司** | 推理 P99 延迟稳定、别让一张暗病卡拖垮整组 TP=8 副本 | `nvidia-smi` 看起来正常但延迟飙升怎么查？怎么把慢节点自动踢出流量池？ |
| **大厂云与平台** | 千卡级集群的有效算力利用率（Goodput）、全自动检测与换机闭环 | DCGM Exporter + NPD 怎么联动 K8s Taint/Cordon？怎么区分 Xid 31 和 Xid 48/79？ |
| **咨询与系统集成** | 给客户交一套可移交的监控看板、告警 Runbook 与硬件厂商 RMA 流程 | 客户本地机房没云厂商 Auto-Repair，怎么设计备机切换和入队体检？ |
| **甲方企业内部（银行保险、地产、基金）** | 运维韧性与合规审计（如 HKMA 科技风险管理要求）、变更留痕、故障隔离时的容量冗余 | 自动隔离节点会不会把仅剩的推理副本打空？怎么保留硬件故障证据避免供应商扯皮？ |

## 面试怎么说

下面是一段 45–60 秒的英文口语回答模板：

> "In production GPU clusters, I never rely only on `nvidia-smi` GPU utilization or container liveness probes, because a card can show 95% utilization while being throttled or stalling a whole tensor-parallel group. I build telemetry with NVIDIA DCGM Exporter and Node Problem Detector to track real profiling metrics—like Tensor Core and DRAM activity—alongside ECC errors, Xid codes, thermal throttling, and NVLink or InfiniBand error counters. For fault management, I separate likely application bugs like Xid 31 from fatal hardware faults like Xid 48, 79, or uncontained ECC. Fatal faults trigger automated Kubernetes cordon and graceful drain, followed by an active pre-flight check using `dcgmi diag` and a quick NCCL bandwidth test before any node returns to service—or automatic replacement if it fails."

**中文提示**：跟香港客户或业务方沟通硬件故障和冗余预算时，先用对方习惯的语言（粤语或普通话）把「一张暗病卡会拖慢整台机器、自动隔离是为了保住线上 SLA」讲明白，再把告警分级表、隔离规则和复盘结论用英文落成书面文档留档。

## 小练习

你负责维护一个 32 卡（4 台 8 卡 H100）的香港推理与训练混合集群，早上同时收到 3 条告警，请逐条判断更偏**软件问题还是硬件故障**，并写出**立刻执行的第一步动作**：

1. **Node-A**：团队刚上线一个手写 Triton/CUDA 算子的实验镜像，Node-A 和 Node-B 上跑这个镜像的 Pod 同时报 `Xid 31 (GPU memory page fault)`，同节点上跑官方 vLLM 镜像的 Pod 一切正常。
2. **Node-B**：`GPU-5` 在 5 分钟内连续出现 2 次不可纠正双位 ECC 错（DBE），随后内核日志刷出 `Xid 48` 与 `Row Remapping Failure`。
3. **Node-C**：没有任何 Xid 或 ECC 报错，容器探针全绿，`GPU-Util` 97%，但跑在上面的 70B（TP=8）推理副本 P99 延迟翻倍；DCGM 显示 `GPU-2` 温度 87°C、`HW_THERMAL_SLOWDOWN` 持续触发，SM 时钟掉到正常的 60%。

## 自测

1. 为什么不能只靠 `nvidia-smi` 的 `GPU-Util` 和 Kubernetes 存活探针（Liveness Probe）来监控 GPU 推理集群？请举出两种「探针全绿、`GPU-Util` 很高，但线上体验已经受损」的硬件层故障，并分别写出应该盯的 DCGM 指标。
2. 如果面试官从**大厂云与平台**换成**香港持牌银行/保险等甲方企业内部**，当你介绍「GPU 故障自动 `cordon / drain` 与自愈」方案时，回答的重点应该怎么调整？

<details>
<summary>参考答案</summary>

### 小练习

1. **Node-A（优先判为应用/软件层 bug，不要隔离节点）**：`Xid 31` 多为非法显存访问，而且同一新镜像在两台不同节点同时复现、同机其他正常 Pod 不受影响。**第一步动作**：立刻回滚或下线该实验镜像、保留崩溃堆栈给研发排查，而不是 `cordon` 或报修 Node-A/Node-B。
2. **Node-B（实锤硬件故障，立刻隔离）**：连续 DBE + `Xid 48` + `Row Remapping Failure` 说明 `GPU-5` 显存坏行已无法通过行重映射兜底。**第一步动作**：自动 `cordon` Node-B，摘流并优雅 `drain` 推理/迁移训练任务；不要再放回调度池，云上触发实例替换，本地机房提单走 RMA。
3. **Node-C（隐性硬件/散热降频导致的 Straggler，先摘流隔离再排查散热）**：无 Xid 但 `GPU-2` 严重热降频，拖慢整组 TP=8 同步推理。**第一步动作**：网关先把 Node-C 副本摘流（切到健康副本），再 `cordon / drain` Node-C，安排机房检查风道/风扇或液冷，修好后通过 `dcgmi diag` 满载热稳态体检再归队。

### 自测 1

- **原因**：Liveness Probe 只检查 HTTP/进程有没有活着，`nvidia-smi` 的 `GPU-Util` 只看采样窗口内有没有 kernel 跑过，两者都看不出算力效率退化、互联丢包或隐性坏卡。
- **两种典型故障与对应指标**：
  1. **单卡热降频 / 功耗降频（Straggler）**：整组 TP=8 推理都在等最慢的一张卡，延迟飙升但进程活着且 `GPU-Util` 很高。应盯 `DCGM_FI_DEV_GPU_TEMP`、`DCGM_FI_DEV_SM_CLOCK`、`DCGM_FI_DEV_CLOCK_THROTTLE_REASONS` 和 `DCGM_FI_PROF_PIPE_TENSOR_ACTIVE`。
  2. **NVLink / InfiniBand 链路退化或大量重传**：卡间通信变慢，GPU 大量时间花在通信等待而非有效计算。应盯 `DCGM_FI_DEV_NVLINK_CRC_FLIT_ERROR_COUNT`、`DCGM_FI_DEV_NVLINK_REPLAY_ERROR_COUNT`、NVLink/PCIe 吞吐以及 IB 端口错包与速率指标。

### 自测 2

- **面大厂云与平台**：重点讲**大规模全自动化与集群 Goodput**——千卡级 DCGM + NPD 架构、秒级检测、全自动 `cordon / drain / replace`、弹性恢复和 Pre-flight 体检流水线，尽量减少人工介入。
- **面香港银行/保险等甲方企业内部**：除了技术闭环，必须补齐四点甲方最在意的约束：
  1. **安全护栏（Blast-Radius Control / PDB）**：本地机房卡数有限（比如一共就 2–4 台推理机），不能因为误报或机房整体升温把所有节点一起 `drain` 掉，必须设 **PodDisruptionBudget（PDB）** 与最大同时隔离上限，触发上限时转人工审批并保留最低可用容量。
  2. **运维韧性与降级预案**：隔离节点后若算力不足，如何配合 [降级与兜底](AI-32-降级与兜底(Fallback-and-Graceful-Degradation).md)（切小模型、限流非核心队列）保住核心业务 SLA。
  3. **合规留痕与变更审批**：按香港金融科技风险管理要求，保留每次自动隔离的 Xid/ECC/温度原始日志与变更审计记录，方便内部审计复盘。
  4. **供应商 SLA 与 RMA 证据链**：本地机房没有一键换云实例，导出标准化的 `dcgmi diag` 体检报告作为硬件报修证据，缩短备件替换扯皮周期。

</details>

## 一句话总结

> **GPU 集群的真正可用率，不取决于买卡时的纸面算力，而取决于你能不能把坏卡和慢卡在拖垮业务前自动摘出来。** 用 DCGM 看清真实算力与互联健康，用 ECC/Xid 分级区分代码 bug 和硬件故障，再接上自动 `cordon / drain` 与入队前体检，昂贵的集群才算真正可控。
