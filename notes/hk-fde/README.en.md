# Hong Kong FDE short lessons

All 48 lessons are written, following the order of a real FDE engagement: the role and market, discovery, integration, LLM applications, deployment, security, delivery, and interviews. Full syllabus: [docs/fde-syllabus.md](../../docs/fde-syllabus.md) (in Chinese). Later daily updates follow [docs/fde-job-plan.md](../../docs/fde-job-plan.md) (in Chinese).

[中文](README.md) | **English**

[Lessons](#lessons) · [Conventions](#conventions)

Each lesson takes 5–8 minutes and explains one idea properly. Examples are fictional Hong Kong scenarios (insurance claims, property repairs, a supermarket chain). Lesson bodies are in Simplified Chinese.

<a id="lessons"></a>

## Index

| No. | Date | Day | Theme | Level | Title |
|-----|------|-----|-------|-------|-------|
| FDE-01 | 2026-11-02 | 1 | The role | Beginner | [What an FDE is, vs SWE, sales engineer and consultant](FDE-01-2026-11-02-岗位-FDE是什么.md) (in Chinese) |
| FDE-02 | 2026-11-03 | 2 | Delivery | Beginner | [The full lifecycle of an FDE project](FDE-02-2026-11-03-交付流程-FDE项目生命周期.md) (in Chinese) |
| FDE-03 | 2026-11-04 | 3 | HK market | Beginner | [Who hires FDEs in Hong Kong, pay, and levelling](FDE-03-2026-11-04-市场-香港FDE谁在招.md) (in Chinese) |
| FDE-04 | 2026-11-05 | 4 | Discovery | Beginner | [Interviewing clients to find the real pain](FDE-04-2026-11-05-需求发现-问出真正的痛点.md) (in Chinese) |
| FDE-05 | 2026-11-06 | 5 | Discovery | Beginner | [Turning a vague ask into a shippable scope](FDE-05-2026-11-06-需求发现-模糊需求变成scope.md) (in Chinese) |
| FDE-06 | 2026-11-07 | 6 | Discovery | Beginner | [Prioritising and saying no](FDE-06-2026-11-07-需求发现-优先级与取舍.md) (in Chinese) |
| FDE-07 | 2026-11-08 | 7 | Discovery | Beginner | [Writing a one-pager the client signs off](FDE-07-2026-11-08-需求发现-写一页纸方案.md) (in Chinese) |
| FDE-08 | 2026-11-09 | 8 | Discovery | Intermediate | [Demo and workshop: explaining tradeoffs to non-technical people](FDE-08-2026-11-09-需求发现-Demo与workshop.md) (in Chinese) |
| FDE-09 | 2026-11-10 | 9 | Integration | Intro | [REST API design and calls: status codes, pagination, rate limits](FDE-09-2026-11-10-集成-REST-API状态码分页限流.md) (in Chinese) |
| FDE-10 | 2026-11-11 | 10 | Integration | Intro to intermediate | [Webhooks: push vs pull, signature verification, replay](FDE-10-2026-11-11-集成-Webhook推拉签名重放.md) (in Chinese) |
| FDE-11 | 2026-11-12 | 11 | Integration | Intro to intermediate | [Authentication and authorization: API keys, OAuth 2.0, JWT, SSO/SAML](FDE-11-2026-11-12-集成-认证授权APIKey-OAuth-JWT-SSO.md) (in Chinese) |
| FDE-12 | 2026-11-13 | 12 | Integration | Intro to intermediate | [Idempotency, retries and backoff: integrations will fail](FDE-12-2026-11-13-集成-幂等重试退避.md) (in Chinese) |
| FDE-13 | 2026-11-14 | 13 | Integration | Intro to intermediate | [Data formats and transformation: JSON/CSV/XML, schema validation, dirty data](FDE-13-2026-11-14-集成-数据格式与转换.md) (in Chinese) |
| FDE-14 | 2026-11-16 | 14 | Integration | Intro to intermediate | [SQL in practice: JOINs, window functions, answering questions from client data](FDE-14-2026-11-16-集成-SQL实战JOIN窗口函数.md) (in Chinese) |
| FDE-15 | 2026-11-17 | 15 | Integration | Intro to intermediate | [ETL and data pipelines: batch vs stream, incremental sync](FDE-15-2026-11-17-集成-ETL数据管道批流增量同步.md) (in Chinese) |
| FDE-16 | 2026-11-18 | 16 | Integration | Intro to intermediate | [Integrating with CRM, ERP and internal systems — and what to do when there is no API](FDE-16-2026-11-18-集成-企业系统对接CRM-ERP无API.md) (in Chinese) |
| FDE-17 | 2026-11-19 | 17 | LLM applications | Beginner | [LLM basics: tokens, context window, temperature, cost and latency](FDE-17-2026-11-19-LLM应用-LLM基础token上下文窗口温度成本延迟.md) (in Chinese) |
| FDE-18 | 2026-11-20 | 18 | LLM applications | Intro to intermediate | [Prompt engineering: structured output, few-shot, and system prompts](FDE-18-2026-11-20-LLM应用-Prompt工程结构化输出few-shot系统提示.md) (in Chinese) |
| FDE-19 | 2026-11-21 | 19 | LLM applications | Intro to intermediate | [Embeddings and vector search: how they work and how to choose](FDE-19-2026-11-21-LLM应用-Embedding与向量检索原理与选型.md) (in Chinese) |
| FDE-20 | 2026-11-22 | 20 | LLM applications | Intro to intermediate | [The RAG pipeline: chunking, retrieval, reranking, and citations](FDE-20-2026-11-22-LLM应用-RAG全流程切块召回重排引用.md) (in Chinese) |
| FDE-21 | 2026-11-23 | 21 | LLM applications | Intro to intermediate | [Why RAG answers go wrong: common failure modes and debugging](FDE-21-2026-11-23-LLM应用-RAG为什么会答错常见失败模式与排查.md) (in Chinese) |
| FDE-22 | 2026-11-24 | 22 | LLM applications | Intro to intermediate | [Tool calling: the model proposes, the program executes](FDE-22-2026-11-24-LLM应用-工具调用Tool-calling与Function-calling.md) (in Chinese) |
| FDE-23 | 2026-11-25 | 23 | LLM applications | Intro to intermediate | [Agents: planning, loops, memory, and when not to use one](FDE-23-2026-11-25-LLM应用-Agent规划循环记忆与何时不该用.md) (in Chinese) |
| FDE-24 | 2026-11-26 | 24 | LLM applications | Intro to intermediate | [MCP and the tool ecosystem: a standard plug, not a blanket approval](FDE-24-2026-11-26-LLM应用-MCP与工具生态.md) (in Chinese) |
| FDE-25 | 2026-11-27 | 25 | LLM applications | Intro to intermediate | [Evals: offline test sets, LLM-as-judge, and proving it is good enough before go-live](FDE-25-2026-11-27-LLM应用-评测Evals离线集与LLM-as-judge.md) (in Chinese) |
| FDE-26 | 2026-11-28 | 26 | LLM applications | Intro to intermediate | [Guardrails and human-in-the-loop: stopping hallucinations and unauthorized actions](FDE-26-2026-11-28-LLM应用-护栏与人工在环防幻觉防越权.md) (in Chinese) |
| FDE-27 | 2026-11-29 | 27 | LLM applications | Intro to intermediate | [Observability: traces, logs, and token-cost monitoring](FDE-27-2026-11-29-LLM应用-可观测性trace日志token成本监控.md) (in Chinese) |
| FDE-28 | 2026-11-30 | 28 | LLM applications | Intro to intermediate | [Voice and conversational AI: Cantonese scenarios are not just an STT add-on](FDE-28-2026-11-30-LLM应用-语音对话式AI与粤语场景.md) (in Chinese) |
| FDE-29 | 2026-12-01 | 29 | Deployment | Beginner | [Docker: images, containers, and why delivery depends on them](FDE-29-2026-12-01-部署-Docker镜像容器为什么交付离不开它.md) (in Chinese) |
| FDE-30 | 2026-12-02 | 30 | Deployment | Beginner | [Kubernetes intro: Pods, Deployments, and Services, from an FDE's point of view](FDE-30-2026-12-02-部署-Kubernetes入门Pod-Deployment-Service.md) (in Chinese) |
| FDE-31 | 2026-12-03 | 31 | Deployment | Beginner | [Linux troubleshooting commands: look before you change](FDE-31-2026-12-03-部署-Linux排障常用命令.md) (in Chinese) |
| FDE-32 | 2026-12-04 | 32 | Deployment | Intro to intermediate | [CI/CD and testing: keeping releases controllable in the client's environment](FDE-32-2026-12-04-部署-CICD与测试让发布可控.md) (in Chinese) |
| FDE-33 | 2026-12-05 | 33 | Deployment | Beginner | [Cloud platform basics: IAM, VPC, S3, Lambda, and managed LLMs (AWS as the example)](FDE-33-2026-12-05-部署-云平台基础IAM-VPC-S3-Lambda与托管LLM.md) (in Chinese) |
| FDE-34 | 2026-12-06 | 34 | Deployment | Intro to intermediate | [Deploying in the client's environment: tradeoffs among private, intranet, and VPC deployments](FDE-34-2026-12-06-部署-客户环境私有化内网与VPC部署取舍.md) (in Chinese) |
| FDE-35 | 2026-12-07 | 35 | Deployment | Intro to intermediate | [Production troubleshooting: the latency, cost, and reliability triangle](FDE-35-2026-12-07-部署-生产问题排查延迟成本与可靠性三角.md) (in Chinese) |
| FDE-36 | 2026-12-08 | 36 | Security and compliance | Intro to intermediate | [Secrets management and least privilege](FDE-36-2026-12-08-安全合规-Secrets管理与最小权限.md) (in Chinese) |
| FDE-37 | 2026-12-09 | 37 | Security and compliance | Intro to intermediate | [Data privacy: Hong Kong PDPO, and what financial clients (HKMA/SFC) expect on data and AI](FDE-37-2026-12-09-安全合规-数据隐私PDPO与金融客户要求.md) (in Chinese) |
| FDE-38 | 2026-12-10 | 38 | Security and compliance | Intro to intermediate | [Enterprise AI security review: what the client's IT and security teams ask](FDE-38-2026-12-10-安全合规-企业AI落地的安全审查.md) (in Chinese) |
| FDE-39 | 2026-12-11 | 39 | Delivery and growth | Intro to intermediate | [Project management: schedule, risks, and change requests (scope creep)](FDE-39-2026-12-11-交付成长-项目管理进度风险变更请求.md) (in Chinese) |
| FDE-40 | 2026-12-12 | 40 | Delivery and growth | Intro to intermediate | [UAT, defect severity, and go-live](FDE-40-2026-12-12-交付成长-UAT缺陷分级与上线.md) (in Chinese) |
| FDE-41 | 2026-12-14 | 41 | Delivery and growth | Intro to intermediate | [User adoption, training, documentation, and handover](FDE-41-2026-12-14-交付成长-用户采用培训文档交接.md) (in Chinese) |
| FDE-42 | 2026-12-15 | 42 | Delivery and growth | Intro to intermediate | [Turning customer feedback into product requirements](FDE-42-2026-12-15-交付成长-客户反馈变成产品需求.md) (in Chinese) |
| FDE-43 | 2026-12-16 | 43 | Delivery and growth | Intro to intermediate | [Industry scenarios: how banking, insurance, retail, and property use AI in Hong Kong](FDE-43-2026-12-16-行业场景-银行保险零售地产香港怎么用AI.md) (in Chinese) |
| FDE-44 | 2026-12-17 | 44 | Job search | Beginner | [What an FDE interview looks like: case interview, system design, coding, and behavioral rounds](FDE-44-2026-12-17-求职实战-FDE面试长什么样-caseinterview系统设计编码行为面.md) (in Chinese) |
| FDE-45 | 2026-12-18 | 45 | Job search | Intro to intermediate | [FDE system design drill: designing a customer-service RAG system for a Hong Kong bank](FDE-45-2026-12-18-求职实战-FDE系统设计题演练-香港银行客服RAG.md) (in Chinese) |
| FDE-46 | 2026-12-19 | 46 | Job search | Intermediate | [Telling your own project with STAR: from backend architecture to FDE](FDE-46-2026-12-19-求职实战-用STAR讲自己的项目-从后端架构到FDE.md) (in Chinese) |
| FDE-47 | 2026-12-20 | 47 | Job search | Intro to intermediate | [A small FDE project for your portfolio](FDE-47-2026-12-20-求职实战-一个可以放进作品集的FDE小项目.md) (in Chinese) |
| FDE-48 | 2026-12-21 | 48 | Job search | Intro to intermediate | [Full review and gap check](FDE-48-2026-12-21-求职实战-总复习与查漏.md) (in Chinese) |

<a id="conventions"></a>

## Conventions

- One file per lesson: `FDE-NN-YYYY-MM-DD-主题简述.md`, where `NN` matches Day. Serials are never reused.
- Order: scenario, analogy, how it works (the problem, the mechanism, where it breaks), the FDE view, an interview question, a one-line takeaway, and two quiz questions with answers in `<details><summary>参考答案</summary>`.
- Employer types follow who actually hires FDEs in Hong Kong: AI-native product companies, big-tech cloud platforms, consulting and system integrators, and in-house teams. The second quiz question switches employer type.
- No invented interview quotes, company statements, or numbers.
- Add a row here and in `README.md` for each new lesson.
