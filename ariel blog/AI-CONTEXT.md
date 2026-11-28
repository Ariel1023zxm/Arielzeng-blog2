# AI 对接上下文（先读这一份）

给任何接手这个项目的 AI。读完后你应该能在不改坏的前提下继续开发。

## 0. 一小时速览

- 类型：单站长、可后台编辑、内容存数据库的个人博客站
- 栈：React 18 + Vite + React Router 6 + @supabase/supabase-js + lucide-react
- 无 TypeScript、无测试、无状态管理库（Context 足够）
- 线上：<https://arielzeng.site.accio.ai>
- 站点 ID：`3q46rfh0zqxv30qt`（发布时用）
- 语言：全站简体中文

**阅读顺序**：本文件 → `HANDOVER.md`（踩过的坑，必读）→ `DATABASE.md`（表与权限）→ `README.md`（结构）→ `DESIGN.md`（视觉）

## 1. 三条硬约束（违反会导致白干）

1. **数据库策略只能创建，不能修改或删除**。建错只能新建表重来。任何 `drop policy` / `alter policy` / `create view` / `create function` 都会被沙箱拒绝。
2. **匿名访客不能写数据库**。返回 `401 Storage requires an authenticated site user`。不要设计任何依赖"访客写库"的功能（浏览量、点赞、留言、订阅表单）。
3. **纯客户端渲染**。爬虫只看到空 HTML。任何"SEO 优化"必须先解决渲染方式，改 meta 标签没用（站级 meta 已由 `bake-meta.mjs` 烘焙）。

## 2. 领域词汇

| 词 | 含义 |
|---|---|
| 板块 / block | 首页上的一个区块，对应 `page_blocks` 一行 |
| 条目 / entry | 板块里的一条内容，对应 `page_entries` |
| 类型标签 / kind | 板块上方那行小字，纯展示；`about` 例外，驱动 `/about` 页 |
| 模板 / template | 板块的呈现方式：list / cards / timeline / prose / gallery |
| 可见性 | `public`（进 `page_entries`）或 `hidden`（进 `private_entries`） |
| 精选 / featured | 勾选后进首页顶部轮播 |
| 站长 | 唯一编辑者，身份由 `profile.owner_id` 判定 |

## 3. 改东西的入口在哪

| 想改 | 改这里 |
|---|---|
| 站名、签名、首屏文案 | 后台「资料」→ 改完要重新 bake + build + publish |
| 静态 meta 文案模板 | `index.template.html`（**不要直接改 `index.html`，它是生成物**） |
| 新增一种板块模板 | `SectionBlock.jsx` 里加渲染函数 → 注册进 `templates` → 在 `templateOptions` 加一项 |
| 新增一个页面 | `pages/` 建文件 → `App.jsx` 加 Route → 需要的话在 `Header.jsx` 的 `links` 加导航 |
| 数据读写 | 全部集中在 `lib/data.js`，不要在组件里直接写 `supabase.from(...)` |
| 图片上传 | `lib/storage.js`，桶名写死为 `bucket_3q46rfh0zqxv30qt` |
| 样式 | `src/styles.css` 单文件，令牌在顶部的 `:root` |

## 4. 关键实现细节（容易踩）

- **路由**：`/`、`/about`、`/archive`、`/post/:key`、`/access`、`/admin`。`/post/:key` 先按 `slug` 查，再按 `id` 兜底。
- **登录守卫**：`RequireAuth` 只判断"有没有登录"；"是不是站长"在 `AdminPage` 里判断 `profile.owner_id !== user.id` 则自动登出。
- **可见性切换**：`updateEntry` 会**先写入目标表再删原行**（跨表搬运）。这条路径没有单测，改动时要手工验一次。
- **示例兜底**：数据库为空时 `SiteContext` 会渲染内置 demo 内容并显示提示条。别把它误认为真实数据。
- **正文渲染**：`BodyBlocks` 按空行分段；独占一行的 `![alt](url)` 渲染成 `<img>`。没有富文本编辑器，也不要引入。
- **meta**：`usePageMeta` 运行时改 title / description / og，对浏览器有效；对爬虫无效，只有 `index.html` 生效。

## 5. 发布流程

```powershell
node scripts/bake-meta.mjs          # 从数据库读站名/签名写进 index.html
npm run build                        # 产物在 dist/
# 再用 Accio Site Builder 的发布能力上传（站点 ID 3q46rfh0zqxv30qt）
```

发布后至少验三条：首页非空、`/post/*` 冷启动不 404、`/admin` 未登录会跳 `/access`。

## 6. 不要做的事

- 不要为了让"访客计数/评论/点赞"能跑而放宽 RLS —— 网关会先拦掉，白费力气
- 不要试图 `drop` 废弃表 —— 平台不允许
- 不要在组件里直接 `createClient` —— 统一用 `lib/supabase.js`
- 不要把 service role key 或任何私钥写进前端或本文档
- 不要提交 `.env`（anon key 虽公开，但保持习惯）

## 7. 判断"能不能做"的快速法则

| 需求 | 判断 |
|---|---|
| 站长在后台操作 | 大概率能 |
| 访客要写入任何数据 | 不能 |
| 需要定时任务 / 发邮件 / 第三方密钥 | 不能（无服务端） |
| 需要被搜索引擎收录正文 | 不能（除非换 SSG） |
| 需要给特定的人开权限 | 不能（无角色系统） |

## 8. 交接自检清单

- [ ] `npm install` 成功
- [ ] `node scripts/bake-meta.mjs` 能读到资料（否则检查 `.env`）
- [ ] `npm run build` 无报错
- [ ] 本地能看到首页板块
- [ ] 知道改完内容要重新发布

## 9. 2026-11-27 变更（图片 / 相册 / 视频）

- **图片**：不要再走 `supabase.storage`。平台存储读任何对象都 502。用 `lib/image.js` 的 `prepareImage(file, userId, prefix)`，它会压缩→试传→失败则写 `site_media` 表，返回 `media://<id>`。渲染统一用 `components/common/MediaImage.jsx`，不要直接写 `<img src={entry.cover_url}>`。
- **新模板**：`gallery` 现在渲染为「相册集」（一条内容 = 一个相册，正文里的图片就是照片，标签 = 分组）；`videos` 是「视频集」（读 `media_url`，支持 B站 / YouTube / 腾讯 / 优酷 / mp4 直链，按标签分组）。
- **新路由**：`/album/:key` → `pages/AlbumPage.jsx`（瀑布流 + 点击放大）。相册卡片从首页链到这里，不是 `/post`。
- **新表**：`site_media`（见 DATABASE.md）。
- **留言板做不了**：匿名写被网关拦死（401），已在 `guest_inbox` 探针表上复验。不要接这个需求，除非先换托管。

## 10. 2026-11-27 第二次变更（模板扩充 + 留言）

- **模板 11 种**：`list` / `cards` / `timeline` / `prose` / `gallery`（相册集）/ `videos`（视频集）/ `quotes`（金句）/ `faq`（折叠问答）/ `steps`（步骤）/ `links`（外链墙）/ `masonry`（便签墙）。全部在 `SectionBlock.jsx`，新增只需写一个函数 + 注册进 `templates` + 在 `templateOptions` 加一行。
- **`links` 模板不新增字段**：外链地址复用 `media_url`（该字段同时承担视频地址和外链地址）。改字段语义时记得同步改后台标签文案。
- **新路由**：`/guestbook` → `pages/GuestbookPage.jsx`。留言经 `lib/guestbook.js` 发到 FormSubmit，投递到站长邮箱，不是站内数据库。
- **FormSubmit 的坑**：失败也返回 HTTP 200，必须判断 body 里的 `success` 字段（`"true"` 字符串或布尔 true）。已处理，勿改回只看状态码。
- **本地验模板的方法**：临时加一个 `/dev-templates` 路由渲染 `SectionBlock` 假数据 → `npm run dev -- --port 5188` → 验完删掉页面和路由。不要直接改线上数据去测。

## 11. FormSubmit 别名（实测结论）

- **别名不能自定义。** 把 `Arielzeng` 当别名提交，服务端返回
  `Email address Arielzeng is not formatted correctly.` —— 那一段可以是「完整邮箱」或「FormSubmit 生成的随机串」，不能是自起的名字。
- 随机串由 FormSubmit 在激活后分配，不一定单独发信；如果没收到，就不要等它。
- `src/lib/guestbook.js` 里 `ALIAS` 常量留空时用邮箱；拿到随机串后填进去即可切换，无需改别处。
- 邮箱已拆成 `MAILBOX` + `DOMAIN` 两段拼接，**只是让源码里搜不到完整地址，不是加密**。线上构建产物已复核：完整邮箱命中 0。
- `_subject` / `_template` 在 AJAX 模式下**是生效的**（2026-11-27 收到邮件实证：主题 `【个人站留言】建站测试`，正文为 Name/Value 表格）。
  ⚠️ 曾一度误判为「被忽略」，原因是当时那条测试 payload 只带了 `留言`、没带这两个字段，于是退回默认的
  `New submission from <页面地址>` 与纯文本正文。**改这几个字段时要做一次真实提交验证，不要只看服务端返回。**
- 激活前提交的内容会被 FormSubmit 暂存、激活后补投（实测：激活前那次返回 `success:false`，激活后仍收到完整邮件）。


