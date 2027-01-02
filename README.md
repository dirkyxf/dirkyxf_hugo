# dirkyxf's blog

个人中文博客，线上地址：<https://blog.dirkyxf.de/>。

基于 [Hugo](https://gohugo.io/) 与 [Hugo Theme Stack](https://github.com/CaiJimmy/hugo-theme-stack)（v4.0.3，源码在本地 `theme/` 目录），部署在 Cloudflare Pages。仓库同时包含：

- 每日 GitHub 精选项目文章生成器（Python + GitHub Actions）；
- Cloudflare Pages Functions 实现的后台编辑器 `/admin`（Vditor + GitHub API + 自建图床）；
- Pages CMS 配置（`.pages.yml`）。

## 内容

站点目前以**每日 GitHub 精选项目**为主，同时记录 AI / LLM 推理、本地部署、VPS 与网络实践以及建站笔记：

- **GitHub 每日精选**：`content/post/YYYY/MM/best-github-repos-YYYY-MM-DD/index.md`，整理 Reddit `r/BestGitHubRepos` 每日热门项目或 GitHub Trending 榜单，中文卡片形式，标签主要为 `GitHub`、`开源项目`。
- **AI / LLM**：LLM 推理经济学、MoE 推理、本地模型部署（llama.cpp、Windows ML、PyTorch、Triton、Strata 等）。
- **VPS / 网络**：甲骨文云主机初始化、Tailscale SSH check 模式等。
- **建站记录**：博客搭建、域名配置、个人 Agent 等。

所有文章都是 Hugo page bundle，URL 规则为 `/p/:slug/`（见 `config/_default/permalinks.toml`）。分类法只保留了 `tag`（见 `config/_default/config.toml`），`categories` 仅作为 front matter 字段保留。

## 目录结构

```text
config/_default/            Hugo 配置（站点、参数、菜单、标记、永久链接等）
content/post/               文章，按 年/月/文章 slug/index.md 组织
content/page/               归档、搜索等页面
theme/                      Stack 主题源码（go.mod 中 replace 到 ./theme）
layouts/                    自定义模板覆盖（如主页/归档排序）
assets/scss/custom.scss     自定义样式（侧栏、归档折叠、标签配色等）
static/vditor/              自托管的 Vditor 静态资源
functions/                  Cloudflare Pages Functions（/admin 与 /api/*）
functions-lib/              后台共用的鉴权、GitHub、HTTP、HTML 模块
daily_reddit_github_cards.py  每日 GitHub 精选文章生成器
test_daily_reddit_github_cards.py  生成器单元测试
.github/workflows/          GitHub Actions（手动触发的每日文章发布）
.pages.yml                  Pages CMS 内容模型
.dev.vars.example           本地开发环境变量模板
```

## 本地开发

需要安装 Hugo extended（主题通过 Hugo Modules 加载，Go 模块配置见 `go.mod`）。

```bash
hugo server -D          # 本地预览（包含草稿）
hugo --minify           # 生成 public/
python3 -m unittest -v  # 运行现有 Python 测试
```

## 写文章约定

新建文章建议使用 page bundle 结构：

```text
content/post/2027/01/my-post-slug/index.md
```

front matter 示例：

```yaml
---
title: "文章标题"
date: "2027-01-02T11:00:00+08:00"
slug: "my-post-slug"
description: "列表页与 SEO 摘要"
categories:
  - GitHub
tags:
  - 开源项目
  - GitHub
draft: false
---
```

- `draft: true` 的文章不会进入生产构建。
- 正文图片使用图床绝对 URL，例如 `![alt](https://img.dirkyxf.de/file/ImageBed/blog/xxx.png)`，不要把图片转成 base64 写进 Markdown。
- 图床为自建的 [CloudFlare-ImgBed](https://github.com/MarSeventh/CloudFlare-ImgBed)，地址 `https://img.dirkyxf.de/`，博客图片目录为 `ImageBed/blog`。

## 每日文章生成器

`daily_reddit_github_cards.py` 抓取 Reddit `r/BestGitHubRepos` 当日 RSS，调用 SenseNova API 生成中文项目简介，写入 `content/post/<年>/<月>/best-github-repos-<日期>/index.md`。脚本按日期幂等，同一天重复运行会跳过。

```bash
SENSENOVA_API_KEY=... python3 daily_reddit_github_cards.py --date 2027-01-01
# 可选：--output-root content/post
```

对应 GitHub Actions workflow 为 `.github/workflows/daily-reddit-github-cards.yml`，目前通过 `workflow_dispatch` 手动触发，需要仓库 Secret `SENSENOVA_API_KEY`；生成后会直接提交并推送到 `master`。

## 内容管理与后台

仓库支持两种内容编辑方式：

1. **Pages CMS**：根目录 `.pages.yml` 已配置 `content/post` 文章集合与 front matter 字段，可直接通过 Pages CMS 编辑并提交到仓库；其图片默认上传到仓库内 `static/uploads/`。
2. **自建 `/admin` 后台**：由 Cloudflare Pages Functions 提供，使用 Vditor 编辑 Markdown，图片走外链图床，不写入仓库。

### 后台编辑器（`/admin`）

站点部署在 Cloudflare Pages 时，仓库根目录的 `functions/` 会自动作为 Pages Functions 部署。访问 `https://blog.dirkyxf.de/admin` 可以：

- 使用 Vditor 编辑 Markdown，图片通过同源 `/api/upload` 代理上传到图床（CloudFlare-ImgBed），正文里插入的是图床绝对 URL，不会把图片写进仓库或 base64；
- 按现有约定读写 `content/post/YYYY/MM/<slug>/index.md`（page bundle + YAML front matter）；
- 保存时由服务端代理调用 GitHub Contents API 提交到 `master`，自动触发 Cloudflare Pages 重新构建；
- 草稿可勾选 `draft: true`（不会出现在生产构建中）；新建文章直接提交到 `master`。

登录方式：打开 `/admin` 输入 `ADMIN_TOKEN`，登录状态保存在 HttpOnly Cookie 中，有效期 30 天。也可以收藏书签链接 `https://blog.dirkyxf.de/admin#token=<ADMIN_TOKEN>`，页面会在浏览器端读取 `#token=` 自动登录并清除地址栏中的 hash（使用 hash 而不是 query，令牌不会出现在服务器访问日志里）。带 token 的链接不要发到公开场合。

#### 需要的环境变量（Cloudflare Pages → Settings → Environment variables）

建议在 Production（如需预览环境可同时配置 Preview）中添加，敏感项使用 Secret：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `ADMIN_TOKEN` | 是 | 后台登录令牌，至少 32 字节随机值，例如 `openssl rand -base64 32` 生成。 |
| `SESSION_SECRET` | 否 | 会话 Cookie 的 HMAC 签名密钥；不填时从 `ADMIN_TOKEN` 派生。修改 `ADMIN_TOKEN` 后若想立即让旧会话失效，也请一并轮换它。 |
| `GITHUB_TOKEN` | 是 | GitHub fine-grained PAT，仅授权 `dirkyxf/dirkyxf_hugo` 仓库的 `Contents: Read and write`。 |
| `GITHUB_REPO` | 否 | 默认 `dirkyxf/dirkyxf_hugo`。 |
| `GITHUB_BRANCH` | 否 | 默认 `master`。 |
| `IMAGE_BED_UPLOAD_URL` | 否 | 图床上传地址，默认 `https://img.dirkyxf.de/upload`。 |
| `IMAGE_BED_TOKEN` | 推荐 | 在 CloudFlare-ImgBed 管理端创建的 API Token（需要 `upload` 权限），由服务端以 `Authorization: Bearer` 发送。 |
| `IMAGE_BED_AUTH_CODE` | 否 | 如果图床使用的是访问码而非 API Token，可通过此变量以 `authCode` 请求头发送。 |
| `IMAGE_BED_FOLDER` | 否 | 图床上传目录，默认 `ImageBed/blog`，与现有文章里的图片路径一致。 |
| `IMAGE_BED_CHANNEL` | 否 | 指定图床上传渠道（如 `s3`、`cfr2`），不填使用图床默认/自动渠道。 |

`ADMIN_TOKEN` 用于登录并在 `/admin` 写入 HttpOnly 会话 Cookie；`/api/*` 也支持 `Authorization: Bearer <ADMIN_TOKEN>`，方便脚本调用。GitHub PAT 和图床凭证只存在于服务端环境变量，不会下发到浏览器。

#### 本地调试后台

复制 `.dev.vars.example` 为 `.dev.vars` 并填入测试值（`.dev.vars` 已被 git 忽略），构建后运行：

```bash
hugo --minify
npx wrangler pages dev public --compatibility-date=2026-01-25
```

然后访问 `http://localhost:8788/admin`。注意本地会话 Cookie 在 `localhost` 下会自动去掉 `Secure` 标记。

#### 说明

- Vditor 静态资源自托管在 `static/vditor/`，不依赖外部 CDN。
- 保存已有文章时会携带上次读取的 `sha`；如果文件在别处被改动（例如 Pages CMS 或每日自动发布 workflow 更新了同一文件），保存会返回冲突提示，刷新后重试即可。
- 封面图 `image` 字段可填图床 URL；主题会在构建时通过 `resources.GetRemote` 抓取远程图片，图床不可用可能影响构建。
- 为控制仓库体积，`static/vditor/` 只保留了常用功能、代码高亮和 KaTeX；如需要 Mermaid、MathJax、ECharts 等可选渲染器，可从 `vditor` npm 包的 `dist/js/` 中补回对应目录。

## 部署

- 站点通过 Cloudflare Pages 的 Git 集成部署：构建命令 `hugo --minify`（或 `hugo`），输出目录 `public`，`master` 分支的提交会自动触发重新构建。
- `functions/` 与 `functions-lib/` 随仓库一起被识别并打包为 Pages Functions，路由为 `/admin` 与 `/api/*`。
- 图床 `img.dirkyxf.de` 独立部署，不在本仓库中。

## 自定义主题

- `theme/` 是 Stack v4.0.3 的本地副本，通过根目录 `go.mod` 的 `replace` 指向 `./theme`，可直接修改主题模板。
- `layouts/_partials/helper/pages-sort.html` 控制主页与归档页文章排序。
- `assets/scss/custom.scss` 集中了站点样式定制：侧栏居中与滚动、主页/文章页列宽统一、归档页年份/月份折叠、标签云与文章标签配色、暗色模式焦点样式等。
- 其他配置见 `config/_default/`（站点标题、`baseurl`、菜单、社交链接、评论、标记渲染、数学公式支持等）。

## 许可

代码基于 MIT License（见 `LICENSE`），主题部分版权归 Hugo Theme Stack 作者所有。
