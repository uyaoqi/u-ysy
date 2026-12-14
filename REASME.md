# 拾光导航：端口访问与三端页面截图

## 网站访问

- 导航首页：[打开拾光导航](https://probable-halibut-r4jjvpvvpq9qhpvqr-3000.app.github.dev/)
- 管理登录：[打开管理后台](https://probable-halibut-r4jjvpvvpq9qhpvqr-3000.app.github.dev/studio)
- 服务端口：`3000`，已绑定 `0.0.0.0` 并设置为 Codespaces 公开端口。

**端口无法访问的原因：**之前网站进程没有启动，因此 `localhost:3000` 没有服务监听。现在已通过 VS Code 后台任务启动，健康检查和公网转发地址均返回成功。

如果 Codespace 停止或重启，端口链接会暂时不可用。在 VS Code 运行 **“Start 拾光导航网站”** 任务，或执行 `npm run dev`；然后在 **Ports（端口）** 面板确认 `3000` 已转发且可见性为 `Public`。Codespaces 公网链接是临时地址；需要长期稳定网址时，需部署到正式主机并绑定域名。

## 截图视口

| 端 | 视口 |
|---|---:|
| 桌面 | 1440 × 1000 |
| 平板 | 820 × 1180 |
| 手机 | 390 × 844 |

截图均为整页截图。每个页面可展开对应设备查看。

## 首页

<details>
<summary>桌面端（1440 × 1000）</summary>

![首页桌面端](screenshots/home-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![首页平板端](screenshots/home-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![首页手机端](screenshots/home-mobile.png)

</details>

## 管理员登录

<details>
<summary>桌面端（1440 × 1000）</summary>

![管理员登录桌面端](screenshots/admin-login-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![管理员登录平板端](screenshots/admin-login-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![管理员登录手机端](screenshots/admin-login-mobile.png)

</details>

## 后台内容管理

包含首页文案、区域显示开关、导航分类、站长推荐和友链编辑。

<details>
<summary>桌面端（1440 × 1000）</summary>

![后台编辑桌面端](screenshots/admin-editor-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![后台编辑平板端](screenshots/admin-editor-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![后台编辑手机端](screenshots/admin-editor-mobile.png)

</details>
