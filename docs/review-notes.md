# Review Notes · 2026-12-11

> 审阅人：Pai（独立审阅）
> 审阅日期：2026-12-11
> 审阅范围：`shuishui313/knowledge-base`，commit `fd3eabc`，135 commits
> 匿名说明：本笔记只用 Gss，不写真实姓名、学校全名、雇主名称等个人信息。

> 2026-12-31 状态：FDE-40 到 FDE-48 已经写入，主 README 的进度应写 48/48。下文 2026-12-11 的「39/48」是当时的审阅记录，不要再按那个进度执行。之后的每日更新看 [fde-job-plan.md](fde-job-plan.md)。公开计划只写技能，不补签证术语课。

---

## P0：先修这两处

### P0-1. FDE-03 的市场和薪资已经过期了

不足：FDE-03 写的是 2026 年 9–10 月的岗位和薪资，
市场类笔记没有「最后核实日期」，读者不知道还是否属实。

建议：给 FDE-03、以及以后所有写市场、薪资、公司名单的笔记，
在文首加一行「最后核实：2026-11-04，来源：……」，过期超过一个月就标「待复核」。

### P0-2. 给同学的协作入口缺了一块

不足：`AGENTS.md` 是写给代理看的，`docs/decisions.md` 是已采纳的决定，
但没有一份写给真人同学的 CONTRIBUTING，新同学想加课要先读什么、编号找谁领、
写完谁来审、事实怎么核对，都散在 AGENTS.md 里。

建议：新增 `CONTRIBUTING.md`（一页就够），写清：
- 先读 `docs/decisions.md` + `docs/declined.md` + `AGENTS.md`
- 加课按 `examples/recipes/` 里的模板走，编号不复用、不重排
- 每篇结构：场景 → 类比 → 原理 → FDE 视角 → 面试怎么问 →
  一句话带走 → 自测两题（答案收进 `<details>`）
- 不编造面经、不写真实机构的内部材料、不编数字；公开面经只标「公开面经里的常见问法」
- 写完同步更新中英文两个索引，并请另一个人读一遍再推 `main`
- 公开内容只用 Gss，不写真实姓名、学校全名、雇主名称等个人信息

---

## P1：补齐短课收尾

### P1-1. FDE 短课只写到 39/48，缺的 9 课正好是最关键的

不足：按 `docs/fde-syllabus.md`，FDE-40 到 FDE-48 还没写：
FDE-40 UAT、缺陷分级与上线；FDE-41 用户采用与培训、文档、交接；
FDE-42 把客户反馈变成产品需求；FDE-43 行业场景；
FDE-44 FDE 面试；FDE-45 系统设计题演练：为一家香港银行设计客服 RAG 系统；
FDE-46 用 STAR 讲项目；FDE-47 作品集小项目；FDE-48 总复习与查漏。

建议：优先写 FDE-44、FDE-45、FDE-46、FDE-47，FDE-40 到 FDE-43 按原顺序慢慢补。
主 README 加一行进度，例如「FDE 短课：39/48，已写到交付成长模块，求职实战模块待补」。

### P1-2. Prompt 模板缺 FDE 专用的四份

不足：现在 8 份是通用模板，FDE 现场最常用的四份还没有：
一页纸方案（对应 FDE-07）、变更请求（对应 FDE-39）、
安全审查回复（对应 FDE-38）、UAT 验收与缺陷分级（对应待写的 FDE-40）。

建议：每份沿用现有的 `Role / Task / Requirements / Output Format` 结构，
写完同步更新 `prompt-templates/README.md` 和英文版。

### P1-3. 把 HK Policy RAG 的评测数字放到主 README

不足：HK Policy RAG 的 README 里有评测数字（可回答问题 top-3 命中 13/14，
超出范围拒答 6/6，测试 5 passed），但主 README 的「作品」表里只写了一句话介绍，
没放数字、没放 demo 入口。

建议：主 README 的作品表里加一句：
「评测：top-3 命中 13/14，超出范围拒答 6/6，见 `labs/hk-policy-rag/README.md`」，
并加一行「本地运行：`pip install -r requirements.txt && python -m pytest -q`」。
以后有了线上 demo 链接再补，不要放还没部署的链接。

---

## P2：让 RAG 和网站更像「作品」

### P2-1. HK Policy RAG：语料和评测都要更新

不足：
- 语料是 2026-11-07 抓的 10 页入境处指引快照，已经一个多月了。
- 评测集只有 20 道手写题，gate 阈值是拿同一批题手调的，数字只能当 sanity check。
- 只支持英文问题，中文问题匹配不上英文 BM25 索引。
- 模型和 embedding 路径写了但没对 live endpoint 测过。
- `role` 是请求里直接传的，没有鉴权。

建议：
- 写清「下次复抓日期」，并加语料变更提醒（页面变了就告警）。
- 主 README 引用 93% 时保留「只能当 sanity check，不能当 benchmark」的限定。
- 下一步先加繁体中文语料和多语言 embedding，而不是先加更多英文功能。
- 模型和 embedding 路径在 README 里标「未实测」，测过再改。

### P2-2. 再做一个能跑的 Lab，不要只有一个

不足：现在 `labs/` 只有一个 HK Policy RAG，FDE-47 要求的作品集小项目还没有。

建议：把 FDE-45 的「为一家香港银行设计客服 RAG 系统」做成第二个 Lab，
用设计文档 + 一个能跑的最小 demo（本地 demo + 录屏也可以）。
另一个选项是 AI QA / 评测小工具（离线测试集、LLM-as-judge、回归对比，
对应 FDE-25 和 ALG-17）。两个方向选一个先做，不要两个同时开。

### P2-3. 网站和文档的小不一致

不足：
- `HANDOFF.md` 说首页有「最近更新 5 条」，但 `docs/declined.md` 明确说首页不要「最近更新」模块。
- 主 README 没有写网站怎么搜、怎么听播客、怎么看视频，新同学不知道有 `⌘K` 检索和 FDE-01 播客、ALG-03 视频。

建议：以 `declined.md` 为准，修掉 HANDOFF 里那句，或注明那是上线验收时的旧快照；
主 README 的「阅读站」一节加两行：`⌘K` 全文检索、多媒体样板在哪两篇。

---

## 对照 Anthropic FDE 官方课程（2026-12-11）的缺口

不足：对照 Anthropic 公开的 FDE 官方课程（11 门，约 9.5 小时，来源 X @wquguru），
现有 39 课覆盖了通用部分，但缺 Claude 专属的动手部分和交付收尾部分：

- 已覆盖的通用部分：LLM 基础、Prompt、Embedding 与向量检索、RAG 全流程与失败模式、
  Tool calling、Agent、MCP（FDE-24）、评测（FDE-25）、Guardrails、可观测性、
  Docker/K8s、CI/CD、云平台、私有化部署、Secrets、PDPO/HKMA/SFC、安全审查、项目管理。
- 缺 Claude 专属动手：Claude Platform 101、Claude Code 101、Claude Code 实战、
  怎么挑 Claude 模型、写给开发者的 AI Fluency、Agent Skills 入门（Anthropic 的 Agent Skills 格式，
  不是通用 Agent 概念）。现有笔记是模型无关的，没有一处是按 Claude 平台实际跑过的。
- 缺交付方法论的落地：Anthropic FDE 团队「5 个阶段 13 步，从挑场景到上线后维护」
  和「企业部署 Claude 的五个决定」，现有大纲里只有 FDE-02 的生命周期总述，
  对应的 FDE-40 到 FDE-48（UAT、采用与交接、反馈变需求、行业场景、面试、系统设计演练、
  STAR、作品集小项目、总复习）还没写。
- 缺评测的动手：FDE-25 只讲了评测概念，HK Policy RAG 的评测集只有 20 道手写题，
  Anthropic 的评估入门要求的是能复现的离线测试集和上线前证明够好的方法，现有 Lab 达不到。

建议：
- 先补三门动手课的笔记加实操：MCP 入门、Agent Skills 入门、评估入门，
  每篇都要有在 Claude 平台上实际跑过的步骤和截图/输出，不要只转述课程目录。
- 再补 Claude Code 101 和 Claude Code 实战：用 HK Policy RAG 做载体，
  写清用 Claude Code 改了哪几处、评测数字前后怎么变。
- 把 Anthropic「5 个阶段 13 步」和「企业部署五个决定」写进 FDE-40 到 FDE-42，
  不要另起新模块；「平台与模型基础」那门仅合作伙伴可看，写清「无法访问，未学」，
  不要按猜测写。
- 评测动手先扩 HK Policy RAG 的评测集：从 20 道手写题扩到可复现的离线集，
  并把「只能当 sanity check」的限定写进主 README。

---

## 还可以补的三个小方向

1. 不足：PDPO、HKMA、SFC、IANG、GEP、QMAS 这些词散在 FDE-37、FDE-38 和 RAG 语料里，
   没有集中讲。建议：加 5–8 篇「香港合规与签证术语」，每篇讲清是什么、
   FDE 现场什么时候会碰到、面试怎么说。
2. 不足：AI 算法 21 篇，早期几篇可能还没完全做到「香港落地例子」和「什么时候别用」。
   建议：先别急着加 RLHF、DPO、多模态这些新篇，先给现有 21 篇统一补这两点。
3. 不足：英语口语只有每篇 45–60 秒的「面试怎么说」，面试前没有现成口语稿。
   建议：FDE-44 到 FDE-47 再加「30 秒自我介绍」和「讲一个失败 / 延期项目的 STAR」两个口语稿。

---

## 给 README 的补丁

在主 README `README.md` 的「笔记」表格下方、FDE 课程表那行之后，加：

```markdown
审阅笔记：[Review notes](docs/review-notes.md) —
独立审阅建议，含待补的 FDE-40 到 FDE-48、RAG 下一步。
FDE 短课进度：39/48，求职实战模块待补。
```

英文版 `README.en.md` 同步加一行英文版链接，链接旁按 `AGENTS.md` 的约定，
如果目标文件只有中文，在链接旁写 `(in Chinese)`。
