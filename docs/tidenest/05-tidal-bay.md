# 05 · 潮汐湾，一座能走到海边的办公室

> 早期设计记录。请参阅[当前使用指南](README.md)。

2026-12-29 · 设计提案。下图是用内置 imagegen 生成的美术与交互参考。当前实拍见[海滨别墅](04-coastal-villa.md)和[潮汐湾第一版](06-tidal-bay-walk.md)。下文保留完整设想，部分按键与活动尚未实现。

## 一杯咖啡的时间

![从遮阳伞下看向办公室，右上角收到阻塞提示](concepts/tidal-bay.png)

你在咖啡吧接了一杯拿铁。沿着泳池左边的木坡道走下去，鞋底声从清脆变得轻软。澄提着鞋在水边散步，林戴着耳机坐在遮阳伞下。你选了旁边的空位，把咖啡搁在小圆桌上，接过一颗冰椰子。低头能看见手上的水珠和脚边的沙。

右上角亮起一颗琥珀色的小圆点。**林 · 任务阻塞　回办公室 →**。林收起饮料往回走。你可以看着他走完这段路，也可以点一下，直接在办公室看关联任务。看完点「回到躺椅」，海风吹着伞上的流苏，咖啡还在桌上。

到了傍晚，按 V 拉开镜头。你看见自己的草帽、凉鞋和挎包，包扣上别着刚在海边捡的粉色扇贝。沿栈桥去钓鱼，身后办公室的灯一盏盏亮起来。

![第三人称从钓台回望玻璃别墅，玩家持竿，橘色夕阳落在水面](concepts/tidal-pier.png)

**体验目标**　坐在海边时，一眼就知道办公室在哪。团队有事时，一次点击能看到发生了什么。回来时，可以接着做手里的事。

## 同一个人，两种距离

在形象工作室增加「我」。沿用团队的纵向方圆脸、柔和下巴和蓬松分层头发，给自己选发型、肤色、衣服和配饰。室内卷袖衬衫，户外可加草帽、贝壳包。玩家有独立形象，不占 20 个 Agent 工位，也不会出现在团队统计里。

| 场景 | 第一人称 | 第三人称 |
| --- | --- | --- |
| 行走 | 平视时留足视野，低头看见衣摆、腿和鞋。走动时手臂轻摆 | 越肩跟随，滚轮拉远到全身。站定后可绕到正面看表情 |
| 拿咖啡 | 手伸向杯套，杯子离开台面。喝时只短暂抬到画面下沿 | 能看到另一只手扶杯、低头轻吹和喝完后的表情 |
| 沙发与躺椅 | 视线跟着身体降低，坐姿看见膝盖，躺下看见脚尖。允许转头看同事 | 可绕到侧面，拍下两个人靠在伞下的画面 |
| 游泳与垂钓 | 看见划水的手臂或握住鱼竿的双手，地平线保持平稳 | 游泳看得到浮标边界，钓鱼看得到整根鱼竿和浮漂 |

按 **I** 进入漫游、**WASD** 移动、**空格** 在陆地跳跃、鼠标环视。**V** 原地切换镜头，保留朝向、姿势和手中物。切换到第三人称时，墙壁和伞面会让镜头前移。第一人称隐藏自己的头和头发，保留身体与影子。提供减少动态选项，关闭走路晃动、乘浪起伏和长距离镜头飞行。

### 手怎么用

- 靠近并对准目标才出现一句动作提示，例如「E 拿咖啡」「E 坐下」「E 捡起」。沿用人物互动的视线遮挡检查，隔着玻璃不能拿。点提示也能操作。
- **E** 操作眼前对象，**F** 使用手中物。拿着杯子对准沙发，E 坐下，F 仍然喝咖啡。对准空桌时 E 放下，桌上显示同一只杯子。两件物品靠得近时只高亮当前目标。
- 首版做带握点的物品。杯身、椰子和钓竿分别定义抓握姿势，手伸到位时再转移物品。握手、拿竿或下水需要空手时，提供「放到旁边再继续」。没有可用位置就保留原物并提示。
- 椅子有坐点、起身点和边桌。占用后其他人会找空位。按 E 起身，先检查落脚处，避免站进桌子或别人身体里。Esc 先关闭正在看的菜单，再按现有规则退出漫游。

## 从别墅到海湾

沿用单层办公室，海在场景的负 Z 方向。保留中轴水景和泳池，两边各留一条能走回来的路。下图从入口朝海看，左右与室内布局一致。

```text
                         外海 · 远帆
             浮标围出的游泳区             钓台
                    浅水湾                 │
      椰树与躺椅 ── 贝壳潮线 ── 散步道 ── 木栈桥
          │                               │
       缓坡道 ──── 海景露台 · 泳池 ──── 缓坡道
          │                               │
    咖啡吧与沙发 ── 共享办公区 ── 会议室与独立办公室
                       入口
```

| 地点 | 值得停下来的细节 | 可以做什么 |
| --- | --- | --- |
| 咖啡吧与沙发 | 杯口有热气，靠窗座位能望到海 | 接咖啡、靠坐、和路过的人打招呼 |
| 椰林休息区 | 留出能晒到太阳的空椅，伞下成对摆放条纹躺椅、小圆桌和饮料箱 | 放杯子、拿椰子、躺下看船、与同事并排休息 |
| 潮线 | 浪退后露出贝壳，湿沙上的脚印被下一波浪抹掉 | 捡起、翻看，选一枚别在包上，其他可摆进个人办公室的小展架 |
| 浅水湾 | 水色随深度变化，浮标和钓线分居两侧 | 从趟水自然过渡到游泳，停下漂浮。随时点「回岸」，无体力倒计时 |
| 栈桥 | 岸边能看见鱼影，日落后亮起小灯 | 借竿、抛线、浮漂下沉时收线。记录鱼种后放流，错过也没有损失 |

先用晴天验证从室内到岸边的光照。第二张图展示的黄昏可先做成可选时段。以后加天气时，阴雨天让更多人去咖啡吧，雨停后在潮线上留下水洼。天气只影响环境和休息偏好。

## 让同事有自己的休息习惯

沿用现有空闲轮休逻辑。给每个成员按稳定 ID 分配轻微的地点偏好，喜欢咖啡的人会靠窗坐，喜欢海风的人常去栈桥。偶尔两人一起散步。发型和衣服沿用绑定形象，离开工位也能认出是谁。

- **只有在线、空闲且快照有效的成员能开始短休。** 开会、执行、排队和阻塞都优先于休息。短休是本地动画，不能用于考勤或推断真实工作状态。
- 20 人时先试同时最多 4 人短休，其中最多 2 人下沙滩，至少给玩家留一张躺椅。小团队轮流出门，避免所有工位同时空掉。首版只让成员在陆地活动。
- 出发前预留空位，满座换地点。有新工作立即更新任务状态、取消原路线、释放座位，再沿最近坡道返岗。开会优先去会议室。离线、切组或布局重建时清理预约。
- 「找成员」跟随最新目的地，标明「海边休息」「正在返岗」等场景动作。工作状态独立显示。成员仍在路上时，任务详情已经可以看。

## 右上角的消息

| 观察到的变化 | 显示与行为 |
| --- | --- |
| 新增阻塞或执行失败 | 琥珀色「林 · 任务阻塞」或「林 · 执行失败」。保留到查看或状态解除，优先显示 |
| 可靠观察到同一任务从未完成变为 done | 青绿色「澄 · 任务完成」。短暂显示后收入消息列表，连续完成合并成一条 |
| 只观察到一次运行成功 | 仅可写「执行成功」。默认收进列表，若同一关联任务已提示完成则合并 |
| 首屏、重连、过期或历史不全 | 首屏与重连建立基线。过期时显示「连接中断，状态可能已变化」。无法确认的变化不补报，列表说明覆盖范围 |

最多展开一条卡片，其余显示数量。默认静音，不朗读标题，不强制切镜。卡片只露出成员和事件类型。没有负责人时显示小队名称。支持只看阻塞和失败。使用文字和图形辅助区分状态。

1. **查看**　有鼠标时点击「回办公室」。锁定指针时按 **N** 暂停移动，释放鼠标并聚焦消息，Enter 打开，Esc 收起。浏览器释放指针时区分查看消息与主动退出漫游。
2. **定位**　同一页面切回别墅全景，选中对应成员的分组，高亮工位，打开只读详情。成员还在路上时标注位置。没有关联人或记录已不可见时显示现有摘要和更新时间。先复核最新快照，阻塞已解除就明确说明。
3. **返回**　顶部保留「回到躺椅」「回到岸边」或「继续钓鱼」。查看多条通知共用一个返回点。切镜只暂停玩家，快照和同事照常更新。另有「留在办公室」可明确结束这次外出。

返回点仅保存在当前页面和工作区。坐着时保留座位、镜头、手中物和桌面物件。游泳时先停在最近的安全浅滩，钓鱼时自动收线，已记入图鉴的鱼不重复计数。原地点失效时回到最近安全步道并提示。切换工作区时清空临时状态。

## 建议先做的可玩版本

**拿一杯咖啡 → 走下沙滩 → 躺下 → 收到阻塞 → 看任务 → 回到躺椅。** 第一轮用模拟事件，完成这条路线就能同时检验手感、空间和消息是否打扰人。

| 顺序 | 实现范围 | 验收方式 |
| --- | --- | --- |
| 1 · 一次完整往返 | 玩家身体、双视角、咖啡、单侧坡道、一组躺椅和边桌、模拟阻塞、原位返回 | 手持和放下各试一次。两种镜头下重复往返，杯子始终只有一个，座位不冲突，鼠标锁定和拖动都可用 |
| 2 · 团队生活 | 沙发、椰子、双侧动线、Agent 轮休、只读通知 | 用 1、6、20 人快照检查占位、会议打断、路上返岗和重连去重。没有历史权限时不报任务完成 |
| 3 · 海湾活动 | 贝壳与展架、游泳、栈桥钓鱼、黄昏 | 浅深水交界不反复切状态，游泳或上鱼时可查看消息，回来无卡死、无重复收藏 |

### 接现有 Three.js 项目时

- 在 `public/walk-controls.js` 区分漫游、互动菜单、消息焦点和办公室临时查看。复用 `public/social.js` 的近距离选择。玩家和现有角色共享造型部件，镜头共用一个姿态与持物状态。
- `public/coast.js` 的沙岛与海面目前承担布景作用。先在 `public/walk.js` 补可走坡面、地表高度和水深，移动近岸装饰船。手动移动、自动带路与 `public/villa-life.js` 使用同一条通路，泳池与海湾分开判定。
- `public/villa.js` 复用现有快照和 `public/events.js` 的检测逻辑。当前成功事件对应执行记录。任务完成需另按任务 ID 和状态变化识别，不能依据列表消失、首次出现的历史记录或单次执行结果。服务端未提供 done 历史时保持降级，不扩大数据权限。
- 不往真实工作区写入休息、收藏、已读或互动动作。验收先用本机 DEMO 和合成快照。分别记录室内、海边、移动时的帧率与近景遮挡，低配优先减少远景、反射和阴影开销。

<details>
<summary>概念图生成提示词 · 内置 imagegen</summary>

第一张为原创场景，第二张使用第一张作场景和画风参考。图中人物、状态和任务提示均为虚构示例。

#### 第一人称 · 午后

An original 16:9 wide, beautifully art-directed immersive gameplay concept frame for a cozy 3D seaside office life sim. A single continuous sunny location, no split panels. Camera just behind a seated adult player's eyes in first person on a wood and ivory striped canvas chaise, looking diagonally across a luminous sheltered turquoise bay back at their office villa, relaxed on the shoreline. In the bottom foreground the player can see their own foreshortened bare lower legs in teal shorts and sandal-clad feet resting on the chaise, and at lower right their one small rounded stylized right hand holding a freshly opened green coconut with a bent straw and orange slice. At lower left a little round teak side table with a coral scallop shell and takeaway coffee cup. A golden parasol edge frames the very top left corner. All one coherent natural first-person perspective.
Midground left, a charming young adult coworker with soft sculpted chestnut bob, orange beret and sage green pinafore is strolling barefoot toward the water with her sandals in hand. A second dark-haired chibi adult coworker in turquoise headphones and navy hoodie lounges with a drink in the shade of another parasol. Expressive designer toy proportions, about 3 heads tall, delicate rounded tapered faces, glossy eyes, layered sculpted curls, detailed soft fabric. Behind them a short broad wooden boardwalk gently rises up the pale sand to a grand modern one-storey glass office villa occupying the upper left and center. Gracefully soaring ivory curved roof and high arched glass clerestory in the center, lower wings, oak sun louvers and clear full-height glass, open central deck, hints of seafoam office seats and desktop monitors inside, slender palms. Right half opens onto rippling mint shallows curling onto the sand with a thin sparkling foam edge, a distant swimmer near a string of yellow marker buoys, a tiny fishing jetty extending from the middle distance, a sailboat and hazy green rocky island under a clear blue sky with a few wispy clouds and seagulls. Warm slanting late-afternoon sunshine, dappled palm shadow, tactile premium stylized 3D miniature craftsmanship, luminous bounce lighting and contact shadows, bright airy peaceful palette, highly readable spatial depth, inviting leisurely atmosphere. No photorealism.
One discreet in-game notification floats in the upper RIGHT against clear sky, inset from edges: a compact warm white rounded rectangle with a small amber alert dot, dark teal sans serif exact simplified Chinese line “林 · 任务阻塞” and below it “回办公室 →”. No other lettering anywhere, no watermark, no border, no other HUD.

#### 第三人称 · 黄昏

Use the reference as art direction and location continuity for a second ORIGINAL 16:9 cinematic gameplay frame from the same cozy high-end stylized 3D game. Change the camera entirely. This time show THIRD-PERSON full-body follow camera on the wooden fishing jetty across the little bay, slightly elevated three-quarter profile view of the player with the curved beach and villa behind. A single continuous immersive landscape, absolutely no collage and no text or UI.
The focus is an adorable adult chibi player, with the same designer-toy proportions as the orange beret coworker, standing fully visible just LEFT of center at the edge of the pier, facing to the right, leisurely holding a simple wooden fishing rod with both hands. Short tousled chocolate brown hair, straw sun hat with an orange band, large glossy warm brown eyes, softly tapered round cheeks and happy smile, open ivory linen shirt over teal t-shirt, teal shorts, brown double strap sandals matching the reference, little woven crossbody pouch with pink shell pin. Player occupies about 55% of image height, both feet clearly ON the jetty. A fine continuous fishing line arcs from the rod tip to a single small red-white bobber in sparkling shallow azure water on the right, visible little silver fish under the surface, small ripples. Wooden pier foreground boards and mooring posts with coiled rope, a green coconut drink on a crate.
Middle distance on left: the same ivory roofed sweeping glass seaside office with visible rows of desks and monitors, a short broad boardwalk, palms, the golden parasols with striped loungers on a white sandy crescent, the two tiny recognizable coworkers with orange beret and turquoise headphones by the loungers. Mid-right and background: calm clean sea to the horizon, distant island and sailboat, with a beautiful peach and lavender early sunset reflecting on water and gentle new amber lights glowing inside the office. Warm rim light, sculpted soft fabrics, luminous little waves, artful cozy composition, clear silhouettes, high end tactile 3D render. Retain the reference world's polished, rounded, three-dimensional and slightly anime faces. No first-person hands or feet in foreground. No notifications or text or branding.

</details>
