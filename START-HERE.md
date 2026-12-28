# ATM 重装后从这里继续

**2026-12-28 · 首次重建交接**　本轮交付设计规格与可运行的原版代码。新版看板、中文界面、角色、动作、镜头、统计和声音尚未实现。原版界面为葡萄牙语，页面加载 Three.js 需要网络。请先检查当前分支和最近提交，若后续有新进展，以验证过的实现为准。

## 直接交给下一次 Codex 或 Kiro 的话

> 请先阅读 START-HERE.md、ATM-PRD-and-Technical-Spec.md 和 docs/atm/ 下三份规格。只在当前 ATM 仓库工作，不动其他项目。先核实当前状态，再从第一个未完成的验收项继续。第一阶段优先中文只读看板、数据适配和演示测试，然后用一个工作岛打磨人物与镜头。不要实现 2D、像素办公室或小智联动。每项完成后运行相关测试，检查提交边界，提交、合并到 main、推送并核对远端。保留可回退的历史。

## 已确认的选择与参考

- [产品总览](ATM-PRD-and-Technical-Spec.md) · [看板与指标](docs/atm/01-dashboard.md) · [空间与镜头](docs/atm/02-studio.md) · [实现与验收](docs/atm/03-delivery.md)
- 本仓库为 TivonJJ/Multica-Agent-Office。重建自 [cspgabriel/agent-office-3d](https://github.com/cspgabriel/agent-office-3d) 的 efd4142fc6d8e57c4372a1e7e2132e9f889b3de7。旧定制版只在本机开发，未找回其完整代码。根目录 README 和 docs 原版截图仅作基线。保留 LICENSE、模型许可与 THIRD_PARTY_NOTICES.md。
- 最后一次基线检查记录为 23 个 Node 测试、演示接口返回 28 个模拟 Agent。重装后在仓库根目录用 Node.js 22.13+ 运行 npm test，再用 DEMO=1 HOST=127.0.0.1 PORT=3050 npm start。若端口已占用另选端口。打开本机 3050 端口，验证完结束本次演示进程。不要启动真实派单。
- 语音和恢复记录单独在外接卷的 ATM-Recovery-20261228/。RECOVERY.md 是历史线索，ATM-恢复对照.html 可查看上游图片和试听。14 个 MP3 仅属缓存，未提交。不要复制其他项目的恢复材料或导入任何旧密钥。
- 后续一次只交付一个可验证变更。先从最新 main 建工作分支。检查 git status、暂存差异、测试和敏感文件，按仓库策略合并并推送，禁止强推。若认证、测试或保护规则阻塞，保留本地提交和独立备份，如实标记尚未同步。不要把“本地提交”记作“远端备份”。
- 用户明确不需要 2D 和外部小智。上游现有的 Lista 属于旧入口，实施看板时移除并保留旧链接跳转。相机数值、角色样例及指标布局为本轮提出的方案，可根据实测调整。
