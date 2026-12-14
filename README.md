# 时光鸡 · 个人导航

一个个人导航与博客网站，包含管理员内容工作室、公开博客、Markdown 内容编辑器，以及可注册用户的推荐/友链投稿和审核流程。

## 本地运行

需要 Node.js 22.9 或更新版本。

```sh
cp .env.example .env
```

编辑 `.env`，为 `ADMIN_PASSWORD` 设置至少 12 个字符的唯一密码，并按需修改管理员账号、登录路径和端口：

```dotenv
ADMIN_USERNAME=admin
ADMIN_PASSWORD=换成至少12位的随机密码
ADMIN_PATH=/studio
FRONTEND_PORT=3000
BACKEND_PORT=3001
NODE_ENV=development
```

生成随机密码的示例：`openssl rand -base64 24`。`.env` 已被 Git 忽略，不要把实际凭据提交到版本库。

```sh
npm run dev
```

前端首页地址为 `http://localhost:3000`，后端 API 监听 `127.0.0.1:3001`，不可从外网绕过前端代理访问。后台入口为 `.env` 中的 `ADMIN_PATH`（上例为 `/studio`）。管理员模块有独立页面：

| 路径 | 功能 |
|---|---|
| `/studio/home-card`、`/studio/visibility` | 首页文案与显示开关 |
| `/studio/navigation`、`/studio/recommendations`、`/studio/friends` | 用 Markdown 修改导航、推荐和友链 |
| `/studio/blog` | 写作、发布和管理博客文章 |
| `/studio/submissions` | 审核或删除用户投稿 |

公开页面包括 `/navigation`、`/recommendations`、`/friends`、`/blog` 和 `/contribute`。手机端后台从“打开管理侧边栏”进入，退出登录按钮固定在侧栏底部。

博客文章以 Markdown 保存：图片使用 `![说明](https://图库链接)`，视频/音频使用 `@[video](https://链接)` / `@[audio](https://链接)`，公式支持 `$...$` 和 `math` 代码围栏。媒体只粘贴外部链接，不会上传文件。渲染时转义原文，并限制媒体/链接 URL 为 HTTP 或 HTTPS。公开页还提供吸顶毛玻璃导航、随滚动收缩标题、弹性导航指示线、渐隐边缘、随文章封面变化的顶栏，以及手机端双阈值 SVG 下拉刷新；支持系统减少动态效果偏好。

普通用户在 `/contribute` 注册后可以投稿推荐或友链、查看及编辑自己的条目；不能删除他人条目。投稿和已公开条目的修改都要经过管理员审核，未审核内容不会公开。管理员和普通用户账号使用独立角色会话。

本地开发时，导航内容保存在 `data/site-content.json`，用户账号、博客文章和投稿保存在被 Git 忽略的 `data/community-content.json`；登录会话保存在服务进程内存中，服务重启后需要重新登录。此 JSON 文件方案适合单实例本地开发；公网多用户部署请使用 D1 或 PostgreSQL。

## 部署方案

完整动态功能推荐 Cloudflare Workers + D1：独立配置、Worker API 和数据库迁移位于 [`deployments/cloudflare/`](./deployments/cloudflare/)。GitHub Pages 仅适合作为静态只读镜像，不能安全运行管理员 API、账号、投稿审核或博客写作。自托管可参考 [`deployments/docker/`](./deployments/docker/)。

Workers 的安装、D1 建库、迁移、环境密钥与发布步骤见 [`deployments/cloudflare/README.md`](./deployments/cloudflare/README.md)。

## Node.js 对外部署

将项目部署到支持 Node.js 22.9+ 的应用主机，并配置环境变量 `ADMIN_USERNAME`、`ADMIN_PASSWORD`、`ADMIN_PATH`、`FRONTEND_PORT=3000`、`BACKEND_PORT=3001` 及 `NODE_ENV=production`。前端入口监听 `0.0.0.0`，后端仅监听 `127.0.0.1`；生产环境下管理员 Cookie 会启用 `Secure`。请通过 HTTPS 对外服务，并为整个 `data/` 目录配置持久化磁盘和备份。若平台容器文件系统不持久，重新部署可能会丢失后台保存的内容、用户和文章。

项目本身不会自动创建云主机、域名或 DNS 配置；发布到公网还需要你选择部署平台并绑定域名。

## 检查

```sh
npm test
```
