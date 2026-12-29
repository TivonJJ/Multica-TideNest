# TideNest · 海滨试衣间

先看合影中的身高和比例，再看每个人对话时的眼神、笑容和工位坐姿。所有图片均由试衣间页面直接截图。点击缩略图查看原图。

![合影，从左至右为澜、岚和莓](team.png)

## 澜 · 产品负责人 · 墨青通勤套装

![澜 · 产品负责人 · 墨青通勤套装，海边对话](rui-talk.png)

| 全身 | 特写 | 工位 | 收到鼓励 |
| --- | --- | --- | --- |
| ![全身](rui-full.png) | ![特写](rui-face.png) | ![工位](rui-desk.png) | ![微笑](rui-happy.png) |

## 莓 · 视觉设计师 · 蔷薇花边洋裙

![莓 · 视觉设计师 · 蔷薇花边洋裙，海边对话](mei-talk.png)

| 全身 | 特写 | 工位 | 收到鼓励 |
| --- | --- | --- | --- |
| ![全身](mei-full.png) | ![特写](mei-face.png) | ![工位](mei-desk.png) | ![微笑](mei-happy.png) |

## 岚 · 主理人 · 深海休闲卫衣

![岚 · 主理人 · 深海休闲卫衣，海边对话](lan-talk.png)

| 全身 | 特写 | 工位 | 收到鼓励 |
| --- | --- | --- | --- |
| ![全身](lan-full.png) | ![特写](lan-face.png) | ![工位](lan-desk.png) | ![微笑](lan-happy.png) |

## 手机竖屏

<img src="mobile.png" width="320" alt="390 × 844 的对话布局">

## 本机体验

在项目根目录安装依赖并启动演示服务。

```sh
npm ci
DEMO=1 HOST=127.0.0.1 PORT=3163 node server.mjs
```

- 打开 [合影](http://127.0.0.1:3163/cast.html?view=team)，选择下方名字看单人。拖动旋转，双击复位。右下角可暂停动作。系统开启减少动态效果时默认暂停。
- 在「工位」中拖动环视。在「对话」中选择问候、进度或鼓励，观察表情变化。播放动作时可看向指针、眨眼和模拟口型。
- 角色使用 [VRoid 示例模型](../../../../THIRD_PARTY_NOTICES.md) 和本地 Three.js。试衣间按需加载单人或三人。工位复用别墅家具，对话背景取自别墅渲染。首页和正式成员仍使用原有造型。
- 本地预设台词不调用 Multica 或 Azure。暂未验证 20 人同屏性能、全套漫游动作或动态服装碰撞。

已安装全局 Playwright 和 Chromium 时，可以在另一终端用无头检查重拍截图。省略 `SHOTS` 只执行检查。

```sh
NODE_PATH="$(npm root -g)" PORT=3163 SHOTS=/tmp/tidenest-vrm node scripts/check-vrm.cjs
```
