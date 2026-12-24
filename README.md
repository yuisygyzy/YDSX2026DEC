# 炎冬岁叙 · FREETALK & REPO

一个只保留两个功能的冬日单页 Demo：

1. **作者心语（Freetalk）**：作者 ID + freetalk，不再显示头像；内容优先读取 `txt/freetalkMaterials.txt`。
2. **匿名留言墙**：深蓝色毛毡板上贴白色到浅蓝色的便利贴，显示留言与读者 ID；点击「我也要留言」即可写留言上墙，同时通过 PostMail 自动发送到作者邮箱。

页面以 `img/IMG_4853.jpeg`（封面）和 `img/IMG_4852.jpg`（雪夜插画）作为首屏视觉，整体为白色 + 淡蓝色，并用 CSS 关键帧做出持续飘雪的效果。没有画廊、试阅下载等其他功能。

## 如何打开

直接双击 `index.html` 就能浏览和留言；但 `file://` 模式下不会读取 txt，会使用 `js/config.js` 里的备用 freetalk，PostMail 发送也建议通过服务器访问。

推荐双击 **`start-server.bat`**：

```
http://127.0.0.1:8080/
```

也可以在当前文件夹手动运行：

```powershell
python -m http.server 8080 --bind 127.0.0.1
```

## 页面内容

### 0. 首屏

- 左侧是「炎冬岁叙」标题、短句和两个跳转按钮（FREETALK / REPO）。
- 右侧是两张拍立得风格的照片：`img/IMG_4853.jpeg` 作为封面在前，`img/IMG_4852.jpg` 作为雪夜插画在后，带胶带、旋转和圆形雪印。
- 首屏底部有「SCROLL」提示，向下就是作者心语。首屏只承担展示与跳转，不增加新功能。

### 1. 作者心语

- 7 位作者：行灯、王来、YuiuY、AAA龙泡泡批发、weiye、栝竹、南楠木。
- 形式为 **作者 ID + freetalk**：每张卡片顶部是作者 ID，下面是 freetalk 段落；行灯作为主卡片横向展开。
- 通过 http(s) 打开时，页面会读取 `txt/freetalkMaterials.txt` 并覆盖 `js/config.js` 中的备用内容；直接双击打开（`file://`）或读取失败时，使用 `js/config.js` 的备用内容。
- `txt/freetalkMaterials.txt` 的格式：每位作者一段，段与段之间空行；`【ID】` 后写作者 ID，`【Freetalk】` 后写正文，正文的每一行会作为一个段落。当前 7 位作者都已同步。

### 2. 匿名留言墙

- 毛毡板当前没有预置示例留言（`wall.seed` 为空），访客发布后才会出现便利贴。
- 每张便利贴显示留言、读者 ID 和日期，颜色为雪白 / 霜蓝 / 浅天蓝，带胶带或图钉。
- 点击毛毡板右上角的「我也要留言」，或墙上空白的便利贴，会打开留言弹窗。
- 可写 120 字，署名选填（不填即匿名），并选择便利贴颜色。
- 提交后：
  1. 新留言立刻贴到墙的最前面，并保存在当前浏览器的 `localStorage`；
  2. 同时通过 PostMail 把留言发送到作者邮箱；
  3. 若邮件发送失败，留言仍会保留在墙上，页面会提示发送失败。
- 刷新页面、关闭后再打开，自己贴的留言仍然在；其他访客的浏览器不会共享这些本机留言。

## PostMail 自动发信

配置在 `js/config.js` 的 `postmail`：

```js
postmail: {
  endpoint: "https://postmail.invotes.com/send",
  accessToken: "0emv4dw5qew9ocwrto69y9wd",
  contactAddress: "3214298334@qq.com",
  subject: "【炎冬岁叙 · REPO】留言墙新留言",
  timeout: 12000
}
```

- 请求方式：`POST https://postmail.invotes.com/send`，`Content-Type: application/x-www-form-urlencoded`，字段为 `access_token`、`subject`、`text`。
- 邮件正文包含：读者 ID、留言内容、留言时间、页面地址。
- 收件地址由 `access_token` 绑定，`contactAddress` 仅作记录；如果需要更换收件邮箱，需要在 PostMail 重新申请 token，并同时替换 `accessToken` 与 `contactAddress`。
- PostMail 是纯前端服务，token 会出现在页面源码中，请勿用于敏感场景。
- 已触发一次测试发送（主题为「[测试] 炎冬岁叙留言墙 PostMail 验证」），接口返回 HTTP 200；页面内的实际请求字段已用 mock 验证通过。

## 飘雪与配色

- 主色：雪白 `#f9fdff` / 淡蓝 `#eaf5fb` / 冰蓝 `#d3e8f4`，点缀深海军蓝 `#1d4259`。
- 飘雪：`css/style.css` 中的 `@keyframes snow-fall` 负责下落与漂移；`js/main.js` 的 `setupSnowfall()` 只负责随机生成 96 个（手机 44 个）雪点及其大小、速度、透明度。效果思路参考 [FreeFrontend · CSS Snow Effects](https://freefrontend.com/css-snow-effects/)。
- 系统开启「减少动态效果」时，雪点不会生成，CSS 也会隐藏 `.snowfall`。

## 文件结构

```
repoPageYDSX_1224/
├─ index.html             页面结构（首屏 + 作者心语 + 留言墙）
├─ css/
│  └─ style.css           首屏、拍立得照片、飘雪、毛毡板、留言弹窗、响应式
├─ js/
│  ├─ config.js           作者 freetalk 备用内容、留言墙、PostMail 配置
│  └─ main.js             渲染、txt 读取、留言墙、localStorage、PostMail、雪点分布
├─ img/
│  ├─ favicon.svg
│  ├─ IMG_4852.jpg        雪夜插画（首屏后方照片）
│  ├─ IMG_4853.jpeg       封面（首屏前方照片）
│  └─ avatars/            旧版示例头像（当前页面不再显示，可删除）
├─ txt/
│  └─ freetalkMaterials.txt  作者 freetalk 的唯一维护源
├─ start-server.bat       本地预览服务器
├─ preview.jpg            页面预览截图
└─ README.md
```

> `img/IMG_4852.jpg`、`img/IMG_4853.jpeg` 是首屏正在使用的图片，请勿删除。`img/avatars/` 里的头像在当前版本不会显示；作者心语已改为只用 ID + 文字。

## 替换首屏图片

首屏使用两张图：

- 前方封面：`img/IMG_4853.jpeg`（竖幅，建议 3:4 左右）。
- 后方照片：`img/IMG_4852.jpg`（方形）。

替换时可以直接覆盖同名文件；如果改了文件名，请同步修改 `index.html` 中 `.photo--front` / `.photo--back` 里 `<img src="...">` 的路径，以及 `width` / `height` 属性（用于避免加载时抖动）。

## 修改作者 freetalk

优先修改 `txt/freetalkMaterials.txt`，格式如下：

```
【ID】作者 ID
【Freetalk】第一段 freetalk
第二段 freetalk

【ID】下一位作者
【Freetalk】……
```

- 页面通过 http(s) 打开时会自动读取这个文件；`file://` 模式不会读取，需要同步修改 `js/config.js` 中的备用 `freetalk.authors`。
- 主卡片由 `js/config.js` 的 `freetalk.featured` 决定，当前是「行灯」；如果改成别的作者 ID，该卡片会在渲染时排到最前面并横跨两列。
- 如果一行 freetalk 特别长，会自动换行，不影响排版。

## 替换留言墙内容

`wall.seed` 当前为空；如果要预置示例留言，按下面的结构添加：

```js
{
  id: "seed-11",
  reader: "读者 ID",
  text: "留言内容，建议 40 字以内。",
  time: "12 月 11 日",
  color: "ice",       // snow / ice / sky
  rotate: -1.4        // 便利贴倾斜角度，-3 到 3
}
```

同时可以调整：

```js
wall: {
  maxLength: 120,               // 单条留言字数上限
  maxNotes: 120,                // 本机最多保留多少条留言
  anonymousName: "匿名的旅人",
  storageKey: "yandong-wall-notes-v2"
}
```

`wall.colors` 与 CSS 中的 `.note--snow` / `.note--ice` / `.note--sky` 对应；新增颜色时需要同时补 CSS。修改 `maxLength` 时，请同步修改 `index.html` 中输入框的 `maxlength`、字数提示与弹窗中的「最多 120 字」文案。

## 留言保存在哪里

- 读者新贴的留言保存在当前浏览器的 `localStorage`，键名 `yandong-wall-notes-v2`，不会上传服务器，也不会出现在别人的设备上；同时会通过 PostMail 发到作者邮箱。
- 更换浏览器、更换设备或清理浏览器数据后，自己贴的留言会消失；这是纯静态 Demo 的预期行为。
- 若要实现「所有人共享、可实时看到」的留言墙，需要接入后端或第三方数据库，本 Demo 未包含。

清空自己贴的留言，可在浏览器控制台执行：

```js
localStorage.removeItem("yandong-wall-notes-v2");
localStorage.removeItem("yandong-wall-name-v2");
```

## 部署到 GitHub Pages

1. 把 `index.html`、`css/`、`js/`、`img/`、`txt/` 上传到仓库。`index.html` 放在站点根目录（仓库根目录，或作为站点根的子目录）。
2. 仓库 **Settings → Pages**：
   - Source 选择 **Deploy from a branch**；
   - Branch 选择 `main`（或 `master`），目录选择 **/ (root)**，保存。
3. 等待构建完成，访问 `https://<用户名>.github.io/<仓库名>/`。

所有资源都使用相对路径，部署在 `/<仓库名>/` 这样的子路径下无需修改配置；页面会从同目录的 `txt/freetalkMaterials.txt` 读取 freetalk，PostMail 的跨域请求已按 `Access-Control-Allow-Origin: *` 处理。

## 手机适配

- 320px 起可正常浏览，无横向滚动。
- 作者卡片：桌面两列（主卡片横向展开）→ 平板两列 → 手机单列。
- 便利贴：桌面三列 → 平板两列 → 手机一列。
- 留言弹窗在 320×568 这类矮屏上会变成近乎全屏的面板，颜色选择与「贴到墙上」按钮保持可见。

## 已验证

- 320 / 360 / 390 / 768 / 821 / 1024 / 1440 / 1920 宽度：无横向溢出，留言墙与弹窗正常。
- 作者心语：7 位作者全部渲染，无头像，行灯排在最前；txt 读取和 config 备用内容均已验证。
- 留言提交：本机持久化、空留言拦截、PostMail 请求字段（token / subject / text）和失败提示均正常。
- PostMail：`https://postmail.invotes.com/send` 使用给定 token 返回 HTTP 200，已发送一封测试邮件。
- 飘雪：桌面 96 个、手机 44 个雪点；开启「减少动态效果」时不生成雪点。
- 子路径部署下 CSS、JS、首屏图片和 txt 全部正常加载。
- 使用 Chrome 无头模式验证；未在真实 iPhone / Android 设备上实测。
