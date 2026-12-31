# AI infra 阅读路径

写于 2026-12-31。给准备香港 FDE，以及 AI Engineer、MLOps、AI Infrastructure 等相关岗位的人。正文是简体中文。

香港 infra 岗常见写法，可以对照这些已打开的页面：

- 香港理工大学 University Centre for AI Computing，Engineer，发布 2026-12-17。职责包括 LLM 训练平台、GPU 集群、Kubernetes 加 NVIDIA GPU Operator、推理服务和 MLOps。来源：[职位页](https://jobs.polyu.edu.hk/job_detail?job=261217006)。
- Pinpoint Asia 代招的 MLOps & LLMOps Engineer，页面日期 2026-12-23。要求 Docker、Kubernetes、Python，以及 LangGraph 一类框架下如何测试和扩展 agent 循环。来源：[职位页](https://www.pinpointasia.com/pinpointasia-jobs/mlops-%26-llmops-engineer-%28agentic-ai-program%29---j12529)。

岗位会过期。投之前重新打开原页。

## 先读这些

FDE 面试里，infra 讲到能把模型在客户约束下跑稳即可。

1. [FDE-17 LLM 基础](../notes/hk-fde/FDE-17-2026-11-19-LLM应用-LLM基础token上下文窗口温度成本延迟.md)：token、延迟、成本。
2. [AI-38 推理服务与批处理](../notes/ai-glossary/AI-38-推理服务与批处理(Inference-Serving-and-Batching).md)
3. [AI-39 推理框架](../notes/ai-glossary/AI-39-推理框架(Inference-Frameworks).md)
4. [AI-40 MLOps 与模型生命周期](../notes/ai-glossary/AI-40-MLOps与模型生命周期(MLOps-Model-Lifecycle).md)
5. [AI-41 推理容量规划与自动扩缩容](../notes/ai-glossary/AI-41-推理容量规划与自动扩缩容(Inference-Capacity-Planning-and-Autoscaling).md)
6. [ALG-21 模型量化](../notes/ai-algorithms/ALG-21-模型量化(Model-Quantization).md)
7. [FDE-33 云平台基础](../notes/hk-fde/FDE-33-2026-12-05-部署-云平台基础IAM-VPC-S3-Lambda与托管LLM.md)、[FDE-34 客户环境部署](../notes/hk-fde/FDE-34-2026-12-06-部署-客户环境私有化内网与VPC部署取舍.md)、[FDE-35 生产排障](../notes/hk-fde/FDE-35-2026-12-07-部署-生产问题排查延迟成本与可靠性三角.md)

## 投 infra 岗再往下读

8. [AI-42 推测解码](../notes/ai-glossary/AI-42-推测解码(Speculative-Decoding).md) 到 [AI-45 预填与解码分离](../notes/ai-glossary/AI-45-预填与解码分离(Prefill-Decode-Disaggregation).md)
9. [AI-46 专家混合](../notes/ai-glossary/AI-46-专家混合(Mixture-of-Experts).md) 到 [AI-52 推理基准测试](../notes/ai-glossary/AI-52-推理基准测试与性能剖析(Inference-Benchmarking-and-Profiling).md)
10. [AI-53 分布式训练](../notes/ai-glossary/AI-53-分布式训练与容错(Distributed-Training-and-Fault-Tolerance).md) 到 [AI-57 FinOps](../notes/ai-glossary/AI-57-AI算力成本工程与FinOps(AI-FinOps-and-GPU-Cost-Engineering).md)

## 还缺的动手

- 一次真实压测。没有数字就不要写进简历。
- Kubernetes 上 GPU 怎么被调度，对照 AI-49，但要用自己跑过的命令或日志来讲。
- Python 服务和一点 Go。PolyU 那份 JD 写了 Python，Go 是 preferred。
- Terraform 或 Helm。Platform 岗会写到基础设施即代码，FDE-30 目前没有展开。

每日计划见 [fde-job-plan.md](fde-job-plan.md)。
