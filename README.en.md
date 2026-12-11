# Gss Knowledge Base

Study notes and hands-on projects from my preparation for Forward Deployed Engineer (FDE) roles in Hong Kong. I come from big-tech backend and infrastructure work, and I'm filling in discovery, LLM applications, and client delivery.

[中文](README.md) | **English**

[Projects](#labs) · [Notes](#sections) · [Site](#site) · [Related](#related)

Read online: [Knowledge Base](https://shuishui313.github.io/knowledge-base/)

<a id="labs"></a>

## Projects

| Project | What it does | Path |
|---------|--------------|------|
| HK Policy RAG | Q&A over public Hong Kong government guidance: hybrid retrieval, cited answers, refusal when evidence is thin, role-based filtering, an eval set, and a Docker deploy, plus a one-page FDE-style scope doc | [labs/hk-policy-rag](labs/hk-policy-rag/README.md) |

<a id="sections"></a>

## Notes

| Section | What | Path |
|---------|------|------|
| HK FDE lessons | One lesson a day, in the order of a real FDE engagement | [notes/hk-fde](notes/hk-fde/README.en.md) |
| AI glossary | Common AI terms: how they work, where they break, how to answer in interviews | [notes/ai-glossary](notes/ai-glossary/README.en.md) |
| Algorithms | From simple to harder, with when to use them and when not to | [notes/ai-algorithms](notes/ai-algorithms/README.en.md) |
| Prompt templates | 8 reusable templates: code review, PRD, test cases and more | [prompt-templates](prompt-templates/README.en.md) |

Note bodies are in Simplified Chinese.
Review notes: [Review notes](docs/review-notes.md) (in Chinese) — independent review suggestions, including the missing FDE-40 to FDE-48 and RAG next steps.
FDE short-course progress: 39/48; the job-hunting module is still to be added.

<a id="site"></a>

## Site

The public reading site lives in `site/` and builds static HTML with **Astro 5 + Tailwind CSS v4** (`base: '/knowledge-base'` for GitHub Pages subpath deployment). Its build-time loader reads `notes/` and `prompt-templates/` without modifying source files, supporting legacy frontmatter-free Markdown, YouTube related-watching links, and `{variable}` prompt placeholders.

```bash
cd site
npm install
npm run dev      # Local dev server: http://localhost:4321/knowledge-base/
npm run build    # Build static output into site/dist and run verification
npm run preview  # Preview the built site locally
```

Site design and engineering specs: [design.md](design.md) (in Chinese), [GEMINI.md](GEMINI.md) (in Chinese), and [HANDOFF.md](HANDOFF.md) (in Chinese).

<a id="related"></a>

## Related

| Project | Summary | Repo |
|---------|---------|------|
| EveryNews | Daily AI news card pipeline | [shuishui313/EveryNews](https://github.com/shuishui313/EveryNews) |
| MediaMgDashboard | Media management dashboard | [shuishui313/MediaMgDashboard](https://github.com/shuishui313/MediaMgDashboard) |

Maintenance rules for agents: [AGENTS.md](AGENTS.md).
