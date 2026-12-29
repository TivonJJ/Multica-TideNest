# 11 · 姓名、点选与沙盒对话

[八人全景](previews/contact-office.png) · [阻塞草稿](previews/contact-preview.png) · [沙发坐姿](previews/contact-sofa.png)

## 找到成员

- 形象工作室右侧「显示姓名」、漫游右上角「姓名」和原 3D 办公室工具栏的「姓名」控制同一个偏好。首次默认开启，同源标签页同步，刷新保留。沙盒启动器每次使用全新临时浏览器和端口，重开时恢复默认。
- 别墅中单击姓名或人物打开[右侧成员抽屉](14-member-drawer.md)，双击进入面对面，关闭姓名仍能点人。橙色表示有阻塞任务。拥挤时标签会侧移或隐藏，悬停可展开长名字。漫游只标记附近成员。单人和特写保留原来的姓名标题。
- 左键拖动水平环绕，右键拖动平移，滚轮缩放，双击空白处复位。俯仰保留地平线和俯视边界。漫游锁定时用准星点人，也可以走近后按 E 在轮盘顶部选「对话」。通过右侧「成员」和「与所选成员对话」可联系其他分组的成员。
- 等待决策且没有其他工作的成员可去沙发短休。会议、返岗与短休沿用原来的寻路，座位和表演不会改写 Multica。点猫、狗、蜥蜴或海鸥出现气泡，在「系统设置」的「声音」页勾选「动作音效」可听叫声。打球和钓鱼等活动优先响应原来的操作。

## 给指定 Agent 发消息

普通演示和 `npm run sandbox` 可查看快照、切换收件人、写草稿。使用 `npm run sandbox:chat` 单独开启真实对话。仅限已登录的本机 Multica 桌面配置及唯一匹配的 atm-sandbox 工作区。启动器打开临时浏览器，关闭窗口即结束。

1. 点成员，核对「发送给」和「关联阻塞」。如有多项可切换，也可以选「不关联任务」。对话模式下读取任务描述，发送前重查阻塞状态和负责人。
2. 「问原因」和「决策」只填入草稿。可以继续编辑，关联任务时将附上任务编号和标题。草稿按成员保存在当前页面内存中。
3. 点击纸飞机图标才会提交，可能触发 Agent 执行工作。第一次发送会新建会话，后续沿用本次服务中为该成员开启的会话。若需要另起话题，打开「新会话」开关。窗口打开时每三秒刷新，最多显示最近 40 条脱敏消息。可通过抽屉的「历史会话」只读翻阅其他可见会话。
4. 页面不提供直接更改任务状态的接口。收到的回复和真实状态分别展示，状态以看板快照为准。断线或快照过期时暂停发送。出现送达不明时先在 Multica 核实，避免重复提交。

服务端限定本机地址、登录会话、同源 JSON 请求和当前快照中的 Agent。浏览器无法指定服务地址、工作区、访问凭据或任意会话 ID。对话适配参考 [Multica Chat](https://multica.ai/docs/chat) 和 [v0.18.0 服务实现](https://github.com/multica-ai/multica/blob/v0.18.0/server/internal/handler/chat.go)。

## 验证记录

- `npm test` 通过 103 项，覆盖坐姿与膝盖位置、返岗、拾取、跨域和越权拒绝、并发发送和消息脱敏。
- 在本机 `DEMO=1 HOST=127.0.0.1 PORT=3157 npm start` 启动后，使用以下独立 Playwright 检查。对话脚本拦截请求并模拟回复，图片仅使用合成成员。20 人全景检查逐个统计可见姓名。
- `npm run sandbox:chat -- --check` 验证真实沙盒登录、成员加载、会话列表访问和本地会话入口。未创建真实会话，未测试实际发送、Agent 执行和真实回复。

```sh
export NODE_PATH="$(npm root -g)" PORT=3157 HEADED=0
node scripts/check-contact.cjs
node scripts/check-life.cjs
node scripts/check-walk.cjs
node scripts/check-villa.cjs
node scripts/check-studio.cjs
node scripts/check-recreation.cjs
```
