# 15 · 海滨别墅首页

打开根地址或登录后进入别墅全景。旧的 `/#v=3d` 书签也会进入这里。沙盒启动器只加载一个别墅页面。旧场景代码保留供回归测试，日常导航不再加载。

![海滨别墅首页，演示成员](previews/home-office.png)

- 单击人物或姓名打开[成员详情](14-member-drawer.md)，双击进入面对面。点「沉浸漫游」或按 I 开始漫游。
- 点右侧「成员与工位」图标选择成员、切换分组、设置每组 8、12 或 20 席，也能隐藏姓名。点「形象工作室」编辑当前所选成员或自己的漫游形象。
- 「看板」与「日程」保留原有工作数据。点记录内的「在别墅定位」可前往负责人所在组并打开抽屉。使用浏览器返回可恢复刚才的看板指标筛选。
- [手机竖屏](previews/home-mobile.png)使用更近的镜头。设备不支持 WebGL 时仍可通过顶栏查看看板。

## 验证

自动调试仅使用无头浏览器。用本机 DEMO 服务验证时设置 `NODE_PATH="$(npm root -g)"`、`HEADED=0` 和对应的 `PORT`，阶段完成后分享本机根地址。

- `npm test` 通过 115 项。覆盖默认入口、旧链接和查询参数。
- `scripts/check-home.cjs`、`scripts/check-dashboard.cjs`、`scripts/check-cast.cjs` 验证首页、窄屏、定位、返回和形象编辑。首页仅加载一个画布，未请求旧场景模块。
- `scripts/check-alerts.cjs`、`scripts/check-contact.cjs` 和 `scripts/check-studio.cjs` 验证提示、成员互动及旧场景兼容性。截图仅用合成数据。
- `npm run sandbox -- --check` 与 `npm run sandbox:chat -- --check` 验证已授权沙盒启动和会话列表。未发送消息或创建任务。
