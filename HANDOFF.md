# Knowledge Base 重构交接单（HANDOFF.md）

> 本文档用于跨会话零成本续接。每完成一个阶段必须同步更新本文件。

## 1. 项目目标与分支基线

- **仓库绝对路径**：`/Users/shuishui/knowledge-base`
- **工作分支**：`feat/astro-site`（基于 `main` 最新提交 `92fd7d5` 切出，尚未推送远端，未修改 `main`）
- **核心目标**：将 `site/` 重构为面向未来的 **Knowledge** 子模块（部署于 `https://shuishui313.github.io/knowledge-base/`），其 Token（`site/src/styles/tokens.css`）、字体栈、明暗模式与 `shuishui / Knowledge` 浮岛顶栏独立封装，便于后续个人简历主站（`shuishui313.github.io`）无缝复用。
- **内容保护红线**：`notes/`、`prompt-templates/`、`labs/` 原有内容文件 100% 保持只读，零修改、零移动、零删除；首页严禁展示 HK Policy RAG、EveryNews、MediaMgDashboard 等作品集卡片。

## 2. 已定架构与视觉决策

- **技术栈**：Astro 5（`^5.16.0`）+ `@astrojs/react`（React 19 轻量孤岛）+ Tailwind CSS v4（`@tailwindcss/vite`）+ 官方 `bilalgursen/liquid-glass`（MIT，共享单 WebGL2 上下文）+ TypeScript + `gray-matter` + `unified/remark/rehype` + KaTeX + Mermaid；配置 `site: 'https://shuishui313.github.io'`、`base: '/knowledge-base'`、`trailingSlash: 'always'`、`build.format: 'directory'`。
- **全局对齐与视觉体系**：
  - 全站统一建筑外框宽度 `min(1280px, 92vw)`，首页、模块页、三级阅读页与未滚动顶栏左右严格对齐零跳动；顶栏在顶部无圆角并隐藏圆形进度环，下滚后收缩为居中悬浮毛玻璃胶囊并浮现液态棱彩进度环。
  - 极净瓷白 / 深邃石墨双模式（`oklch()` + `light-dark()` + `<meta name="color-scheme">` 同步 `.dark` 供 Tailwind/Liquid Glass 响应），钴蓝为唯一主强调色；`Space Grotesk` + `Instrument Serif` 斜体反差主标题（禁单字涂色）；12%–15% 青蓝/暖桃光纱柔和铺于首屏建筑框内。
  - **Liquid Glass 克制接入**（单共享 WebGL2 上下文 `getGlassEngine()`，内置无 WebGL2 / reduced-motion 自动退化）：顶栏 `GlassTabs`、首屏右侧动态阅读记忆 `GlassButton`、`⌘K` `GlassDialog`、三级阅读页按需目录 `GlassPopover`，以及笔记页顶部分段筛选 `NotesFilterGlassTabs`（复用同一共享上下文）。严禁铺到模块大卡、视频列表与正文区。
  - **三级阅读页精修（全宽建筑对齐 + 竖屏单色瓷面分层）**：恢复纯净竖屏阅读流并严格对齐全站 `1280px` 建筑外框（告别窄管留白与双栏瑞士网格）；构建期渲染管线（`render.ts`）按每个 `<h2>` 自动切分为贯穿 `1280px` 外框的竖向 `<section class="lesson-band">`（正文舒展行宽 `62rem`，表格/代码块/自测双列题卡/延伸观看自适应 2~3 列视频卡撑满全宽，含中文冒号 `：` 竖向拆分为低调短标签与主小标题）；全页严控仅两阶中性瓷白/深石墨底面（`--surface-canvas` 与 `--surface-band-muted`）配纯净 `--surface-elevated` 卡片面，钴蓝仅克制用于 `一句话带走` 2px 左侧竖线、题号与链接；列表保留 `1.15rem` 呼吸间距与 `1.35rem` 左缩进，参考答案保持原生 `<details>` 平滑折叠。

## 3. 阶段 1~5 总清单

- [x] **阶段 1**：规则与交接文档落盘（`design.md`、`GEMINI.md`、`AGENTS.md` 增量、`HANDOFF.md`）
- [x] **阶段 2**：搭建 Astro + Tailwind 骨架并无损接入真实内容（`npm run build` 与 `verify-dist.mjs` 全部通过；`README.md` / `README.en.md` 已同步）
- [x] **阶段 3A + 精修（对齐 / 排版 / Liquid Glass）**：
  - 统一 `min(1280px, 92vw)` 外框、`shuishui / Knowledge` 品牌面包屑、未滚动严丝合缝与滚动悬浮胶囊强反差；
  - 首页「左文右动」紧凑双栏首屏 + 框内 12%–15% 折射光纱 + 4 张活体微缩交互卡（第一排完整露出于 1440px 首屏，篇数收进卡片右上角）+ 最近更新 5 条水银追踪 + 全宽交互收尾带；
  - 三级阅读页全宽 `1280px` 竖屏单色瓷面分层（纯净竖向阅读流、中文冒号竖向拆分、两阶中性瓷面区分抬头/叙事/演练区、`一句话带走` 2px 钴蓝细线、自测桌面双列题卡、延伸观看自适应 2~3 列轻量卡、无边框元信息、1.15rem 列表呼吸间距与 Liquid Glass 按需目录 Popover）；
  - 接入官方 `bilalgursen/liquid-glass`（`GlassTabs` / `GlassButton` / `GlassDialog` / `GlassPopover`，零修改原组件文件，共享单 WebGL2 上下文）。
- [x] **阶段 3B**：二级模块页与笔记富媒体工作区：
  - `/fde/`、`/ai/`、`/algorithms/`：对齐 `min(1280px, 92vw)` 建筑外框，桌面端（`>= 1024px`）采用左侧目录列表（连续水银高亮）+ `1px` 竖线 + 右侧 `416px` sticky 实时悬浮预览面板（真实摘要、可点击章节脉络、关联课节、延伸视频计数与直达链接），移动端收敛为单栏；顶部提供纯排印细线即时关键字 + 分类过滤，支持 `J / K` 上下切换与 `Enter` 进入（含输入框与 CJK IME `isComposing` 守卫）。
  - `/notes/`：顶部复用 Liquid Glass `GlassTabs` 分段筛选（`全部 / 视频笔记 / 文章随记 / Prompt`）；71 条去重 YouTube 视频以 3/2/1 响应式网格 + Lite Embed Facade 呈现（首屏零 `<iframe>`，点击按需注入原位播放、一键切换右下角可拖拽悬浮画中画 PiP、关闭/切篇彻底销毁原 `<iframe>`）；8 份 Prompt 模板支持 `{variable}` / `{{variable}}` 行内直接编辑与同名变量同步、还原以及 SVG 路径形变一键复制；100% 保留 `qxk:v1:notes` 本地反思读取与 Markdown 导出。
- [x] **阶段 3C**：三级沉浸阅读页交互增强：
  - 沿用已验收的 `1280px` 全宽竖屏单色瓷面布局，补齐顶部 2px 液态棱彩滚动进度线（GPU `scaleX` 实时追踪，零布局抖动）；
  - 为按需 Liquid Glass `TocGlassPopover` 接入 `IntersectionObserver` Scroll-Spy 当前章节高亮（`aria-current="location"`）；
  - 实装 `[` / `]` 快捷键切换上一篇 / 下一篇（严格遵守输入框与 CJK IME `isComposing` 守卫），并在文末前后篇卡片展示极简 `[` / `]` 键帽；
  - 将文章内 `## 延伸观看` 升级为复用共享 `YoutubePipShell.astro` 的 Lite Embed 轻量互动卡（首屏零 `<iframe>`，点击原位播放 / 一键切换可拖拽悬浮 PiP / 关闭彻底销毁），同步完善条件音视频播放器容器与 Prompt 详情页 SVG 形变复制按钮。
- [x] **阶段 4**：Pagefind 中文静态检索、View Transitions、双语与分发元信息：
  - 安装 `pagefind`、`@astrojs/sitemap`、`@astrojs/rss`，`npm run build` 自动串联 `astro build && npx pagefind --site dist && node scripts/verify-dist.mjs`，已索引全部 96 篇正文（`zh-hans`，44,725 词）；
  - 升级顶栏 Liquid Glass `CommandGlassDialog`（`⌘K`）：生产/预览动态加载 `/knowledge-base/pagefind/pagefind.js` 全文检索并安全渲染 `<mark>` 摘要与 `↑/↓/Enter` 键盘选择，开发模式自动降级至 `/knowledge-base/search-index.json`；
  - 接入原生跨文档 CSS View Transitions（`@view-transition { navigation: auto; }` + `view-transition-name: kb-nav`，完整受 `prefers-reduced-motion` 保护）；
  - 生成 `/knowledge-base/rss.xml`、`/knowledge-base/sitemap-index.xml`（及 `sitemap-0.xml`）、极净瓷白建筑风 `/knowledge-base/og-cover.svg`，并在 `Seo.astro` 补齐 `og:image`、`twitter:card`、`canonical`、RSS 与 Sitemap 声明，完善中英双语界面切换。
- [x] **阶段 5**：全量质检与 GitHub Pages 工作流更新：
  - 完成全量 `modern-web-guidance legacy-scan`（修复 `client.ts` 行内 Prompt 变量 `Enter` CJK IME 守卫与 `global.css` 标准 `mask` 属性补齐，全目录 `0 findings`）；
  - 完成全量 17 文件 Hallmark `sloplint.mjs --genre editorial`（为条件 `<video>` 补齐 `poster` 属性后达成 **`0 FAIL, 0 REFLEX`**）；
  - 更新 `.github/workflows/pages.yml`：为 `actions/checkout@v4` 配置 `fetch-depth: 0`（保障 GitHub Actions 获取真实 Git 最近更新时间与 RSS 日期），并串联 Node 22 + `npm ci` + `npm run build`（含 Astro 构建、Pagefind 中文检索索引与 `verify-dist.mjs` 门禁）部署 `site/dist`；
  - 完成最终 `npm run build` 与 Chrome DevTools 全路由（13 条核心路由与资源）烟雾测试，待用户确认后提交并合并 `main` 上线。

## 4. 真实内容扫描统计

| 模块 | 目录源 | 接入篇数（中文正文） | 英文索引条目（`README.en.md`） | 含 YouTube 文件 / 提及条数 | 备注 |
|------|--------|---------------------|-------------------------------|----------------------------|------|
| FDE 短课 | `notes/hk-fde/` | 35 篇（`FDE-01` – `FDE-35`） | 35 条 | 18 篇 / 26 条 | 全部无 Frontmatter，自动解析元数据与自测抽屉 |
| AI 科普 | `notes/ai-glossary/` | 33 篇（`AI-01` – `AI-33`） | 33 条 | 23 篇 / 29 条 | 源文件无 `# H1`，自动从索引表回退标题 |
| AI 算法 | `notes/ai-algorithms/` | 20 篇（`ALG-01` – `ALG-20`） | 20 条 | 17 篇 / 28 条 | KaTeX 数学公式全量渲染通过 |
| Prompt 模板 | `prompt-templates/` | 8 篇（含 2 篇 `# Role` 变体） | 8 条 | 0 | 自动识别 28 个去重 `{variable}` 占位符，生成 `/notes/[slug]/` 详情页 |
| 独立文章随记 | `notes/` 其余子目录 | 0 篇 | 0 | 0 | 扫描器已就绪；同步保留浏览器本地反思（`qxk:v1:notes`）及导出 |
| **合计** | — | **96 篇源文件** | **96 条** | **58 篇 / 83 条提及（去重后 71 条唯一 YouTube 视频）** | 静态构建共产出 **102 个 HTML 页面**，零 `<iframe>` |

## 5. 关键文件清单

| 路径 | 职责 |
|------|------|
| `/Users/shuishui/knowledge-base/design.md` | 视觉系统、统一 1280px 对齐规范、Liquid Glass 克制边界与零注释文案规范 |
| `/Users/shuishui/knowledge-base/GEMINI.md` | 代理技能顺序、只读保护红线、向后兼容 Frontmatter 与阶段 1~5 执行流 |
| `/Users/shuishui/knowledge-base/HANDOFF.md` | 跨会话交接单（本文件） |
| `/Users/shuishui/knowledge-base/site/astro.config.mjs` | Astro 5 + `@astrojs/react` + `@tailwindcss/vite` + `@/` 路径别名（`base: '/knowledge-base'`） |
| `/Users/shuishui/knowledge-base/site/src/components/liquid-glass/` | 官方 `bilalgursen/liquid-glass` 原版组件文件（只读，严禁手改） |
| `/Users/shuishui/knowledge-base/site/src/components/glass/` | 克制封装孤岛：`NavGlassTabs.tsx`、`HeroGlassCta.tsx`、`CommandGlassDialog.tsx`、`TocGlassPopover.tsx`、`NotesFilterGlassTabs.tsx` |
| `/Users/shuishui/knowledge-base/site/src/styles/tokens.css` | 独立可复用 `oklch` + `light-dark()` + `min(1280px, 92vw)` Token 层 |
| `/Users/shuishui/knowledge-base/site/src/styles/global.css` | 统一建筑外框、变形浮岛顶栏、首屏折射光纱、4 大活体场景、水银追踪与全宽竖屏单色瓷面阅读排版 |
| `/Users/shuishui/knowledge-base/site/src/components/Nav.astro` | `shuishui / Knowledge` 面包屑顶栏 + `NavGlassTabs` + `CommandGlassDialog` + 主题/语言切换 + 滚动进度环 |
| `/Users/shuishui/knowledge-base/site/src/pages/index.astro` | 精修后首页（紧凑双栏首屏、框内光纱、`HeroGlassCta`、首屏即露第一排活体卡片、最近更新 5 条、交互收尾带） |
| `/Users/shuishui/knowledge-base/site/src/components/YoutubePipShell.astro` | 共享右下角可拖拽悬浮画中画（PiP）容器（供 `/notes/` 与三级阅读页 `延伸观看` 复用） |
| `/Users/shuishui/knowledge-base/site/src/pages/[track]/[serial].astro` | 阶段 3C 三级阅读页（2px 液态棱彩滚动进度线、全宽竖屏单色瓷面、`[/]` 切篇与键帽、按需 Scroll-Spy `TocGlassPopover`、共享 PiP 与条件音视频容器） |
| `/Users/shuishui/knowledge-base/site/src/lib/render.ts` | 构建期竖向模块分块、中文冒号拆分、语义分类与轻量 YouTube 卡片渲染管线 |
| `/Users/shuishui/knowledge-base/site/src/pages/[track]/index.astro` | 阶段 3B 二级模块页（`/fde/`、`/ai/`、`/algorithms/` 双栏悬浮预览、即时过滤、水银追踪与 `J/K/Enter` 导航） |
| `/Users/shuishui/knowledge-base/site/src/pages/notes/index.astro` | 阶段 3B 笔记富媒体工作区（Liquid Glass 分段筛选、71 条 YouTube Lite Embed + 可拖拽 PiP、8 份 Prompt 行内编辑与 SVG 形变复制、本地反思兼容） |
| `/Users/shuishui/knowledge-base/site/src/scripts/client.ts` | 客户端交互引擎（主题/语言、变形顶栏、阅读记忆、水银追踪、双栏预览与 `J/K`、YouTube Lite + PiP 拖拽、Prompt 变量同步复制与本地反思） |
| `/Users/shuishui/knowledge-base/site/src/pages/rss.xml.ts` | RSS 2.0 订阅源（96 篇真实文档按最近更新时间倒序，子路径 `/knowledge-base/` 对齐） |
| `/Users/shuishui/knowledge-base/site/src/pages/search-index.json.ts` | 开发模式检索回退索引（静态构建时优先加载 Pagefind 中文倒排索引） |
| `/Users/shuishui/knowledge-base/site/public/og-cover.svg` | 1200×630 极净瓷白建筑风 OG 分享图 |
| `/Users/shuishui/knowledge-base/.github/workflows/pages.yml` | GitHub Pages 构建与部署工作流（含 `fetch-depth: 0`、Node 22、Astro + Pagefind + `verify-dist.mjs`） |
| `/Users/shuishui/knowledge-base/site/scripts/verify-dist.mjs` | 静态产物门禁校验脚本（102 页、子路径、首屏零 `<iframe>`、阶段 3A/3B/3C、Pagefind/RSS/Sitemap/OG 校验） |

## 6. 常用命令

```bash
cd /Users/shuishui/knowledge-base/site
npm run dev      # 本地开发预览（打开 http://localhost:4321/knowledge-base/）
npm run build    # 构建至 site/dist 并自动执行 scripts/verify-dist.mjs
npm run preview  # 本地静态产物预览（打开 http://127.0.0.1:4321/knowledge-base/）
```

## 7. 上线前状态汇总

- **当前状态**：**阶段 1~5 全部完成**（位于分支 `feat/astro-site`，`main` 尚未触碰，未推送远端）。
- **只读保护核验**：`notes/`、`prompt-templates/`、`labs/` 零修改、零移动、零删除；`site/src/components/liquid-glass/` 官方原版组件零修改。
- **质检结果**：
  - `npm run build`（Astro 5 + Pagefind 96 篇 / 44,725 词 + `verify-dist.mjs`）：通过；
  - `modern-web-guidance legacy-scan`（`pages/`、`layouts/`、`styles/`、`scripts/`、`components/glass/`）：**0 findings**；
  - Hallmark `sloplint.mjs --genre editorial`（全部 17 份自研源码文件）：**0 FAIL, 0 REFLEX**；
  - Chrome DevTools MCP 实测：全站核心路由与静态资源（13/13）HTTP 200、亮暗双模式与 375–1440px 零横向溢出、零控制台报错。
- **下一步**：等待用户确认后，执行 `feat/astro-site` 提交并按指令合并推送至 `main` 触发 GitHub Pages 上线。

已生成 HANDOFF.md，下次会话可直接说「先读 HANDOFF.md，然后继续做」。
