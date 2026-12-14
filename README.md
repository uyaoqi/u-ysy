# 时光鸡 · 个人导航

一个无需第三方运行时依赖的个人导航网站，包含公开首页、可配置的管理员入口，以及可修改并持久化的导航分类、站长推荐、友链和首页展示开关。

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
PORT=3000
NODE_ENV=development
```

生成随机密码的示例：`openssl rand -base64 24`。`.env` 已被 Git 忽略，不要把实际凭据提交到版本库。

```sh
npm run dev
```

首页地址为 `http://localhost:3000`，后台入口为 `.env` 中的 `ADMIN_PATH`（上例为 `/studio`）。后台登录后，每个内容模块均有独立页面：`home-card`、`visibility`、`navigation`、`recommendations`、`friends`。各模块修改的数据保存在 `data/site-content.json`。

## 对外部署

将项目部署到支持 Node.js 22.9+ 的应用主机，并配置环境变量 `ADMIN_USERNAME`、`ADMIN_PASSWORD`、`ADMIN_PATH`、`PORT` 及 `NODE_ENV=production`。应用监听 `0.0.0.0`；生产环境下管理员 Cookie 会启用 `Secure`。请通过 HTTPS 对外服务，并为 `data/site-content.json` 所在目录配置持久化磁盘和备份。若平台容器文件系统不持久，重新部署可能会丢失后台保存的内容。

项目本身不会自动创建云主机、域名或 DNS 配置；发布到公网还需要你选择部署平台并绑定域名。

## 检查

```sh
npm test
```
