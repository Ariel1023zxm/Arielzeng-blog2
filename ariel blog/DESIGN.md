---
version: alpha
name: 静纸 · Quiet Paper
description: 中文个人 IP 独立站的克制杂志编辑系统。暖白纸面、中文衬线标题、单一赭红强调色、细分割线代替卡片阴影；公开门面与私密内室同源两层，移动端优先。
colors:
  primary: "#96502F"
  primary-hover: "#7E4227"
  primary-active: "#6A3720"
  on-primary: "#FFFCF7"
  secondary: "#4A423B"
  tertiary: "#6E635A"
  neutral: "#FAF7F1"
  surface: "#FFFCF7"
  surface-sunken: "#F2ECE2"
  border: "#DDD3C6"
  border-soft: "#EBE3D7"
  focus: "#96502F"
  error: "#9A372A"
  error-soft: "#F6E4DF"
  night-paper: "#1B1916"
  night-surface: "#232019"
  night-surface-sunken: "#151311"
  night-ink: "#EDE6DA"
  night-ink-secondary: "#C7BCAC"
  night-ink-muted: "#A29889"
  night-border: "#3A352D"
  night-accent: "#C98A62"
  night-on-accent: "#1B1916"
  night-error: "#D98B78"
typography:
  display-xl:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 56px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: 0.01em
  display-lg:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.24
    letterSpacing: 0.01em
  headline-lg:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 30px
    fontWeight: 500
    lineHeight: 1.34
    letterSpacing: 0.01em
  headline-md:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 23px
    fontWeight: 500
    lineHeight: 1.42
    letterSpacing: 0.01em
  headline-sm:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 19px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0.01em
  deck:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.7
    letterSpacing: 0em
  body-lg:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.9
    letterSpacing: 0em
  body-md:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: 0em
  body-sm:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: 0em
  quote:
    fontFamily: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", STSong, Georgia, serif'
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.62
    letterSpacing: 0.01em
  label-meta:
    fontFamily: '"SF Mono", "JetBrains Mono", "Roboto Mono", ui-monospace, Menlo, monospace'
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.12em
    fontFeature: '"tnum"'
  label-eyebrow:
    fontFamily: '"SF Mono", "JetBrains Mono", "Roboto Mono", ui-monospace, Menlo, monospace'
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.16em
  label-nav:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: 0.02em
  caption:
    fontFamily: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif'
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
rounded:
  none: 0px
  sm: 2px
  md: 4px
  lg: 6px
  full: 9999px
spacing:
  space-1: 4px
  space-2: 8px
  space-3: 12px
  space-4: 16px
  space-5: 24px
  space-6: 32px
  space-7: 48px
  space-8: 64px
  space-9: 96px
  space-10: 128px
  page-inset-mobile: 20px
  page-inset-tablet: 32px
  page-inset-desktop: 48px
  gutter: 24px
  measure: 660px
  rail: 208px
  container: 1160px
  touch-target: 44px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-nav}"
    rounded: "{rounded.sm}"
    height: 48px
    padding: 24px
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.on-primary}"
  button-primary-active:
    backgroundColor: "{colors.primary-active}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: transparent
    textColor: "{colors.secondary}"
    typography: "{typography.label-nav}"
    rounded: "{rounded.sm}"
    height: 48px
    padding: 22px
  button-secondary-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
  button-quiet:
    backgroundColor: transparent
    textColor: "{colors.primary}"
    typography: "{typography.label-nav}"
    height: 44px
    padding: 0px
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    height: 48px
    padding: 14px
  textarea:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    height: 160px
    padding: 14px
  tag:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-eyebrow}"
    rounded: "{rounded.sm}"
    height: 24px
    padding: 8px
  nav-link:
    backgroundColor: transparent
    textColor: "{colors.secondary}"
    typography: "{typography.label-nav}"
    height: 44px
    padding: 0px
  nav-link-active:
    backgroundColor: transparent
    textColor: "{colors.primary}"
  article-row:
    backgroundColor: transparent
    textColor: "{colors.secondary}"
    padding: 24px
  access-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.md}"
    padding: 32px
  inside-shell:
    backgroundColor: "{colors.night-paper}"
    textColor: "{colors.night-ink}"
    typography: "{typography.body-md}"
  inside-row:
    backgroundColor: transparent
    textColor: "{colors.night-ink}"
    padding: 20px
---

# 静纸 · Quiet Paper

## Overview

这是一本装订得很松的个人刊物，而不是一个 SaaS 落地页。设计对象是一个中文个人 IP 独立站，采用「公开门面 + 私密内室」的双层结构：外层负责被搜索到、被分享、在三十秒内建立初步信任；内层在访客留下联系方式或凭邀请进入后，承载日常随笔、完整简历与生活记录。

- **品牌性格：** 克制、温和、有编辑的判断力。像一位做了多年内容的人自己排的版：他知道哪句话该大，哪句话该退到字距里。
- **读者：** 潜在合作方、招聘方、同领域同行、品牌方，以及被某一篇文章带进来的普通读者。他们多数从手机上的社媒跳转进入，所以第一屏必须在两秒内说清「这个人是谁、在做什么、下一步做什么」。
- **情绪目标：** 安静但不冷淡。暖白的纸、细的分割线、被拉开字距的日期，让人愿意慢下来读第二段。
- **视觉重心：** 中文衬线标题与无衬线正文的大小对比、行距对比，以及标题周围远大于常规的留白。层次由空间和尺度建立，不由颜色和阴影建立。
- **双层同源：** 私密层沿用完全相同的字体、栅格、分割线与元信息排版，只把纸换成夜色、把强调色调亮一档。它应该像同一本刊物的内页，而不是另一个产品。
- **明确的禁区：** 紫蓝渐变、霓虹发光、玻璃拟态、大圆角彩色卡片、满屏统计数字、夸张滚动动效、虚构的客户标识或粉丝数据。

首屏示例（真实可用的占位文案，不是 lorem ipsum）：站名「林知远 / LIN ZHIYUAN」，一句话定位「写字、做产品，也帮别人把想法讲清楚。」，主按钮「申请访问」，其下是第一条精选动态的标题与日期。移动端首屏只放站名、定位、主按钮和动态列表的第一行；桌面端首屏是 7/5 的不对称双栏，右栏是一张安静的「简历摘要 + 社媒入口」窄表。

## Colors

暖白纸面加上单一的低饱和赭红。整页 70–90% 的像素由纸色、墨色与细线构成，强调色只承担链接与主行动按钮，一屏最多出现两处。

- **Primary `#96502F`（赭红）：** 唯一的强调色，用于链接、主按钮、当前栏目标记、引用线。它像旧书脊上的烫色，饱和度和明度都压得很低，避免变成营销红。
- **Secondary `#4A423B`（深褐墨）：** 正文与导航文字。比纯黑温和，长时间阅读不刺眼，在纸色上对比度约 9:1。
- **Tertiary `#6E635A`（暖灰）：** 摘要、日期、说明文字、占位符。在纸色上约 5.5:1，满足小字号 4.5:1 的要求，不再往浅走。
- **Neutral `#FAF7F1`（暖白纸）：** 全站底色。任何页面都不使用纯白 `#FFFFFF` 与纯黑 `#000000`。
- **Surface `#FFFCF7` / Surface Sunken `#F2ECE2`：** 前者只用于输入框、门禁面板这类需要轻微「抬起」的表面；后者用于标签与引用的底色。两者与纸色的差异都控制在 3% 以内，属于同一种纸的不同厚度。
- **Border `#DDD3C6` / Border Soft `#EBE3D7`：** 全站结构线。1px，不用 2px，不用虚线，不用阴影代替。
- **Focus `#96502F`：** 焦点环与强调色同源，2px 实线外扩 2px，任何键盘可达元素都必须可见。
- **Error `#9A372A` / Error Soft `#F6E4DF`：** 仅用于表单校验，绝不用于装饰。
- **夜色组（`night-*`）：** 默认服务 `/inside` 与 `/inside/resume`。`night-paper #1B1916` 是带暖调的近黑，`night-ink #EDE6DA` 是纸白，`night-border #3A352D` 代替浅色细线，`night-accent #C98A62` 是提亮一档的赭红，用于内层链接与小按钮。若站点选择跟随系统的深色模式，公开层映射到同一组夜色令牌，而不是另做一套配色。

对比度以数值为准：墨色正文与纸面约 15.7:1，次级墨色约 9.2:1，暖灰元信息约 5.5:1，赭红链接约 5.6:1，主按钮上的纸白文字与赭红底约 5.6:1，夜色层正文约 14:1。所有正文与元信息均高于 4.5:1，大标题高于 3:1。强调色使用上限：每屏两处可见（一处链接或眉标，一处主按钮），超出的次级行动一律退回墨色文字加下划线。

## Typography

字体策略是「衬线说标题，无衬线说事情」。中文标题用 Noto Serif SC（或系统宋体：Songti SC / STSong / 思源宋体），正文与界面用 Noto Sans SC（或 PingFang SC / 微软雅黑）。

- **标题：** 只在 400 与 500 两个字重之间选择。大标题用 400，靠尺度而不是粗细取胜；30px 以下的小标题用 500。中文不使用斜体，也不用合成加粗——需要强调时改字号、改颜色或单独成段。
- **正文：** 18px / 1.9 行高是长文默认值；列表摘要、说明用 16px / 1.8；辅助信息 14px / 1.75。中文正文行高必须落在 1.8–1.9，低于 1.7 会显得拥挤。
- **行长：** 长文阅读栏 620–680px（令牌 `spacing.measure` 取 660px），每行 30–36 个汉字。桌面端左右各留出比栏宽更大的空白，让文字像印在页心。绝不做两端对齐，保持右侧自然参差。
- **字距：** 中文标题 0.01em，中文正文 0——不给汉字加字距。字距只用在拉丁字母与数字的元信息上：日期、期号、栏目标签用 `label-meta`（12px / 0.12em / 等宽 / tnum），全大写英文小标用 `label-eyebrow`（11px / 0.16em）。
- **标点与混排：** 中文使用全角标点；中英文之间留四分之一个汉字的空隙；英文书名、产品名保留原大小写；数字一律用等宽数字，保证列表里的日期纵向对齐。
- **段落节奏：** 段间 0.9em，不用首行缩进。引用用 24px 衬线、左侧 1px 赭红线、上下各留 32px，不加底色。

响应式字号（令牌记录桌面值，实现时按下列区间收敛）：`display-xl` 56 → 34px（clamp 34–56），`display-lg` 40 → 28px，`headline-lg` 30 → 24px，`headline-md` 23 → 20px，`deck` 19 → 17px，`body-lg` 18 → 17px。移动端不缩小行高比例，宁可让页面变长。

## Layout

移动端优先。基础间距是 4px 的倍数：组件内部用 8 / 12 / 16，区块之间用 32 / 48，章节之间用 64；桌面端章节间距可到 96–128。页面左右内边距：手机 20px，平板 32px，桌面 48px。最大内容宽 1160px，栅格 12 列、24px 间距，但真正的版面靠不对称分栏而不是均分。

- **移动端（< 768px）：** 单列。所有可点区域不小于 44×44px（令牌 `touch-target`），主按钮高 48px、通栏宽度；导航收为「站名 + 菜单按钮」，菜单点开是全屏纸面列表，每项 56px 高，不做半透明模糊层。列表项之间用 1px 细线，不套卡片。
- **平板（768–1023px）：** 8 列，内边距 32px。首页仍是单列，但简历摘要与社媒入口可以并成两栏；文章页阅读栏开始居中。
- **桌面（≥ 1024px）：** 12 列，编辑式多栏。首页左右 7/5 分栏，左栏是站名、定位与三条动态，右栏是窄的「简历摘要 / 社媒 / 申请访问」竖排信息栏，两栏之间只有一条竖细线。文章页是「208px 元信息栏 + 660px 阅读栏」的偏置结构，元信息栏放日期、阅读时长、目录，不跟随滚动吸顶。列表页用「96px 日期栏 + 弹性标题栏」，日期右对齐于自己的窄栏，形成纵向时间轴。
- **页面构成：** `/` 站名 → 定位 → 主按钮 → 3 条精选动态 → 简历摘要入口 → 社媒入口墙 → 页脚；`/writing` 时间倒序列表，标题 + 一句摘要 + 日期 + 阅读时长，行间细线；`/writing/:slug` 标题区（眉标 + 标题 + 摘要 + 日期/时长）→ 正文 → 引用 → 小标题 → 上一篇/下一篇以两条细线分列；`/about` 660px 自述 + 右侧「现在在做什么」清单；`/resume` 定义列表式经历与项目，联系方式打码为 `hi@·····.com`；`/access` 480px 窄栏、单一面板；`/inside` 夜色时间线，日期在左、短文本在右，附可选图片位；`/inside/resume` 760px 完整简历，底部一行「可下载」提示。
- **首屏高度：** 桌面首屏不必撑满视口，内容顶部起始，标题下方留白约为标题行高的两倍；移动端首屏在 620–700px 高度内完成「我是谁、做什么、下一步」。

## Elevation & Depth

没有阴影。全站的层级只由三样东西产生：纸的厚度（`neutral` → `surface` → `surface-sunken` 的极小色差）、1px 细线、以及字号与留白的对比。卡片不是容器，是排版的副产品。

- **层级 0：** 所有内容直接落在纸面上。列表、文章、简历、时间线都靠上下细线分隔。
- **层级 1：** 仅门禁面板与输入框使用 `surface` 作轻微抬起，1px `border` 描边，4px 圆角，不使用投影。
- **浮层：** 移动端菜单展开为不透明纸面整页层，可加 1px 下边线；不使用背景模糊或半透明玻璃。下拉、提示条同理。
- **焦点：** 键盘焦点用 2px `focus` 实线加 2px 外扩偏移，替代任何发光效果；焦点环是页面上唯一允许「加粗」的视觉信号。
- **私密层的深度：** 通过明度而不是阴影区分。/inside 的纸面变暗、细线降到 12% 亮的暖白，互动的「抬起」用 `night-surface` 与 `night-border` 完成，仍然零投影。

## Shapes

形状语言是「印刷品的直边」。默认圆角 2px：按钮、输入框、标签都几乎是直角，只保留一点抗锯齿的柔和。面板与图片可以到 4px，最多 6px。不做胶囊按钮、不做大圆角卡片、不做圆形头像框——唯一的圆形是状态点（8px）与时间线节点（6px）。

分割线一律 1px：段落之间、列表项之间、导航下方、页脚上方。图片直角或 2px 圆角，不加边框、不加圆角遮罩、不压在彩色块上。引用块只用左侧一条 1px 竖线，不做带底色的引语气泡。

## Components

**Buttons.** 主按钮：`primary` 底色、`on-primary` 文字、48px 高、左右 24px 内边距、2px 圆角，悬停加深到 `primary-hover`，按下到 `primary-active`，位移不超过 1px。次按钮：透明底、1px `border`、墨色文字，悬停时边框与文字转 `primary`、底色转 `surface`。文字按钮：只有下划线（1px，偏移 3px），用于「阅读全文」「查看全部」。所有按钮都有 `:focus-visible` 焦点环，禁用态降到 45% 不透明度并取消位移。一屏只允许一个主按钮，其余行动降级。

**Links.** 正文内链接用 `primary`，下划线 1px、下划线颜色为 `primary` 的 40%，悬停时下划线变实、颜色加深；访问过的链接不改色，避免页面出现第三种色相。导航链接 15px、44px 高、当前项用 `primary` 加 1px 下边线标记。

**Forms.** 标签 13px 无衬线、墨色，与输入框间距 8px；输入框 48px 高、1px `border`、`surface` 底、2px 圆角，占位符用 `tertiary`（示例：「你的邮箱，或你常用的联系方式」）。焦点时边框转 `primary` 并加 2px 焦点环；错误时边框转 `error`、底色 `error-soft`、下方 12px 说明文字，例如「这个邮箱看起来少了一个字符」。多行输入最小 160px。表单不写成功弹窗式承诺，提交后给出明确的下一步文案：「收到，我会在两天内回信。」

**门禁页 `/access`.** 480px 窄栏，一块 `surface` 面板、4px 圆角、1px 边框、32px 内边距（移动端 24px）。自上而下：眉标「PRIVATE / 内室」、一句话说明「这一层不对外开放。写下你是谁、想读什么，我会在两天内回信。」、邮箱输入、一句话介绍的多行输入、主按钮「申请访问」。下方一条细线，再一行小字与文字按钮「我有邀请码」，点开后在同一位置切换为邀请码输入，不跳页、不弹窗。整页只有这一个赭红按钮，背景就是纸面，不加插画、不加锁形图标堆叠。

**Tags 与元信息.** 标签是 24px 高的直角色块，`surface-sunken` 底、`tertiary` 字、11px 大写英文字距拉开；日期与阅读时长用 `label-meta` 等宽数字，例如「2026.11.18 · 8 分钟」。元信息永远比正文浅一档、小一档，不抢标题。

**Article row（`/writing`）.** 上边 1px 细线，24px 上下内边距。桌面端左侧 96px 日期栏、右侧标题（`headline-md` 衬线）+ 一句摘要（`body-sm`）+ 阅读时长；移动端日期移到标题上方，字号 12px。整行可点，悬停时标题转 `primary` 并在下方出现 1px 下划线；不使用卡片、不使用缩略图占位。

**Inside shell（`/inside`）.** 夜色底 `night-paper`、纸白文字 `night-ink`，字体与公开层完全一致。顶部是 15px 导航加一条 `night-border` 细线，右侧一个文字按钮「退出」。时间线：左侧 88px 日期栏（`label-meta`，色 `night-ink-muted`），右侧短文本（`body-md`），两条内容之间用 1px `night-border` 分隔；节点是 6px 圆点加一条贯穿的 1px 竖线。图片位是满栏宽、直角、无边框的图，图下 12px 说明文字。整体比公开层更暗、更松、更像内页，但不增加任何新组件种类。

**Inside resume（`/inside/resume`）.** 760px 单栏，章节标题用 `headline-lg`，经历用「年份范围 / 职位 / 一句职责」的三段式，联系方式完整显示并以等宽数字排版；底部一行 12px 提示「可下载 PDF 版本」配文字按钮，不使用浮动下载条。

**Footer.** 一条 1px 细线上方，左侧站名与版权行，右侧社媒文字链接，全部 12px；移动端折成两行、行高 44px。页脚不放订阅大横幅。

## Do's and Don'ts

- Do 让标题周围的留白大于正文段落间距，用空间而不是粗体建立层级。
- Do 每屏只用一处主按钮；链接与按钮同时出现时，把其中一个降为墨色下划线。
- Don't 给内容加投影、玻璃模糊或彩色圆角卡片——结构只靠 1px 细线和纸的色差。
- Do 保持正文 18px / 1.9 与 30–36 字行长；移动端缩小字号时同步保留行高比例。
- Don't 给中文加负字距、斜体或合成加粗；强调用字号、间距与颜色解决。
- Do 维持所有正文与元信息 ≥ 4.5:1 对比度、所有可点区域 ≥ 44×44px，并为键盘焦点保留 2px 可见焦点环。
- Don't 引入第二个强调色；赭红只用于链接、主按钮、当前状态与引用线。
- Do 用夜色令牌与同源字体处理私密层，让它像同一本刊物的内页。
- Don't 使用紫蓝渐变、霓虹发光、渐变文字、emoji 图标或滚动视差。
- Do 使用通顺的中文占位文案，例如「今年读得最慢的一本书」「关于长期主义的三个误解」。
- Don't 编造客户标识、粉丝数量、合作背书或「10 倍提升」这类数字；简历里的经历用可替换的真实句式，不用空泛形容词。
- Don't 使用纯白 `#FFFFFF`、纯黑 `#000000`，也不要在同一屏混用 2px 与 8px 两套圆角语言。
