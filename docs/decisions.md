# 已采纳的决定

这个知识库已经定下来的做法。正文是简体中文。

记录日期：2026-11-05。文件名编号与 AI 算法两节补于 2026-11-06。招聘口径同日补上。公开阅读站界面一节补于 2026-11-06。下面是已经在用的决定，不是会议纪要。

## 知识库放在 shuishui313

个人学习库是 [shuishui313/knowledge-base](https://github.com/shuishui313/knowledge-base)。不放到 gsspai Organization。

## 双语用双文件

中英文各一份 README，顶栏链接切换，做法与 agent-autoloop 相同。

- 中文：`**中文** | [English](README.en.md)`
- 英文：`[中文](README.md) | **English**`

`<details>` 不用于语言切换。它只用于短课（FDE 与 AI 算法）的参考答案，以及主要 README 末尾的仓库目录。

## FDE 短课

放在 `notes/hk-fde/`，课程顺序按 [fde-syllabus.md](fde-syllabus.md)。2026-11-07 起和每天 9:00 的 FDE 学习推送统一成一套：前 6 篇按推送内容重写。顺序：场景 → 类比 → 原理 → FDE 视角 → 面试怎么问 → 一句话带走 → 自测两题，答案用 `<details><summary>参考答案</summary>` 收起。

## AI 算法

放在 `notes/ai-algorithms/`。一篇一个算法，从易到难写香港 FDE 招聘里用得上的模型。顺序：招聘切入 → 适用场景与不适用场景 → 场景 → 概念 → 香港落地例子 → 面试怎么说 → 小练习 → 两道自测。自测后用 `<details><summary>参考答案</summary>`。索引用适用场景列。例子用虚拟、公开可见的场景。还没写的下一篇只预告题目，不建文件、不放链接。

## 笔记以香港 FDE 和相关 AI 岗招聘为主

FDE 短课、AI 笔记、AI 算法笔记先写香港 FDE 招聘要考的那一层。从 AI-58 起，同一篇也要能回答 AI Engineer、MLOps、AI infra 的常见追问。每日队列见 [fde-job-plan.md](fde-job-plan.md)。雇主类型按香港真实在招的四类：AI 原生 / 产品公司、大厂云与平台、咨询与系统集成、甲方企业内部（银行保险、地产、基金）。只在真正有帮助时放一张对照表。公开面经只标「公开面经里的常见问法」，不编造具名机构的原话、候选人故事或逐字题。写法要像人写的：短句、少套话。可以有短的拓展补充。每篇有「面试怎么说」是一段 45–60 秒的英文口语回答，加一句中文提示；跟客户用对方习惯的语言（粤语或普通话）讲清楚，用英文把结论写下来。自测两题，其中一题换成另一类公司。例子仍是虚构的公开场景，不写真实公司的招聘原文。AI 笔记可以保持自己的分节，这三样仍要在。

## 文件名带编号

笔记文件名从一开始就带稳定编号，按号就能找到文件。同一编号写在文首，以及该系列两份索引的 `编号` / `No.` 列。已分配的编号不复用、不重排。

- FDE：`FDE-NN-YYYY-MM-DD-主题简述.md`，`NN` 与 Day 相同
- AI 笔记：`AI-NN-中文名(English).md`，`NN` 按索引收录日期
- AI 算法：`ALG-NN-中文名(English).md`，`NN` 为课序

## 公开阅读站

笔记正文仍在 `notes/`。`site/` 在构建时读取这些 Markdown，生成静态页。GitHub Actions 在推送到 `main` 后部署到 [https://shuishui313.github.io/knowledge-base/](https://shuishui313.github.io/knowledge-base/)。路径是 `/fde/FDE-NN/`、`/ai/AI-NN/`、`/algorithms/ALG-NN/`。网页不改写课文。新的一篇按原步骤写入笔记并更新该目录索引表后，下一次部署会收进去。

## 每日节奏

FDE 短课 48 课已在 2026-12-21 写完。之后不再按「每天一节新 FDE 课」推进。每日更新按 [fde-job-plan.md](fde-job-plan.md) 的队列走：可以是一篇 AI 科普、一次旧文更正，或一次练习记录。

## ruflo 只做贡献者

[ruvnet/ruflo](https://github.com/ruvnet/ruflo) 不在本仓库里改。若参与，只在那个仓库以贡献者身份做。EveryNews 和 MediaMgDashboard 同样不从这里改。

不做的事见 [declined.md](declined.md)。代理约定见 [../AGENTS.md](../AGENTS.md)。

## 公开阅读站界面（2026-11-06）

- 站点名是 Knowledge Base。首页是深色首屏加三条路径卡片（第一版公开布局）。不要最近更新，不要进度。
- 动效仅首页方案 B：仪器图随滚动轻移淡出，三条路径进入视野后揭示；不要给大标题做入场位移动画。
- 页面小文案不展示发布日期。目录卡片标签沉底（min-height 220px）；首页路径卡片桌面最小高度 248px。
- 课文分块序号由页面加 01/02/03，源文件小标题不写「一、二、三」。
- Day 与阅读时长先不动。
- 完整操作说明见 [../skills/knowledge-base/SKILL.md](../skills/knowledge-base/SKILL.md)。

## 2026-11-07 统一改版

- FDE 短课和每日推送合并成一套，前 6 篇按推送重写
- 雇主类型从「虚拟银行/保险、物流、公营柜面、AI 公司」改成香港真实在招的四类：AI 原生 / 产品公司、大厂云与平台、咨询与系统集成、甲方企业内部
- 「面试怎么说」不再要求现场用粤语，改为用客户习惯的语言（粤语或普通话）讲，英文落纸
- 去掉 Prompt 模板末尾的「内容由AI生成」字样
- 新增 `labs/`，放能跑的作品项目
