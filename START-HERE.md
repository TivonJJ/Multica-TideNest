# ATM 重装后从这里继续

> [泳池衣架](docs/atm/07-coastal-sports.md) · 下水挂衣，上岸取回。被抛入池的员工保留原装。[对话控件](docs/atm/12-dialogue.md) · 纸飞机发送，右上角可切换记录、语音或退出。

> [海景会议、成员汇报和时间天气](docs/atm/13-villa-day.md) · 别墅右栏或漫游按 G 打开。成员可走到身边汇报，会议可切换发言人、插话、追问、导出纪要。默认只演练。仅 npm run sandbox:tasks 支持额外确认后在 atm-sandbox 创建不自动启动的积压待办。

> [面对面对话](docs/atm/12-dialogue.md) · 点人物或姓名进入所在场景的近景，点对话里的名字换人。Esc 收起记录、退出并恢复视角。

> [姓名、点选与沙盒对话](docs/atm/11-contact.md) · 默认显示姓名，可全局隐藏。左键自由环绕，右键平移。点人、点姓名或面对成员按 E 选「对话」。普通入口只读，`npm run sandbox:chat` 单独开启 atm-sandbox 真实对话，点纸飞机图标才提交。

> [动作轮盘、收线与擂台操作](docs/atm/10-wheel.md) · 按 5 漫游，G 带路，长按 E 划选，松开执行。F 甩竿、提竿、按住收线，张力过高及时松开。擂台支持数字键和 J、K、L。

> [工位分组、现场抱摔与擂台 PK](docs/atm/09-onsite.md) · 别墅预览默认每组 8 席，可改为 12 或 20 席。长按 E 打开动作轮盘，现场抱摔在目标身边播放，擂台单独计分。均为本地互动。

> [表情、举起与泳池互动](docs/atm/08-gestures.md) · 第一人称对准成员，长按 E 打开动作轮盘。可举着角色走到池边，F 抛出，R 放下。均为本地演示。

> [潮汐湾 P2 实拍和操作](docs/atm/07-coastal-sports.md) · 按 5 漫游，E 互动，F 使用，R 收放或结束，M 开海浪与海风。新增两座可游泳的池、露天淋浴、沿岸排球、西岸拾贝和钓鱼。含自动泳装、步态调整和随机出没的小动物。

> [潮汐湾 P1 实拍、操作与验证](docs/atm/06-tidal-bay-walk.md) · 形象工作室点「我的漫游形象」，按 5 漫游，V 切视角，M 打开电台。到咖啡吧按 E 拿杯，到沙滩按 E 躺下，F 喝咖啡，R 在边桌取放，N 查看消息。仅本地 DEMO 首次躺下时模拟阻塞。原始[体验设计与概念图](docs/atm/05-tidal-bay.md)包含未实现内容。

> 新场景方向见[海滨阳光房、六位 Q 版角色与第一人称互动](docs/atm/04-coastal-villa.md)。已接入形象工作室和独立别墅布局预览，默认办公室仍可运行。

## 2026-12-29 · 自主活动和面对面互动

- 形象工作室进入别墅后，当前分组中最多六名在线参会者走到会议桌，散会后返岗。空闲成员会轮流短休。短休、表情和互动回复均为本地演示，不代表真实 Agent 的行为，不向 Multica 发送消息。
- 选好成员，按 5 进入漫游，按 G 选“找成员”到目标位置。成员在路上时可能比你晚到。对准人物后按 E 或点互动提示。Esc 先关菜单，再退出。支持挥手、握手、鼓励及卡通互动。[实拍与限制](docs/atm/04-coastal-villa.md)。
- 开启本机 DEMO 服务后，运行 `NODE_PATH="$(npm root -g)" PORT=3050 HEADED=1 node scripts/check-life.cjs`。独立窗口用合成快照检查五个动作、离线中断、入会及返岗，禁止写请求。设置 SHOTS 指向已有临时目录可导出截图。下一步可完善拥挤通道避让与多会议分区。

## 2026-12-29 · 20 人同层别墅

- 在形象工作室选择“别墅预览”。可按 8、12 或 20 席分组，超过上限时点组号或随选人切换。合影仍按六人分组。办公室屏幕取全员快照汇总，会议室最多显示两个进行中的议题。未启用任何业务写入。
- 仅在本机 DEMO 服务运行时执行 `NODE_PATH="$(npm root -g)" PORT=3050 HEADED=1 node scripts/check-villa.cjs`，用模拟快照检查扩缩容与第 20 席带路。房间和可变工位见 public/interior.js，工位坐标和寻路见 public/walk.js。更多细节见[新版实景](docs/atm/04-coastal-villa.md)。

## 2026-12-29 · 海滨别墅漫游

- 在形象工作室选成员，打开“别墅预览”后点“亲自走走”或在预览区按 5。WASD、空格和鼠标可自由移动、跳跃与环视。按 G 选目的地可自动带路，Esc 退出。详见[实拍与操作说明](docs/atm/04-coastal-villa.md)。
- 运行本机 DEMO 演示服务后用 `NODE_PATH="$(npm root -g)" PORT=3050 node scripts/check-walk.cjs` 验证漫游。默认使用无头 Chromium 和减少动态偏好。设置 HEADED=1 可用 Playwright 独立临时窗口检查常规动画与鼠标锁定，不连接个人浏览器。可设置 SHOTS 指向已有的临时目录。投影使用当前看板已有的会议标题，未实测真实工作区。

## 2026-12-29 · 形象工作室

- 主导航“形象工作室”或成员详情“设置形象”打开 /villa.html，支持单人、团队合影和别墅布局预览。选好后点“保存形象”。“恢复默认”也需要保存。试增成员只存在于当前页面。新成员按 ID 自动搭配，存在相似或重复的可能。默认办公室和预览共用同一套角色。
- `npm run sandbox` 会打开第三个标签页。首次按六个唯一的预设名字匹配，之后按工作区和成员 ID 摘要识别，改名后保留造型。仅在已验证的本机沙盒且启用 ATM_VILLA_PRESETS 时允许已登录的同源页面 PUT /api/local-portrait。只保存选项到被 Git 忽略的 data/，不操作 Multica 资料或任务。其他模式使用当前浏览器的本地存储，不跨端口共享。
- `npm test` 覆盖生成、绑定、存储和隔离。启动本地演示服务后可用 `NODE_PATH="$(npm root -g)" node scripts/check-cast.cjs` 验证 UI。场景与角色采用程序建模。

## 2026-12-29 · 沙盒联调

- 在已登录 Multica 的本机安装 Chrome、Playwright（可全局安装）并运行 `npm ci`。用 `npm run sandbox` 打开实时看板和 3D 办公室，关闭调试窗口后服务退出。用 `npm run sandbox -- --check` 无界面验证后自动退出。
- 启动器优先使用 MULTICA_PROFILE，桌面配置存在时可自动匹配唯一的同服务器配置。只接受唯一匹配 atm-sandbox 的名称或 slug。服务启动时再次核对工作区，业务查询显式指定工作区。仅监听本机随机端口，临时登录凭据不写入项目。不要把配置文件、原始响应或实际标识提交到仓库。
- 用户已授权在 atm-sandbox 内创建测试数据及执行联调。看板保持只读，不自动建项目、派单或修改任务。其他工作区不在该授权范围内。验收时需要核对合成输入对应的实际回复，仅看运行完成状态无法确认结果。

## 之前的演示和抽查记录

**2026-12-28 · 第五阶段只读抽查**　中文只读看板已接入本地演示，使用 `npm ci` 安装锁定的 Three.js，然后运行 `DEMO=1 HOST=127.0.0.1 PORT=3050 npm start`。入口为 public/dashboard.js，指标在 public/metrics.js。旧 app.js 仅作参考，不再加载。办公室使用 public/studio.js、island.js、motion.js 和 framing.js。按 1–4 切换[全景](docs/atm/previews/overview.png)、[小组](docs/atm/previews/group.png)、[工位](docs/atm/previews/desk.png)和[跟随](docs/atm/previews/follow.png)。3、4 需先选人。不要接入真实派单。

- 本轮 `npm test` 通过 43 项，含 28 人模拟快照、并发去重、跨日统计和业务写请求拦截。在演示服务运行时，使用全局 Playwright 和 Chromium 执行 `NODE_PATH="$(npm root -g)" node scripts/check-dashboard.cjs`，验证旧链接、指标过滤、定位与返回、各页签、390px 窄屏、部分记录提示、断线保留及无外部页面请求。
- 已完成一次真实工作区汇总抽查，未启动真实看板常驻服务。真实模式每人历史最多 3 页，每页 30 条，执行中明细取最近 15 条，标注部分记录，历史与产出要求启用登录保护。活动来自快照可见的时间记录，未接入完整事件流和交付链接。演示不加载本地外观、会议和确认记录。

- 在同一个演示服务上运行 `NODE_PATH="$(npm root -g)" node scripts/check-studio.cjs`。已通过 28 人、六人逐席、抽屉、切岛、连续按键、拖动中断、减少动态和 Esc 返回检查。可选环境变量 SHOTS 指向已存在的截图目录。CI 需 npm ci 安装 three。
- 选择 Social Media Curator，按 4，点击“演示返岗”，可观察[会议](docs/atm/previews/meeting.png)到[行走](docs/atm/previews/walking.png)的过渡。中途点“演示入会”可折返，仅改变本页动画。减少动态时直接切换位置。演示只读，不访问真实工作区。
- 通过 31 人跨楼选择、会议往返、移动跟随和中途折返验证。每层 30 人，按团队和 ID 排序。每层展示最多两个进行中的会议，每桌最多 10 席。会议使用开放桌组，暂无玻璃隔间和发言信号。当前按固定通道预约起步，已测六名演示成员同时往返，尚未覆盖任意人员换座和交叉打断。近景仍按座位隐藏前方邻座，未实现通用遮挡检测。
- 性能测试用本机 Apple M4 的 Chrome 和 ANGLE Metal，命令为 `NODE_PATH="$(npm root -g)" node scripts/bench-studio.cjs`。1440 × 900、28 人全景，预热 10 秒后记录 60.014 秒，共 3601 帧，中位 59.88 FPS，未降级。测量的是全景帧间隔，未测多设备或持续移动下的帧率。
- 点顶栏“静音”打开提示音设置，手动开启后可试听。设置仅对本页生效，刷新恢复默认静音。事件、成员和免打扰时段可分别静音。反馈采用本地 Web Audio，不读取旧录音，也不朗读任务内容。public/events.js 统一检测事件，完成提示仅覆盖本页观察到运行中的执行。首屏、重连和过期记录不补播。
- `NODE_PATH="$(npm root -g)" node scripts/check-alerts.cjs` 以合成快照检查首屏、键盘、双标签页、去重、失败优先和静音等价提示。以静音 Chromium 记录 Web Audio 节点启动，未人工试听。

## 第五阶段 · 2026-12-29 已完成授权范围内的一次只读检查

- `node scripts/check-workspace.mjs` 默认使用模拟 CLI。只有获得目标工作区只读授权后才可加 `--live`。此时优先使用 MULTICA_BIN，再尝试 macOS Multica.app 内置 CLI 和 PATH。工作区由 MULTICA_WORKSPACE_ID 或 CLI 默认配置决定。脚本不会启动服务器，只输出人员、运行环境、阻塞、评审和日程数量，以及一名成员最近一页执行的字段覆盖率。不要把原始响应写入仓库。
- 桌面版存在多份 CLI 配置时，用 MULTICA_PROFILE 指定与目标工作区匹配的配置，程序会传递 --profile。不要把配置名称、工作区标识或实际检查结果写入仓库。默认检查仅返回汇总 JSON，可加 `--html` 输出不含原始记录的静态汇总页。首次实测已验证成员、运行环境、阻塞、待评审、执行抽样和日程列表。后续创建项目或开启持续轮询另行确认。
- 仓库已用本机 Multica 0.18.0 的离线帮助核对分页参数。任务列表按实际返回数量推进 offset，每种状态最多 5 页。历史按 before 游标推进，遇到无游标、重复页或达到上限不承诺完整。服务端仍使用 MULTICA_BIN 或 PATH，未自动切到桌面应用。真实模式不取运行消息，避免将命令、对话和日志传到浏览器。
- `node --test test/readonly.test.mjs` 使用合成 CLI 进程和临时目录，覆盖参数限制、分页、登录、快照和 SSE 脱敏以及快照过期。只读服务仍有可能显示工作区的名称、标题和标识符。脱敏规则不保证识别所有敏感文本，不要公开暴露服务。

## 直接交给下一次 Codex 或 Kiro 的话

> 请先阅读 START-HERE.md、ATM-PRD-and-Technical-Spec.md 和 docs/atm/ 下的规格，优先查看 04 海滨别墅提案。只在当前 ATM 仓库工作，不动其他项目。先核实当前状态，再从第一个未完成的验收项继续。第一阶段优先中文只读看板、数据适配和演示测试，然后用一个工作岛打磨人物与镜头。不要实现 2D、像素办公室或小智联动。每项完成后运行相关测试，检查提交边界，提交、合并到 main、推送并核对远端。保留可回退的历史。

## 已确认的选择与参考

- [产品总览](ATM-PRD-and-Technical-Spec.md) · [看板与指标](docs/atm/01-dashboard.md) · [空间与镜头](docs/atm/02-studio.md) · [实现与验收](docs/atm/03-delivery.md)
- 本仓库为 TivonJJ/Multica-Agent-Office。重建自 [cspgabriel/agent-office-3d](https://github.com/cspgabriel/agent-office-3d) 的 efd4142fc6d8e57c4372a1e7e2132e9f889b3de7。旧定制版只在本机开发，未找回其完整代码。根目录 README 和 docs 原版截图仅作基线。保留 LICENSE、模型许可与 THIRD_PARTY_NOTICES.md。
- 最后一次基线检查记录为 23 个 Node 测试、演示接口返回 28 个模拟 Agent。重装后在仓库根目录用 Node.js 22.13+ 运行 npm test，再用 DEMO=1 HOST=127.0.0.1 PORT=3050 npm start。若端口已占用另选端口。打开本机 3050 端口，验证完结束本次演示进程。不要启动真实派单。
- 语音和恢复记录单独在外接卷的 ATM-Recovery-20261228/。RECOVERY.md 是历史线索，ATM-恢复对照.html 可查看上游图片和试听。14 个 MP3 仅属缓存，未提交。不要复制其他项目的恢复材料或导入任何旧密钥。
- 后续一次只交付一个可验证变更。先从最新 main 建工作分支。检查 git status、暂存差异、测试和敏感文件，按仓库策略合并并推送，禁止强推。若认证、测试或保护规则阻塞，保留本地提交和独立备份，如实标记尚未同步。不要把“本地提交”记作“远端备份”。
- 用户明确不需要 2D 和外部小智。上游现有的 Lista 属于旧入口，实施看板时移除并保留旧链接跳转。相机数值、角色样例及指标布局为本轮提出的方案，可根据实测调整。
