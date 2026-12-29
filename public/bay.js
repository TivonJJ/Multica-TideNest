import { recreation } from "./recreation.js";
// Metres in villa space. The sand meets the foot of the boardwalk at -16.
export const slope = { x: -5.45, top: -12.72, end: -16, half: 1.65 };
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
export function beachVisit(play) {
  const sports = recreation(play);
  let bed = -1,
    cup = "counter",
    sip = 0,
    previous;
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) <= r;
  function actions(p) {
    const face = (q, r) =>
      near(p, q, r) &&
      p.pitch < 0.55 &&
      (q.x - p.x) * -Math.sin(p.yaw) + (q.z - p.z) * -Math.cos(p.yaw) >
        0.45 * Math.hypot(q.x - p.x, q.z - p.z);
    const chair = bed >= 0 ? bed : lounges.findIndex((q) => face(q, 1.88));
    const table = bed >= 0 ? bed : tables.findIndex((q) => face(q, 1.42));
    const spot = face(counter, 1.72) ? "counter" : table >= 0 ? table : null;
    const transfer = spot !== null && (cup === spot || cup === "hand");
    const move = transfer ? (cup === "hand" ? "放下咖啡" : "拿起咖啡") : null;
    return {
      chair,
      spot,
      primary: bed >= 0 ? "起身" : chair >= 0 ? "躺下" : move,
      secondary: chair >= 0 ? move : null,
      drink: cup === "hand",
    };
  }
  // The keyboard and the HUD share one set of context-dependent actions.
  function commands(p) {
    if (sports.activity) return sports.choices(p);
    const a = actions(p);
    return {
      e:
        (bed < 0 ? sports.choices(p).e : null) ??
        (a.drink && a.chair < 0 ? null : a.primary),
      f: a.drink ? (sip ? "品尝中…" : "喝一口") : null,
      r:
        a.secondary ??
        (a.drink
          ? a.spot !== null
            ? "放下咖啡"
            : "收起咖啡"
          : cup === "bag"
            ? "取出咖啡"
            : null),
    };
  }
  function use(key, p) {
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
    if (key === "f" && a.drink && !sip) {
      sip = 1.35;
      play("sip");
    } else if (key === "e" && a.chair >= 0) {
      if (bed >= 0) {
        bed = -1;
        Object.assign(p, previous);
      } else {
        bed = a.chair;
        previous = { yaw: p.yaw, pitch: p.pitch };
        p.yaw = lounges[bed].yaw;
        p.pitch = -0.31;
        play("fabric");
      }
    } else if (
      !sip &&
      ((key === "r" && a.secondary) || (key === "e" && a.primary))
    ) {
      cup = cup === "hand" ? a.spot : "hand";
      play("cup");
    } else return false;
    return true;
  }
  return {
    commands,
    sports,
    actions,
    use,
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
}
