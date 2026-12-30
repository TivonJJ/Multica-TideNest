<p align="center">
  <img src="public/brand/tidenest.svg" width="64" alt="">
</p>

<h1 align="center">Multica TideNest</h1>

<p align="center"><strong>给 AI 小队一间海景办公室，你也可以走进去。</strong></p>
<p align="center"><a href="README.md">English</a> · 简体中文 · <a href="#先去海边看看">本地试玩</a> · <a href="#接入-multica">接入 Multica</a> · <a href="#操作速查">操作速查</a></p>

![TideNest 海滨别墅全景，玻璃阳光房里有工位、咖啡吧和会议室，穿过泳池就到沙滩](docs/tour/home-office.webp)

## AI 为什么住上了海景别墅？

有一次，我的一个 Agent 把数据库删了。

这件事让我开始思考两个问题。第一，怎么才能避免再来一次？第二，**给它们换个好点的办公环境，工作起来会不会更上心？**

第一个问题得靠备份、权限和人工复核。至于第二个，我给它们盖了栋海边的阳光房，配了咖啡吧，还养了只猫。

后来发现，最需要这间办公室的可能是我自己。我希望能早点看见谁卡住了，走到它面前问一句「现在需要我决定什么？」趁还来得及，一起把问题解决掉。

## 在 TideNest 上班的一天

你正在礁石边钓鱼，右上角弹出一张熟悉的头像。耳边响起那位同事的声音，告诉你哪项任务卡住了。点通知可以直接找到负责人，或者收起鱼竿，穿过泳池边的走廊，回到工位当面聊。

TideNest 把 [Multica](https://multica.ai) 工作区变成浏览器里的实时 3D 办公室。每位 Agent 都有自己的形象和声音。你可以在看板上看进度，也可以切到第一或第三人称，走进小队的日常。

## 先去海边看看

准备 Node.js 20.12 及以上版本、npm 和支持 WebGL 2 的浏览器。演示版使用虚构团队、模拟事件和内置中文语音包，无需账号、Multica CLI、Azure 密钥或额外构建。

```sh
git clone https://github.com/TivonJJ/Multica-TideNest.git
cd Multica-TideNest
npm ci
npm run demo
```

打开 [127.0.0.1:3050](http://127.0.0.1:3050/)，点击场景启用声音。界面默认跟随浏览器，中文环境显示简体中文，其他语言默认显示英语。齿轮设置标题旁可随时切换界面语言。第一次来，试试按 **I** 进入漫游，按 **G** 选个目的地，到达后按 **E** 互动。回到全景，双击成员就能切到面对面视角。

### 你在海边，好消息也能找到你

| 躺椅上收到任务完成通知 | 茶笑着走过来报喜 |
| --- | --- |
| ![沙滩躺椅视角，右上角弹出任务通知](docs/tour/day-report.webp) | ![晴天的别墅里，茶笑着来汇报任务完成](docs/tour/day-entry.webp) |

消息中心把待决策、待评审、成果和失败分开列出。执行成功和任务完成分开记录。开启「允许漫游时来访」，需要帮忙的成员还能主动走过来。想安静待一会儿，也可以只看通知。

### 走过去，问清楚

在这段演示中，瑾做好了开放日海报，印厂还在等尺寸。双击瑾，听她说清楚卡在哪里。输入决定，点「转为待办」，刚才那句话就成了一条有负责人的任务草稿。

| 面对面拍板，用 A2 | 核对负责人和任务内容 |
| --- | --- |
| ![瑾当面说明海报印刷的阻塞原因，主管决定用 A2](docs/tour/jin-conversation.webp) | ![从对话转为待办，确认由瑾跟进](docs/tour/jin-follow-up.webp) |

| 在工位一对一聊 | 到海景会议室碰头 |
| --- | --- |
| ![坐在工位旁和成员面对面对话](docs/tour/life-face-to-face.webp) | ![会议屏显示议题，侧栏选择发言人和追问](docs/tour/day-meeting.webp) |

单击成员打开状态抽屉，双击进入面对面视角。开启沙盒对话后，可以翻看历史会话、发送问题、听成员读出回复。会议桌最多坐六人，支持轮流发言、插话、追问和导出纪要。默认会议只在本地演练。

| 谁需要帮忙？ | 接下来有哪些任务？ |
| --- | --- |
| ![看板中的团队负载、成果和阻塞](docs/tour/coastal-board.webp) | ![日程时间柱和计划执行列表](docs/tour/coastal-agenda.webp) |

在看板上按负载或状态筛选成员，在日程里点时间柱查看接下来的安排。路过泳池也可以看看双面大屏，一面是待办和团队概览，另一面是最近的工作动态。

### 同一支小队，两种画风

这是雪。在「系统设置 → 角色 → 角色风格」里从 **Q 版** 切到 **成人比例 · 二次元**，她的狐耳、声音和手头的任务都还在。八位角色各有两套造型，别墅、面对面对话、新通知和形象工作室会一起切换。

| 雪 · Q 版 | 雪 · 二次元 VRM |
| --- | --- |
| ![Q 版的雪抱着写字板，露出一对狐耳和红色发饰](docs/tour/yuki-chibi.webp) | ![形象工作室同一特写视角下的二次元雪，保留了狐耳和红色发饰](docs/tour/yuki-anime.webp) |

在「形象工作室 → 试衣间」里先预览，喜欢再应用给成员。可以给 Q 版角色搭配衣服，再切到二次元聊几句。切回来时，本机保存的 Q 版装扮还在。还能给每位成员选音色和语气，试试闭着眼睛听出谁在打招呼。

<details>
<summary>展开看看八位成员的两套合影</summary>

| Q 版合影 | 二次元合影 |
| --- | --- |
| ![八位 Q 版成员在形象工作室排成一列](docs/tour/cast-chibi.webp) | ![同样的八位成员换成二次元造型，站位保持一致](docs/tour/cast.webp) |

[被鼓励后的 Q 版同事](docs/tour/life-cheer.webp) · [雪的全身造型](docs/tour/studio-yuki.webp) · [角色动态图集](docs/tidenest/previews/vrm/README.md)

</details>

### 当地时间和天气

| 午后，排球场飘起小雨 | 傍晚，同一片海滩染上金色 |
| --- | --- |
| ![阴云下，雨丝落在泳池和沙滩排球场上](docs/tour/beach-rain.webp) | ![夕阳落在帆船后方，沙滩和海面映着暖光](docs/tour/beach-sunset.webp) |

从清晨到夜晚，别墅默认跟随设备时钟。在「系统设置 → 天气」里，时间和天气可以分开调。试试多云的清晨、晴朗的日落、一场雷雨，甚至让海滩飘起雪。

想同步当地天气，可以允许定位。页面在前台时，浏览器每 15 分钟向 [Open-Meteo](https://open-meteo.com/) 查询一次，发送前将经纬度四舍五入到小数点后一位。未授权时默认晴天。商业使用前请查看[天气服务条款](https://open-meteo.com/en/terms)。

### TideNest FM 海滨电台

点休息室的屏幕，或按 **M**，放一张《午后咖啡》。墙上的黑胶唱片会跟着转起来。消息提示响起时，音乐会短暂调低，随后恢复。

<table>
<tr><th width="71%">休息室正在播放</th><th width="29%">选台菜单</th></tr>
<tr><td><img src="docs/tour/fm-lounge.webp" alt="休息室大屏正在播放轻爵士唱片《午后咖啡》"></td><td><img src="docs/tour/fm-dial.webp" alt="海滨电台的自然直播列表、播放控制、音量和定时暂停"></td></tr>
</table>

- **唱片**有《午后咖啡》和《静海》两首本地循环曲目。游戏内播放器可以设定 15、30 或 60 分钟后暂停，消息提示音照常工作。
- **自然直播**可以听贾斯珀岭的鸟鸣、马赛近海的浪声。四路 [Locus Sonus Vitae](https://locusonus.org/soundmap/) 户外麦克风仅在选台后连接，暂停即断开。
- **音乐电台**在新标签页打开 [SomaFM](https://somafm.com/listen/) 的 Groove Salad、Drone Zone 或 Secret Agent，同时暂停游戏内播放器。

### 摸鱼也有正经玩法

| 在咖啡吧接一杯咖啡 | 抱着橘猫坐一会儿 |
| --- | --- |
| ![第一人称在咖啡吧拿起咖啡](docs/tour/bay-coffee.webp) | ![坐在沙发上抚摸橘猫](docs/tour/roam-stroke.webp) |

把猫抱到沙发边，按 **E** 坐下，再按 **F** 摸摸它。趁小队还在忙，也可以去海边玩一局。

| **沙滩排球** · 抢三分，看落点，找机会跳起扣球 | **西岸钓鱼** · 看浮漂提竿，线绷得太紧记得松手 |
| --- | --- |
| ![和使用成员形象的本地 AI 陪练打排球](docs/tour/bay-net.webp) | ![第一人称在礁石边钓鱼收线](docs/tour/bay-reel.webp) |
| **咖啡厅飞镖** · 站在投掷线后蓄力，瞄准金色区松手 | **泳池** · 下水时换装，上岸再取回衣架上的衣服 |
| ![看着飞镖从手里飞向墙上的靶子](docs/tour/darts-flight.webp) | ![在沙滩旁的泳池里游泳](docs/tour/bay-swim.webp) |

<details>
<summary>如果我约同事上擂台，会影响它干活吗？</summary>

![两个 Q 版角色在海滨擂台上切磋](docs/tour/life-duel.webp)

擂台独立计分，排球陪练也只是借用成员的形象。小游戏、表情和来访都在本地运行，不会更改 Multica 的任务状态或负责人。

</details>

### 走近一点，试试互动

第一、第三人称都能互动。走到成员面前，长按 **E**，把鼠标移到动作上再松开。试试连续鼓励两位成员，听听他们怎么回应，看看谁会眨眼，谁会笑起来。

| 长按 E 选择动作 | 摸摸头，听雪说有点痒 |
| --- | --- |
| ![成员互动轮盘](docs/tour/wheel.webp) | ![雪低头回应摸头动作](docs/tour/head-pat.webp) |
| **轻吻** · 亲一下脸颊，看看对方的反应 | **举起来** · 到泳池边，看看还有什么新选项 |
| ![轻吻雪的脸颊](docs/tour/kiss.webp) | ![举着雪走到泳池边，可以放下或抛进泳池](docs/tour/lift.webp) |

选「抱起」可以把对方横抱在怀里，选「举起来」就能把人举过头顶。按 **空格** 一起跳，按 **R** 放下，对方会自己走回原位。到了泳池边按 **F**，水花溅起前，每位成员都有一句自己的惊呼。雪最担心的当然是尾巴。

猫、狗和蜥蜴也有自己的轮盘。喂点吃的、摸摸头，或者抱着猫走到空沙发旁，按 **E** 坐下，再按 **F** 撸猫。这些互动都在本机运行，团队的任务照常进行。

## 操作速查

| 想做什么 | 操作 |
| --- | --- |
| 环绕、平移、缩放 | 左键拖动、右键拖动、滚轮 |
| 进出漫游、切换第一和第三人称 | **I**、**V** |
| 移动、跑步、跳跃 | **WASD**、**Shift**、**空格** |
| 找成员或自动带路 | **G** |
| 就近互动、打开动作轮盘 | 短按、长按 **E** |
| 系统轮盘、电台 | **X**、**M** |
| 使用、收线或抚摸、放下或结束 | **F** 使用，**R** 放下或结束 |
| 切换鼠标接管、关闭当前面板 | **L**、**Esc** |

## 接入 Multica

| 启动命令 | 范围 |
| --- | --- |
| `npm run demo` | 虚构团队，不访问 Multica 和 Azure |
| `npm run local` | 在设置中选择真实工作区。仅本机只读，关闭 Azure 实时合成 |
| `npm start` | 通过已登录的 Multica CLI 只读查看工作区 |
| `npm run sandbox` | 用独立的本机 Chrome 会话查看专用的 `atm-sandbox` 工作区 |
| `npm run sandbox:chat` | 额外允许在沙盒发送真实对话，发送消息可能触发 Agent 工作 |
| `npm run sandbox:tasks` | 二次确认后，在 `atm-sandbox` 创建真实待办，不自动启动执行 |

**本机选择工作区**。登录 Multica，运行 `npm run local`，打开 [127.0.0.1:3050](http://127.0.0.1:3050/)。首次启动是演示数据。在「系统设置 → 角色 → Multica 工作区」选择目标，点击「绑定工作区」。新数据读取成功后，连接到此服务的页面会一起刷新。服务在已忽略的 `data/local-workspace` 中记住绑定标识。选择「演示数据 → 返回演示」即可清除。

默认使用已登录的 CLI 或匹配的桌面配置。需要指定配置时设置 `MULTICA_PROFILE`，自定义 CLI 路径用 `MULTICA_BIN`。如需固定单一工作区，用 `multica workspace list` 确认目标，设置 `MULTICA_WORKSPACE_ID` 后运行 `npm start`，此时页面不提供切换入口。建议仅在本机使用。

**沙盒对话**。需要 Chrome、Playwright（可用 `npm install -g playwright` 安装）和已登录的 Multica 桌面配置。该配置需要能唯一识别名为 `atm-sandbox` 的工作区。沙盒命令会打开独立浏览器会话。普通启动不会开启对话或创建任务。

## 语音和隐私

随项目提供 **8 套音色、120 条中文固定语音和 8 条英文落水惊呼**。在「系统设置 → 声音」可以选择普通话或英语。语音语言不影响界面语言，也不会翻译任务标题或对话内容。

如需实时合成，在项目根目录新建被 Git 忽略的 `.env.azure`。区域填 Speech 资源的区域代码，第三项可选。

```dotenv
AZURE_SPEECH_KEY=
AZURE_SPEECH_REGION=
AZURE_SPEECH_ENDPOINT=
```

自动模式优先使用本地语音包。配置 Azure 后，缺少的短句、阻塞或完成任务的标题（最多 80 个字符）和新收到的 Agent 回复片段（最多 180 个字符）可能发送到 Azure 合成并产生费用。实时音频不会写入语音包。Azure 不可用时尝试已安装的本机语音。

敏感工作区可在启动服务前设置 `TIDENEST_SPEECH_DISABLED=1` 禁止云端合成。运行 `npm run voices:azure -- --en --dry-run` 可预览缺少的英文短句数量，不访问 Azure。

## 开发和致谢

服务端使用 Node.js，通过 SSE 推送状态，前端从本地加载 ES 模块、Three.js 和 three-vrm。运行 `npm test` 执行自动化测试。[参与贡献](CONTRIBUTING.md) · [漫游和交互图解](docs/tidenest/22-roam.md)

截图均使用虚构工作区和模拟对话。

[MIT 许可](LICENSE) · [第三方资源说明](THIRD_PARTY_NOTICES.md) · 感谢 Gabriel Salles 和 [Agent Office 3D](https://github.com/cspgabriel/agent-office-3d) 的贡献者提供项目基础。
