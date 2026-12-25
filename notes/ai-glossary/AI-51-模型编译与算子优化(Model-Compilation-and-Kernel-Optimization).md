**AI-51**

## 面试在问什么

一家虚构的香港 AI 语音与智能客服产品公司，在本地云端租了单机多卡 GPU 跑粤语/英语实时通话助手。上线压测时，研发同事发现一件反直觉的事：低并发场景下，显存明明只用了一半，按显卡标称算力算，生成每个 token 理论上不到 10 毫秒，可线上实测每字延迟（TPOT）却卡在 45 毫秒以上，一到多轮对话语音就开始卡顿。打开 `nvidia-smi` 看利用率还忽高忽低。问题既不是显卡算力不够，也不是跨机网络慢，而是**模型仍以零散的即时执行（Eager）方式跑在 GPU 上：CPU 逐个下发小算子的开销、以及中间结果反复读写显存带宽（HBM）的浪费，吃掉了大半延迟**。

公开面经里的常见问法包括：

- 为什么低并发推理时显卡算力远没吃满，延迟却降不下来？怎么区分是算力瓶颈、显存带宽瓶颈，还是 CPU 下发（Launch Overhead）瓶颈？
- 算子融合（Operator Fusion）、FlashAttention 和 CUDA Graph 各自解决哪一层的问题？它们能叠加使用吗？
- 什么时候该用 vLLM + `torch.compile` / CUDA Graph 这类灵活方案，什么时候值得花工程代价上 TensorRT-LLM 做离线（AOT）引擎编译？

在香港的 AI 原生/产品公司、大厂云与平台以及甲方银行/保险自建推理平台的 FDE 与 AI Infra 面试中，这类题考的是候选人能不能把「调参数」推进到「看懂 GPU 执行时间轴与成本/延迟权衡」。

## 定义

**模型编译与算子优化（Model Compilation and Kernel Optimization）**，是指把框架层写出来的一连串深度学习操作（如矩阵乘、归一化、激活函数、注意力计算），通过**算子重写、图融合、计算图静态化与针对特定 GPU 架构的代码生成**，压缩成更少、更紧凑、更贴近硬件内存层级的 GPU 执行指令，从而在不改变（或可控微调）模型数学结果的前提下，降低端到端延迟并提升真实算力利用率。

理解这件事只需盯住 GPU 的两道物理墙：

1. **内存墙（HBM vs. SRAM）**：现代 GPU 的片上高速缓存（SRAM）容量很小（几十 MB 量级），但带宽极高；片外高带宽显存（HBM）容量大（几十到上百 GB），但带宽低一个数量级。如果每个小操作都从 HBM 读数据、算完又写回 HBM，Tensor Core 大部分时间都在等搬运数据。
2. **调度墙（CPU Kernel Launch Overhead）**：GPU 每次执行一个 CUDA Kernel，都需要 CPU 侧通过驱动提交任务。大 batch 预填（Prefill）时单个 kernel 能算很久，几微秒的提交开销可以忽略；但在低并发解码（Decode）阶段，每次只算 1 个 token，单个小 kernel 执行时间可能只有几微秒，CPU 下发速度反而成了瓶颈，时间轴上会出现大量 GPU 干等的「气泡」。

## 四类核心优化手段

工程落地里最常见的是四层手段，通常配合 [推理框架](AI-39-推理框架(Inference-Frameworks).md) 一起生效：

1. **算子融合（Operator Fusion）**：把相邻的多个访存密集型小算子（例如 `Residual Add + RMSNorm`、`Gate * SiLU`、权重量化反量化与矩阵乘）合并成同一个 CUDA 或 Triton Kernel。数据从 HBM 读进片上寄存器或 SRAM 后，一口气做完几步计算再写回，直接砍掉中间张量的显存读写次数。
2. **IO 感知注意力（FlashAttention）**：标准自注意力会显式算出完整的 $N \times N$ 注意力分数矩阵并写回 HBM，上下文一长，显存占用和带宽开销都呈平方级暴涨。FlashAttention 把 Q、K、V 切成小块（Tiling）装进 SRAM，用在线 Softmax（Online Softmax）边算边归约，全程不把 $N \times N$ 中间矩阵落回 HBM；在线上推理里通常再配合 [KV 缓存](AI-43-KV缓存(KV-Cache).md) 的分页注意力（PagedAttention）一起用。
3. **CUDA Graph（计算图捕获与重放）**：在服务启动预热时，针对若干常见 batch 大小（例如 1、2、4、8、16、32）预先跑一遍前向计算，把一整串 GPU Kernel 调用及其依赖录成静态计算图。线上真正来请求时，CPU 只需发一次「重放整张图」的指令，把几十上百次零散下发压成一次，对小 batch 解码延迟的改善尤其立竿见影。
4. **图编译与离线引擎（JIT vs. AOT）**：
   - **JIT 编译（如 `torch.compile` + TorchInductor / Triton）**：在服务启动或首次遇到新形状时自动做图融合与代码生成，对模型改动和 [多 LoRA 服务](AI-44-多LoRA服务(Multi-LoRA-Serving).md) 更友好，但首次预热耗时较长。
   - **AOT 离线编译（如 TensorRT-LLM Engine）**：部署前就针对固定 GPU 型号、精度与最大并发/序列长度编好二进制推理引擎，稳态延迟和吞吐往往最好，但换显卡架构或改模型结构就必须重新编译并回归验证。

## 会在哪里坏

- **只看 `nvidia-smi` 误判瓶颈**：`GPU-Util` 只统计采样窗口内是否有 kernel 在运行，哪怕 GPU 全在等 HBM 搬运数据，表面数字也能飙到 90% 以上。不拉 PyTorch Profiler 或 Nsight Systems 看真实时间轴，就盲目加卡或改并发，往往治标不治本。
- **冷启动拖垮自动扩缩容**：开启大范围 CUDA Graph 捕获和 JIT 编译后，容器冷启动可能从十几秒拉长到数分钟。如果没配好编译缓存持久化与就绪探针，遇上流量突增做弹性扩容时，新起节点还没预热完，旧节点就已经超时雪崩。
- **动态 Shape 触发静默回退（Fallback）**：CUDA Graph 要求图拓扑和张量内存地址固定。一旦线上出现超出预设桶（Bucket）的超大 batch、变长多模态输入或动态分支，框架只能退回逐算子 Eager 执行，导致 P99 尾延迟突然出现尖刺。
- **AOT 引擎与迭代节奏打架**：把模型编死成 TensorRT 引擎后，若业务团队每周都在换微调版本，或者需要同时支持多种显卡混部（如 L40S 与 H100），引擎构建、存储与多架构维护成本很快就会盖过省下来的几毫秒。

## 香港落地例子

回到开头的香港 AI 语音客服产品公司。FDE 介入后没有立刻让客户加购更贵的显卡，而是按三步把延迟压回 SLA 以内：

1. **先抓证据再动手**：在测试环境用 Nsight Systems 抓了一段低并发解码时间轴，确认两个根因——一是框架默认关闭了部分自定义算子融合且未开 CUDA Graph，解码阶段 CPU 下发间隔占了近四成时间；二是业务层在每个 token 之间插了一段同步回 CPU 的 Python 过滤逻辑，反复打断 GPU 流水线。
2. **用最小改动吃下大部分红利**：保持开源推理框架不变，开启 FlashAttention、融合版 RMSNorm/RoPE 与分桶 CUDA Graph（按日常通话并发 1–32 档位预捕获），并把同步过滤改成异步流式检查。单路解码 TPOT 从 45 ms 降到约 18 ms，粤语语音播报的卡顿消失。
3. **把预热与回退写进运维规范**：把编译缓存挂载到持久卷，给 Kubernetes 部署加上真正的推理预热探针（Readiness Probe），确保扩容节点完成 CUDA Graph 捕获后才接入线上流量，避免高峰期放进冷节点。

不同香港雇主面对模型编译与算子优化时，取舍重点并不一样：

| 雇主类型 | 典型场景 | 优先选型与交付重点 |
|----------|----------|--------------------|
| AI 原生 / 产品公司 | 实时语音 AI、低延迟对话产品 | 死磕首字/每字尾延迟；优先启用 CUDA Graph、FlashAttention 与融合算子，核心定型模型再考虑 AOT 引擎 |
| 大厂云与平台 | 标准模型托管、弹性推理 API | 兼顾多卡型与弹性扩缩；重点做编译缓存加速冷启动、多档位分桶防 P99 毛刺、把压测基线固化进镜像 |
| 咨询与系统集成 | 帮企业交付定制 AI 应用 | 少碰手写底层 CUDA；优先用成熟推理框架内置优化，写清硬件型号绑定风险与升级重编手册 |
| 甲方企业内部（银行保险、地产、基金） | 合规问答、投研摘要、内网私有化部署 | 稳定、可审计、易交接优先；在满足 SLA 前提下选标准框架 + 稳定编译配置，避免引入内部运维接不住的黑盒引擎 |

## 面试怎么说

> "When inference latency is high even though GPU compute looks underutilized, I don't jump straight to adding more GPUs—I profile first to see whether we are memory-bandwidth bound or CPU launch-overhead bound. In practice, three optimizations give most of the gain: operator fusion and IO-aware kernels like FlashAttention cut redundant HBM round-trips, while CUDA Graphs remove CPU kernel-launch gaps during small-batch decoding. The key trade-off is flexibility versus peak steady-state speed: for fast-iterating models or multi-LoRA deployments, I prefer serving frameworks with fused kernels, CUDA Graph bucketing, and cached JIT compilation; I only introduce AOT engines like TensorRT-LLM when the model and GPU SKU are stable and we genuinely need the last slice of tail latency, and I always pair them with pre-warmed readiness probes so autoscaling doesn't get hit by slow cold starts."

中文提示：面对香港客户的技术负责人或业务方，现场用对方习惯的语言（粤语或普通话）把「不是显卡不够快，是每次只算一小步还反复等 CPU 发指令和搬运显存」讲清楚，再把 Profiling 证据、选型权衡（灵活迭代 vs. 极致低延迟）以及预热扩容方案用英文写成正式交付文档。

## 小练习

拿一段自己熟悉的推理服务压测脚本（或用开源框架如 vLLM 在单卡环境启动一个 7B/8B 模型），对比两组配置在「并发 = 1」与「并发 = 32」下的 TTFT、TPOT 和启动耗时：① 强制开启 `--enforce-eager`（关闭 CUDA Graph 与图编译）；② 默认开启 CUDA Graph。用 3 句话记录你的观察：为什么低并发下 TPOT 差距最明显？高并发时差距为什么会缩小？启动时间增加了多少，对自动扩容意味着什么？

## 自测

1. 为什么 **CUDA Graph** 对低并发的解码阶段（Decode）提速特别明显，但对大 batch 或长文本的预填阶段（Prefill）收益往往有限？如果线上流量偶尔出现超长输入导致频繁回退到 Eager 模式，你会从哪两方面排查和止血？
2. 面试官把场景换成**甲方企业内部 FDE（香港一家持牌银行的内部 AI 平台团队）**。团队目前用成熟推理框架跑内网合规助手，延迟已经达标，但有同事提议把所有模型全部重编译成 TensorRT-LLM AOT 引擎以追求极限吞吐，同时他们每两周会更新一次合规微调权重，机房里还有两代不同型号的 GPU。你会怎么给技术总监写建议？

<details>
<summary>参考答案</summary>

### 小练习

- **低并发 TPOT 差距大**：并发 = 1 时每次解码只算极小的矩阵，单个 CUDA Kernel 执行只要几微秒，关掉 CUDA Graph 后 CPU 逐个提交 kernel 的开销占了很大比例；开启后整条前向图一次提交，GPU 气泡大幅减少，TPOT 明显下降。
- **高并发差距缩小**：并发 = 32 时矩阵规模变大，单个 kernel 本身的 GPU 计算和 HBM 读写耗时拉长，CPU 下发开销被计算时间掩盖，所以相对提速幅度变小。
- **启动耗时与扩容影响**：开启 CUDA Graph 需要在启动时按多个 batch 桶预捕获计算图，服务启动会变慢几十秒到几分钟；若要配自动扩容，必须挂载缓存、配好预热后的 Readiness Probe，并提前拉低扩容阈值留出启动缓冲。

### 自测 1

- **Decode vs. Prefill 差异原因**：Decode 每次只生成一个 token，在低并发下计算量小、kernel 执行极短，瓶颈容易落在 CPU 下发开销（Launch Overhead），CUDA Graph 正好把上百次下发合并成一次；而 Prefill 一次处理整段长 prompt，矩阵乘计算量大、单个 kernel 执行时间长，本身已经是算力或 HBM 带宽主导，CPU 下发占比极小，且 prompt 长度变化大、反而不容易命中固定图结构。
- **频繁回退的排查与止血**：① 检查推理框架的日志与监控指标，核对线上请求的实际 batch 大小与序列长度分布，把高频区间补进 CUDA Graph 捕获桶（同时核算新增显存占用，避免挤爆 [KV 缓存](AI-43-KV缓存(KV-Cache).md)）；② 在入口网关层对超长或异常输入做分流或限流（例如将超长文档总结路由到独立的长上下文副本），防止少数长尾请求反复触发回退、拖慢同节点上的低延迟短请求。

### 自测 2

- **结论先行**：在延迟已经满足业务 SLA、且模型每两周迭代、机房又存在两代不同 GPU 架构的前提下，**不建议一刀切全量迁移到 AOT 离线引擎**。
- **三点核心依据**：① **硬件与版本绑定成本高**：AOT 引擎绑定具体 GPU 架构与模型配置，每两周更新权重且跨两代显卡维护，意味着每次发版都要跑多套构建流水线和合规精度回归，放大交付风险；② **收益不匹配痛点**：当前合规助手的延迟已达标，追求极限吞吐带来的边际价值有限，反而可能引入团队难以排查的底层黑盒问题；③ **折中落地路线**：先用现有标准推理框架内置的 FlashAttention、融合算子、分桶 CUDA Graph 与 [批处理](AI-38-推理服务与批处理(Inference-Serving-and-Batching).md) 配置吃掉 80% 的性能红利，保持单一镜像跨卡型可迁移；只有在未来出现**模型长期固定、流量巨大且明确撞上算力成本红线**的核心服务时，再针对那一个服务单独做 AOT 引擎试点，并配套自动化构建、灰度与回滚流程。

</details>

## 一句话总结

> **模型编译与算子优化的本质，是顺着 GPU 的内存层级与调度机制消除「搬运浪费」和「CPU 空等」。** 工程上别迷信 `nvidia-smi` 的表面利用率，先 Profile 找准瓶颈，再用算子融合、FlashAttention 和分桶 CUDA Graph 拿到高性价比加速；至于是否上 AOT 离线引擎，永远拿稳态延迟收益去换冷启动、硬件绑定与迭代成本。
