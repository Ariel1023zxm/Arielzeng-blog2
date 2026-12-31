# Static assets (canonical location)

This file documents the `public/assets/` directory convention for this project.

All local images, videos, and fonts referenced by runtime code MUST live under
`public/assets/`. Vite copies everything in `public/` verbatim into the
production bundle root, so these files survive `build` + publish.

## Layout

```
public/assets/
├── images/          # all site images (hero, logo, products, avatars, ...)
│   └── placeholder.svg
├── videos/          # local video files (optional)
└── fonts/           # self-hosted fonts (optional)
```

## Reference rule (single canonical form)

Always reference assets with a **root-absolute URL path** — leading slash, no
`public/` prefix:

```jsx
<img src="/assets/images/brand-logo.png" alt="Logo" />
```

```css
.hero { background-image: url('/assets/images/hero-banner.jpg'); }
```

## Never do

- `src="assets/images/x.png"` — relative path; breaks on nested routes and CDN sub-paths
- `src="public/assets/images/x.png"` — `public/` is not part of the served URL
- `src="../assets/x.png"` / `./assets/x.png` — same relative-path breakage
- placing images in `<project>/assets/` or `src/assets/` — not copied into `dist/`
  (unless explicitly `import`-ed, which this project convention does not use)

## Replacing an image? Rename it

Files under `public/` are served without content hashes, so CDN edges and
browsers cache them by URL. Overwriting a file with new content under the
**same name** can keep serving the stale image until caches expire.

When replacing an existing image, save it under a **new filename** (e.g.
`brand-logo-v2.png` or a short content hash suffix) and update the single
code reference. Never overwrite an existing file in place with different
content.

## Image Manifest（本版本）

本版本不使用任何运行期图片：全部版面由排版、1px 细线与纸面色差构成，没有照片、插画或图标位。

| 资源 | 用途 | 状态 |
|---|---|---|
| `public/assets/images/placeholder.svg` | 基础模板自带占位 | 未被任何页面引用（未使用的占位资源；不为了用它而新增内容） |

后续如果要加真人照或作品图，统一放在 `public/assets/images/`，代码里用 `/assets/images/...` 引用；不要引用 `cdn-assets/` 归档路径。


## Memory Galaxy textures

`public/textures/` is a dedicated runtime asset folder for the 3D Memory Galaxy.
The 2K planetary maps are fetched by `scripts/download-galaxy-textures.mjs`.
The download is attempted automatically before `npm run dev` and `npm run build`;
it can also be triggered manually with `npm run textures:download`.

Texture credits and license details are recorded in `public/textures/ATTRIBUTION.md`.
