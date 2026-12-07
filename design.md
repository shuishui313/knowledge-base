# Knowledge Base 设计与工程规范（design.md）

本文件固化 [shuishui313/knowledge-base](https://github.com/shuishui313/knowledge-base) 公开阅读站（v2 Astro 架构）的视觉系统、信息架构、反 AI-slop 门禁与现代 Web 工程标准。所有后续界面与组件开发必须严格以本文件为单一事实来源。

---

## 1. 定位与边界

- **站点定位**：作为未来个人简历主站（`https://shuishui313.github.io`）下的 **Knowledge** 子模块独立演进与部署，GitHub Pages 子路径固定为 `/knowledge-base/`（Astro 配置 `site: 'https://shuishui313.github.io'`、`base: '/knowledge-base'`、`trailingSlash: 'always'`）。
- **主站复用解耦**：色彩与排版 Token（`site/src/styles/tokens.css`）、字体栈、明暗模式控制（`<meta name="color-scheme">` + `light-dark()`）及顶栏组件独立封装，不耦合具体业务路径，确保未来个人简历主站可直接复用同一视觉底座。
- **首页内容红线**：首页**严禁**放置 HK Policy RAG、EveryNews、MediaMgDashboard 等作品集项目卡片。RAG 交付方法论或系统案例仅可作为普通笔记或在正文里以克制内链出现。
- **四大模块 100% 保留**：完整保留「短课（`/fde/`）」「科普（`/ai/`）」「算法（`/algorithms/`）」「笔记（`/notes/`）」四大模块及全部真实内容，包含笔记中的 YouTube 延伸观看预览、`prompt-templates/` 全部模板与既有本地浏览器反思笔记（`localStorage` 键 `qxk:v1:notes`）。
- **内容只读原则**：`notes/`、`prompt-templates/`、`labs/` 为只读正文源，不得为迎合网页样式改写、移动或删减原有内容文件。

---

## 2. 视觉系统：极净瓷白 · 建筑感编辑部

### 2.1 色彩与明暗模式（强制 `oklch` + `light-dark()`）

- 所有颜色与字体必须声明为 `:root` CSS Custom Properties，样式规则中禁止出现散落字面量色值或裸 `font-family`。
- 遵循 **Modern Web Guidance**：
  - `<head>` 放置 `<meta name="color-scheme" content="light dark">`，并紧跟极小同步内联防闪烁脚本读取 `localStorage` 覆盖值。
  - `:root` 默认声明 `color-scheme: light dark`，通过 `:root:has(> head > meta[name="color-scheme"][content="dark"])` 与 `[content="light"]` 反射用户手动切换状态；无 JS 时自动跟随系统偏好。
- **双色板设定**（中性色向钴蓝锚点微偏染色，拒绝生硬纯 `#000` / `#fff`）：
  - **瓷白昼间画布**：微冷瓷白底面 `oklch(0.985 0.004 250)`，卡片纯瓷面 `oklch(0.996 0.002 250)`，结构线 `oklch(0.89 0.008 250)`，主墨色 `oklch(0.19 0.014 255)`，次墨色 `oklch(0.46 0.014 252)`。
  - **深色石墨夜间画布**：深石墨底面 `oklch(0.155 0.012 255)`，浮起层 `oklch(0.195 0.014 255)`，结构线 `oklch(0.285 0.014 255)`，主墨色 `oklch(0.94 0.006 250)`，次墨色 `oklch(0.72 0.012 252)`。
  - **唯一主强调色（钴蓝 Cobalt）**：昼 `oklch(0.50 0.19 258)` / 夜 `oklch(0.68 0.16 255)`；整页视口占比控制在 ~5% 以内，仅作主操作、激活态与关键锚点信号。
  - **液态棱彩微光（青蓝 / 暖桃）**：青蓝 `oklch(0.76 0.11 215)` 与暖桃 `oklch(0.82 0.09 42)` **仅允许**用于：1px 折射描边、顶部阅读进度线、首页首屏 `12%–15%` 低透明光纱。严禁做大面积背景或紫蓝渐变。

### 2.2 肌理、网格与页面分级

| 层级 | 页面 | 表面肌理与网格 | 版心约束 |
|------|------|----------------|----------|
| 第一层 | 首页 `/` | 2% 陶瓷微噪点 + 1px 建筑外框网格 + `+` 坐标十字 + 首屏框内 12%–15% 低透明光纱 | 全站统一建筑外框 `min(1280px, 92vw)` 居中，与未滚动顶栏左右严格对齐 |
| 第二层 | 模块页 `/fde/` `/ai/` `/algorithms/` `/notes/` | 2% 陶瓷微噪点 + 1px 建筑外框网格（无首屏光纱） | 全站统一建筑外框 `min(1280px, 92vw)` 居中，路由切换零水平跳动 |
| 第三层 | 沉浸阅读页 `/fde/[id]/` `/ai/[id]/` `/algorithms/[id]/` `/notes/[slug]/` | **完全剥离**噪点与光纱，保留极净两阶单色瓷面 / 石墨阅读面 | 全宽对齐 `min(1280px, 92vw)` 建筑外框的纯净竖屏阅读流（正文舒展行宽 `62rem`，表格/代码块/自测双列题卡/延伸观看视频网格撑满全宽，按需 Liquid Glass `目录` 浮层） |

### 2.3 排版系统

- **字体栈（禁用 `Inter` / `Roboto` / `Open Sans` / `Lato` / `Poppins` / 裸 `system-ui` 作为展示字体）**：
  - 展示与界面无衬线：`--font-display` / `--font-sans`（`Space Grotesk Variable` + `PingFang SC` / `Noto Sans SC` / `Hiragino Sans GB`）。
  - 衬线反差字族：`--font-serif-accent`（`Instrument Serif` 斜体），仅用于首页主标题克制混排反差（如 `Knowledge` *Base*），严禁对单字涂亮色。
  - 等宽与编号代码：`--font-mono`（`JetBrains Mono Variable` / `SFMono-Regular` / `ui-monospace`），仅用于代码块、编号芯片、统计数字与快捷键标识。
- **中文与数字排版细则**：
  - 标题：`text-wrap: balance; overflow-wrap: break-word; min-width: 0;`（禁止单字涂色）。
  - 正文：`>= 16px`，行高 `1.72–1.78`，`text-wrap: pretty`；正文无序/有序列表统一保留 `margin-block: 1.1rem` 上下呼吸间距、`1.35rem` 左缩进并柔化 `::marker` 颜色（`--ink-muted`）。
  - 文章抬头元信息采用无边框中点分隔排印（如 `入门 · 交付流程 · Day 2`），不套边框胶囊盒。
  - 编号、日期与篇数统计：强制 `font-variant-numeric: tabular-nums`。

---

## 3. 三层信息架构

### 3.1 第一层：首页（`/`）

1. **滚动变形浮岛顶栏**：
   - 左上角品牌标识采用极简面包屑 `shuishui / Knowledge`（通过 `MAIN_SITE_ORIGIN` 预留未来个人简历主站根路径，当前默认链回知识库首页）。
   - 导航项：`总览`、`短课`、`科普`、`算法`、`笔记` 使用 **Liquid Glass `GlassTabs`** 液态透镜滑块。
   - 右侧工具组：**Liquid Glass `GlassDialog`**（`⌘K` 搜索触发按钮）、中/EN 切换、日月路径形变夜间切换。
   - 滚动行为：位于顶部（`scrollY <= 48px`）时无圆角，左右严丝合缝对齐 `min(1280px, 92vw)` 建筑线，且**完全隐藏**最右侧圆形进度环；向下滚动超过阈值后，平滑收缩为居中毛玻璃悬浮胶囊并浮现极细圆形液态棱彩阅读进度环。
2. **紧凑「左文右动」首屏抬头（1440px 首屏同步露出第一排活体卡片）**：
   - 12%–15% 青蓝/暖桃低透明折射光纱铺设在首屏 `1280px` 建筑框内部文字与按钮后方。
   - 左侧：`Knowledge` *Base*（`Space Grotesk` + `Instrument Serif` 斜体反差，纯主墨色无单字涂色，不做入场横闪动画）与一句克制说明。
   - 右侧：**Liquid Glass `GlassButton`** 动态阅读记忆主按钮（首次显示「从 FDE-01 开始」，有阅读记录后自动切换为「继续阅读 <编号>」并附当前篇目标题）。
   - 取消独立 5 栏大字统计条、冗余次按钮与占位大标题，将真实篇数以 `tabular-nums` 等宽数字收进各模块卡片右上角。
3. **4 张错落杂志布局模块卡**：
   - 对应短课、科普、算法、笔记，呈现真实篇数（右上角）与编号区间（左下/右下）。
   - 卡片保持纯瓷白/深石墨实体建筑面（严禁套用 Liquid Glass WebGL 层），边缘带光标折射 1px 棱彩边，内部嵌入活体微缩交互场景：
     - 短课：FDE 5 节点交付轨道（场景 / 类比 / 原理 / 面试 / 自测）。
     - 科普：AI 科普 3D 扇形词条卡。
     - 算法：AI 算法自绘制决策树。
     - 笔记：微视差 YouTube 视频与 Prompt 浮层。
4. **最近更新 5 条**：
   - 数据来自构建期 `git log` 采集的真实提交时间，按时间倒序取 5 条真实条目，悬停带水银滑动高亮条。
5. **全宽磁吸交互尾条**：
   - 引导访客继续阅读或从 `FDE-01` 开始，悬停泛起柔和玻璃光泽并平滑推出箭头图标，**严禁**放置无后端的假邮箱订阅框或假表单。

### 3.2 第二层：独立模块页

- **短课（`/fde/`）、科普（`/ai/`）、算法（`/algorithms/`）**：
  - 桌面端采用「左目录列表 + 右固定悬浮预览卡」双栏结构，移动端优雅折叠为单栏目录。
  - 支持 `J` / `K` 键盘上下切换当前聚焦篇目（实时更新右侧预览卡摘要、章节结构与直达入口），`Enter` 进入正文；焦点处于输入控件或 IME 组合输入中（`event.isComposing`）时自动让出快捷键。
- **笔记页（`/notes/`）**：
  - 顶部提供 `全部 / 视频笔记 / 文章随记 / Prompt` 水银滑动筛选条。
  - **视频笔记**：自动聚合仓库笔记 `## 延伸观看` 中的真实 YouTube 链接与未来独立视频笔记；采用 **YouTube Lite Embed** 轻量预览卡（首屏零 `iframe`，仅渲染缩略图与轻量触发器，点击后原位展开播放并支持悬浮画中画 PiP）。
  - **文章随记**：支持独立 Markdown 随记文件，同时 100% 兼容展示与导出既有浏览器本地反思笔记（`qxk:v1:notes`）。
  - **Prompt**：完整接入 `prompt-templates/` 全部模板，支持 `{variable}` 行内实时编辑与 SVG 路径形变一键复制卡（点击后平滑形变为勾号确认），并提供独立阅读页查看完整说明。

### 3.3 第三层：沉浸阅读页（全宽建筑对齐 + 竖屏单色瓷面分层）

- **全宽建筑对齐（拒绝窄管留白与双栏瑞士网格）**：剥离陶瓷噪点与光纱，沿用全站统一的 `min(1280px, 92vw)` 建筑外框与内部边距（与首页 Hero / 顶栏严格对齐）；文章抬头左缘与顶栏对齐，右侧按需 **Liquid Glass `GlassPopover`** `目录` 按钮与右侧建筑线对齐。
- **纯净竖屏阅读流**：在构建期渲染层（`site/src/lib/render.ts`，不改 Markdown 源文件）按每个 `<h2>` 自动包裹为贯穿 `1280px` 建筑外框的竖向 `<section class="lesson-band">`，以 1px hairline 与 `+` 坐标十字自然分节：
  - 保持纯粹从上到下的竖屏阅读顺序，不做左右分栏；正文字段采用舒展易读行宽（`max-width: 62rem`），表格、代码块、自测题卡网格、延伸观看视频网格与前后篇导航完整撑满 `1280px` 建筑内宽。
  - 含中文冒号 `：` 的二级标题（如 `场景：一个「买了却没人用」的 AI 平台`）竖向拆分为克制的上层短标签（`场景`，主字族、无字距追踪、`--ink-muted`）与下层主小标题，不加 `01/02` 装饰编号。
- **极简双阶单色瓷面分层（严控色相数量，契合极净瓷白主题）**：
  - 全页仅使用**两阶中性建筑底面**（纯瓷白/深石墨画布 `--surface-canvas` 与柔和下沉瓷面/浅石墨 `--surface-band-muted`）配合纯净卡片面（`--surface-elevated`），绝不堆叠暖黄、大面积淡蓝等多色背景块；钴蓝（`--accent`）仅克制用于链接、核心结论 2px 左侧竖线与题号。
  - **抬头与演练模块**（文章抬头、`面试怎么问` / `面试怎么说`、`自测`、反思区）：统一使用 `--surface-band-muted` 下沉瓷面与叙事阅读区形成清晰层次；`自测` 题目在桌面端（`>= 900px`）自动排布为对称双列纯白/提亮题卡，参考答案保持原生 `<details>` 平滑折叠抽屉。
  - **叙事 / 原理模块**（`narrative`）：纯净 `--surface-canvas` 画布。
  - **核心结论模块**（`takeaway`，如「一句话带走」「一句话总结」）：纯净 `--surface-elevated` 提亮面 + 左侧 2px 钴蓝细线与放大排印，零彩色铺底。
  - **延伸观看模块**（`watching`，含 YouTube 链接）：桌面端自适应双列/三列轻量视频预览卡片（首屏零 `<iframe>`）。
- **无边框排印与列表精修**：标题下元信息采用无边框中点分隔排印（`入门 · 交付流程 · Day 2`）；正文列表保留 `margin-block: 1.15rem` 间距、`1.35rem` 左缩进与柔化项目符号；文末承接相关内容、本地反思（`qxk:v1:notes`）与「上一篇 / 下一篇」导航。
- **顶部 2px 滚动进度线与 `[/]` 快捷键切篇**（阶段 3C 补齐）；**音视频条件渲染**：仅当 Frontmatter 存在真实 `audio` / `video` 字段时才渲染播放器，缺省绝不留空壳。

---

## 4. Hallmark 反 AI-slop 门禁与「零注释文案」硬禁令

### 4.1 Floor 底线（不可豁免）

1. **全 Token 化**：所有色值（`oklch`）与字体声明于 `:root`，禁止散落字面量。
2. **60fps 合成层动效**：严禁 `transition: all`；严禁动画化 `width`、`height`、`top`、`left`；仅动画化 `transform`、`opacity`（及渐进增强的 `::details-content`）。
3. **无溢出布局**：`html, body { overflow-x: clip; }`，严禁 `100vw`；网格图像列使用 `minmax(0, 1fr)`；`375px / 768px / 1024px / 1440px` 全断点零横向溢出。
4. **可访问性**：文本对比度达 WCAG AA（正文 `>= 4.5:1`，大字与 UI 控件 `>= 3:1`）；所有可交互元素具备瞬时 `:focus-visible` 外框；所有动效提供 `@media (prefers-reduced-motion: reduce)` 退化；禁用 JS 时核心内容完整可读。
5. **真实内容铁律**：严禁编造指标、学习人数、访客统计、客户 Logo 墙、虚拟评价或无后端的假表单成功提示。
6. **Hallmark 印记与自动化质检**：自阶段 3A 起在主样式首行写入 Hallmark stamp，并在阶段 3A（Hero First）与阶段 5 执行 `sloplint.mjs --render`，修复所有 `FAIL` 并清零或记录 `REFLEX`。

### 4.2 Reflex 禁区

- 禁止在模块卡片外层堆叠 `01 / 02 / 03 / 04` 装饰编号。
- 禁止给每个区块硬加全大写宽字距眉标（eyebrow / `UPPERCASE` + `letter-spacing`）。
- 禁止标题里插单个涂色词或斜体词作为廉价视觉点缀。
- 禁止满屏堆砌彩色圆角小标签（chip soup）。
- 禁止无意义的发光绿点、脉冲圆点或伪状态灯。
- 禁止卡片嵌套卡片、禁止用 Emoji 充当 UI 图标、禁止 `A · B · C` 模板中点串与粘在链接文案末尾的 `→` 箭头。

### 4.3 「零注释文案」硬禁令

页面所有可见文本严禁出现**说明书式、教学式、功能自夸式注释文案**，包括但不限于：

- 禁用功能说明书：「含双人中文播客与交互自测」「含白板原理动画」「支持画中画播放」「点击虚线变量可修改」「悬浮预览摘要」「试试按 J/K」「按 ⌘K 快速搜索」「支持原位展开播放」「点击展开参考答案」。
- 禁用 AI 空洞套话：「一站式沉浸式知识引擎」「赋能你的 AI 工程师成长之路」「精心打造的现代学习体验」。
- **原则**：交互能力通过清晰的控件形态、键盘徽章（如极简 `⌘K`）与状态反馈自然显现，绝不在界面上贴使用说明书。

---

## 5. 现代 Web 平台技术栈与规范

遵循 **Modern Web Guidance**（优先 Baseline 原生平台能力，渐进增强，不引入冗余重型 JS 库）：

| 能力 | 选定原生标准 / 工具 | 退化策略 |
|------|---------------------|----------|
| 框架与样式 | Astro 5 + `@astrojs/react`（React 19 按需孤岛）+ Tailwind CSS v4（`@tailwindcss/vite`）+ 原生 CSS `@layer` | 零运行时静态 HTML 优先 |
| 液态玻璃折射 | 官方 `bilalgursen/liquid-glass`（MIT，单共享 WebGL2 上下文 `getGlassEngine()`，严格限定于顶栏 `GlassTabs`、首屏 `GlassButton`、`⌘K` `GlassDialog`、阅读页 `GlassPopover` 4 处悬浮控件） | 内置无 WebGL2 纯 CSS 毛玻璃退化与 `prefers-reduced-motion` 静止保护 |
| 色彩与主题 | `oklch()` + `light-dark()` + `<meta name="color-scheme">` + `:has()` | 无 JS 跟随系统配色 |
| 页面过渡 | 原生 View Transitions（Astro `<ClientRouter />` / CSS `@view-transition`） | 不支持时普通导航 |
| 滚动动效 | CSS Scroll-Driven Animations（`scroll()` / `view()`） | `prefers-reduced-motion` 下静态展示 |
| 缓动与入场 | CSS `linear()` 弹簧缓动、`@starting-style` + `transition-behavior: allow-discrete` | 回退至 `cubic-bezier` / 直接显隐 |
| ⌘K 搜索弹窗 | 原生 `<dialog>`（`showModal()` + `closedby="any"`）+ Pagefind 中文静态检索 | 构建产物离线检索，无服务端依赖 |
| 悬浮与定位 | 原生 Popover API + CSS Anchor Positioning | 静态流或标准定位回退 |
| 折叠答案 | 原生 `<details>` + `::details-content` + `interpolate-size: allow-keywords` | 不支持插值时瞬时展开，语义完好 |
| 渲染性能 | `content-visibility: auto` + `contain-intrinsic-size` + YouTube Lite 延迟加载 | 无首屏 iframe 阻塞 |
| 分发与 SEO | `rss.xml`、`@astrojs/sitemap`（`sitemap.xml`）、完整 OG / Canonical / Prev-Next 元标签 | 静态生成于 `site/dist/` |
