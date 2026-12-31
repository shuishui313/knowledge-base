# Knowledge Base 维护交接单（HANDOFF.md · v1.0 已上线维护态）

> 当前状态：**v1.0 已上线维护态**（线上地址：`https://shuishui313.github.io/knowledge-base/`，已集成 `FDE-01` 跨页续听播客与 `ALG-03` 可折叠视频多模态样板）。

---

## 1. 分支与内容保护约定

- **仓库路径**：以当前工作区为准。本机常见路径是 `/Users/shuishui/Downloads/gsspai/knowledge-base`。旧交接稿里的 `/Users/shuishui/knowledge-base` 不要再用。
- **日常分支策略**：
  - **`main` 分支保持干净**：日常新增或修订 Markdown 笔记（`notes/`、`prompt-templates/`）按 [AGENTS.md](AGENTS.md) 直接在最新 `main` 提交推送，GitHub Actions 自动增量构建上线。
  - **前端 UI 改动一律走 `feat/*` 分支**：凡涉及 `site/`（界面、样式、组件、扫描器、路由）或 `.github/workflows/` 的改动，必须从最新 `origin/main` 切出独立 `feat/*` 分支开发，本地执行 `cd site && npm run build`（含 Pagefind 与 `verify-dist.mjs`）验证通过后再合并回 `main`。
- **只读与边界红线**：
  - 前端开发严禁为了迎合网页排版去批量改写、移动或删除 `notes/`、`prompt-templates/`、`labs/` 原有正文。
  - `site/src/components/liquid-glass/` 为官方 `bilalgursen/liquid-glass`（MIT）原版组件目录，保持只读不手改。
  - 首页严禁放置 HK Policy RAG、EveryNews、MediaMgDashboard 等作品集卡片；全站严守「零注释文案」禁令（详见 [design.md](design.md)）。

---

## 2. 线上 v1.0 验收记录

- **GitHub Actions 部署**：Run `#47777448135`（提交 `94a3c6b`，`Deploy GitHub Pages`）已 `completed / success` 发布上线；并在 `feat/glossary-redirect` 补充 `/knowledge-base/glossary/` → `/knowledge-base/ai/` 静态重定向兼容路由。
- **线上全路由与静态资源实测（Chrome DevTools 实测 `https://shuishui313.github.io/knowledge-base/`）**：
  - 首页 `/knowledge-base/`：HTTP `200`（变形浮岛顶栏、阅读记忆 CTA、4 张活体微缩交互卡片、交互收尾带均正常加载。按 [docs/declined.md](docs/declined.md)，首页不要「最近更新」模块。2026-12-31 核对 `site/src/pages/index.astro` 时，页面里仍有「最近更新」区块。去掉它属于 `site/` 改动，要走 `feat/*` 分支，这次没有改站点代码）。
  - 二级模块页 `/fde/`、`/ai/`（及 `/glossary/` 静态重定向）、`/algorithms/`、`/notes/`：全部 HTTP `200`（双栏悬浮预览、`J/K` 键盘切换、Liquid Glass 分段筛选、71 条 YouTube Lite Embed + 可拖拽 PiP、8 份 Prompt 行内变量编辑与 SVG 形变复制均正常）。
  - 三级沉浸阅读页（抽检 `/fde/FDE-01/`、`/ai/AI-01/`、`/algorithms/ALG-01/`、`/notes/code-review/`）：全部 HTTP `200`（`1280px` 全宽竖屏单色瓷面分层、顶部 2px 进度线、Scroll-Spy `TocGlassPopover`、KaTeX 公式字体、`[/]` 快捷键切篇与延伸观看 Lite 播放全部正常，零静态资源 `404`，零控制台报错）。
  - **Pagefind `⌘K` 中文静态检索**：`/knowledge-base/pagefind/pagefind.js`、WASM 与 `zh-hans` 索引分片在线全部 HTTP `200`（当时索引 96 篇正文 / 44,725 词；这是上线验收快照，不是 2026-12-31 的篇数），线上实测检索「幻觉」实时返回命中条目与 `<mark>` 高亮摘要。
  - **分发与 SEO 元信息**：`/knowledge-base/rss.xml`、`sitemap-index.xml`、`sitemap-0.xml`、`og-cover.svg`、`favicon.svg` 全部 HTTP `200`。
- **代码质检基线**：
  - `modern-web-guidance legacy-scan`：**0 findings**
  - Hallmark `sloplint.mjs --genre editorial`（17 份自研源码）：**0 FAIL, 0 REFLEX**

---

## 3. 日常新增内容操作备忘（零改前端代码）

构建期内容扫描层（`site/src/lib/`）在每次构建时自动扫描仓库 Markdown 与 Git 历史，日常更新只需改内容文件：

### 3.1 新增常规短课 / 科普 / 算法 / Prompt 模板
1. 按 [AGENTS.md](AGENTS.md) 与 `examples/recipes/` 命名规范新增 Markdown 文件（无需强制写 YAML Frontmatter，扫描器会自动推断标题、编号、日期、Git 提交时间与摘要）：
   - FDE 短课：`notes/hk-fde/FDE-NN-YYYY-MM-DD-主题简述.md`
   - AI 科普：`notes/ai-glossary/AI-NN-中文名(English).md`
   - AI 算法：`notes/ai-algorithms/ALG-NN-中文名(English).md`
   - Prompt 模板：`prompt-templates/<slug>.md`（正文中的 `{variable}` 或 `{{variable}}` 会被自动识别为可编辑变量）
2. 同步更新对应目录的 `README.md` 与 `README.en.md` 双语索引（站点会自动合并英文标题供英文界面与检索使用）。
3. 新增独立文章随记：直接放入 `notes/` 下非上述三类的子目录（如 `notes/essays/xxx.md`），会自动归入 `/notes/` 的「文章随记」并生成 `/notes/[slug]/` 阅读页与全文检索索引。

### 3.2 在笔记中附带 YouTube 延伸观看视频
- **零 Frontmatter 方式（推荐，沿用既有习惯）**：在正文 `## 延伸观看` 章节按标准 Markdown 链接写入：
  ```markdown
  ## 延伸观看

  - [Video Title](https://www.youtube.com/watch?v=VIDEO_ID)（Channel Name）：一句话说明看点。
  ```
- 构建器会自动：
  1. 在该篇阅读页底部渲染无首屏 `<iframe>` 的 Lite Embed 视频卡（支持原位播放与右下角可拖拽悬浮小窗 PiP）；
  2. 按 `videoId` 自动去重聚合进 `/notes/` 的「视频笔记」工作区并附上来源课节反链。
- 也可在可选 YAML Frontmatter 中声明 `youtube` 字段（字符串或 `{ url, title, channel, note }` 数组）。

### 3.3 为单篇笔记接入播客音频（Podcast）或自托管视频
- 阅读页遵循「无真实资源绝不渲染空壳播放器」原则；当某篇课节配有双人播客音频或自托管讲解视频时，在该 Markdown 文件顶部添加最小可选 YAML Frontmatter（无需补写其他字段，标题、摘要、标签、Git 时间与公式 100% 自动回退）：
  ```yaml
  ---
  audio: /knowledge-base/media/fde-01-overview.m4a
  ---
  ```
  或：
  ```yaml
  ---
  video: /knowledge-base/media/alg-03-overview.mp4
  ---
  ```
- **已上线多模态样板**：
  1. **FDE-01 播客（`site/public/media/fde-01-overview.m4a`）**：源自 NotebookLM `FDE打通AI落地最后一公里.m4a`（原文件 `15.99 MB`，时长 `22:55`），经 Apple `afconvert` HE-AAC + `ffmpeg -movflags +faststart` 压缩至 **`5.9 MB`**（`< 6 MB`）；支持原位播放、倍速切换（`1× / 1.25× / 1.5× / 1.75× / 2×`）、最小化至右下角悬浮迷你坞（`AudioPersistDock.astro`），并通过 Astro `<ClientRouter />` + `transition:persist` 实现**跨页面切换零断流续听**。
  2. **ALG-03 决策树说明视频（`site/public/media/alg-03-overview.mp4` + `alg-03-overview-poster.webp`）**：源自 NotebookLM `决策树：高密度算法概览.mp4`（原文件 `24.23 MB`，`1280×720`，时长 `04:52`），经 `ffmpeg libx264 -crf 25 -tune stillimage -movflags +faststart` 压缩至 **`7.1 MB`**（`< 15 MB`，配 `56 KB` 首帧 WebP 海报）；位于文章抬头下方建筑容器内，支持一键平滑收起/展开（收起自动暂停），其余 94 篇无资源笔记保持 100% 零空壳。

---

## 4. 关键架构文件速查

| 路径 | 职责 |
|------|------|
| [design.md](design.md) | 极净瓷白建筑视觉体系、三层信息架构、Liquid Glass 边界与零注释文案规范 |
| [GEMINI.md](GEMINI.md) | 代理上下文顺序、只读保护红线、向后兼容 Frontmatter 字段定义与分支规范 |
| [site/astro.config.mjs](site/astro.config.mjs) | Astro 5 配置（`base: '/knowledge-base'`、`/glossary/` → `/ai/` 重定向、React、Tailwind v4、Sitemap） |
| [site/src/styles/tokens.css](site/src/styles/tokens.css) | 独立可复用 `oklch` + `light-dark()` + `min(1280px, 92vw)` 视觉 Token 层（供未来个人主站复用） |
| [site/src/styles/global.css](site/src/styles/global.css) | 建筑外框、浮岛变形顶栏、活体微缩卡片、双栏预览、Lite Embed/PiP、Prompt 编辑器与单色竖屏阅读样式 |
| [site/src/lib/](site/src/lib/) | 零侵入内容扫描层（`content.ts`、`render.ts`、`frontmatter.ts`、`youtube.ts`、`prompts.ts`、`git.ts`） |
| [site/scripts/verify-dist.mjs](site/scripts/verify-dist.mjs) | 构建产物自动化门禁（路由完整性、首屏零 `<iframe>`、零禁用注释文案、Pagefind/RSS/Sitemap/Redirect 校验） |
| [.github/workflows/pages.yml](.github/workflows/pages.yml) | GitHub Pages 自动构建部署工作流（`fetch-depth: 0` + Node 22 + Astro + Pagefind + `verify-dist.mjs`） |

## 5. 本地常用命令

```bash
cd site
npm run dev      # 开发预览（http://localhost:4321/knowledge-base/，⌘K 自动使用回退索引）
npm run build    # 完整生产构建（Astro + Pagefind 中文索引 + verify-dist.mjs 门禁校验）
npm run preview  # 预览完整静态产物（http://127.0.0.1:4321/knowledge-base/，含 Pagefind 全文检索）
```
