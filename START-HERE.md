# ATM 重装后从这里继续

**2026-12-28 · 第二阶段样片**　中文只读看板已接入本地演示，使用 `npm ci` 安装锁定的 Three.js，然后运行 `DEMO=1 HOST=127.0.0.1 PORT=3050 npm start`。入口为 public/dashboard.js，指标在 public/metrics.js。旧 app.js 仅作参考，不再加载。办公室使用 public/studio.js、island.js 和 framing.js。按 1–4 切换[全景](docs/atm/previews/overview.png)、[小组](docs/atm/previews/group.png)、[工位](docs/atm/previews/desk.png)和[跟随](docs/atm/previews/follow.png)。3、4 需先选人。不要接入真实派单。

- 本轮 `npm test` 通过 28 项，含 28 人模拟快照、并发去重、跨日统计和业务写请求拦截。在演示服务运行时，使用全局 Playwright 和 Chromium 执行 `NODE_PATH="$(npm root -g)" node scripts/check-dashboard.cjs`，验证旧链接、指标过滤、定位与返回、各页签、390px 窄屏、部分记录提示、断线保留及无外部页面请求。
- 尚未验证真实工作区。真实模式按人读取最近 30 条历史，标注部分记录，历史与产出要求启用登录保护。活动来自快照可见的时间记录，未接入完整事件流和交付链接。演示不加载本地外观、会议和确认记录。声音尚未接入。

- 在同一个演示服务上运行 `NODE_PATH="$(npm root -g)" node scripts/check-studio.cjs`。已通过 28 人、六人逐席、抽屉、切岛、连续按键、拖动中断、减少动态和 Esc 返回检查。可选环境变量 SHOTS 指向已存在的截图目录。CI 需 npm ci 安装 three。
- 下一步做第三阶段骨架、离座行走和会议。当前为固定工位，跟随镜头跟踪工位根节点，人员移动尚未验证。近景按座位隐藏前方邻座，尚无通用遮挡检测。新场景不显示上游会议、日程床位和多楼街区，日程仍在看板可用。未做 30 人以上分层和 60 秒帧率验收。

## 直接交给下一次 Codex 或 Kiro 的话

> 请先阅读 START-HERE.md、ATM-PRD-and-Technical-Spec.md 和 docs/atm/ 下三份规格。只在当前 ATM 仓库工作，不动其他项目。先核实当前状态，再从第一个未完成的验收项继续。第一阶段优先中文只读看板、数据适配和演示测试，然后用一个工作岛打磨人物与镜头。不要实现 2D、像素办公室或小智联动。每项完成后运行相关测试，检查提交边界，提交、合并到 main、推送并核对远端。保留可回退的历史。

## 已确认的选择与参考

- [产品总览](ATM-PRD-and-Technical-Spec.md) · [看板与指标](docs/atm/01-dashboard.md) · [空间与镜头](docs/atm/02-studio.md) · [实现与验收](docs/atm/03-delivery.md)
- 本仓库为 TivonJJ/Multica-Agent-Office。重建自 [cspgabriel/agent-office-3d](https://github.com/cspgabriel/agent-office-3d) 的 efd4142fc6d8e57c4372a1e7e2132e9f889b3de7。旧定制版只在本机开发，未找回其完整代码。根目录 README 和 docs 原版截图仅作基线。保留 LICENSE、模型许可与 THIRD_PARTY_NOTICES.md。
- 最后一次基线检查记录为 23 个 Node 测试、演示接口返回 28 个模拟 Agent。重装后在仓库根目录用 Node.js 22.13+ 运行 npm test，再用 DEMO=1 HOST=127.0.0.1 PORT=3050 npm start。若端口已占用另选端口。打开本机 3050 端口，验证完结束本次演示进程。不要启动真实派单。
- 语音和恢复记录单独在外接卷的 ATM-Recovery-20261228/。RECOVERY.md 是历史线索，ATM-恢复对照.html 可查看上游图片和试听。14 个 MP3 仅属缓存，未提交。不要复制其他项目的恢复材料或导入任何旧密钥。
- 后续一次只交付一个可验证变更。先从最新 main 建工作分支。检查 git status、暂存差异、测试和敏感文件，按仓库策略合并并推送，禁止强推。若认证、测试或保护规则阻塞，保留本地提交和独立备份，如实标记尚未同步。不要把“本地提交”记作“远端备份”。
- 用户明确不需要 2D 和外部小智。上游现有的 Lista 属于旧入口，实施看板时移除并保留旧链接跳转。相机数值、角色样例及指标布局为本轮提出的方案，可根据实测调整。
