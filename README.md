# WallFlow｜把网页图片和视频变成 Windows 壁纸

**右键选图，按屏幕构图，预览后直接应用。** WallFlow 是一款 Chrome 壁纸编辑扩展，支持单屏、双屏全景和动态桌面。

*Chrome wallpaper editor for Windows · Dual monitors · Video frame capture · Animated wallpapers*

> **当前版本 0.2.0 · 开发者预览**  
> 本仓库提供扩展和 Windows 桥接程序的源码。源码 ZIP 不含编译好的安装器和动态桌面程序。首次部署弹窗中的下载按钮依赖安装器，直接加载源码时可能无法继续。

## 从一张图开始

在网页图片上右键选择「使用 WallFlow 制作壁纸」。先选屏幕，再决定要保留哪些画面。

| 想做什么 | 在哪里操作 |
| --- | --- |
| 让一张风景图横跨两台显示器 | 在「屏幕与布局」填写两块屏幕的分辨率，选择双屏全景 |
| 把竖版插画放上横屏，保留完整人物 | 在「构图与裁切」选择智能补边，调整主体位置 |
| 让背景柔和、主体清晰 | 在「镜头与景深」开启主体凸显，点击预览图选择焦点 |
| 给静态海报加一点动感 | 在「动态与性能」开启粒子、云雾或扫光，预览循环效果 |
| 从视频里选一帧或一段 | 右键视频进入编辑器，定位画面或选取片段导出 WebM |

右键滑块可恢复单项默认值，按 **Ctrl + Z** 撤销上一步。预览图右下角可以对比调色前后的效果。

## 加载扩展源码

1. [下载源码 ZIP](https://github.com/Dap1016/WallFlow/archive/refs/heads/main.zip) 并解压。
2. 在 Chrome 打开 `chrome://extensions`，开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的目录。
4. 直接应用 Windows 壁纸需要本机桥接程序。已安装的用户可在编辑器中点击「重新检测」。

## Windows 桥接与构建

- [WallFlow-Bridge](./WallFlow-Bridge/) 包含本机消息处理脚本、注册脚本和动态桌面程序源码。静态壁纸按需调用桥接，动态桌面运行期间需要播放程序。
- [setup-src/Program.cs](./setup-src/Program.cs) 是部署器源码。构建时需先编译 `WallFlowLive.cs`，再将生成的 `WallFlowLive.exe` 与两个桥接脚本作为资源嵌入部署器。
- 扩展内的部署向导从扩展根目录读取 `WallFlowBridgeSetup.exe`。仅复制安装脚本无法完成部署。

## 权限与素材

扩展请求网页访问权限以识别和读取右键选中的素材，使用本地存储保存历史记录，通过 Native Messaging 与 Windows 桥接通信。登录限制、受保护的视频和不支持的编码可能导致读取失败。请使用有权处理的素材。

[反馈问题或提出建议](https://github.com/Dap1016/WallFlow/issues/new)时，请附上 Windows 和 Chrome 版本、操作步骤及错误提示，并遮挡截图中的个人信息。
