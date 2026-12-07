# GEMINI 代理执行规范（GEMINI.md）

本文件定义 AI 代理在 [shuishui313/knowledge-base](https://github.com/shuishui313/knowledge-base) 仓库中进行站点重构与维护时的上下文加载顺序、目录红线、向后兼容 Frontmatter 协议与分阶段执行流。

---

## 1. 上下文与技能加载优先级

开始任何站点开发或修改前，必须严格按以下顺序读取上下文并调用对应技能：

1. **[AGENTS.md](AGENTS.md)**（以及其中要求的 [docs/decisions.md](docs/decisions.md) 与 [docs/declined.md](docs/declined.md)）— 掌握仓库内容规范、双语索引规则与跨仓库禁区。
2. **[design.md](design.md)** — 掌握极净瓷白建筑感编辑部视觉体系、三层信息架构、Hallmark 门禁与「零注释文案」硬禁令。
3. **[HANDOFF.md](HANDOFF.md)** — 掌握当前分支、已完成阶段、真实扫描统计与下一步续跑焦点。
4. **必须调用的已安装技能**：
   - `modern-web-guidance`：编写任何 HTML/CSS/客户端 JS（明暗模式、`<dialog>`、Popover、`<details>`、滚动动效、View Transitions、表格、无障碍等）前，先用 `npx -y modern-web-guidance@latest search` 与 `retrieve` 查证最新 Web 平台规范与退化策略。
   - `web-design-sense`：设计导航栏、首页构图、CTA 尾条、卡片微交互与 60fps 动效前，查阅其参考矩阵与现代模式速查表。
   - `hallmark`：在阶段 3A（Hero First）与阶段 5 质检时严格执行 Hallmark Floor/Reflex 门禁与 `sloplint.mjs --render`。

---

## 2. 目录保护红线

### 只读内容区（严禁修改、移动或删除原有文件）

- `notes/`（`notes/hk-fde/`、`notes/ai-glossary/`、`notes/ai-algorithms/` 及未来新增子目录中的历史笔记）
- `prompt-templates/`（全部模板及索引）
- `labs/`（所有作品源码与文档）
- 不在本仓库改动外部项目（`EveryNews`、`MediaMgDashboard`、`ruflo`）

> 站点必须通过构建期扫描层适配历史文件，绝不允许为了迁就前端而批量改写历史 Markdown。

### 允许改造区

- `site/`（Astro + Tailwind CSS 应用、构建期内容扫描层、组件、脚本、样式与验证脚本）
- `.github/workflows/`（GitHub Pages 构建与部署工作流，于阶段 5 切换上线）
- 根目录规范与交接文档（`design.md`、`GEMINI.md`、`HANDOFF.md`，以及对 `AGENTS.md`、`README.md`、`README.en.md` 的增量同步）

---

## 3. 向后兼容的 Frontmatter 规范

新写入的笔记可选择性提供 YAML Frontmatter；历史无 Frontmatter 文件 100% 自动兼容，不得强制补写。

### 3.1 标准字段定义

| 字段 | 类型 | 说明 | 缺省自动回退策略 |
|------|------|------|------------------|
| `title` | `string` | 页面显示标题 | 同目录 `README.md` 索引标题 → 首个 `# H1`（Prompt 变体跳过 `# Role`）→ 去除编号前缀后的文件名 |
| `id` | `string` | 稳定唯一编号 | 文件名/文首编号（`FDE-NN` / `AI-NN` / `ALG-NN`）→ 文件名 slug |
| `date` | `string` (`YYYY-MM-DD`) | 首次发布日期 | 文件名日期 → 索引表日期 / 文首元数据日期 → `git log` 首次提交日期 → 文件 `mtime` |
| `updated` | `string` (`YYYY-MM-DD` / ISO) | 最近更新时间戳 | `git log -1 --format=%cI` 真实最近提交时间 → `date` → 文件 `mtime` |
| `category` | `'fde' \| 'ai' \| 'algorithms' \| 'notes'` | 一级模块归属 | 目录自动推断：`notes/hk-fde`→`fde`、`notes/ai-glossary`→`ai`、`notes/ai-algorithms`→`algorithms`、`prompt-templates` 及其他 `notes/*`→`notes` |
| `subType` | `'lesson' \| 'glossary' \| 'algorithm' \| 'video' \| 'article' \| 'prompt'` | 二级内容类型 | `fde`→`lesson`、`ai`→`glossary`、`algorithms`→`algorithm`、`prompt-templates/`→`prompt`、独立含 YouTube 主源笔记→`video`、其余独立笔记→`article` |
| `tags` | `string[]` | 标签数组 | 从主题板块 / 分类 / 术语 / 难度 / 适用对象自动提取 |
| `summary` | `string` | 摘要文本 | 索引表场景描述 → 正文首段去标记纯文本（裁剪至 ~140 字） |
| `lang` | `'zh' \| 'en'` | 正文主语言 | 默认 `zh`（同时自动合并对应 `README.en.md` 里的英文标题与元数据字段，供双语界面复用） |
| `related` | `string[]` | 关联编号或 slug | 与策展互链表 + 正文关键词自动匹配结果合并去重 |
| `youtube` | `string \| Array<{ url, title?, channel?, note? }>` | 关联 YouTube 视频 | 自动扫描正文（特别是 `## 延伸观看`）中的所有 `youtube.com/watch?v=` 与 `youtu.be/` 链接，解析 `videoId`、标题、作者与简评 |
| `audio` | `string` | 真实音频资源路径/URL | **无回退**；仅当存在真实值时才渲染音频播放器，缺省绝不渲染空壳 |
| `video` | `string` | 真实自托管视频路径/URL | **无回退**；仅当存在真实值时才渲染视频播放器，缺省绝不渲染空壳 |
| `featured` | `boolean` | 是否精选 | 默认 `false` |
| `draft` | `boolean` | 是否草稿 | 默认 `false`；为 `true` 时构建期跳过公开输出 |

### 3.2 历史结构自动识别规则

内容扫描层在读取原始 Markdown 时，自动识别以下既有约定（零修改源文件）：

1. **YouTube 延伸观看链接**：识别 `## 延伸观看` 及正文中的 `[Title](https://www.youtube.com/watch?v=VIDEO_ID)` 与 `youtu.be/VIDEO_ID`，提取 11 位 `videoId`、标题、频道/出处与推荐语，并聚合为「笔记」模块下的「视频笔记」视图（按 `videoId` 去重并保留来源课节反链）。
2. **FDE / 科普 / 算法面试与自测章节**：自动识别 `## 面试怎么问`、`## 面试怎么说`、`## 自测` 与 `<details><summary>参考答案</summary>`，在阅读页赋予语义标记以支持原生抽屉过渡与章节导航。
3. **Prompt 变量占位符**：扫描 `prompt-templates/*.md` 中的 `{variable}` 占位符，并解析 `## Variables` 中的说明（无 `## Variables` 段落时如 `handoff.md`、`term-research.md`，按出现顺序自动提取变量名），同时剥离纯展示元信息以支持行内编辑与一键复制。
4. **数学公式与图表**：兼容历史 `$$...$$`、`\[...\]`、`\( ... \)`（KaTeX 静态渲染）与 ` ```mermaid ` 代码块。

---

## 4. 严格分步执行流

开发严格分阶段推进；**每完成一个阶段必须立即更新 [HANDOFF.md](HANDOFF.md) 并暂停等待用户验收**，严禁跨阶段抢跑。

| 阶段 | 目标与交付物 | 验收门禁 |
|------|--------------|----------|
| **阶段 1** | 规则与交接文档落盘（`design.md`、`GEMINI.md`、`AGENTS.md` 增量、`HANDOFF.md`） | 规范对齐、红线明确 |
| **阶段 2** | Astro + Tailwind 骨架与零侵入内容接入（`base: '/knowledge-base'`，4 大模块路由 + 真实 Git 最近更新 + YouTube/Prompt 解析，简洁占位样式） | `npm run build` 零报错；零注释文案；首页无作品集卡片；`README.md` / `README.en.md` / `HANDOFF.md` 同步 |
| **阶段 3A** | 首页与四大活体微缩卡片（**Hero First**）：浮岛变形顶栏、动态阅读记忆主按钮、4 张杂志活体卡、最近更新 5 条、磁吸尾条 | 先过 `sloplint --render --stage hero`，再完成整页视觉与 375–1440px 验收 |
| **阶段 3B** | 二级模块页与笔记富媒体：短课/科普/算法左目录 + 右固定预览 + `J/K` 导航；笔记页水银筛选 + YouTube Lite Embed + PiP + Prompt 行内变量编辑 & SVG 形变复制卡 | 键盘/IME 守卫、零首屏 iframe、无横向溢出 |
| **阶段 3C** | 三级沉浸阅读页交互增强：沿用已验收的 `1280px` 全宽竖屏单色瓷面布局与按需 `GlassPopover` 目录，补齐顶部 2px 滚动进度线、`[/]` 快捷键切篇、延伸观看轻量交互与条件音视频播放器联调 | KaTeX/Mermaid 完整、无空壳播放器、对比度达标 |
| **阶段 4** | Pagefind 中文静态检索（原生 `<dialog>` `⌘K`）、View Transitions、中英双语切换、`rss.xml` / `sitemap.xml` / OG 元标签 | 静态检索可用、子路径 `/knowledge-base/` 下资源与路由 100% 正常 |
| **阶段 5** | 全量质检与上线：`npm run build` + `modern-web-guidance legacy-scan` + `hallmark sloplint --render` + 更新 `.github/workflows/pages.yml`（含 Pagefind 与完整 `fetch-depth: 0` Git 历史） | 全项门禁清零，用户确认后合并 `main` 上线 |

---

## 5. 分支策略、验证与诚实汇报原则

- **前端改动走独立 `feat/*` 分支**：所有前端站点 UI、组件、样式、扫描层或工作流改动必须新建独立 `feat/*` 分支开发，通过 `cd site && npm run build` 完整构建与 `verify-dist.mjs` 校验后再合并回 `main`；`main` 分支保持干净，仅用于日常直接推送 Markdown 笔记。
- 每次宣称构建或检查通过前，必须实际执行对应命令并如实报告「跑了什么、没跑什么」。
- GitHub Actions 获取真实最近更新依赖完整 Git 提交历史，工作流中 `actions/checkout@v4` 必须保持 `fetch-depth: 0`。
- 不在未获明确指令时推送 `main` 分支。
