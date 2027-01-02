# 香港求职计划：FDE 和相关 AI 岗都可以投

写于 2026-12-31。给之后每天更新这个库的代理看。正文是简体中文。

目标：香港的 FDE，以及相关岗位都可以投。相关岗位包括 AI Engineer、LLM / Applied AI、AI Solutions、MLOps / LLMOps、AI Platform、AI Infrastructure。计划只写技能和 JD 重合项，不写签证、身份和个人履历。作品主线用 pai，不把 HK Policy RAG 做成旗舰。

先读 [decisions.md](decisions.md)、[declined.md](declined.md)、[../AGENTS.md](../AGENTS.md)。每日步骤见 [daily-update](../examples/recipes/daily-update/README.md)。Infra 阅读顺序见 [ai-infra-path.md](ai-infra-path.md)。

## 已经有的

- FDE 短课 48/48，课程表走完。不要新开 FDE-49，除非先改课程表并得到确认。
- AI 科普写到 AI-57。AI-38 到 AI-41 是推理服务、框架、MLOps、容量。AI-42 到 AI-57 是解码、KV cache、并行、GPU 调度、训练和成本。
- 算法写到 ALG-21，含量化。默认不新开算法课，除非队列点名。
- 仓库里能跑的练习仍是 [labs/hk-policy-rag](../labs/hk-policy-rag/README.zh.md)。它留下当合规问答参考，不当旗舰。
- pai 在本仓库外面。没有公开展示仓之前，不要在索引里写一个打不开的链接。

## 2026-12-31 对照过的 JD

下面只用来抽技能重合，不当成「现在一定还在招」的完整名单。投之前重新打开原页。

| 岗位 | 页面 | 当天看到的技能要求 |
|------|------|-------------------|
| URA Forward Deployed Engineer | [URA](https://ura.wd3.myworkdayjobs.com/ura/job/Hong-Kong-SAR-China/Forward-Deployed-Engineer_JR101228-1) | 从 discovery 做到生产；多步 agent；RAG / 长上下文 / 混合检索；LLMOps、自动评测、延迟和成本、guardrails；UAT、试点、培训 |
| Wizpresso Forward Deployed Engineer | [Wizpresso](https://wizpresso.careers-page.com/jobs/023fcfe7-d028-43f1-a49f-56b7f6a8e63a) | Python 或 JavaScript/TypeScript；SQL 和 API；LLM 与提示词；测试输出质量；UAT 和交接文档 |
| BytePlus Forward Deployed Engineer，香港 | [ByteDance](https://joinbytedance.com/search/7644114924105140533) | 客户侧架构与交付；prompt、微调、RAG、agent；云 API/SDK、自动部署、高可用；评测和可观测性。偏好 LangGraph、CrewAI 一类框架 |
| Second Talent 代招 FDE | [Second Talent](https://www.secondtalent.com/careers/forward-deployed-engineer-hong-kong/) | 软件设计；跨系统集成和数据流；把 agent 做到生产；用真实数据测试并迭代 |
| Pinpoint 代招 MLOps & LLMOps Engineer | [Pinpoint](https://www.pinpointasia.com/pinpointasia-jobs/mlops-%26-llmops-engineer-%28agentic-ai-program%29---j12529) | Docker、Kubernetes；CI/CD/CT；监控漂移和系统健康；LangGraph 一类框架下如何测试和扩展 agent 循环；Python 服务、并发和失败处理 |
| Adecco 代招 AI Platform Engineer | [Adecco](https://www.adecco.com/en-hk/jobs/ai-platform-engineer-financial-services-environment-hong-kong/jn-102026-213265) | Python；Docker、Kubernetes、Terraform、Git、Jenkins；MLOps/DataOps；API 集成；监控和部署 |
| 香港理工大学 Engineer，LLM 平台 | [PolyU](https://jobs.polyu.edu.hk/job_detail?job=261217006) | Kubernetes + NVIDIA GPU Operator；CUDA、NCCL；Python，Go 优先；训练编排、推理服务、MLOps；偏好 vLLM、SGLang |
| Speedy Group AI & LLM Solutions Engineer | [JobLeads 聚合页](https://www.jobleads.com/hk/job/ai-llm-solutions-engineer-python-rag-deployment--hong-kong--e3891e082afb41db28f0a6abf97eb03d3) | Python、RAG、agent；Linux / Docker；Hugging Face、Ollama、vLLM；量化、推理调优、基准测试。这是聚合页，雇主原页当天没有另开 |
| Interactive Zone AI Application Engineer | [JobLeads 聚合页](https://www.jobleads.com/hk/job/ai-application-engineer--hong-kong--e47b816e8732bb72385025028fa76e404) | FastAPI / asyncio；编排框架；SSE / WebSocket；多模型路由和降级；向量库；评测流水线；guardrails。这是聚合页 |
| AIFT Applied AI Engineer | [JobLeads 聚合页](https://www.jobleads.com/hk/job/applied-ai-engineer-product-software-engineer-rag-llm--hong-kong--e19e2587986fc3c8e82fb64667c6bd147) | Python；LLM、agent、RAG；智能文档处理；接到现有系统和 API。这是聚合页。当天打开的 [AIFT Greenhouse](https://job-boards.greenhouse.io/aift) 没有列出这一岗 |

## 这些岗位重合的技能

FDE、AI Engineer、Solutions、MLOps、Platform、Infra 的职称不同，JD 正文反复出现的是下面这些。语言要求按各份 JD 原文准备，这里不展开。

| 重合技能 | 哪些岗在写 | 库里现在怎样 |
|----------|------------|--------------|
| Python，能写服务、处理并发和失败 | 几乎每份应用岗和平台岗 | 短课讲了 API、重试、幂等。缺一份能跑的 Python 服务练习记录 |
| SQL / API / 系统对接 | FDE、Applied AI、Platform | FDE-09 到 FDE-16 已写 |
| RAG、混合检索、引用 | FDE、AI Engineer、Solutions | AI-02、AI-20、AI-23、FDE-20 已写 |
| Agent、工具调用、多步流程 | FDE、AI Engineer、MLOps | AI-03、AI-04、FDE-22、FDE-23 已写概念 |
| 提示词、结构化输出、guardrails | FDE、AI Engineer | AI-06、AI-11、AI-14 已写 |
| 评测，改完能回归 | URA、BytePlus、应用岗 | AI-05、FDE-25 已写应用层评测 |
| Docker，不少岗再加 Kubernetes | Solutions、MLOps、Platform、Infra | FDE-29、FDE-30 已写 |
| 生产可靠、监控、延迟和成本 | FDE、应用岗、平台岗 | FDE-27、FDE-35、AI-16 已写 |
| 云上部署和权限 | BytePlus、Platform | FDE-33、FDE-34 已写 |
| 需求、UAT、交接 | FDE、Solutions | FDE-04 到 FDE-08、FDE-40、FDE-41 已写 |

重合不等于已经会做。上表「已写」只表示有笔记，不表示做过可演示的练习。

## 重合但还没学到位

这些是多份 JD 一起要、库里却还薄或还没动手的项。每日队列按这个补。

1. **智能体编排框架。** BytePlus、Pinpoint 写了 LangGraph 一类框架。FDE-23 讲了循环和何时不该用，没有专篇讲状态、打断、怎样测试和扩展 agent 循环。
2. **LLM 追踪工具。** BytePlus 写了 observability。AI-16 讲概念，没有对照具体追踪工具要记哪些字段。
3. **检索指标。** RAG 岗会追问召回好不好。AI-08 提到召回率@k，没有专篇讲 nDCG、MRR 和何时看哪一个。
4. **文档抽取。** Applied AI 岗写了 intelligent document processing。AI-34 讲看图和推断分开，没有专篇讲表格、单据字段怎样验收。
5. **云上托管模型。** 应用岗和平台岗都会碰到 Azure / GCP / AWS 上的模型接口。FDE-33 用 Bedrock 举例，没有换云时要问的对照。
6. **向量数据库怎么用。** 应用岗写 Weaviate、Milvus、Qdrant、pgvector。FDE-19 提到 pgvector 可以起步，没有专篇讲过滤、权限和重建索引。
7. **Python 服务本身。** 多份 JD 写 FastAPI、asyncio、并发和失败处理。短课有原则，没有一份限时写出来的小服务记录。
8. **Terraform / Helm / GitOps。** Platform 岗写了 Terraform、Jenkins。FDE-30 写明 Helm 先不展开。Infra 和平台岗会问到这一层。
9. **开源推理怎么拉起来。** Solutions 和 Infra 岗写了 vLLM、Ollama、SGLang。AI-39 讲框架差别，没有自己启动过并记下参数。
10. **GPU Operator 和 CUDA / NCCL。** PolyU 岗写了这些。AI-49、AI-50 有概念，要用自己跑过的命令或日志才能讲。

英文口述和现场编码仍然要练，但那是面试动作，不单算一门新课。口述只写骨架，不代编个人经历。

## 还缺什么

1. **作品能被面试官看懂。** pai 要有脱敏演示、当前架构说明、已知局限。日记、声纹、密钥、私人提交历史不进公开材料。
2. **现场编码。** 更常考 Python 或 TypeScript：分页、重试、脏数据、一小段检索。部分岗位仍可能先考中等算法题。
3. **动手证据。** 概念笔记代替不了一次检索评测、一次 agent 循环测试，或一次推理压测。没有实测就不要填数字。

## 投递方向

相关岗位都可以看，按 JD 原文分流，不要只搜 FDE 这一个职称。

- **FDE / 交付**：discovery、范围、集成、RAG / agent、UAT、交接。
- **AI Engineer / LLM / Applied AI**：生产级 RAG、agent、评测、Python 服务、文档抽取。
- **AI Solutions**：对客户讲方案和落地，仍要能写代码，并接得上开源模型部署。
- **MLOps / LLMOps / AI Platform**：Docker、Kubernetes、发布、监控、回滚，以及 agent 循环怎么测。
- **AI Infrastructure**：GPU 集群、推理服务、训练平台、GPU Operator。

同一份技能，投 FDE 多讲客户和范围，投 AI Engineer 多讲系统和评测，投 infra 多讲延迟、容量和故障。

## 每日代理做什么

每天只做队列里最上面一件未完成的事。做完把状态改成「已完成」，并写日期。不要一天新开好几篇。不写签证，不写个人履历。

| 顺序 | 状态 | 做什么 |
|------|------|--------|
| 1 | 已完成（2027-01-01） | 写 AI-58：智能体编排（Agent Orchestration）。讲清状态、循环、人工打断，以及怎样测试和扩展 agent 循环。 |
| 2 | 已完成（2027-01-02） | 写 AI-59：LLM 追踪工具（LLM Tracing Tools）。概念仍以 AI-16 为准。 |
| 3 | 待做 | 写 AI-60：检索指标（Retrieval Metrics）。 |
| 4 | 待做 | 写 AI-61：文档抽取（Document Extraction）。 |
| 5 | 待做 | 写 AI-62：云上托管模型对照（Managed LLM on Azure / GCP / AWS）。只写换云时要问的区域、权限、网络和配额。 |
| 6 | 待做 | 写 AI-63：向量数据库（Vector Database）。讲过滤、权限、重建索引，以及和混合检索怎么接。 |
| 7 | 待做 | 只改 AI-38：补一段「应用岗讲到哪一层 / infra 岗还要追问什么」。不新开编号，不改索引日期。 |
| 8 | 待做 | 只改 AI-39，写法同第 7 项。 |
| 9 | 待做 | 只改 AI-40，写法同第 7 项。 |
| 10 | 待做 | 只改 AI-41，写法同第 7 项。 |
| 11 | 待做 | 不新写压测课。在 [AI-52](../notes/ai-glossary/AI-52-推理基准测试与性能剖析(Inference-Benchmarking-and-Profiling).md) 文末加一小节「自己测时记下什么」：并发、到达率、TTFT、TPOT、延迟线。没有实测就不要填数字。 |
| 12 | 待做 | 只在 `docs/interview-scripts.md` 写英文口述骨架和占位符。不代编个人经历。没有用户提供的事实，就停在占位符。 |
| 13 | 待做 | 在 FDE-30 补一小段：Helm、发布清单，平台岗会追问到哪一层。不新开 FDE 编号。 |
| 14 | 待做 | 复核本计划里的 JD 技能表。只改当天重新打开过的页面。 |
| 15 | 暂停 | 新开 FDE 编号、重写 48 课、把 pai 代码搬进本仓库。 |
| 16 | 暂停 | 新的 GPU 训练基建科普。AI-42 之后先按阅读路径复习，不继续往下编号，除非队列改口。 |

每周一如果队列当天没有更急的更正，代理只出题，不代做。题目从重合技能里出：一道 Python 服务题（分页、重试或一小段检索），或一道中等算法题。Infra 周改出一道压测题。用户做完后，把结果补进文末「练习记录」。代理不要填写「卡在哪」。

## 更正时遵守

- 市场、薪资、公司名单必须写最后核实日期和来源。超过一个月标「待复核」。
- 不编造面经、薪资和公司原话。
- 公开文字不写真实姓名、学校全名、雇主名称、签证和身份安排。
- 改索引时中英文一起改。不写仓库里不存在的链接。

## 练习记录

还没有记录。用户做完后，在这里加一行：日期、题目类型、是否限时、卡在哪。代理只出题，不代填这一行。
