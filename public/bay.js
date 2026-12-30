import { tr } from "./i18n.js";
import { recreation } from "./recreation.js";
// Metres in villa space. The sand meets the foot of the boardwalk at -16.
export const slope = { x: -5.45, top: -12.72, end: -16, half: 1.65 };
export const eastSlope = { ...slope, x: 8.04, half: 0.88 };
export const beachY = -0.36;
export function ground(z, x = 0) {
  if (x <= -7.48 && z >= -12.3 && z <= -10.52)
    return beachY * Math.min(1, (-x - 7.48) / 8.46);
  if (x <= -15.94) return beachY;
  if (z >= slope.top) return 0;
  return (
    beachY * Math.min(1, Math.max(0, (slope.top - z) / (slope.top - slope.end)))
  );
}
export const lounges = [
  { x: -6.72, z: -20.3, yaw: -0.48 },
  { x: 6.72, z: -20.3, yaw: 0.48 },
];
export function relative({ x, z, yaw }, side, back) {
  return {
    x: x + side * Math.cos(yaw) + back * Math.sin(yaw),
    z: z - side * Math.sin(yaw) + back * Math.cos(yaw),
  };
}
export const counter = { x: -10.81, y: 1.295, z: -5.19 };
export const tables = lounges.map((bed, i) => ({
  ...relative(bed, i ? 1.01 : -1.01, -0.33),
  y: beachY + 0.64,
}));
export const approach = (bed) => ({
  ...relative(bed, bed.x < 0 ? 1.48 : -1.48, 0.22),
  yaw: bed.yaw + (bed.x < 0 ? 1.38 : -1.38),
  pitch: -0.49,
});

// Keep the walking position at the safe point beside a lounger. Reclining
// changes only the pose, so standing up never lands inside the furniture.
export function beachVisit(play, plan, actors = () => []) {
  const sports = recreation(play);
  let bed = -1,
    cup = "counter",
    sip = 0,
    previous,
    selected,
    pose,
    reclined = false;
  let furniture,
    available = lounges;
  function seats() {
    if (furniture !== plan?.furniture) {
      furniture = plan?.furniture;
      available = lounges.concat(furniture ?? []);
    }
    return available;
  }
  const lounger = (q) => !q.kind || q.kind === "deck";
  const wide = (q) => q.kind === "sofa" || q.kind === "bench";
  const occupied = (q) =>
    actors().some(
      ({ motion: m, agent }) =>
        agent?.state !== "offline" &&
        [m?.at, m?.goal, m].some((pt) => pt && near(q, pt, 0.64)),
    );
  const sameRow = (a, b) => a.kind === b.kind && a.row === b.row;
  const canStretch = (q) =>
    !wide(q) || !plan.furniture.some((s) => sameRow(s, q) && occupied(s));
  function rest(p, lie) {
    reclined = lie;
    pose = selected;
    if (lie && wide(selected)) {
      const row = plan.furniture.filter((s) => sameRow(s, selected));
      pose = {
        ...row[Math.floor(row.length / 2)],
        yaw: selected.kind === "bench" ? -Math.PI / 2 : 0,
      };
      if (selected.kind === "sofa") pose.x += 0.24;
    }
    p.yaw = pose.yaw;
    p.pitch = lie ? -0.25 : -0.17;
    play("fabric");
  }
  function stand(p) {
    bed = -1;
    pose = selected = undefined;
    reclined = false;
    Object.assign(p, previous);
  }
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) <= r;
  function actions(p) {
    const face = (q, r) =>
      near(p, q, r) &&
      p.pitch < 0.55 &&
      (q.x - p.x) * -Math.sin(p.yaw) + (q.z - p.z) * -Math.cos(p.yaw) >
        0.45 * Math.hypot(q.x - p.x, q.z - p.z);
    const list = seats();
    let chair = bed,
      best = Infinity;
    if (bed < 0)
      list.forEach((q, i) => {
        if (!face(q, lounger(q) ? 1.88 : 1.68)) return;
        // Aim below the counter to select a stool instead of the coffee.
        if (q.kind === "stool" && face(counter, 1.72) && p.pitch > -0.39)
          return;
        const dx = q.x - p.x,
          dz = q.z - p.z,
          d = Math.hypot(dx, dz);
        const score =
          d + 1.55 * (1 + (dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / d);
        if (score >= best || occupied(q)) return;
        if (q.kind && plan?.visible && !plan.visible(p, q)) return;
        best = score;
        chair = i;
      });
    const table =
      bed >= 0
        ? bed < tables.length
          ? bed
          : -1
        : tables.findIndex((q) => face(q, 1.42));
    const spot = (bed >= 0 ? selected.kind === "stool" : face(counter, 1.72))
      ? "counter"
      : table >= 0
        ? table
        : null;
    const transfer = spot !== null && (cup === spot || cup === "hand");
    const move = transfer ? (cup === "hand" ? tr("放下咖啡") : tr("拿起咖啡")) : null;
    return {
      chair,
      spot,
      primary:
        bed >= 0
          ? tr("起身")
          : chair >= 0
            ? lounger(list[chair])
              ? tr("躺下")
              : tr("坐下")
            : move,
      secondary: chair >= 0 ? move : null,
      drink: cup === "hand",
    };
  }
  function posture() {
    if (bed < 0) return null;
    if (reclined) return tr("坐起");
    if (!canStretch(selected)) return null;
    if (lounger(selected) || wide(selected)) return tr("躺下");
    return selected.kind === "stool" ? tr("放松") : tr("靠躺");
  }
  // With both hands full, only a seat can take E. Skip nearby sports,
  // counter transfers and reclining until the animal is put down.
  function sit(p, chair, lap) {
    if (bed >= 0) stand(p);
    else {
      bed = chair;
      previous = { yaw: p.yaw, pitch: p.pitch };
      selected = seats()[bed];
      rest(p, !lap && lounger(selected));
    }
  }
  // The keyboard and the HUD share one set of context-dependent actions.
  function commands(p) {
    if (visit.pet?.held) {
      return {
        e: bed >= 0 ? tr("抱着起身") : actions(p).chair >= 0 ? tr("抱着坐下") : null,
        f: tr("抚摸"),
        r: tr("放下动物"),
      };
    }
    if (sports.activity) return sports.choices(p);
    const a = actions(p);
    return {
      e:
        (bed < 0 ? sports.choices(p).e : null) ??
        (a.drink && a.chair < 0 ? null : a.primary),
      f: a.drink ? (sip ? tr("品尝中…") : tr("喝一口")) : posture(),
      r:
        a.secondary ??
        (a.drink
          ? a.spot !== null
            ? tr("放下咖啡")
            : tr("收起咖啡")
          : cup === "bag"
            ? tr("取出咖啡")
            : null),
    };
  }
  function use(key, p) {
    if (visit.pet?.held) {
      if (key !== "e") return false;
      const { chair } = actions(p);
      if (chair < 0) return false;
      sit(p, chair, true);
      return true;
    }
    if (sports.activity) return sports.use(key, p);
    if (key === "e" && bed < 0 && sports.choices(p).e) {
      if (sip || !sports.use(key, p)) return false;
      if (sports.activity && cup === "hand") cup = "bag";
      return true;
    }
    const a = actions(p);
    if (key === "r" && !sip && !a.secondary) {
      if (cup !== "hand" && cup !== "bag") return false;
      cup = cup === "bag" ? "hand" : (a.spot ?? "bag");
      play("cup");
      return true;
    }
    if (bed >= 0 && !sip && (key === "space" || (key === "f" && !a.drink))) {
      if (!reclined && !canStretch(selected)) return false;
      rest(p, !reclined);
    } else if (key === "f" && a.drink && !sip) {
      sip = 1.35;
      play("sip");
    } else if (key === "e" && a.chair >= 0) {
      sit(p, a.chair, false);
    } else if (
      !sip &&
      ((key === "r" && a.secondary) || (key === "e" && a.primary))
    ) {
      cup = cup === "hand" ? a.spot : "hand";
      play("cup");
    } else return false;
    return true;
  }
  const visit = {
    commands,
    sports,
    actions,
    use,
    checkSeat(p) {
      if (
        selected &&
        ((selected.kind && !plan?.furniture.includes(selected)) ||
          occupied(selected))
      )
        stand(p);
      else if (reclined && !canStretch(selected)) rest(p, false);
    },
    get seat() {
      return pose;
    },
    get reclined() {
      return reclined;
    },
    get bed() {
      return bed;
    },
    get cup() {
      return cup;
    },
    get sipping() {
      return sip > 0;
    },
    advance(dt) {
      sip = Math.max(0, sip - dt);
      return Math.sin((Math.PI * sip) / 1.35);
    },
  };
  return visit;
}
