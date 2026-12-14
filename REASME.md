# 时光鸡：三端页面截图与端口说明

## 网站访问

- 导航首页：[打开时光鸡](https://probable-halibut-r4jjvpvvpq9qhpvqr-3000.app.github.dev/)
- 管理登录：[打开内容工作室](https://probable-halibut-r4jjvpvvpq9qhpvqr-3000.app.github.dev/studio)
- 后台模块：`/studio/home-card`、`/studio/visibility`、`/studio/navigation`、`/studio/recommendations`、`/studio/friends`、`/studio/blog`、`/studio/submissions`
- 独立前台页面：`/navigation`、`/recommendations`、`/friends`、`/blog`、`/contribute`
- 前端端口：`3000`，绑定 `0.0.0.0`，Codespaces 端口可见性为 `Public`；后端 API：`3001`，仅绑定 `127.0.0.1`，由前端同源代理转发。

如果 Codespace 停止或重启，端口链接会暂时不可用。在 VS Code 运行 **“Start 时光鸡网站”** 任务，或执行 `npm run dev`。各后台模块要求管理员登录；未登录访问会跳转至 `/studio`。

首页和公开页面增加了吸顶毛玻璃导航、随滚动收缩标题、弹性导航指示线、边缘渐隐、搜索展开，以及手机端双阈值水滴插画下拉刷新；全部图形均为 SVG，尊重减少动态效果设置。

## 后台模块

每个管理模块都是独立页面，后续可在后台导航中扩展新模块。

| 路径 | 管理内容 |
|---|---|
| `/studio/home-card` | 首页名称、副标题和公告 |
| `/studio/visibility` | 首页各区域显示开关 |
| `/studio/navigation` | 导航分类及链接 |
| `/studio/recommendations` | 站长推荐工具 |
| `/studio/friends` | 友链 |
| `/studio/blog` | Markdown 博客文章 |
| `/studio/submissions` | 普通用户推荐/友链投稿审核 |

手机端管理菜单采用抽屉侧边栏；退出登录按钮统一固定在侧栏底部。导航、推荐及友链 JSON 内容通过在线 Markdown 源码与预览编辑，再由后台转换为结构化数据保存。普通用户注册后可提交及编辑自己的推荐/友链，提交或编辑后需站长审核。

## 截图视口

桌面端：1440 × 1000；平板端：820 × 1180；手机端：390 × 844。以下均为整页截图。

## 首页

<details>
<summary>桌面端（1440 × 1000）</summary>

![时光鸡首页桌面端](screenshots/home-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![时光鸡首页平板端](screenshots/home-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![时光鸡首页手机端](screenshots/home-mobile.png)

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

## 首页小卡片

<details>
<summary>桌面端（1440 × 1000）</summary>

![首页小卡片桌面端](screenshots/admin-home-card-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![首页小卡片平板端](screenshots/admin-home-card-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![首页小卡片手机端](screenshots/admin-home-card-mobile.png)

</details>

## 首页展示内容

<details>
<summary>桌面端（1440 × 1000）</summary>

![首页展示内容桌面端](screenshots/admin-visibility-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![首页展示内容平板端](screenshots/admin-visibility-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![首页展示内容手机端](screenshots/admin-visibility-mobile.png)

</details>

## 编辑导航分类

<details>
<summary>桌面端（1440 × 1000）</summary>

![编辑导航分类桌面端](screenshots/admin-navigation-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![编辑导航分类平板端](screenshots/admin-navigation-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![编辑导航分类手机端](screenshots/admin-navigation-mobile.png)

</details>

## 站长推荐

<details>
<summary>桌面端（1440 × 1000）</summary>

![站长推荐桌面端](screenshots/admin-recommendations-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![站长推荐平板端](screenshots/admin-recommendations-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![站长推荐手机端](screenshots/admin-recommendations-mobile.png)

</details>

## 友链管理

<details>
<summary>桌面端（1440 × 1000）</summary>

![友链管理桌面端](screenshots/admin-friends-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![友链管理平板端](screenshots/admin-friends-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![友链管理手机端](screenshots/admin-friends-mobile.png)

</details>

## 博客文章管理

<details>
<summary>桌面端（1440 × 1000）</summary>

![博客文章管理桌面端](screenshots/admin-blog-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![博客文章管理平板端](screenshots/admin-blog-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![博客文章管理手机端](screenshots/admin-blog-mobile.png)

</details>

## 用户投稿审核

<details>
<summary>桌面端（1440 × 1000）</summary>

![用户投稿审核桌面端](screenshots/admin-submissions-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![用户投稿审核平板端](screenshots/admin-submissions-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![用户投稿审核手机端](screenshots/admin-submissions-mobile.png)

</details>

## 手机端管理侧边栏

![手机端后台抽屉侧边栏，退出登录位于底部](screenshots/admin-sidebar-mobile.png)

## 独立导航页面

<details>
<summary>桌面端（1440 × 1000）</summary>

![导航页面桌面端](screenshots/navigation-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![导航页面平板端](screenshots/navigation-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![导航页面手机端](screenshots/navigation-mobile.png)

</details>

## 站长推荐页面

<details>
<summary>桌面端（1440 × 1000）</summary>

![站长推荐页面桌面端](screenshots/recommendations-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![站长推荐页面平板端](screenshots/recommendations-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![站长推荐页面手机端](screenshots/recommendations-mobile.png)

</details>

## 友链展示页面

<details>
<summary>桌面端（1440 × 1000）</summary>

![友链页面桌面端](screenshots/friends-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![友链页面平板端](screenshots/friends-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![友链页面手机端](screenshots/friends-mobile.png)

</details>

## 博客文章列表

<details>
<summary>桌面端（1440 × 1000）</summary>

![博客列表桌面端](screenshots/blog-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![博客列表平板端](screenshots/blog-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![博客列表手机端](screenshots/blog-mobile.png)

</details>

## 博客文章详情

<details>
<summary>桌面端（1440 × 1000）</summary>

![博客文章详情桌面端](screenshots/blog-post-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![博客文章详情平板端](screenshots/blog-post-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![博客文章详情手机端](screenshots/blog-post-mobile.png)

</details>

## 注册与投稿页面

<details>
<summary>桌面端（1440 × 1000）</summary>

![注册与投稿桌面端](screenshots/contribute-desktop.png)

</details>

<details>
<summary>平板端（820 × 1180）</summary>

![注册与投稿平板端](screenshots/contribute-tablet.png)

</details>

<details>
<summary>手机端（390 × 844）</summary>

![注册与投稿手机端](screenshots/contribute-mobile.png)

</details>
