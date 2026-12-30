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

### 你在海边，消息也能找到你

| 躺椅上收到任务通知 | 有成员走过来找你 |
| --- | --- |
| ![沙滩躺椅视角，右上角弹出任务通知](docs/tour/day-report.webp) | ![夜间别墅里成员走到面前汇报](docs/tour/day-entry.webp) |

消息中心把待决策、待评审、成果和失败分开列出。执行成功和任务完成分开记录。开启「允许漫游时来访」，需要帮忙的成员还能主动走过来。想安静待一会儿，也可以只看通知。

### 走过去，问清楚

| 在工位一对一聊 | 到海景会议室碰头 |
| --- | --- |
| ![坐在工位旁和成员面对面对话](docs/tour/life-face-to-face.webp) | ![会议屏显示议题，侧栏选择发言人和追问](docs/tour/day-meeting.webp) |

单击成员打开状态抽屉，双击进入面对面视角。开启沙盒对话后，可以翻看历史会话、发送问题、听成员读出回复。会议桌最多坐六人，支持轮流发言、插话、追问和导出纪要。默认会议只在本地演练。

| 谁需要帮忙？ | 接下来有哪些任务？ |
| --- | --- |
| ![看板中的团队负载、成果和阻塞](docs/tour/coastal-board.webp) | ![日程时间柱和计划执行列表](docs/tour/coastal-agenda.webp) |

在看板上按负载或状态筛选成员，在日程里点时间柱查看接下来的安排。路过泳池也可以看看双面大屏，一面是待办和团队概览，另一面是最近的工作动态。

### 闭着眼睛也能认出是谁

![形象工作室里的八套角色预设](docs/tour/cast.webp)

| 被鼓励后的 Q 版同事 | 在形象工作室预览二次元造型 |
| --- | --- |
| ![工位旁的成员眯起眼睛笑](docs/tour/life-cheer.webp) | ![试衣间里的雪和角色设置](docs/tour/studio-yuki.webp) |

在「系统设置 → 角色」里切换 Q 版和二次元 VRM，给每位成员挑选音色和语气。切换画风后，声音仍跟着同一个 Agent。找两位成员分别打个招呼，看看谁会眨眼，谁会轻轻一笑。[看角色动态和更多造型](docs/tidenest/previews/vrm/README.md)

### 摸鱼也有正经玩法

| 在咖啡吧接一杯咖啡 | 抱着橘猫坐一会儿 |
| --- | --- |
| ![第一人称在咖啡吧拿起咖啡](docs/tour/bay-coffee.webp) | ![坐在沙发上抚摸橘猫](docs/tour/roam-stroke.webp) |

把猫抱到沙发边，按 **E** 坐下，再按 **F** 摸摸它。去休息区放一张黑胶唱片，或者推门出去听听海浪。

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

第一、第三人称都能互动。靠近成员，长按 **E**，把鼠标移到动作上再松开。挥手、握手、鼓励时，不同角色会用自己的表情和声音回应。抱起或举起成员后按 **R** 放下，对方会自己走回原位。走到泳池边还可以按 **F**，看看谁会溅起最大的水花。

小动物也有自己的轮盘。可以喂食、抚摸，或者抱着猫走到沙发旁按 **E** 坐下。长按 **X** 打开系统轮盘，切换视角、带路或查看消息。收到任务通知时，可以核对负责人和执行记录，再决定怎么回复。沙盒对话中，点击发送才会提交草稿。

## 当地时间和天气

别墅默认跟随设备时钟。在「系统设置 → 天气」允许定位，天气就会跟随当地变化。网页在前台时每 15 分钟向 [Open-Meteo](https://open-meteo.com/) 查询一次，发送前将经纬度四舍五入到小数点后一位。未授权时默认晴天。时间和天气都可以单独手动指定，系统会记住你的选择。商业使用前请查看[天气服务条款](https://open-meteo.com/en/terms)。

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
| `npm start` | 通过已登录的 Multica CLI 只读查看工作区 |
| `npm run sandbox` | 用独立的本机 Chrome 会话查看专用的 `atm-sandbox` 工作区 |
| `npm run sandbox:chat` | 额外允许在沙盒发送真实对话，发送消息可能触发 Agent 工作 |
| `npm run sandbox:tasks` | 额外允许二次确认后创建积压待办，不自动启动 |

**只读接入**。先登录 Multica CLI，用 `multica workspace list` 确认目标。启动前在服务端环境中设置 `MULTICA_PROFILE` 和 `MULTICA_WORKSPACE_ID` 绑定工作区。自定义 CLI 路径可通过 `MULTICA_BIN` 指定。设置面板显示当前绑定，切换工作区需改配置并重启。建议仅在本机使用。

**沙盒对话**。需要 Chrome、Playwright（可用 `npm install -g playwright` 安装）和已登录的 Multica 桌面配置。该配置需要能唯一识别名为 `atm-sandbox` 的工作区。沙盒命令会打开独立浏览器会话。普通启动不会开启对话或创建任务。

## 语音和隐私

随项目提供 **8 套音色、112 条中文固定语音**。在「系统设置 → 声音」可以选择普通话或英语。语音语言不影响界面语言，也不会翻译任务标题或对话内容。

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
