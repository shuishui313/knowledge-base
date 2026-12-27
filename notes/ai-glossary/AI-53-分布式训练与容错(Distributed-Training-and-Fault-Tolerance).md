**AI-53**

## 面试在问什么

一家虚构的香港金融科技公司租了 4 台 8 卡 H100 服务器（共 32 张卡），打算用近五年的粤语与英文客服录音转写、合规问答和投研纪要，对一个 70B 开源基座模型做持续预训练和领域微调，预算只够租两周。第一天跑起来没多久就撞墙：用传统数据并行（DDP）刚初始化完优化器就报 OOM；换成全分片数据并行（FSDP）后终于跑起来了，团队把保存 Checkpoint 的间隔设成每 6 小时一次以省磁盘 I/O。结果跑到第 19 小时，3 号节点的一张 GPU 触发硬件 Xid 报错，整组 NCCL 通信超时卡死，运维早上 9 点上班才发现——不仅前 5 小时的训练进度全白费，连带整晚 8 小时 32 张 H100 都在空转烧钱。问题不在模型结构，而在团队缺少**面向多机多卡的显存切分策略、低开销异步 Checkpointing 与自动化故障恢复机制**。

什么时候该做微调看 [微调](AI-07-微调(Fine-Tuning).md)，单模型放不进单卡怎么按层或张量切看 [模型并行](AI-47-模型并行(Model-Parallelism).md)，多机作业怎么成组排队看 [GPU 集群调度与编排](AI-49-GPU集群调度与编排(GPU-Cluster-Scheduling-and-Orchestration).md)，卡间同步走哪条链路看 [GPU 互联与集合通信](AI-50-GPU互联与集合通信(GPU-Interconnect-and-Collective-Communication).md)，训练和推理效率怎么量化看 [推理基准测试与性能剖析](AI-52-推理基准测试与性能剖析(Inference-Benchmarking-and-Profiling).md)。本篇聚焦「多卡训练怎么把显存省下来、怎么在硬件必然故障的前提下保住有效算力」。

公开面经里的常见问法包括：

- **DDP、ZeRO-1/2/3 和 PyTorch FSDP** 在显存占用和通信开销上有什么本质区别？为什么 7B 模型用混合精度 Adam 训练时，光模型状态就要吃掉上百 GB 显存？
- **激活重计算（Activation Checkpointing / Gradient Checkpointing）** 和 **梯度累积（Gradient Accumulation）** 各自在用什么换什么？什么时候该开，什么时候开了反而掉速？
- 大规模多机训练里，GPU 掉卡、NVLink 降速、慢节点（Straggler）和静默数据损坏（SDC）几乎必然发生。工程上怎么用 **异步 Checkpointing、健康检查、弹性训练（Elastic Training）** 把 **训练有效吞吐（Training Goodput）** 和 **ETTR（Effective Training Time Ratio）** 拉高？

在香港的大厂云与平台、AI 原生公司、咨询交付以及有自建算力的金融甲方（如量化基金、大型银行创新实验室）面试中，这类题考的是候选人有没有真的管过多机训练任务——能不能算清显存账、通信账和故障成本账，而不是只会调 `trainer.train()`。

## 定义

**分布式训练（Distributed Training）**，是把模型参数、梯度、优化器状态和训练数据拆分到多张 GPU 甚至多台节点上协同计算，以突破单卡显存和算力上限。**训练容错（Fault Tolerance）**，则是默认集群在长时间运行中一定会出现硬件报错、网络抖动、进程挂死或抢占中断，通过自动化检测、状态持久化（Checkpointing）和节点替换，把单点故障的影响压缩到分钟级，保证训练任务能无缝续跑。

训练阶段衡量基础设施好不好，通常不只看单步速度，而是看两个相乘的指标：

- **MFU（Model FLOPs Utilization，模型算力利用率）**：正常跑起来时，GPU 实际用于有效矩阵乘法的算力占硬件理论峰值（如 BF16 Tensor Core 峰值）的比例。
- **ETTR（Effective Training Time Ratio，有效训练时间占比）**：整个租期里，扣除故障卡死、重启排队、加载 Checkpoint 和重算丢失步数后，真正推进了有效训练步数的时间比例。

很多团队花两周把 MFU 从 38% 抠到 42%，却因为一次半夜掉卡空转 6 小时把当周 ETTR 砸到 70% 以下——**在多机集群里，容错本身就是性价比最高的性能优化**。

## 核心机制与工程权衡

要把分布式训练做稳，核心围绕三件事：**显存怎么省、通信怎么藏、故障怎么扛**。

### 1. 算清显存账：为什么 DDP 很快会 OOM

以常见的 BF16 混合精度 + AdamW 优化器训练一个参数量为 Ψ 的模型为例，每 1 个参数在显存里占用的「模型状态」大约是 **16 字节**：

- **参数（Weights）**：BF16 占 2 字节
- **梯度（Gradients）**：BF16 占 2 字节
- **优化器状态（Optimizer States）**：FP32 主权重备份 4 字节 + 一阶动量 4 字节 + 二阶动量 4 字节 = 12 字节

一个 7B 模型光是静态模型状态就需要 7 × 10⁹ × 16 ≈ 112 GB，还没算前向传播留给反向传播的**激活值（Activations）**——而激活值随序列长度和批大小快速膨胀。传统 **DDP（Distributed Data Parallel）** 会在每张卡上完整复制这 112 GB，只切分数据批次，每步反向传播后做一次 AllReduce 同步梯度，因此单卡 80 GB 显存根本放不下。

### 2. ZeRO 与 FSDP：用通信换显存

**ZeRO（Zero Redundancy Optimizer）** 和 PyTorch 原生的 **FSDP（Fully Sharded Data Parallel）** 思路一致：既然每张卡存一样的副本太浪费，那就把模型状态均匀切分到 N 张卡上，需要算哪一层时再临时聚合。

- **ZeRO-1（切分优化器状态）**：每张卡只存 1/N 的优化器状态，显存立刻降约 4 倍，通信量基本和 DDP 持平（梯度做 ReduceScatter，参数更新后做 AllGather）。性价比极高，通常是多卡起步默认项。
- **ZeRO-2（再切分梯度）**：优化器状态 + 梯度都按 1/N 切分，显存进一步减半，通信总量仍接近 DDP。
- **ZeRO-3 / FSDP Full Shard（连参数也切分）**：每张卡只常驻 1/N 的参数。前向计算到某层时先 AllGather 拉齐完整参数，算完立刻释放；反向算梯度前再 AllGather 一次，算完做 ReduceScatter。显存按卡数线性下降，但通信量比 DDP 多约 50%。在机内 NVLink 上开销很小，一旦跨机走慢网就会明显拖慢 MFU，所以工程上常用 **HSDP（Hybrid Sharded Data Parallel）**：**机内 8 卡做 Full Shard，机间做副本同步**，把高频通信锁在 NVLink 里。

### 3. 激活重计算与梯度累积：用算力换显存

就算模型状态切开了，长上下文（例如 8K–32K tokens）下的激活值依然可能爆显存：

- **激活重计算（Activation Checkpointing）**：前向时不再把每一层的中间结果都留在显存里，只保留每个 Transformer Block 的输入；反向需要时再临时重算一遍前向。它能把激活显存压低数倍，代价是多花约 25%–33% 的前向算力。实际调优里优先用**选择性重计算（Selective Checkpointing）**，只重算显存大但计算便宜的算子（如 Attention 内部或 LayerNorm），尽量不重算最吃算力的线性层。
- **梯度累积（Gradient Accumulation）**：单卡放不下大全局批次（Global Batch Size）时，连续跑 K 个 Micro-batch 只累加梯度、不更新权重，满 K 步再做一次跨卡同步与参数更新。注意把梯度同步延迟到最后一个 Micro-batch（如 PyTorch 的 `no_sync()`），否则每小步都同步反而白白浪费带宽。

### 4. 容错三板斧：检测、异步存盘、弹性恢复

当卡数从 8 张涨到几十上百张，故障从「小概率意外」变成「日常运维事件」：

- **分层健康检查（Health Check）**：作业启动前跑一轮 1–2 分钟的预检（NCCL AllReduce 带宽测试、GPU 显存 ECC 报错检查、PCIe/NVLink 链路速率校验），把带病节点挡在门外；运行中结合 NVIDIA DCGM 监控 Xid 错误、温度降频与功耗异常，同时设置合理的 NCCL Flight Recorder 与超时阈值，避免单卡死锁拖垮整组空转一整夜。
- **异步 Checkpointing（Asynchronous Checkpointing）**：70B 模型的完整训练态（含优化器）高达近 1 TB。如果同步写对象存储或共享文件系统，所有 GPU 要停下来干等几分钟，极其伤 ETTR。工程做法是先用几秒钟把张量**分布式分片拷贝到本机 CPU 内存或本地 NVMe**，GPU 立刻恢复训练，后台线程再异步刷到远端共享存储（如 Lustre / 对象存储）。这样可以把存盘间隔从 6 小时缩短到 15–30 分钟，单次掉卡最多丢几十分钟进度。
- **弹性训练与热备节点（Elastic Training & Spare Nodes）**：通过 `torchrun` / Kubernetes 训练算子（如 Kubeflow Training Operator）配合节点隔离（Cordon/Drain）：一旦检测到故障节点，自动剔除坏机、拉起热备节点（或在剩余健康节点上动态缩容调整梯度累积步数），从最近一份分布式 Checkpoint 自动续训，并把**数据加载器（DataLoader）的消费偏移量与随机数种子**一并恢复，确保续训后数据不重复、不漏看。

## 常见坑与排查要点

- **只看 Loss 不防静默数据损坏（SDC）与 Loss Spike**：硬件位翻转或数值溢出（如 FP16 梯度爆炸、坏样本含异常超长序列）可能导致 Loss 突然飙升甚至变成 `NaN`。工程上要在训练循环里保留最近几步的数据批次索引，遇到 Loss 突刺时支持自动回滚到上一个健康 Checkpoint 并跳过异常批次，而不是任由 `NaN` 污染后续权重。
- **忽略慢节点（Straggler）拖累木桶效应**：同步分布式训练每一步都要等最慢的那张卡到达集合通信屏障。只要 32 张卡里有 1 张卡因为过热降频、网卡重传或同机 CPU 抢占慢了 30%，整组 32 张卡的 MFU 就会一起掉 30%。排查时按 Rank 对比单步耗时与通信等待时间，迅速定位并隔离慢机。
- **把推理和训练的并行策略混为一谈**：推理追求低延迟（TTFT / ITL）且无优化器状态，常激进地开张量并行（TP）；训练有梯度与优化器且追求高吞吐，跨机开 TP 通信代价极高。通常遵循「**机内 TP / FSDP，机间 DP / PP（流水线并行）**」的拓扑原则。
- **恢复 Checkpoint 后数据顺序错乱**：如果只存了模型和优化器权重，没存 DataLoader 状态，重启后又从头读数据集，会导致前段数据被反复过拟合、后段数据根本没学到。

## 香港落地例子

回到开头的香港金融科技公司 32 卡（4 节点 × 8 卡 H100）70B 持续预训练项目，团队用以下四步把两周租期的有效产出拉了回来：

1. **改用 HSDP + 选择性激活重计算**：机内 8 卡走 NVLink 做 Full Shard，4 台节点间走 200Gb/s RoCE 做参数副本同步，配合选择性重计算与梯度累积，显存占用稳定在单卡 68 GB 左右，MFU 达到 41%，彻底告别 OOM。
2. **上线异步分布式 Checkpointing**：每 30 分钟触发一次分片快照，先在 4 秒内落盘到各节点本地 NVMe，GPU 立即继续算，后台进程异步同步到香港本地机房的对象存储（同时满足客户数据不出境要求），对训练速度影响不到 1%。
3. **接入启动预检与自动故障踢出**：在 Kubernetes 训练任务前加 90 秒 DCGM + NCCL 预检；运行中监控到 3 号节点出现 GPU Xid 79 掉卡或某节点通信耗时连续 3 步偏高 25% 以上时，自动标记坏节点、从备用池补入一台健康节点，并从最近 30 分钟的快照自动续跑，包含 DataLoader 进度。
4. **用「ETTR × MFU」复盘算力账**：改造后两周内仍发生了 2 次单卡硬件异常和 1 次交换机端口抖动，但每次都在 6 分钟内完成自动切换与续训，最终 ETTR 保持在 96% 以上，顺利在预算窗口内完成训练与评测交付。

在香港四类常见雇主里，分布式训练与容错的关注重点各有侧重：

| 雇主类型 | 典型场景 | 最看重的落地能力 |
|------|------|------|
| **甲方企业内部**（金融/量化/科技，上例） | 租用本地合规 GPU 集群做领域后训练或策略模型训练 | 在有限算力预算下算清显存与并行账、数据不出境下的异步 Checkpoint 与自动续训 |
| **大厂云与平台** | 面向大客户的多机多卡托管训练平台（64–1,024 卡） | 集群级健康预检、慢节点自动识别与隔离、高 ETTR 的弹性调度与通信拓扑优化 |
| **AI 原生 / 产品公司** | 自研语音、多模态或行业大模型的持续预训练与 RLHF | 压榨 MFU（混合并行、算子融合、通信重叠）与处理长序列/多模态负载不均衡 |
| **咨询与系统集成** | 帮银行、公营机构评估「买卡自训 vs. LoRA 微调 vs. RAG」 | 用成本与风险模型判断何时根本不需要多机全参训练，避免客户过度采购硬件 |

## 面试怎么说

> "When I run multi-node LLM training, I optimize for two numbers together: MFU when the cluster is healthy, and ETTR—effective training time ratio—across the whole run. First, I size memory from first principles: mixed-precision Adam needs roughly sixteen bytes per parameter before activations, so instead of naive DDP I use ZeRO or hybrid-sharded FSDP to keep heavy parameter all-gathers inside NVLink and replicate across nodes, paired with selective activation checkpointing. Second, I assume hardware will fail at scale. I run pre-flight NCCL and DCGM health checks to catch bad GPUs or stragglers early, use asynchronous distributed checkpointing to local NVMe before flushing to shared storage so we can snapshot every thirty minutes without stalling GPUs, and persist dataloader state so elastic recovery resumes cleanly without wasting compute or skewing the data."

中文提示：和香港客户的 CTO 或基础设施负责人对齐时，现场用对方习惯的语言（粤语或普通话）把「为什么要看有效训练时间占比、半夜掉卡怎么靠异步快照和自动换机保住预算」讲透，再把并行拓扑方案、显存测算表、故障恢复 SLA（RPO/RTO）和成本明细用英文写成正式架构说明。

## 小练习

拿纸笔或计算器做一次「3 分钟显存与容错估算」：假设你要用 **BF16 混合精度 + AdamW** 对一个 **14B 参数** 的模型做全参数微调，手头有 **1 台 8 卡 80 GB GPU 服务器（机内 NVLink 互联）**。请写下以下三项计算与决策：
1. 仅模型状态（权重 + 梯度 + FP32 优化器状态）一共占多少 GB？如果直接跑 DDP 为什么会 OOM？
2. 改用 **ZeRO-1** 和 **FSDP Full Shard（ZeRO-3）** 后，单卡静态模型状态各降到大约多少 GB？
3. 如果训练一共要跑 48 小时，保存一次同步 Checkpoint 需要停机 4 分钟，你会把同步 Checkpoint 间隔设成多久，还是改成异步 Checkpoint？用 2 句话说明理由。

## 自测

1. 团队在 4 台 8 卡（共 32 卡）节点上用 **FSDP Full Shard** 训练模型，机内是高速 NVLink，机间是普通 25GbE 以太网。跑起来后发现每张卡的显存只用了 45%，但 GPU 算力利用率（MFU）不到 15%，每步大部分时间卡在通信等待。请指出根因，并给出至少两种立刻可落地的改进方案。
2. 面试官把场景换成**香港咨询与系统集成公司 FDE**。一家本地商业银行的技术部门打算花数百万港币采购 16 张旗舰 GPU 自建多机集群，用来对 70B 模型做「全参数持续预训练」，目的是让内部问答助手懂银行最新合规条例和粤语术语。作为 FDE，你会怎么回应这个方案？在什么前提下才真的需要走到多机分布式训练与容错这一步？

<details>
<summary>参考答案</summary>

### 小练习

- **静态模型状态与 DDP**：按 16 字节/参数估算，14 × 10⁹ × 16 ≈ 224 GB（权重 28 GB + 梯度 28 GB + 优化器状态 168 GB）。传统 DDP 会在每张卡上完整复制这 224 GB，远超单卡 80 GB 显存，因此一初始化就会 OOM。
- **ZeRO-1 vs. FSDP Full Shard**：
  - **ZeRO-1**（仅切分 168 GB 优化器状态到 8 张卡）：单卡静态占用约为 28 + 28 + 168/8 = 77 GB，几乎贴着 80 GB 上限，留给激活值的空间极小，依然极易 OOM。
  - **FSDP Full Shard（ZeRO-3）**（参数、梯度、优化器全部切分到 8 张卡）：单卡静态占用降到 224 / 8 = 28 GB，剩下 50+ GB 可以从容放激活值和更大的 Micro-batch。
- **Checkpoint 策略**：若只能同步存盘且每次停机 4 分钟，通常折中设在每 1–2 小时一次（太密停机损耗大，太疏掉卡重算多）；但工程上更推荐改为**异步 Checkpointing**（先秒级拷贝到 CPU 内存/本地 NVMe，后台落共享存储），这样每 15–30 分钟就能存一次且几乎不拖慢 GPU，显著提升 ETTR。

### 自测 1

- **根因**：在全集群 32 张卡上开启全局 FSDP Full Shard，意味着每一层的前向与反向都要跨过慢速的 **25GbE 机间以太网** 做高频的 AllGather 和 ReduceScatter。网络带宽成了绝对瓶颈，GPU 大部分时间在空等参数拉取，所以显存很空但 MFU 极低。
- **改进方案**：① **改用 HSDP（Hybrid Sharded Data Parallel）**：只在机内 8 张 NVLink 卡之间做 Full Shard，4 台节点之间退回普通数据并行（只在每步末尾同步梯度），把最重的参数拉取锁在机内高速互联里；② **增大梯度累积步数（Gradient Accumulation）并配合 `no_sync()`**：拉长每次跨机梯度同步的间隔，把跨机通信摊薄到更多计算步上（前提是有效全局批次仍在收敛范围内）；③ 若仍需跨机切分且显存有余量，可结合通信与计算重叠（Backward Prefetch / Limit AllGathers）并排查 NCCL 是否正确走了最优网卡。

### 自测 2

- **FDE 的第一反应不是直接帮客户设计 16 卡分布式训练架构，而是先挑战需求本身**：银行要解决的核心问题是「让助手懂**最新**合规条例和粤语业务术语」。合规条例会频繁更新，全参数持续预训练不仅硬件与容错运维成本高、周期长，还极易引发灾难性遗忘且无法实时更新知识，也不利于审计溯源。
- **更务实的递进方案**：优先用 **RAG + 权限控制 + 引用溯源** 解决实时合规条文检索与可审计问题，配合术语表/提示词工程覆盖粤语专有名词；只有在评测证明通用模型对特定金融风格、结构化输出或粤语理解仍不达标时，再考虑成本低得多的 **LoRA / QLoRA 轻量微调**（单机甚至单卡即可完成）。
- **什么时候才真的需要多机分布式训练与容错**：当客户拥有海量自有高质量领域语料（如千万级以上专有文档/交互数据）、需要从底层改变模型基础能力或推理分布，且已有明确 ROI、持续评测基准和专业 Infra 运维团队时，才立项多机全参训练，并把 HSDP、异步 Checkpoint 与弹性恢复一并纳入建设预算。

</details>

## 一句话总结

> **分布式训练解决「单卡装不下、算不完」，容错解决「集群跑得久一定会坏」。** 把显存账算清楚（用 ZeRO / HSDP 和选择性重计算把通信留在机内高速互联），再用健康预检、异步 Checkpointing 和弹性恢复守住 ETTR，多机算力才不会白白烧在 OOM 和半夜空转里。
