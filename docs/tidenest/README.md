# TideNest · 文档导航

[返回项目](../../README.zh-CN.md) · [快速开始](../../START-HERE.md) · [English](../../README.md)

## 使用指南

| 想做什么 | 从哪里开始 |
| --- | --- |
| 了解首页、看板和日程 | [首页导航](15-villa-home.md) · [团队图表](17-coastal-controls.md) |
| 查看执行状态、处理阻塞 | [成员抽屉](14-member-drawer.md) · [消息中心](16-inbox.md) · [面对面对话](12-dialogue.md) |
| 召集讨论、记录下一步 | [会议与汇报](13-villa-day.md) · [灵感室和团队屏](18-tidenest.md) · [议题与参会者](20-meeting-inbox.md) |
| 更换形象和声音 | [角色图鉴](previews/vrm/README.md) · [双画风渲染](21-character-rendering.md) · [角色语音](22-roam.md#角色回应) |
| 在海滨散步、抱猫和玩小游戏 | [漫游和互动](22-roam.md) · [街景和电台](19-palm-avenue.md) |

## 语言、天气和声音

在任一主要页面打开齿轮，标题旁的语言菜单提供自动、英语和简体中文。自动模式读取浏览器的首选语言，中文环境使用简体中文，其他环境使用英语。更改显示语言会重新加载页面。界面语言与语音语言分别保存，真实任务和对话保留原文。

别墅默认跟随本机时钟。定位授权后可根据当地天气改变光线、降雨或飘雪，也可以手动选择时段和天气。声音开关默认开启，点击或按键后开始播放。

[Web 版本验收和渲染数据](24-acceptance.md) · [macOS 常驻、通知和后台播放](25-desktop.md)

## 开发入口

| 模块 | 代码 |
| --- | --- |
| 启动、演示与只读快照 | `server.mjs`、`demo.mjs`、`readonly.mjs` |
| 本机沙盒、会话与角色绑定 | `scripts/sandbox.mjs`、`sandbox-chat.mjs`、`sandbox-cast.mjs` |
| 首页、场景与交互 | `public/villa.js`、`public/interior.js`、`public/walk-controls.js` |
| 看板、指标与执行详情 | `public/dashboard.js`、`public/metrics.js`、`public/work-detail.js` |
| 界面语言与声音 | `public/i18n.js`、`public/en.js`、`public/voice.js`、`speech-service.mjs` |

运行和访问范围以[当前说明](../../README.zh-CN.md#接入-multica)为准。编号文档记录各阶段的设计与实现，早期原型、界面截图、快捷键和当时的测试结果可能与当前版本不同。
