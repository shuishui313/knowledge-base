**AI-52**

## 面试在问什么

一家虚构的香港保险科技咨询团队，受托帮本地大型寿险公司评估两套私有化大模型部署方案：方案 A 用 4 张中端显卡跑开源推理引擎，方案 B 用 2 张旗舰显卡跑商业加速引擎。两家供应商各自交来一份漂亮的测试报告，都写着「峰值吞吐超过 4,000 tokens/s」。团队把两套方案接进客户的真实核保问答流量一测，结果却大跌眼镜：一到早上九点半代理人集中提问，方案 A 的首字延迟（TTFT）直接飙到 6 秒以上，方案 B 虽然总吞吐稍低，P99 延迟却稳在 1.5 秒以内。进一步看监控更让人困惑——方案 A 崩溃时 `nvidia-smi` 显示 GPU 利用率高达 98%。问题出在**供应商拿短 prompt 和满队列刷出来的「峰值吞吐」根本不代表线上可用性能，而团队缺少一套按真实业务分布和 SLO 设计的基准测试与底层剖析方法**。

模型回答准不准看 [评测](AI-05-评测(Evaluation).md)，线上运行后怎么持续报警看 [可观测性](AI-16-可观测性(Observability).md)，容量怎么折算成卡数看 [推理容量规划与自动扩缩容](AI-41-推理容量规划与自动扩缩容(Inference-Capacity-Planning-and-Autoscaling).md)，算子与编译怎么落地改代码看 [模型编译与算子优化](AI-51-模型编译与算子优化(Model-Compilation-and-Kernel-Optimization).md)。本篇专注上线前与调优中「怎么测准、怎么找瓶颈」。

公开面经里的常见问法包括：

- 为什么压测报告里的峰值吞吐（tokens/s）很高，线上真实用户的体验却很差？**Goodput（有效吞吐）**和普通吞吐有什么区别？
- 压测 LLM 推理服务时，**闭环压测（固定并发数）**和**开环压测（按泊松分布到达率发请求）**测出来的结果为什么经常相反？
- 怎么用 **Roofline 模型** 和 **Nsight Systems（nsys）** 判断当前瓶颈是算力受限（Compute-bound）、显存带宽受限（Memory-bandwidth-bound），还是 CPU 调度与通信气泡？为什么 `nvidia-smi` 的利用率不能直接当瓶颈结论？

在香港的 AI 原生/产品公司、大厂云与平台、咨询交付以及甲方银行/保险自建平台的 FDE 与 AI Infra 面试中，这类题考的是候选人能不能拿可复现的数据说话，而不是凭感觉调参或轻信厂商跑分。

## 定义

**推理基准测试（Inference Benchmarking）**，是在受控环境下用接近真实业务特征的请求负载，系统测量推理服务在延迟、吞吐与成本上的表现，用来做硬件选型、引擎对比、参数验证和容量定标。**性能剖析（Performance Profiling）**，则是把单次或一批请求的执行时间轴拆开，深入到框架调度、CPU 线程、CUDA Kernel、显存带宽和跨卡通信层面，定位时间到底花在哪里。

一句话区分三件容易混在一起的事：

- **[评测（Evaluation）](AI-05-评测(Evaluation).md)**：测「答得对不对」，关注准确率、幻觉率、合规通过率。
- **基准测试与性能剖析（Benchmarking & Profiling）**：测「跑得快不快、省不省、卡在哪」，用于上线前选型、版本回归和底层调优。
- **[可观测性（Observability）](AI-16-可观测性(Observability).md)**：测「上线后稳不稳」，负责生产环境的实时指标、日志和链路追踪。

## 核心指标与剖析方法

做推理性能测试，只盯一个「平均每秒多少 token」一定会踩坑。工程上通常从**指标口径、负载模型、瓶颈定位**三层来拆。

### 看清四类核心指标

1. **TTFT（Time To First Token，首字延迟）**：从请求发出到收到第一个生成 token 的耗时，主要受排队时间、预填（Prefill）计算量和 [提示缓存](AI-25-提示缓存(Prompt-Caching).md) 命中率影响。它决定用户觉得「系统反应快不快」。
2. **TPOT / ITL（Time Per Output Token / Inter-Token Latency，每字延迟与字间延迟）**：生成阶段相邻 token 的间隔时间。注意平均 TPOT 容易掩盖卡顿，线上更看重 **ITL 的 P95 / P99**——只要某个请求在生成中途被长 prompt 抢占或触发 [KV 缓存](AI-43-KV缓存(KV-Cache).md) 换出，用户就会明显看到文字「停顿一下再蹦出来」。
3. **端到端延迟（E2E Latency）**：`TTFT + 输出 token 数 × TPOT`，适合非流式后台任务（例如批量合同抽取、夜间财报摘要）。
4. **Goodput（有效吞吐）**：**同时满足所有 SLO 门槛（例如 P95 TTFT ≤ 1.5s 且 P95 TPOT ≤ 40ms）前提下，系统能承受的最大请求速率（QPS）或每秒输出 token 数**。拿掉 SLO 约束一味把并发拉爆，总吞吐确实会继续涨，但每个用户都在排队等十秒，这种「无效吞吐」在生产里毫无意义。

### 区分闭环压测与开环压测

- **闭环压测（Closed-Loop）**：固定 `N` 个并发客户端，一个请求返回后再发下一个。优点是简单、适合测极限吞吐；缺点是自带「天然限流」——一旦服务变慢，客户端发包速率也跟着变慢，测不出真实线上排队雪崩（Coordinated Omission）。
- **开环压测（Open-Loop）**：按设定到达率（例如每秒 8 个请求，间隔服从泊松分布）持续发压，不管前面的请求有没有返回。它才能真实暴露高负载下队列堆积导致的 TTFT 暴涨，是给客户签 SLA 前必须跑的测试方式。

### 用 Roofline 与时间轴剖析定位瓶颈

拿到压测曲线后，若指标不达标，就要下钻到 Profiling：

1. **Roofline 模型（屋顶线模型）**：核心看**算术强度（Arithmetic Intensity = 浮点计算量 FLOPs / 显存搬运量 Bytes）**。如果算术强度高于硬件拐点，说明是**算力受限（Compute-bound）**，常见于大 batch 或长上下文的 Prefill 阶段，优化方向是降精度（如 FP8）或换更高算力的卡；如果低于拐点，说明是**显存带宽受限（Memory-bandwidth-bound）**，常见于低并发 Decode 阶段（每生成一个 token 都要把整套权重从 HBM 读一遍），优化方向是提高 [连续批处理](AI-38-推理服务与批处理(Inference-Serving-and-Batching).md) 并发、做权重量化或推测解码。
2. **Nsight Systems（`nsys`）与 PyTorch Profiler**：`nvidia-smi` 里的 `GPU-Util` 只统计采样窗口内「是否有任意一个 kernel 在跑」，哪怕只用了 5% 的计算单元或者在原地等跨卡通信，它都可能显示 95%+。真正靠谱的做法是抓 10–30 秒的 `nsys` 时间轴，直接看三个画面：CUDA Kernel 之间有没有大片空白（CPU 下发慢或 Python 预处理卡住）、NCCL 通信条是不是盖过了计算条（见 [GPU 互联与集合通信](AI-50-GPU互联与集合通信(GPU-Interconnect-and-Collective-Communication).md)）、以及单个大算子本身耗时是否异常。

## 会在哪里坏

工程里最常见的五类「测错」比「没测」更危险，因为它们会让人拿着错误数字买错卡、签错 SLA：

1. **用固定短文本代替真实长度分布**：测试脚本全发「256 输入 + 128 输出」，线上实际是「4,000 字香港保单条款 + 300 字回答」，还夹杂 5% 的 16K 超长文档。短文本测不出 Prefill 抢占和 KV Cache 爆显存，上线当天就会触发频繁重算（Preemption）。
2. **前缀缓存「作弊」导致虚高成绩**：压测脚本反复发送同一段 system prompt 甚至同一条问题，推理引擎的 Prefix Cache 命中率飙到 99%，测出来的 TTFT 好看十倍；到了真实多租户或动态 RAG 场景，每条请求的检索片段都不同，缓存命中率跌回 20%，延迟立刻打回原形。
3. **忘记预热（Warm-up）或忽略冷启动代价**：刚拉起服务就记数，把前几条请求的 CUDA 内存分配、JIT 编译和权重换页全算进平均值，或者反过来只测稳态却没测镜像拉取与引擎加载耗时，导致自动扩容时新节点迟迟接不上流量。
4. **只看均值不看长尾（P95 / P99）**：平均 TTFT 只有 400ms，但 P99 是 8 秒。对香港银行客服或理赔前台来说，每 100 位客户里就有 1 位卡死 8 秒，足够引发投诉。
5. **在 Profiler 全开状态下报吞吐数字**：开着重度 PyTorch Profiler 或逐算子同步（`CUDA_LAUNCH_BLOCKING=1`）会引入 15%–50% 的额外开销。剖析归剖析、跑分归跑分，必须分成两轮独立执行。

## 香港落地例子

以香港一家**咨询与系统集成公司**的 FDE 团队为例：他们为本地大型寿险公司做「粤语/英文理赔条款问答」私有化 POC，需要用两周时间在两套候选推理方案之间给出可审计的采购建议。

团队没有直接引用供应商 PPT 里的峰值吞吐，而是按四步跑了一套可复现的基准测试：

1. **脱敏采样真实分布**：从历史工单和知识库 RAG 链路抽样，还原出真实输入长度分布（中位数 2,800 tokens、P95 达 7,500 tokens，输出中位数 320 tokens），并在测试数据里按真实比例保留「共享系统提示词 + 差异化检索片段」，防止 Prefix Cache 虚高。
2. **先定 SLO 再测 Goodput**：与业务方书面确认红线——**P95 TTFT ≤ 1.8 秒、P95 ITL ≤ 50 毫秒、错误率 < 0.1%**。使用开环压测工具（按泊松分布逐步拉高 QPS，从 2 QPS 爬坡到 16 QPS），画出两套方案的「QPS vs. P95 TTFT / P95 ITL」拐点曲线。
3. **用 `nsys` 核实瓶颈根因**：当方案 A 在 6 QPS 就触发 TTFT 暴涨时，团队抓了 15 秒 `nsys` 时间轴，发现根因不是显存不够，而是超长 RAG 文档进入 Prefill 时没有开启 Chunked Prefill，导致正在解码的短请求被阻塞超过 1.2 秒；调优参数后再复测，方案 A 的 Goodput 提升了近 1.8 倍，但单卡 HBM 带宽仍让它在 10 QPS 撞墙。
4. **折算成「每千次合规请求的硬件月成本」**：把两套方案在各自 Goodput 上限下的 GPU 租赁/采购折旧与机柜电费摊平，直接交给客户采购与风控委员会拍板。

在香港四类常见雇主里，同样是基准测试与剖析，关注重心并不一样：

| 雇主类型 | 典型场景 | 最看重的指标与产出 |
|------|------|------|
| **咨询与系统集成**（上例） | 帮银行/保险做硬件与推理引擎 POC 选型 | 可复现的 Goodput 对比报告、真实分布回放、可审计的单位成本测算 |
| **AI 原生 / 产品公司** | 实时语音、多模态客服或代码助手降本增效 | P99 ITL、单 token 推理成本、`nsys` 级别的算子与调度气泡消除 |
| **大厂云与平台** | 多租户 MaaS 平台、自研推理引擎发版门禁 | 自动化 CI 性能回归基准、不同 GPU SKU 的 Roofline 效率与跨卡通信剖析 |
| **甲方企业内部**（银行/保险/地产） | 内网大模型平台上线验收与年度预算申请 | 满足合规与高峰流量（如开市、结账日）的 SLA 压测证明、扩容安全边际 |

## 面试怎么说

> "When I benchmark an LLM inference stack, I never rely on a vendor's peak tokens-per-second number. I start by agreeing on user-facing SLOs—typically P95 TTFT and P95 inter-token latency—and measure Goodput under an open-loop Poisson arrival workload that mirrors real prompt and output length distributions, while controlling prefix-cache hit rates so results aren't artificially inflated. If latency breaks before we hit our target QPS, I don't trust `nvidia-smi` utilization alone; I run a short Nsight Systems trace and check the roofline regime to see whether we're memory-bandwidth bound in decode, compute bound in long prefill, or losing time to CPU launch gaps and KV-cache preemption. That way every hardware sizing decision or engine trade-off is backed by reproducible numbers and cost per thousand compliant requests."

中文提示：面对香港客户的业务总监或架构师，现场用对方习惯的语言（粤语或普通话）讲清「跑分高的方案为什么在高峰期反而会卡、我们要测的是达标前提下的有效吞吐」，再把测试分布、SLO 曲线、Profiling 证据和成本对比用英文写成正式评审报告。

## 小练习

拿你手边可运行的开源推理服务（例如用 vLLM 在单卡跑一个 7B/8B 模型，或使用 `vllm bench serve` / `genai-perf`），分别用两种方式对同一个服务各跑一次 2 分钟压测：① 固定并发 `concurrency = 16` 的闭环压测，输入统一用 128 tokens；② 按泊松到达率（例如逐步测 2、4、6 QPS）的开环压测，输入长度改为随机 1,000–4,000 tokens、输出 200–400 tokens，并设定一条 SLO（如 P95 TTFT ≤ 1.5s、P95 TPOT ≤ 50ms）。用 3 句话写下你的发现：两次测出的「最高吞吐」差了多少？开环压测下服务是在哪个 QPS 跨过 SLO 拐点的？如果让你向客户报容量数字，你会报哪一个、为什么？

## 自测

1. 团队用固定并发数（闭环压测）测一套推理服务，并发开到 64 时总吞吐达到 3,200 tokens/s，大家据此推算线上能扛住每秒 20 个真实用户请求。上线后一到高峰期却出现大面积超时。请说出其中至少两个**压测方法论上的漏洞**，并说明怎么改测才靠谱。
2. 面试官把场景换成**大厂云与平台 FDE / AI Infra 工程师（负责香港区域的多租户大模型推理平台）**。新版本推理引擎上线前，自动回归测试显示总吞吐提升了 12%，但多卡节点上的 P99 TTFT 却恶化了 35%，同时 `nvidia-smi` 的 GPU 利用率依然高达 95%。你会怎么设计一份 1 小时内的 Profiling 排查清单，并决定这个版本能不能放行？

<details>
<summary>参考答案</summary>

### 小练习

- **吞吐差距**：短输入 + 固定并发的闭环压测通常会给出明显更高的总 tokens/s，因为 Prefill 极短、几乎没有排队，且 KV Cache 占用小、能塞进更大 batch；而长输入 + 开环压测会因为长 prompt 的 Prefill 计算和 KV Cache 压力，在低得多的 QPS 就触发排队和延迟恶化。
- **SLO 拐点**：在开环压测的「QPS vs. P95 TTFT / P95 TPOT」曲线上，通常存在一个清晰的「膝盖（Knee）」——超过该 QPS 后，请求到达速率接近或超过服务处理速率，队列迅速拉长，P95 TTFT 呈指数级抬升，这时的 QPS 就是该 SLO 下的 Goodput 上限。
- **汇报口径**：向客户汇报容量时只报**开环真实分布下的 Goodput（并留出 20%–30% 高峰冗余）**，同时注明测试所用的输入/输出长度分位数、前缀缓存命中率假设与 SLO 红线，避免用实验室极限吞吐误导预算与 SLA 承诺。

### 自测 1

- **核心漏洞**：① **闭环压测掩盖排队雪崩（Coordinated Omission）**：固定并发下，服务一变慢客户端就会等上一条返回才发下一条，人为压低了到达率，测不出真实用户持续涌入时的队列失控；② **混淆峰值吞吐与 Goodput**：只看 3,200 tokens/s 的总吞吐而没有绑定 TTFT / ITL 的 SLO 门槛，高并发下虽然 GPU 吞吐满载，但单条请求的等待与生成延迟早就超过客户端超时线；③ （若未还原真实分布）还可能存在测试 prompt 过短或反复命中前缀缓存、低估真实 Prefill 与 KV Cache 消耗的问题。
- **改进做法**：改用**开环泊松到达率压测**，按线上真实（或脱敏抽样）的输入/输出长度分布和前缀缓存命中率回放请求，逐步阶梯升压，以「P95 TTFT 与 P95 ITL 同时达标」为红线测出真正的 **Goodput 拐点**，再按峰值并发加安全冗余换算所需副本数。

### 自测 2

- **1 小时排查清单**：① **先看引擎内部指标而非 `nvidia-smi`**：检查新版本在 P99 尖刺时段是否出现请求排队激增、Chunked Prefill 参数变化、KV Cache 使用率打满导致的 Preemption（抢占重算），或前缀缓存命中率异常下降；② **抓 10–20 秒 `nsys` 时间轴对比新旧版本**：在复现高 P99 TTFT 的负载下，对比两个版本的 Prefill 阶段，重点查三件事——CUDA Kernel 之间是否出现新的 CPU 调度/Python 阻塞气泡、多卡间的 NCCL 集合通信耗时是否变长、以及新版本是否为了凑更大 batch（换取那 12% 吞吐）人为拉长了调度等待或让长 Prefill 阻塞了其他请求；③ **核对测试纯净度**：确认没有把冷启动/首次图编译混进 P99 统计。
- **放行决策**：**在查明根因并把 P99 TTFT 拉回 SLO 红线内之前，不予全量放行**。多租户云平台对外背负严格 SLA，用 35% 的尾延迟恶化去换 12% 的均值吞吐通常得不偿失；若确认是新版本调度策略偏重吞吐（如更激进的批处理等待），可先按租户分层：延迟敏感型在线服务保持旧策略或调回调度参数，离线批处理队列再灰度启用新配置。

</details>

## 一句话总结

> **推理基准测试测的是「达标前提下的有效吞吐（Goodput）」，性能剖析查的是「时间轴上真正拖慢系统的那一段」。** 别拿短文本闭环跑分去签 SLA，也别把 `nvidia-smi` 的表面利用率当根因；用真实分布的开环压测划出拐点，再用 Roofline 和 Nsight 时间轴把每一毫秒花在哪看清楚，选型与调优才有底气。
