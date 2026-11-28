# 数据库结构与权限模型

PolarDB Supabase 兼容后端，站点级隔离。

- Gateway：`https://site-builder.alibaba.com/supabase/v1/sites/3q46rfh0zqxv30qt`
- 存储桶：`bucket_3q46rfh0zqxv30qt`（公开读，写入需登录）
- 密钥：anon key 是公开密钥，已随前端产物发布；不要在这里记录 service key

## 正在使用的表

### `profile`（单行，id = 1）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | int PK | 固定为 1 |
| owner_id | uuid | **站长身份锚点**，登录守卫依赖它 |
| name | text | 站名 / 显示名 |
| latin | text | 英文小字 |
| tagline | text | 首屏大标题（一句话定位） |
| deck | text | 首屏说明段落 |
| location | text | 所在地，显示为首屏小字 |
| updated_at | timestamptz | |

### `page_blocks`（板块）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| owner_id | uuid | 写权限依据 |
| kind | text | 类型标签，显示为板块上方小字；`about` 有特殊含义（驱动 `/about`） |
| title / subtitle | text | 标题 / 副标题 |
| template | text | `list` / `cards` / `timeline` / `prose` / `gallery` |
| position | int | 排序 |
| visible | boolean | 前台是否显示 |
| is_private | boolean | 目前未在 UI 开放 |

### `page_entries`（公开内容）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| owner_id | uuid | 写权限依据 |
| section_id | uuid | 关联 `page_blocks.id`（无外键约束） |
| title / body / excerpt / tag / date_label | text | 正文用空行分段，独占一行的 `![alt](url)` 渲染为图 |
| visibility | text | `public` |
| position | int | 排序 |
| slug | text | 自定义地址别名，空则用 id |
| cover_url | text | 封面图地址 |
| layout | text | `standard` / `wide` |
| featured | boolean | 是否进首页精选轮播 |

### `private_entries`（隐藏内容）

结构同上（无 `slug` / `cover_url` / `layout` / `featured`）。`visibility` 存 `hidden`。
**匿名请求此表返回 401，站长也只能读到自己的行。**

### `socials`（社交入口）

`id` / `owner_id` / `platform` / `note` / `url` / `position`

### `site_admins`

`user_id` PK / `created_at`。仅作记录，**不参与任何权限判断**（策略不支持跨表子查询）。

### `page_views`

`id` / `path` / `session_key` / `created_at`。**建好但用不上**：匿名写入被网关拒绝。

## 权限策略

| 表 | select | insert / update / delete |
|---|---|---|
| profile | 所有人 | authenticated，`owner_id = auth.uid()` |
| page_blocks | 所有人 | authenticated，`owner_id = auth.uid()` |
| page_entries | 所有人 | authenticated，`owner_id = auth.uid()` |
| socials | 所有人 | authenticated，`owner_id = auth.uid()` |
| private_entries | **仅 authenticated 且 `owner_id = auth.uid()`** | 同上 |
| page_views | authenticated | 匿名被网关拦截 |
| site_admins | authenticated | insert 需 `user_id = auth.uid()` |

所有表都启用了 RLS。anon 只有 `select` 授权，没有任何写权限。

## 迁移文件

`supabase/migrations/` 下的文件是**按最终状态回写**的记录，便于重建。远程实际是分批小迁移建立的，历史名称为 `init_content_model`、`s1_*` ~ `s12_*`、`r1_*` ~ `r6_*`、`m1_*` ~ `m3_*`、`n1_*` ~ `n17_*`，其中多次因沙箱限制被拒后改写。

| 文件 | 内容 |
|---|---|
| 0001 | 最早的 content model（未按此执行，保留作参考） |
| 0002 | 种子内容（未走 SQL，实际由后台「生成默认板块」写入） |
| 0003 | 公开/隐藏分表 + 读取策略 |
| 0004 | blocks / block_entries（历史，未使用） |
| 0005 | content_blocks / content_entries（历史，未使用） |
| 0006 | **page_blocks / page_entries（当前使用）** |
| 0007 | cover_url / layout / featured |
| 0008 | page_views（未使用） |

## 废弃表（无法删除）

`sections`、`entries`、`blocks`、`block_entries`、`content_blocks`、`content_entries`

都是过程中试建的空表，前端不引用。平台不允许 `drop table`，只能留着。

## 重建顺序

1. 建表（0006 顺序：page_blocks → page_entries）
2. 开 RLS、建策略、授权
3. 建 private_entries（0003 里的对应段落）
4. 加列（0007）
5. 首次登录后由前端写入 profile 与默认板块（`seedDefaults`）

## 2026-11-27 追加：图片与留言的现实

### 平台文件存储不可用（实测）
- 桶存在、`get_storage_config` 也声明 `public_url/download: true`
- 但读任何对象都返回 `502 {"message":"The site storage service is temporarily unavailable."}`
- 不存在的路径也是 502，而 bucket 名写错返回 404 —— 说明是存储后端故障，不是权限问题
- 结论：**上传到平台图床的图会打不开**，图片不能走 Storage

### 替代方案：`site_media` 表 + `media://` 引用
| 字段 | 类型 | 说明 |
|---|---|---|
| id | uuid PK | |
| owner_id | uuid | 写权限依据 |
| data | text | JPEG data URL（浏览器端已压到 200KB 内） |
| created_at | timestamptz | |

- 内容里只存 `media://<id>`，正文不会拖上几 MB 的 base64
- 前端 `MediaImage` 按需解析，解析结果进内存缓存
- 策略：select → anon + authenticated（`using (true)`）；写 → authenticated 且 `owner_id = auth.uid()`
- 注意：anon 的读策略必须写成 `for select to anon using (true)`，漏掉 `to anon` 会被沙箱判 `unsafe_access_model`

### 新增字段
- `page_entries.media_url` / `private_entries.media_url`：视频链接，只存原始分享地址，前端再解析

### 匿名写入依然是死路（再次实测）
在 `guest_inbox`（专用探针表，anon 有 insert 策略 + 授权）上做匿名 POST：

```
401 {"message":"Storage requires an authenticated site user."}
```

网关在到达 RLS 之前就拦了。**任何"访客提交"功能（留言、点赞、评论、订阅）在当前平台都不可能实现**，与表结构无关。

`guest_inbox` 是探针表，前端不引用，且平台不允许 drop，留着即可。
