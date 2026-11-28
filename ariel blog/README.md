# Aiel 个人 IP 站 · 项目说明

一个可以自己写、自己排版、只有站长能编辑的个人网站。前台公开可访问，后台需要登录。

- 线上地址：<https://arielzeng.site.accio.ai>
- 后台地址：<https://arielzeng.site.accio.ai/admin>（未登录会跳到 `/access`）
- 建站日期：2026-11-26
- 技术栈：React 18 + Vite + React Router 6 + Supabase 兼容后端（PolarDB Supabase）

## 现在有什么

**前台**

| 路径 | 内容 |
|---|---|
| `/` | 首屏（站名 / 一句话定位 / 说明）+ 精选轮播 + 全部板块 |
| `/about` | 关于长页，读取类型标签为 `about` 的板块 |
| `/archive` | 全部文章，按年份分组、时间倒序 |
| `/post/:key` | 单篇文章，支持 `slug` 或 `id` 两种地址，带复制链接和上下篇 |
| `/access` | 站长登录（无注册入口） |
| `/admin` | 后台：板块 / 内容 / 资料 |

**板块模板（5 种，可随时切换）**

`list` 列表 · `cards` 卡片 · `timeline` 时间线 · `prose` 长文 · `gallery` 作品墙

**内容能力**

- 封面图（上传或外链）
- 正文插图（独占一行的 `![alt](url)` 会渲染成图）
- 文章版式：标准 / 大图首屏
- 精选：勾选后进入首页顶部轮播
- 可见性：公开 / 隐藏（隐藏的不会出现在前台，也不下发到浏览器）

## 本地怎么跑

```powershell
# 装依赖
npm install

# 生成 meta（从数据库读站名与签名，写入 index.html）
node scripts/bake-meta.mjs

# 本地预览（Vite dev server）
npm run dev

# 生产构建
npm run build
```

发布需要通过 Accio Site Builder 插件的发布能力（站点 ID：`3q46rfh0zqxv30qt`），或把 `dist/` 部署到任意静态托管。

## 目录

```
index.template.html      # 带占位符的 HTML 模板（改这里，不要直接改 index.html）
scripts/bake-meta.mjs     # 发布前把站名/签名写进 meta
src/
  App.jsx                 # 路由表
  main.jsx                # 入口，挂着 AuthProvider + SiteProvider
  styles.css              # 全站样式与设计令牌（唯一 CSS 文件）
  lib/
    supabase.js           # 客户端
    data.js               # 所有数据库读写
    storage.js            # 图片上传
  context/
    AuthContext.jsx       # 登录态
    SiteContext.jsx       # 前台内容 + 示例兜底
  components/
    header/ footer/ layout/
    sections/SectionBlock.jsx   # 5 种板块模板
    home/FeaturedCarousel.jsx   # 精选轮播
    common/BodyBlocks.jsx       # 正文渲染（支持插图）
    admin/SectionsPanel.jsx     # 板块增删排序
    admin/EntriesPanel.jsx      # 内容 CRUD
    admin/ProfilePanel.jsx      # 资料 + 社交入口 + 改密码
  pages/                  # 7 个页面
supabase/migrations/      # 建表与权限的 SQL 记录
DESIGN.md                 # 视觉规范（色板、字号、间距）
ASSETS.md                 # 图片清单
HANDOVER.md               # 建站过程与决策记录（重要）
DATABASE.md               # 表结构与权限模型
ROADMAP.md                # 后续优化建议
AI-CONTEXT.md             # 给其他 AI 的对接上下文
```

## 三条必须知道的约束

1. **注册接口关不掉。** 平台没有关闭注册的开关，只能在界面上隐藏入口。站长身份锁在 `profile.owner_id` 上，别人注册了也改不了你的内容。
2. **匿名访客不能写数据库。** 实测返回 `401 Storage requires an authenticated site user`，所以站内自建浏览量统计做不了，只能用第三方统计。
3. **纯前端渲染，SEO 弱。** 爬虫拿到的是空壳 HTML，只有 `index.html` 里烘焙的标题描述是静态可读的。

## 模块类型（11 种）

`list` 列表 · `cards` 卡片 · `timeline` 时间线 · `prose` 长文 · `gallery` 相册集 · `videos` 视频集 · `quotes` 金句 · `faq` 折叠问答 · `steps` 步骤 · `links` 外链墙 · `masonry` 便签墙

详见 `STATUS.md`。风险见 `RISKS.md`，优化路线见 `ROADMAP.md`。

## 留言

`/guestbook` 走 FormSubmit 表单转邮件，需要站长在邮箱里点一次激活链接。配置在 `src/lib/guestbook.js`。
