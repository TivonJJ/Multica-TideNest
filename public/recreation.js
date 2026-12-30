import { tr } from "./i18n.js";
// The walking graph ends at pool coping. Activity coordinates are independent
// of the saved approach so every exit (including a new route) lands on dry ground.
export const curb = 22.85;
export const pools = [{ x: 0, z: -12.54, w: 6.72, d: 4.12 }];
export const shower = { x: 4.94, z: -11.06 };
export const court = {
  x: 0,
  z: -20.75,
  half: 2.66,
  depth: 3.96,
  yaw: Math.PI / 2,
};
export const pier = { x: -21.34, z: -7.24, yaw: Math.PI / 2, pitch: -0.21 };
export const shells = [
  { x: -21.26, z: -14.56, name: tr("珊瑚扇贝"), color: 0xfa8467 },
  { x: -19.62, z: -11.72, name: tr("奶油海螺"), color: 0xffebba },
  { x: -21.51, z: -9.64, name: tr("紫罗兰贝"), color: 0xb399ff },
  { x: -17.82, z: -15.9, name: tr("橘纹贝"), color: 0xffa832 },
  { x: -20.53, z: -4.35, name: tr("珍珠贝"), color: 0xf5c2d5 },
];
export const destinations = {
  pool: { x: 0.5, z: -9.63, yaw: 0.17, pitch: -0.35 },
  shower: { x: shower.x + 1.06, z: shower.z, yaw: Math.PI / 2, pitch: 0.04 },
  volley: { x: 2.8, z: -18.1, yaw: 0.81, pitch: -0.1 },
  reef: { x: -20.15, z: -14.5, yaw: Math.PI / 2, pitch: -0.73 },
  fishing: { ...pier },
};
const clamp = (v, max) => Math.max(-max, Math.min(max, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const nearestPool = (p) =>
  pools.find(
    (pool) =>
      Math.hypot(
        Math.max(0, Math.abs(p.x - pool.x) - pool.w / 2),
        Math.max(0, Math.abs(p.z - pool.z) - pool.d / 2),
      ) < 1.24,
  );

// Short rallies with a moving opponent. Each arc is integrated analytically,
// including the tip of the jump, so a slow frame cannot tunnel through the sand.
export function volleyball(play = () => {}) {
  let arc;
  const match = {
    you: 0,
    rival: 0,
    hit: 0,
    botHit: 0,
    phase: "serve",
    message: tr("先到 3 分"),
    rally: 0,
    best: 0,
    smash: false,
    feedback: 0,
    player: { x: 0, z: 2.56 },
    bot: { x: 0, z: -2.56 },
    ball: { x: 0, z: 1.9, y: 1.12 },
  };
  function launch(x, z, duration, phase) {
    arc = { from: { ...match.ball }, x, z, duration, time: 0 };
    match.phase = phase;
    play(phase === "away" && match.smash ? "spike" : "volley");
    match.landing = x;
    match.rally++;
    match.best = Math.max(match.best, match.rally);
  }
  function point(won) {
    if (won) match.you++;
    else match.rival++;
    const over = Math.max(match.you, match.rival) >= 3;
    match.phase = over ? "over" : "serve";
    match.message = over
      ? won
        ? tr("你赢了！")
        : tr("陪练获胜")
      : won
        ? tr("得分！")
        : tr("没接到球");
    match.rally = 0;
    match.smash = false;
    match.feedback = 0;
    match.bot.x = 0;
  }
  match.canSpike = () =>
    match.ready() &&
    match.ball.y > 1.03 &&
    Math.abs(match.ball.x - match.player.x) < 0.84;
  match.strike = (spike = false) => {
    if (spike && !match.canSpike()) {
      if (match.phase === "return") match.feedback = 0.46;
      return;
    }
    if (match.phase === "over") {
      match.you = match.rival = match.best = 0;
      match.phase = "serve";
      match.message = tr("新一局");
      return;
    }
    if (match.phase !== "serve" && !match.ready()) return;
    match.hit = 0.4;
    match.feedback = 0;
    match.smash = spike;
    if (spike) {
      launch(match.bot.x >= 0 ? -2.34 : 2.34, -2.56, 0.86, "away");
      return;
    }
    const x = match.player.x;
    // Reach the wings to attack crosscourt. A central serve is returned.
    const aim = clamp(-x * 1.25 + (match.rally ? 0 : 0.18), 2.36);
    launch(aim, -2.56, 1.24 - 0.088 * Math.abs(x), "away");
  };
  match.ready = () =>
    match.phase === "return" &&
    match.ball.z > 1.25 &&
    match.ball.y < 2.4 &&
    Math.abs(match.ball.x - match.player.x) < 1.02;
  match.update = (dt, keys) => {
    const m = match;
    m.feedback = Math.max(0, m.feedback - dt);
    m.hit = Math.max(0, m.hit - dt);
    m.botHit = Math.max(0, m.botHit - dt);
    m.player.x = clamp(
      m.player.x +
        dt *
          3.8 *
          (Number(keys.has("KeyW") || keys.has("KeyD")) -
            Number(keys.has("KeyS") || keys.has("KeyA"))),
      court.half - 0.28,
    );
    if (m.phase === "serve" || m.phase === "over") {
      Object.assign(m.ball, {
        x: m.player.x,
        y: 1.12,
        z: m.player.z - 0.66,
      });
      return;
    }
    const b = m.ball;
    // Slow down the descending ball briefly so the prompt is actionable.
    arc.time +=
      dt * (m.phase === "return" && arc.time > arc.duration * 0.74 ? 0.45 : 1);
    const t = Math.min(1, arc.time / arc.duration);
    b.x = arc.from.x + (arc.x - arc.from.x) * t;
    b.z = arc.from.z + (arc.z - arc.from.z) * t;
    b.y =
      arc.from.y * (1 - t) +
      0.17 * t +
      Math.max(8, 0.5 * 13 * arc.duration ** 2) * t * (1 - t);
    if (m.phase === "away") {
      const speed =
        m.rally === 1
          ? 2.28
          : m.smash
            ? 1.38
            : 1.46 + Math.min(0.24, m.you * 0.08);
      m.bot.x += clamp(arc.x - m.bot.x, dt * speed);
      if (
        b.z < -1.48 &&
        Math.abs(m.bot.x - b.x) < 0.8 &&
        b.y <= 2.1 &&
        b.y > 0.19
      ) {
        m.botHit = 0.4;
        // Target the open half rather than hitting back to a stationary player.
        const side =
          Math.abs(m.player.x) > 0.54
            ? -Math.sign(m.player.x)
            : (m.you + m.rival + Math.floor(m.rally / 2)) % 2
              ? 1
              : -1;
        const pressure = Math.min(1, (m.you + m.rally - 1) / 6);
        launch(
          side * (1.88 + 0.32 * pressure),
          2.88,
          1.52 - 0.19 * pressure,
          "return",
        );
        return;
      }
    }
    if (t === 1) point(m.phase === "away");
  };
  return match;
}

const fish = [
  { name: tr("银鲳"), color: 0xa2d9e8, length: 22, fight: 0.82 },
  { name: tr("小黄鱼"), color: 0xffb13c, length: 17, fight: 0.68 },
  { name: tr("蓝鳍鲹"), color: 0x4a9fcf, length: 35, fight: 1 },
];
export function recreation(play, random = Math.random) {
  let activity = null,
    hint = "",
    timeout = 0;
  const collected = new Set();
  let caught = 0,
    record = 0;
  function note(message) {
    hint = message;
    timeout = 3;
  }
  function target(p) {
    if (dist(p, shower) < 1.25) return { type: "shower", label: tr("打开花洒") };
    const pool = nearestPool(p);
    if (pool) return { type: "pool", pool, label: tr("下水游泳") };
    if (
      Math.abs(p.x - court.x) < court.depth + 0.57 &&
      Math.abs(p.z - court.z) < court.half + 0.64
    )
      return { type: "volley", label: tr("沙滩排球 · 挑战 AI") };
    const shell = shells.find((s) => !collected.has(s) && dist(s, p) < 1.66);
    if (shell) return { type: "shell", shell, label: tr("拾取") + shell.name };
    if (dist(p, pier) < 2.23)
      return { type: "fishing", label: tr("西岸垂钓 · 拿起鱼竿") };
    return null;
  }
  function choices(p) {
    const a = activity;
    if (!a) return { e: target(p)?.label };
    if (a.type === "fishing")
      return {
        f: {
          idle: tr("甩竿"),
          cast: tr("收线"),
          wait: tr("收线"),
          bite: tr("提竿！"),
          fight: tr("按住收线"),
          land: tr("放流"),
        }[a.phase],
        r: tr("放回鱼竿"),
      };
    if (a.type === "pool") return { f: tr("加速划水"), r: tr("上岸") };
    if (a.type === "shower") return { e: tr("关花洒"), r: tr("结束冲洗") };
    return {
      f:
        a.game.phase === "serve"
          ? tr("发球")
          : a.game.phase === "over"
            ? tr("再来一局")
            : tr("击球"),
      r: tr("退出比赛"),
    };
  }
  function stop(p) {
    if (!activity) return;
    Object.assign(p, activity.saved);
    activity = null;
    timeout = 0;
  }
  function use(key, p) {
    const a = activity;
    if (!a) {
      const t = target(p);
      if (key !== "e" || !t) return false;
      if (t.type === "shell") {
        collected.add(t.shell);
        note(
          tr("拾获 ") +
            t.shell.name +
            " · " +
            collected.size +
            " / " +
            shells.length,
        );
        return true;
      }
      activity = { ...t, saved: { ...p }, time: 0, phase: "idle" };
      timeout = 0;
      if (t.type === "pool") {
        const pool = t.pool;
        activity.position = {
          x: clamp(p.x, pool.w / 2 - 0.72),
          z: pool.z + clamp(p.z - pool.z, pool.d / 2 - 0.86),
        };
        p.yaw = Math.atan2(activity.position.x, activity.position.z - pool.z);
        p.pitch = -0.17;
        activity.boost = activity.sound = activity.stroke = 0;
        play("swim");
      }
      if (t.type === "shower") {
        activity.position = shower;
        p.yaw = Math.PI / 2;
        p.pitch = -0.08;
        play("swim");
      }
      if (t.type === "volley") {
        activity.game = volleyball(play);
        p.yaw = 0;
        p.pitch = -0.12;
      }
      if (t.type === "fishing") {
        activity.position = pier;
        p.yaw = pier.yaw;
        p.pitch = pier.pitch;
      }
      return true;
    }
    if (key === "r" || (key === "e" && a.type === "shower")) {
      stop(p);
      return true;
    }
    if (key === "spike" && a.game) {
      a.game.strike(true);
      return true;
    }
    if (key !== "f") return false;
    if (a.type === "pool") {
      a.boost = 1;
      return true;
    }
    if (a.type === "volley") {
      a.game.strike();
      return true;
    }
    if (a.type !== "fishing") return false;
    if (a.phase === "idle") {
      a.phase = "cast";
      a.time = 0;
      a.wait = 2.1 + random() * 5.4;
      a.tension = a.progress = a.pulse = a.reel = 0;
      a.fish = null;
      timeout = 0;
    } else if (a.phase === "bite") {
      a.perfect = a.time - a.wait <= 0.65;
      a.phase = "fight";
      a.time = 0;
      a.fish = fish[Math.floor(random() * fish.length)];
      a.length = a.fish.length + Math.floor(11 * random());
      a.tension = a.perfect ? 0.19 : 0.26;
      a.progress = a.perfect ? 0.095 : 0;
      a.pulse = 0.36;
      a.slack = 0;
      a.tug = random() * Math.PI * 2;
      a.side = Math.cos(a.tug) >= 0 ? 1 : -1;
      a.lateral = 0;
      a.steer = 0;
      a.sound = 0.6;
    } else if (a.phase === "fight") {
      a.pulse = 0.36;
      return true;
    } else {
      if (a.phase === "land")
        note(a.fish.name + tr(" · 已放流　共 ") + caught + tr(" 尾"));
      else note(tr("提前收线 · 再试一次"));
      a.phase = "idle";
      a.time = 0;
    }
    play("reel");
    return true;
  }
  function reel(a, dt, keys) {
    a.pulse = Math.max(0, a.pulse - dt);
    a.pulling = keys.has("KeyF") || keys.has("ReelPointer") || a.pulse > 0;
    const tug = (1 + Math.sin(a.time * 3.4 + a.tug)) / 2;
    // The fish changes direction in bursts. Counter-steering buys slack.
    a.side =
      Math.cos(Math.floor(a.time / 1.55) * Math.PI + a.tug) >= 0 ? 1 : -1;
    a.lateral += (a.side - a.lateral) * (1 - Math.exp(-dt * 4));
    a.steer = (Number(keys.has("KeyA")) - Number(keys.has("KeyD"))) * a.side;
    a.tension = Math.max(
      0,
      a.tension +
        dt *
          (a.pulling
            ? 0.24 + 0.22 * tug * a.fish.fight - 0.13 * a.steer
            : -0.64),
    );
    if (a.pulling) {
      a.progress = Math.min(
        1,
        a.progress + dt * (0.34 - 0.09 * tug * a.fish.fight + 0.045 * a.steer),
      );
      a.reel += dt * 11;
      a.sound -= dt;
      if (a.sound <= 0) {
        play("reel");
        a.sound = 1.2;
      }
    } else a.progress = Math.max(0, a.progress - dt * 0.042 * tug);
    a.slack = a.tension === 0 ? a.slack + dt : 0;
    if (a.tension >= 1 || a.slack > 2.6) {
      a.phase = "idle";
      note(
        a.tension >= 1 ? tr("线断了 · 张力过高时松开 F") : tr("鱼脱钩了 · 记得收线"),
      );
    } else if (a.progress >= 1) {
      caught++;
      a.personalBest = a.length > record;
      record = Math.max(record, a.length);
      a.phase = "land";
      a.time = 0;
      play("swim");
    }
  }
  function advance(p, dt, keys) {
    timeout = Math.max(0, timeout - dt);
    const a = activity;
    if (!a) return;
    a.time += dt;
    if (a.game) {
      a.game.update(dt, keys);
      a.position = {
        x: court.x + a.game.player.z,
        z: court.z - a.game.player.x,
      };
    }
    if (a.type === "pool") {
      const x = Number(keys.has("KeyD")) - Number(keys.has("KeyA")),
        z = Number(keys.has("KeyS")) - Number(keys.has("KeyW"));
      a.moving = !!(x || z || a.boost);
      const forward = a.boost && !x && !z ? -1 : z;
      const step =
        (dt * (a.boost ? 2.85 : 1.6)) / Math.max(1, Math.hypot(x, forward));
      const s = Math.sin(p.yaw),
        c = Math.cos(p.yaw),
        pool = a.pool,
        q = a.position;
      q.x = clamp(q.x + step * (c * x + s * forward), pool.w / 2 - 0.84);
      q.z =
        pool.z +
        clamp(q.z - pool.z + step * (c * forward - s * x), pool.d / 2 - 0.84);
      // Integrate, so a boost or a stop never reverses the stroke clock.
      a.stroke += dt * (a.boost ? 8.3 : a.moving ? 6 : 2.3);
      a.boost = Math.max(0, a.boost - dt);
      a.sound -= dt;
      if (a.moving && a.sound <= 0) {
        play("swim");
        a.sound = 1.5;
      }
    }
    if (a.type === "fishing" && a.phase !== "idle") {
      if (a.phase === "fight") return reel(a, dt, keys);
      if (a.phase === "land") return;
      if (a.time > a.wait + 2.2) {
        a.phase = "idle";
        a.time = 0;
        note(tr("鱼游走了 · 可以重新甩竿"));
      } else if (a.time >= a.wait) {
        if (a.phase !== "bite") play("swim");
        a.phase = "bite";
      } else if (a.time > 0.62) a.phase = "wait";
    }
  }
  function status(p) {
    const a = activity;
    if (timeout > 0) return hint;
    if (!a)
      return p.x < -16
        ? tr("贝壳 ") +
            collected.size +
            " / " +
            shells.length +
            tr("　钓获 ") +
            caught +
            tr(" 尾")
        : "";
    if (a.game) {
      const g = a.game;
      const msg =
        g.phase === "return"
          ? g.ready()
            ? g.canSpike()
              ? tr("现在击球！空格扣球 / F 接球")
              : tr("现在击球！按 F 接球")
            : g.feedback
              ? tr("错过扣球时机 · 绿圈按 F")
              : Math.abs(g.landing - g.player.x) < 0.65
                ? tr("站稳接球 · 等待绿圈")
                : g.landing < g.player.x
                  ? tr("← A 向左接球")
                  : tr("D 向右接球 →")
          : g.phase === "away"
            ? g.smash
              ? tr("精准扣球！快速过网")
              : tr("过网 · 留意陪练回球")
            : g.message;
      if (g.phase === "over") return msg + tr(" · 最长 ") + g.best + tr(" 拍");
      return g.phase === "serve" ? tr("AI 陪练 · ") + msg + tr(" · A / D 移动") : msg;
    }
    if (a.type === "pool") return tr("WASD 游动 · 松开漂浮");
    if (a.type === "shower") return tr("露天冲洗中");
    if (a.phase === "fight")
      return a.tension >= 0.73
        ? tr("张力过高！松开 F")
        : (a.perfect && a.time < 1 ? tr("精准提竿！") : "") +
            (a.pulling ? tr("收线中") : tr("按住 F 收线")) +
            " · " +
            (a.steer > 0
              ? tr("控竿成功")
              : a.side > 0
                ? tr("← A 向左控竿")
                : tr("D 向右控竿 →"));
    if (a.phase === "land")
      return (
        tr("上鱼！") +
        a.fish.name +
        " · " +
        a.length +
        tr(" 厘米") +
        (a.personalBest ? tr(" · 新纪录！") : "")
      );
    return {
      idle:
        tr("钓获 ") +
        caught +
        tr(" 尾 · ") +
        (record ? tr("最长 ") + record + " cm" : tr("等浮漂下沉再提竿")),
      cast: tr("抛线中"),
      wait: tr("等待咬钩…"),
      bite: tr("咬钩了！按 F 提竿"),
    }[a.phase];
  }
  return {
    use,
    choices,
    stop,
    advance,
    status,
    collected,
    get activity() {
      return activity;
    },
    get caught() {
      return caught;
    },
    get moving() {
      return !!activity || timeout > 0;
    },
  };
}
