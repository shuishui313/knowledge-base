**AI-50**

## 面试在问什么

一家虚构的香港资产管理公司在本地数据中心采购了两台 8 卡 GPU 服务器，打算合起来用 16 张卡跑一个超大参数的开源大模型做盘中投研问答。机房同事直接用现有的 25GbE 普通以太网把两台机器连起来，上线时开了 16 路张量并行（TP=16）。压测一跑，单次生成的每字延迟（TPOT）比单机 8 卡还慢了三倍，GPU 算力利用率长期掉在 20% 以下——显卡大部分时间根本没在算矩阵乘法，全在等跨机网络传激活值。

单模型怎么按层或按张量切分，见 [模型并行](AI-47-模型并行(Model-Parallelism).md)；MoE 路由为什么会触发密集跨卡通信，见 [专家混合](AI-46-专家混合(Mixture-of-Experts).md)；预填节点怎么把 KV 传给解码节点，见 [预填与解码分离](AI-45-预填与解码分离(Prefill-Decode-Disaggregation).md)；调度器怎样避免把多卡任务拆到慢速链路上，见 [GPU 集群调度与编排](AI-49-GPU集群调度与编排(GPU-Cluster-Scheduling-and-Orchestration).md)。

公开面经里的常见问法，是给出一套多卡或多节点推理/训练架构，问 NVLink、PCIe、InfiniBand 和 RoCEv2 在带宽与延迟上差多少，为什么张量并行通常只放在单机 NVLink 域内，NCCL 里的 AllReduce、AllGather、ReduceScatter 和 All-to-All 分别对应什么计算场景，以及跨机通信变慢时该怎么排查网络与拓扑瓶颈。

## 定义

**GPU 互联（GPU Interconnect）** 是连接多张 GPU 以及多台 GPU 服务器的物理数据通道，决定了卡与卡之间交换张量、梯度或 KV 缓存的速度上限和延迟下限。**集合通信（Collective Communication）** 则是运行在这些通道之上的多卡协同通信模式，由底层通信库（在 NVIDIA 生态中主要是 **NCCL**）统一编排，让一组 GPU 按固定算法同步完成归约、广播、拼接或重分发，而不必由业务代码手写点对点收发。

把多张 GPU 拼成一台「逻辑大卡」时，计算速度由显卡的浮点算力（FLOPS）决定，但整条流水线能跑多快，往往卡在**计算与通信的比值**。一旦通信耗时盖过计算耗时，再贵的 GPU 也会退化成昂贵的等待设备。

## 节点内与节点间互联层级

多卡集群的互联天生是分层的：同一台机器内部极快，跨过机器边界后会骤降一个数量级。设计并行策略和机房网络前，必须先分清这五档链路：

| 互联层级 | 典型带宽（单向/双向参考量级） | 典型特点与协议 | 适合承载什么通信 |
|----------|-------------------------------|----------------|------------------|
| 节点内 NVLink / NVSwitch | 几百 GB/s 级别（如单卡双向可达数百 GB/s，具体随代际变化） | GPU 直连、无须绕道 CPU/主内存，支持全互联拓扑 | 节点内张量并行（TP）高频 AllReduce、小规模 MoE Expert 通信 |
| 节点内 PCIe | 几十 GB/s 级别（如 PCIe Gen4/Gen5 x16 约 32–64 GB/s 单向） | 需经 PCIe Switch 甚至跨 NUMA / CPU 互联，延迟和抖动高于 NVLink | 权重加载、低频流水线并行（PP）或无 NVLink 机型上的轻度多卡推理 |
| 节点间 InfiniBand（IB） | 常见 200Gb/s–400Gb/s（约 25–50 GB/s）每口，单机常配多张网卡 | 原生无损网络 + RDMA（GPUDirect RDMA 可绕过 CPU 直接读写显存），延迟极低且稳定 | 大规模跨机分布式训练、跨机 PP/EP、高频 [预填与解码分离](AI-45-预填与解码分离(Prefill-Decode-Disaggregation).md) 的 KV 传输 |
| 节点间 RoCEv2（无损以太网 RDMA） | 常见 100Gb/s–400Gb/s 每口 | 基于以太网承载 RDMA，成本和生态更贴近企业现有网工体系，但强依赖交换机正确配置 PFC/ECN | 企业自建中大型集群、云上标准高速互联；配置得当时接近 IB 表现 |
| 普通 TCP 以太网（10GbE / 25GbE） | 约 1.25–3.1 GB/s，且经操作系统内核协议栈拷贝 | CPU 开销大、微秒到毫秒级尾延迟抖动明显 | 管理面流量、API 网关入站、离线数据拉取；**不适合**承载跨机 TP 或高频同步训练 |

这里的工程铁律很简单：**把通信最频繁、对延迟最敏感的并行维度，锁在带宽最高的那一层。** 张量并行每一层 Transformer 都要做同步归约，所以尽量锁在单机 NVLink 域内；流水线并行只在阶段边界传一次激活值，或数据并行按批次同步梯度，才适合放到节点间 IB / RoCEv2 上。

## 四种高频集合通信原语

面试和线上排障里，不需要背底层环形/树形算法的源码，但必须分清 NCCL 最常用的四种原语各自在干什么、对应哪个 AI 场景：

- **AllReduce（全归约）**：每张卡各自算出一份局部结果，所有卡把结果求和（或求平均）后，每张卡都拿到同一份完整结果。典型场景是**张量并行（TP）**每层矩阵乘后的结果汇总，以及经典**数据并行（DDP）**的梯度同步。它在推理解码阶段处于关键路径上，通信一慢，用户立刻感知到出字卡顿。
- **AllGather（全收集）**：每张卡手里只有完整张量的一小片，通信后每张卡都拼出完整张量。典型场景是 **FSDP / ZeRO-3** 训练时在前向计算前按需拉齐分片权重，以及序列并行（Sequence Parallelism）中把切开的 token 激活值重新拼回。
- **ReduceScatter（归约散射）**：先对各卡局部结果做归约，再把归约后的结果按片分回每张卡（每张卡只拿属于自己的那一片）。它是 FSDP / ZeRO 梯度同步和张量并行配合序列并行时的标准搭档——把一次 AllReduce 拆成 ReduceScatter + AllGather，通信总量不变，但显存占用大幅下降。
- **All-to-All（全对全交换）**：每张卡都要把不同切片发给不同的目标卡，同时接收来自其他所有卡的切片。典型场景是 [专家混合](AI-46-专家混合(Mixture-of-Experts).md) 的专家并行（EP）：不同 token 被路由到分布在不同卡上的专家，算完再发回原卡。它的难点在于负载不均——只要某一个热门专家成为热点，整轮 All-to-All 就会被最慢的那张卡拖住（长尾木桶效应）。

此外，在 [预填与解码分离](AI-45-预填与解码分离(Prefill-Decode-Disaggregation).md) 推理架构中，Prefill 节点把刚算好的 [KV 缓存](AI-43-KV缓存(KV-Cache).md) 送给 Decode 节点，通常走的是点对点 **GPUDirect RDMA**（如 NIXL、Mooncake 等传输层），本质上同样依赖高速无损互联把首字之后的交接延迟压到毫秒级。

## 会在哪里坏

多卡集群上线后，通信层最常见的故障往往不是「彻底断网」，而是「能跑通，但慢得莫名其妙」：

- **暗降回退（Silent Fallback）**：RDMA 驱动、网卡映射或容器权限没配齐，NCCL 没报错直接退回走普通 TCP Socket 甚至绕道 CPU 内存拷贝。服务照样返回 200，但吞吐暴跌几倍、CPU 软中断打满。上线验收必须看 NCCL 初始化日志，确认实际走的是 `NVLink` 和 `NET/IB`（或 `RoCE`），而不是 `NET/Socket`。
- **RoCEv2 丢包与 PFC 死锁**：以太网跑 RDMA 极其怕丢包。只要交换机少配了 ECN 水位或 PFC 流控，轻微拥塞就会触发重传，尾延迟瞬间飙升；反过来 PFC 配得太激进，又可能引发整台交换机端口暂停风暴（PFC Pause Storm），把同网段的在线推理一起拖死。
- **跨 NUMA / 跨 PCIe 拓扑错位**：两张推理卡分在两个不同的 CPU Socket 下，或者 GPU 和 RDMA 网卡挂在不同的 PCIe Root Complex 上，数据得跨 CPU 总线（UPI/Infinity Fabric）绕一圈，带宽直接腰斩。这正是 [GPU 集群调度与编排](AI-49-GPU集群调度与编排(GPU-Cluster-Scheduling-and-Orchestration).md) 必须做拓扑感知调度的根本原因。
- **木桶效应与慢节点（Straggler）**：集合通信是强同步屏障（Barrier）。16 张卡里哪怕只有一张网卡降速、一根光模块 CRC 错包或一台机器过热降频，其余 15 张卡全得原地干等。

## 香港落地例子

回到开头的虚构香港资产管理公司（甲方企业内部团队）。他们在本地机房有两台 8 卡机器，原本打算用现有 25GbE 以太网硬跑 TP=16。FDE 介入后，没有直接催客户花大价钱立刻重构整个机房网络，而是按业务与硬件边界分两步落：

1. **先把并行边界对齐到物理拓扑**：实测发现，用 FP8 量化加单机 8 卡 NVLink（TP=8）已经能完整装下目标模型并留足 KV 缓存空间。于是把原来「跨机 TP=16」改成「两台机各自独立跑 TP=8 副本，前面挂推理网关做负载均衡」。跨机通信从每层强制同步降为零，单机每字延迟立刻恢复正常，还顺带拿到了单机故障时的双活高可用。
2. **明确何时才值得升级跨机 RDMA**：把结论写成英文架构备忘录发给 IT 和采购团队——若未来半年内确实要上单机 8 卡装不下的超大 MoE 模型、做跨机 [预填与解码分离](AI-45-预填与解码分离(Prefill-Decode-Disaggregation).md) 或多节点微调，再按机柜预算引入 RoCEv2 无损交换机或 InfiniBand 专用算力网，并把 `nccl-tests`（如 `all_reduce_perf`）的实测带宽写进机房验收条款，防止只买对网卡却没配对交换机。

如果是大厂云与平台团队（如 BytePlus、阿里云）的 FDE，重点会换成「帮客户选对带 RDMA 算力网的机型规格、校验 VPC 与跨可用区延迟，并用集群巡检工具在压测前筛掉慢网卡节点」；如果是咨询与系统集成（如 Deloitte）给受监管机构做本地机房规划，则要提前把计算网、存储网、业务管理网物理或逻辑隔离，避免训练或权重同步流量冲垮核心交易/办公网络。

## 面试怎么说

> "When scaling LLM inference or training across multiple GPUs, compute is rarely the only bottleneck—interconnect bandwidth and collective communication often dominate tail latency. The rule of thumb I follow is to align the parallelism strategy with the hardware hierarchy: keep high-frequency, latency-sensitive operations like Tensor Parallelism inside a single node over NVLink, and reserve cross-node InfiniBand or lossless RoCEv2 for Pipeline Parallelism, Expert Parallelism, or KV-cache transfer in disaggregated serving. Before going live, I always verify with NCCL logs and `nccl-tests` that traffic actually uses NVLink and GPUDirect RDMA instead of silently falling back to TCP sockets, because a silent fallback or a single degraded NIC turns a multi-GPU cluster into an expensive waiting room."

中文提示：面对香港金融或企业客户的网络与机房团队，现场用对方习惯的语言（粤语或普通话）把「单机卡间快、跨机普通网线慢，所以别硬跨机做张量并行」讲透，再把拓扑边界、网络验收指标和升级触发条件用英文写进架构文档与采购清单。

## 小练习

打开一台多卡 GPU 环境（如果没有真机，就找一段公开的 `nvidia-smi topo -m` 输出样本），练习读懂矩阵里的 `NV#`、`PIX`、`PXB`、`PHB`、`SYS` 五种连接标识，并用 3 句话写一份给运维同事的排查清单：当线上多卡推理延迟突然翻倍时，你按什么顺序检查「GPU 间拓扑是否变了 → NCCL 有没有暗降回 TCP → 某张网卡/光模块有没有出现错包或降速」。

## 自测

1. 同样是跨两台 8 卡服务器部署一个大语言模型，为什么通常宁愿做「2 节点流水线并行（PP=2）配机内张量并行（TP=8）」，甚至做「两套独立 TP=8 副本」，也很少直接开「跨机 TP=16」？如果客户机房只有普通 25GbE 以太网，你该怎么用一句话向非技术管理层解释这个取舍？
2. 面试官把场景换成**大厂云与平台公司的 FDE**（客户在云上租了 8 台 8 卡 RDMA 集群跑 MoE 模型微调与大流量推理，反馈多机扩展效率远低于预期）。和上面本地机房只有 25GbE 的甲方企业相比，你的排查重点和交付动作会怎么变？

<details>
<summary>参考答案</summary>

### 小练习

- `NV#` 表示 GPU 之间走 NVLink 直连（最快，适合放同一组 TP）；`PIX` 表示经过单个 PCIe 桥；`PXB` 表示经过多个 PCIe 桥；`PHB` 表示同 CPU/NUMA 域经 PCIe 主桥；`SYS` 表示跨 CPU Socket / NUMA 总线（节点内最慢，应尽量避免把同一 TP 组或 GPU 与对应 RDMA 网卡拆成 `SYS`）。
- 三步排查清单：① 先查调度落位与 `nvidia-smi topo -m`，确认推理副本没有被重新调度到跨 NUMA 或跨 PCIe 的慢拓扑上；② 打开 `NCCL_DEBUG=INFO` 日志核对实际通信传输层，确认没有因为容器权限、驱动或环境变量问题暗降回 `NET/Socket`（TCP）；③ 跑一遍 `nccl-tests`（如 `all_reduce_perf`）并检查网卡/光模块错误计数与降频告警，排查是否被单个慢节点或 RoCE 丢包拖垮整轮集合通信。

### 自测 1

- **技术原因**：张量并行（TP）在每一层 Transformer 的前向计算里都要做高频同步 `AllReduce`，处于生成每个 token 的关键路径上。节点内 NVLink 带宽在数百 GB/s 量级，而跨机网络低一个数量级（普通 25GbE 更只有约 3 GB/s 且走内核协议栈），跨机 TP=16 会让显卡绝大部分时间停下来等跨机同步，尾延迟暴涨、算力利用率暴跌。相比之下，机内 TP=8 吃满 NVLink，跨机改为 PP=2（只在层间切分点传一次激活值）或两套独立 TP=8 副本（零跨机同步、还能提升并发吞吐和高可用），才匹配物理带宽层级。
- **对管理层的一句话解释**：把一个需要每毫秒互相递话的小组拆在两栋楼里用普通电话沟通，人越多反而越慢；在现有普通机房网络下，让两台机器各自独立接单，既更快又更稳，等以后真要跑单机装不下的超大模型时，再专门投资机间高速算力网。

### 自测 2

- **甲方本地机房（普通 25GbE）**：核心矛盾是物理链路根本不支持高频跨机同步，FDE 的重点是「认清硬件天花板、通过量化或架构拆分把通信锁回单机内」，并为下一阶段预算写出清晰的网络升级条件。
- **大厂云与平台 FDE（8 台 8 卡 RDMA 集群）**：硬件本身具备高速互联，扩展效率低往往出在「云上配置、拓扑亲和、通信原语热点或单个坏节点」。我会重点查四件事：① **亲和性与物理位置**：确认 8 台机器是否落在同一个集群放置组（Placement Group / 同一脊叶交换机域），避免跨可用区或跨多跳交换机放大延迟；② **RDMA 通路核验**：检查容器是否挂齐 InfiniBand/RoCE 设备、`GPUDirect RDMA` 是否生效、NCCL 是否误走 VPC 普通以太网；③ **MoE All-to-All 热点与通信计算重叠**：针对 MoE 的 `All-to-All` 负载不均，排查是否存在热门专家引发的长尾等待，以及并行切分（EP/TP/PP 比例）是否把通信压进了非重叠区间；④ **慢节点筛查与自动化交付**：用 `nccl-tests` 和云平台硬件健康巡检快速定位降速网卡或坏光模块，走替换隔离流程，并把镜像启动参数、NCCL 调优环境变量和压测基线固化成可复用的部署模板交接给客户。

</details>

## 一句话总结

> **GPU 互联与集合通信决定了多卡集群究竟是「算力叠加」还是「集体干等」。** 工程落地的核心是把高频同步通信锁在单机 NVLink 内，跨机只放流水线、专家并行或 RDMA 级 KV 传输；上线前必须用 NCCL 日志和 `nccl-tests` 验明真身，防暗降、防丢包、防慢节点木桶效应。
