# TideNest 双风格角色

[验收截图](previews/vrm/README.md) · [原有互动](08-gestures.md) · [动作轮盘](10-wheel.md) · [会议与消息](20-meeting-inbox.md)

## 从成员到画面

1. `characters.js` 的 `characterRegistry` 用 Agent ID 记住角色。先恢复已有分配，再把新成员分给当前用量最少的造型。手动选择会更新本机分配，并通知同源打开的其他页面。模拟成员不写入存储。
2. `cast.js` 读取该角色的 Q 版默认装扮，用户已保存的搭配优先。角色预设决定二次元模型。切换画风时，Q 版的详细装扮不会被覆盖。主理人的二次元形象固定为岚。
3. `villa.js` 在启用二次元风格时动态导入 `villa-cast.js`。同一套模板共享几何和材质，成员分别持有骨骼、表情权重和发丝惯性。加载失败时释放模板并退回 Q 版。
4. 工位、漫游、对话和会议都使用原有角色状态。每帧先执行移动、坐姿和交互，再把同一组关节动作交给 `cast-motion.js` 转到 VRM 骨骼。手部道具和接触点最后按当前手骨的世界位置对齐。镜头、座位、任务、声音和权限属于原来的场景逻辑。

## 扩展方式

| 要增加的内容 | 改动位置 | 检查重点 |
| --- | --- | --- |
| 成员造型 | 在 `characters.js` 定义 ID、性别和 Q 版装扮，在 `cast-rig.js` 登记同名模型，更新试衣间合影和测试 | 默认装扮通过 `validStyle`，旧 ID 保持不变，记录素材授权 |
| 新动作 | 在对应玩法模块写入 `motion` 和 `limbs`，再由 `applyMotion` 处理骨骼轴向及例外 | 站立、坐姿、行走、减少动态效果和切换画风 |
| 新表情 | `face.js` 的 `reactFace` 记录表情名，`cast-motion.js` 映射到 VRM 表情通道 | 重置上个成员用到的全部通道，测试多人复用同一模型 |
| 临时演员 | 使用 `castPool()?.present(actor, time)`，结束后调用 `actor.cast?.dispose()` | 留住真实成员的状态，切换画风时由池统一撤销临时模型 |
| 道具 | 先计算肩、肘和腕，再从 `cast.hands` 取手骨。Q 版继续用 `limbs[i].wrist` | 第一人称和第三人称切换，拿起、放下和取消动作 |
| 个人声音 | `voice.js` 的 `voiceProfile(agentId)` 读取本机中文提示的语速和音高 | 复用角色、改名和切换画风后保持同一份设置 |

通知头像由独立临时演员渲染，缓存按装扮、角色和表情区分。只在新通知到来时拍摄。举起、抱摔和擂台使用临时演员，结束或中断后按最新快照恢复。泳池换装仅作用于主理人，抛入泳池的成员保留工作服。

## 验证

在本机 DEMO 服务上运行。浏览器检查使用独立无头实例。对话和会议测试拦截写请求并使用模拟响应。

```sh
npm test
export NODE_PATH="$(npm root -g)" PORT=3163 HEADED=0
node scripts/check-cast.cjs
node scripts/check-vrm.cjs
node scripts/check-character-mode.cjs
for style in q vrm; do
  for scene in walk contact day bay recreation life; do
    CHARACTERS="$style" node "scripts/check-$scene.cjs" || exit 1
  done
done
```

`SHOTS` 可指向已创建的截图目录。默认动作回归使用系统减少动态效果。给 `check-life.cjs` 设置 `ANIMATE=1` 可检查连续动作。

## 后续验收重点

- 对比 8、12、20 位成员下的帧时间、显存、首次加载和反复切换后的资源释放。目前二次元模式保留原有动作骨架及 Q 版几何，泳装也有独立模板。
- 校准不同身高与家具的接触点，检查握手、杯口、鱼竿、长发和三尾在大幅动作中的穿插。当前使用预设形变，未实现完整布料物理。
- 个人音效包与 Azure 音色可沿用 Agent ID。当前只在用户开启语音时朗读固定短句，不向外部服务发送工作区文字。Azure 服务、每人独立的录音或音效包尚未接入。
