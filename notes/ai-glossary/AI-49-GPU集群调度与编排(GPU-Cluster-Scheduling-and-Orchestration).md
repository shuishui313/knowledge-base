**AI-49**

## 面试在问什么

一家虚构的香港对冲基金，机房里有 4 台 8 卡 GPU 服务器（共 32 张卡），统一跑在 Kubernetes 上。平时这套集群要同时接三类活：交易时段不能掉线的在线研报问答推理服务、盘后跑批量评测和向量入库的离线任务，以及研究团队不定期提交的多卡微调训练作业。最近研究团队刚提交了两个各要 16 张卡的微调作业，结果两个作业各抢到 8 张卡后双双卡死，既跑不起来也不释放；与此同时，在线推理扩容出来的新副本被默认调度器拆到了 PCIe 互联的不同卡位上，尾延迟直接翻倍。

单模型太大怎么拆到多卡，见 [模型并行](AI-47-模型并行(Model-Parallelism).md)；单卡太大怎么分给多个小服务，见 [GPU 共享与切分](AI-48-GPU共享与切分(GPU-Sharing-and-Partitioning).md)；推理副本数和扩缩容触发条件怎么定，见 [推理容量规划与自动扩缩容](AI-41-推理容量规划与自动扩缩容(Inference-Capacity-Planning-and-Autoscaling).md)；多团队共享平台怎样防越界，见 [租户隔离](AI-28-租户隔离(Tenant-Isolation).md)；训练、评测与上线怎样串成闭环，见 [MLOps 与模型生命周期](AI-40-MLOps与模型生命周期(MLOps-Model-Lifecycle).md)。

公开面经里的常见问法，是给出一套跑在 Kubernetes 上的混合 GPU 集群（同时有在线推理和离线训练/评测），问为什么默认调度器在 GPU 场景下容易死锁或碎片化，成组调度（Gang Scheduling）、拓扑感知调度（Topology-Aware Scheduling）和优先级抢占分别解决什么问题，以及在线服务和离线任务该怎么分池管理。

## 定义

**GPU 集群调度与编排（GPU Cluster Scheduling and Orchestration）** 是在多台 GPU 服务器组成的集群里，决定「哪个作业或推理副本该在什么时候、落到哪台机器的哪几张卡上、资源不够时谁先等、谁能让位」的一整套控制面机制。

它和前两篇解决的是不同层级的问题：[模型并行](AI-47-模型并行(Model-Parallelism).md) 管「一个模型怎么跨卡算」，[GPU 共享与切分](AI-48-GPU共享与切分(GPU-Sharing-and-Partitioning).md) 管「一张卡怎么分给多个小任务」，而集群调度与编排管的是「几十到上千张卡之上，多个在线服务和离线作业如何长期稳定共存、不死锁、不互相拖垮」。

普通 CPU 集群的默认 Kubernetes 调度器（`kube-scheduler`）是按单个 Pod 逐个落地的：只要找到空位就先占住，不太关心卡间互联带宽，也没有原生的多作业队列配额。放到昂贵且强依赖高速互联的 GPU 集群里，这套假设很快会失效。

## 四项核心调度能力

生产级 GPU 集群通常会在 Kubernetes 之上叠加专用调度器或队列控制器（如 Kueue、Volcano、YuniKorn，以及 NVIDIA GPU Operator / DRA 等设备管理组件），重点补齐四项能力：

| 调度能力 | 解决什么问题 | 常见做法 | 不做会怎样 |
|----------|--------------|----------|------------|
| 成组调度（Gang Scheduling） | 防止多卡分布式作业「各占一半、谁都跑不起来」的死锁 | 为作业定义 `PodGroup` 或最小成组数量，凑齐全部所需卡数再统一放行，否则留在队列等待 | 两个 16 卡作业各占 8 卡互相僵持，整片集群空转烧钱 |
| 拓扑感知调度（Topology-Aware Scheduling） | 防止跨卡通信掉进慢速链路，保住张量并行与分布式训练吞吐 | 调度时识别节点内 NVLink/NVSwitch、NUMA 域以及节点间 InfiniBand/RoCE 拓扑，把同一副本或作业尽量放在同一高速域内 | 原本要走 NVLink 的 4 卡张量并行被拆到跨 PCIe 或跨节点，推理延迟与训练步时飙升 |
| 队列配额与抢占（Queuing & Preemption） | 防止离线重作业挤爆在线推理，同时让空闲算力能被离线任务借用 | 按业务建队列和优先级（在线推理高优、离线评测/训练低优），离线任务可借用闲置配额，在线扩容时优雅抢占并回收 | 交易高峰期在线推理扩不出卡，或为保在线长期空置半数 GPU |
| 装箱与打散策略（Bin-Packing vs Spreading） | 在「减少多卡碎片」和「在线高可用容灾」之间做平衡 | 离线多卡任务优先装箱（填满单机再开新机），留出整机给大作业；在线推理副本跨机打散，避免单机故障全挂 | 4 台 8 卡机每台各剩 2 张卡，总计空 8 张卡却塞不进一个 4 卡或 8 卡作业 |

## 工程选型怎么落地

1. **先把在线推理与离线任务拆成不同节点池或清晰配额层**：在线服务追求稳定尾延迟与高可用，优先放在独立节点池，副本跨宿主机打散；离线评测、批量向量化和微调放进可排队、可抢占的共享池，闲时借用弹性算力，忙时自动让位。
2. **多卡作业默认走成组调度，不裸跑原生 Deployment/Job**：只要作业需要多卡协同（例如分布式微调、多机推理），就通过 Kueue 或 Volcano 做队列准入和成组调度，把「凑不齐卡」拦在排队阶段，而不是让半残的 Pod 占着卡干等。
3. **把硬件拓扑写进调度约束与节点标签**：在节点池里区分支持 NVLink/NVSwitch 的机型和普通 PCIe 机型，以及单卡整用池和 MIG 切片池；需要张量并行的副本强制要求同机高速互联，避免调度器「凑够卡数但拼错位置」。
4. **把镜像拉取与权重加载计入调度与抢占成本**：大模型容器镜像动辄十几 GB、权重几十到上百 GB。若频繁抢占或冷启动，Pod 调度成功也要等几分钟才能接流量。生产上常配合本地 NVMe 权重缓存、预热镜像、以及训练作业的定期 Checkpoint，确保被抢占后能从断点续跑，而不是白算几小时。

## 会在哪里坏

- **没开成组调度导致集群死锁**：多个多卡作业同时提交，各自抢到部分 GPU 后卡在等待同伴初始化，面板显示 GPU 分配率 100%，实际算力利用率接近 0%。
- **碎片化让大作业永远排不到队**：散落的小任务把每台 8 卡机都咬掉一两张卡，集群明明还有十几张空闲卡，却凑不出一台完整 8 卡机给大作业，最后只能人工清退重排。
- **忽视拓扑导致性能暗降**：调度器只看「卡数够不够」，把需要密集通信的多卡推理副本拆到不同 NUMA 或慢速链路上，服务能启动、监控也不报错，但 P99 延迟悄悄翻倍。
- **抢占策略没配好引发冷启动震荡**：低优任务被抢占后立刻重新入队，或高优推理在扩缩容阈值附近反复抖动，导致大模型权重被反复卸载再加载，整个集群把时间全耗在拉权重和初始化上。
- **把「资源已分配」当成「集群很忙」**：只看 Kubernetes 的 GPU Request 分配率，不看真实的显存利用率、SM 利用率和队列等待时长，结果误判集群已满而盲目采购新卡。

## 香港落地例子

回到开头那家虚构的香港对冲基金。团队没有立刻加买新服务器，而是先重整了这 4 台 8 卡机（共 32 张卡）的编排策略：

- **划分两个逻辑池**：划出 2 台整机（16 张卡）作为在线推理保障池，承载交易时段的研报问答和检索链路，副本跨两台机器打散，避免单机维护或故障打断业务；另外 2 台（16 张卡）作为共享离线与弹性池，跑盘后批量评测、向量入库和研究团队的微调作业。
- **引入队列、成组调度与拓扑约束**：接入 Kueue 管理研究与评测队列，给多卡微调强制开启成组调度——凑不齐 8 张或 16 张同域卡就留在队列里等，不再占着一半卡死锁；同时给多卡推理副本加上同机 NVLink 拓扑亲和约束，确保张量并行不跨慢速链路。
- **打通闲时借用与优雅抢占**：在非交易时段，离线队列可以借用在线池里的富余卡位加速跑完夜间评测；临近开盘前按计划触发在线预热扩容，低优离线作业收到抢占信号后保存 Checkpoint 优雅退出，把卡平滑还给在线服务。

上线前，团队专门做了一轮编排演练：同时提交两个大卡数微调作业验证排队不死锁，模拟一台在线宿主机宕机验证流量无缝切走，再验证抢占后离线任务能从断点恢复。最终在不增购 GPU 的前提下，盘中延迟稳住了，夜间集群利用率也明显提了上来。

## 面试怎么说

"GPU cluster scheduling solves a different layer of the problem from model parallelism or single-GPU partitioning: it decides when and where multiple online serving workloads and offline jobs run across a multi-node GPU fleet without deadlocking or hurting each other.

Out of the box, the default Kubernetes scheduler places pods one by one and assumes fungible CPU resources, which breaks down on GPU clusters. In production, I focus on four mechanisms: gang scheduling through tools like Kueue or Volcano so multi-GPU jobs either get all their cards or stay queued instead of deadlocking; topology-aware placement so tensor-parallel serving or distributed training stays inside fast NVLink or RDMA domains; priority queues with graceful preemption so latency-sensitive inference can reclaim capacity from lower-priority batch or fine-tuning jobs; and bin-packing offline jobs to avoid fragmentation while spreading online replicas across nodes for high availability.

In a mixed Hong Kong enterprise cluster, I would separate guaranteed online pools from preemptible batch pools, enforce topology affinity and gang scheduling, pair preemption with checkpointing and local weight caching to avoid cold-start thrashing, and track real GPU utilization and queue wait times instead of just allocation ratios."

先厘清集群调度与模型并行、单卡切分属于不同层级，再点出默认 Kubernetes 调度器在 GPU 上会踩的死锁、拓扑和碎片三个坑，最后落到成组调度、拓扑感知、优先级抢占和在线/离线拆池的落地套路；用客户习惯的语言（粤语或普通话）讲清楚，用英文把结论写下来。

## 小练习

仍是上面那家香港对冲基金的方案评审。同事说了三句。哪一句会引发多卡死锁？哪一句忽略了硬件互联拓扑？哪一句才是说得清的做法？各用一句话。

1. 「不用装 Kueue 或 Volcano，两个 16 卡微调作业直接用原生 Job 提交就行，先抢到几张卡算几张，等别人跑完再补齐。」
2. 「4 卡张量并行的在线推理副本，只要集群里随便哪几张卡有空就放上去，凑够 4 张卡性能都一样。」
3. 「在线推理和离线训练分池管理，多卡作业走成组调度并加同机高速互联拓扑约束，闲时允许离线借卡、忙时按优先级带 Checkpoint 优雅抢占。」

## 自测

1. 为什么默认的 Kubernetes 调度器在混合 GPU 集群里容易出现死锁、碎片化和性能暗降？成组调度（Gang Scheduling）、拓扑感知调度（Topology-Aware Scheduling）和装箱/打散策略分别怎么解决这些问题？
2. 如果面试官来自甲方金融机构（如香港对冲基金或银行）内部团队，手里只有几十张自建 GPU 卡，你会怎么设计集群调度与编排方案？若面试官换成大厂云与平台团队（如 BytePlus、阿里云），答案会多出哪些内容？

<details>
<summary>参考答案</summary>

### 小练习

1. **会引发多卡死锁。** 原生逐个 Pod 调度没有成组准入，两个 16 卡作业可能各占一半卡后互相等待初始化，导致整片集群僵持空转。
2. **忽略了硬件互联拓扑。** 张量并行对卡间通信带宽和延迟极敏感，如果被拆到跨 PCIe、跨 NUMA 甚至跨节点，通信开销会直接拖垮推理延迟。
3. **说得清的做法。** 分清了在线与离线边界，同时把成组准入、拓扑亲和、优先级抢占与断点续跑闭环考虑进去了。

### 自测 1

默认 Kubernetes 调度器按单个 Pod 逐个分配，没有多作业队列与成组准入，也没有内置 GPU 互联拓扑感知，因此在混合 GPU 集群里容易出三类问题：一是多个多卡作业各抢到部分卡后互相卡死（死锁）；二是小任务散落在各节点导致每台机都剩零星几张卡，大作业凑不齐整机（碎片化）；三是需要高频通信的副本被放到慢速链路上导致延迟暗降。

对应解法：成组调度（如 Kueue/Volcano）把多卡作业作为一个整体准入，凑齐全部所需卡数再统一落地，消除部分分配死锁；拓扑感知调度在选节点和选卡时考虑 NVLink/NVSwitch、NUMA 与 RDMA 拓扑，把强通信任务留在同一高速域；装箱策略把离线任务尽量塞满少数节点以保留整机给大作业、减少碎片，而打散策略把在线推理副本分散到不同宿主机以保障高可用。

### 自测 2

甲方金融机构（如香港对冲基金或银行）内部团队：卡数有限且合规与稳定性要求高，重点是「保交易/业务时段在线 SLA、不浪费夜间算力、变更可审计」。我会把集群明确分成在线推理保障池和离线训练/评测共享池，在线副本跨机打散并锁定同机高速互联拓扑；接入 Kueue/Volcano 给研究、风控和评测建配额队列与成组调度，防止多卡作业死锁；开放非交易时段算力借用，配合定期 Checkpoint 和本地权重缓存做优雅抢占；同时把队列配额、节点故障演练和真实 GPU 利用率报表纳入日常运维。

若换成大厂云与平台团队（如 BytePlus、阿里云），还要说明：如何在千卡乃至万卡规模下做多租户公平队列（Fair-Share）、跨可用区容灾与异构机型（不同代际 GPU、整卡池与 MIG 池）的统一编排；如何结合硬件健康检查（如 DCGM / XID 错误自动隔离与节点自愈）自动驱逐坏卡并迁移作业，避免单卡硬件故障拖垮百卡训练；如何通过重调度（Descheduler / 碎片整理）与 Spot 弹性池定价模型提升整个数据中心的有效算力利用率；以及如何优化大规模镜像分发（P2P 加速）与分布式权重预热，把扩容冷启动压到业务可接受的秒级或数十秒级。

</details>

## 一句话总结

> **GPU 集群调度与编排解决的是多节点 GPU 集群里，在线推理与离线任务如何通过队列、成组调度、拓扑感知与优先级抢占长期稳定共存。** 默认逐 Pod 调度在 GPU 上容易引发死锁、碎片化和跨慢速链路暗降；生产落地应拆清在线与离线池、多卡作业强制成组准入、按高速互联拓扑落位，并配合本地权重缓存与 Checkpoint 做好优雅抢占，用真实算力利用率和排队延迟衡量集群效率。
