# Gss 知识库

香港 FDE 和相关 AI 岗位的学习笔记和练手项目。相关岗位包括 AI Engineer、MLOps 和 AI infra。内容覆盖需求发现、LLM 应用、客户交付，以及推理和 MLOps。

**中文** | [English](README.en.md)

[作品](#labs) · [笔记](#sections) · [阅读站](#site) · [相关项目](#related)

在线阅读：[Knowledge Base](https://shuishui313.github.io/knowledge-base/)

<a id="labs"></a>

## 作品

| 项目 | 做了什么 | 路径 |
|------|----------|------|
| HK Policy RAG | 基于香港政府公开指引的问答服务：混合检索、带引用回答、证据不足时拒答、按角色过滤、评测集和 Docker 部署，附一页 FDE 式的 scope 文档。这是仓库里能跑的练习，不是当前的旗舰作品 | [labs/hk-policy-rag](labs/hk-policy-rag/README.zh.md) |

<a id="sections"></a>

## 笔记

| 分区 | 内容 | 路径 |
|------|------|------|
| 香港 FDE 短课 | 48 课，按真实 FDE 项目的顺序讲：场景→类比→原理→面试→自测 | [notes/hk-fde](notes/hk-fde/README.md) |
| AI 科普 | 常见 AI 名词，讲清原理、坑和面试怎么答 | [notes/ai-glossary](notes/ai-glossary/README.md) |
| AI 算法 | 从易到难的算法，讲清什么时候用、什么时候别用 | [notes/ai-algorithms](notes/ai-algorithms/README.md) |
| Prompt 模板 | 代码审查、PRD、测试用例等 8 个常用模板 | [prompt-templates](prompt-templates/README.md) |

FDE 课程表：[docs/fde-syllabus.md](docs/fde-syllabus.md)
求职计划：[docs/fde-job-plan.md](docs/fde-job-plan.md)
AI infra 阅读路径：[docs/ai-infra-path.md](docs/ai-infra-path.md)
审阅笔记：[Review notes](docs/review-notes.md)
FDE 短课进度：48/48。求职实战课已写入，市场课见 FDE-03 的最后核实日期。

<a id="site"></a>

## 阅读站

公开阅读站位于 `site/`，基于 **Astro 5 + Tailwind CSS v4** 构建静态页面（配置 `base: '/knowledge-base'`，对应 GitHub Pages 路径 `/knowledge-base/`），构建期自动扫描 `notes/` 与 `prompt-templates/`，零侵入兼容无 Frontmatter 的历史笔记、YouTube 延伸观看链接与 Prompt `{variable}` 占位符。

```bash
cd site
npm install
npm run dev      # 本地开发：http://localhost:4321/knowledge-base/
npm run build    # 构建静态站点至 site/dist 并运行校验
npm run preview  # 本地预览构建产物
```

站点视觉与工程规范见 [design.md](design.md)、[GEMINI.md](GEMINI.md) 与 [HANDOFF.md](HANDOFF.md)。

<a id="related"></a>

## 相关项目

| 项目 | 简介 | 仓库 |
|------|------|------|
| EveryNews | 每日 AI 新闻图文流水线 | [shuishui313/EveryNews](https://github.com/shuishui313/EveryNews) |
| MediaMgDashboard | 传媒管理看板 | [shuishui313/MediaMgDashboard](https://github.com/shuishui313/MediaMgDashboard) |

维护约定和代理说明在 [AGENTS.md](AGENTS.md) 和 [docs/](docs/decisions.md)。
