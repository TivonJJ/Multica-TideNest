import * as T from "three";

import { period } from "./local-weather.js";
export { period };

const palette = {
  dawn: [0xffdac0, 0x8499cf, 0xffc198, 0xffdfd1, 0x96b7cc, 1.28, 1.15, 0.72, 9],
  day: [0xfff3d7, 0x6acbff, 0xfff0d2, 0xfdf7ef, 0xffffff, 1.57, 1.83, 1.2, 0],
  dusk: [0xffb06f, 0x7267b2, 0xff9d53, 0xffc6a9, 0xb589a2, 1.03, 1.57, 0.6, 16],
  night: [
    0x364977, 0x091431, 0xa5bbff, 0x819ce6, 0x244069, 0.63, 0.58, 0.38, 36,
  ],
};
export function climate({ scene, sky, sea, sun, fill, hemi, palms }) {
  const group = new T.Group();
  scene.add(group);
  const lamps = [-10, 0, 10].map((x) => {
    const lamp = new T.PointLight(0xffc382, 0, 12, 1.65);
    lamp.position.set(x, 3.7, 0);
    group.add(lamp);
    return lamp;
  });
  const orb = new T.Mesh(
    new T.SphereGeometry(1, 32, 20),
    new T.MeshBasicMaterial({ fog: false }),
  );
  group.add(orb);
  function field(vertices, material, lines = false) {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    const obj = lines
      ? new T.LineSegments(g, material)
      : new T.Points(g, material);
    group.add(obj);
    return obj;
  }
  const stars = [];
  for (let i = 0; i < 820; i++) {
    const a = i * 2.4,
      y = 4 + ((i * 3.23) % 78),
      r = Math.sqrt(85 ** 2 - y * y);
    stars.push(Math.cos(a) * r, y, Math.sin(a) * r);
  }
  const starscape = field(
    stars,
    new T.PointsMaterial({
      color: 0xfff5da,
      size: 1.8,
      sizeAttenuation: false,
      fog: false,
    }),
  );
  const drops = [],
    glass = [];
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 60 - 30,
      z = Math.random() * 60 - 32;
    if (Math.abs(x) < 14.6 && Math.abs(z) < 8.8) continue;
    drops.push(x, 0, z, x, 0, z);
  }
  const rain = field(
    drops,
    new T.LineBasicMaterial({
      color: 0xdeefff,
      transparent: true,
      opacity: 0.43,
      depthWrite: false,
    }),
    true,
  );
  rain.frustumCulled = false;
  for (let i = 0; i < 970; i++) {
    const s = i % 2 ? 1 : -1;
    glass.push(
      s * 14.31,
      0,
      Math.random() * 16.5 - 8.25,
      s * (8.05 + Math.random() * 6.1),
      0,
      -8.29,
    );
  }
  const beads = field(
    glass,
    new T.PointsMaterial({
      color: 0xcaf6ff,
      size: 0.024,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  );
  beads.frustumCulled = false;
  const flakes = field(
    drops.slice(0, 3000),
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.068,
      transparent: true,
      opacity: 0.83,
      depthWrite: false,
    }),
  );
  flakes.frustumCulled = false;
  let mode, skyType, wet, storm, power;
  function set(light, weather) {
    if (mode === light && skyType === weather) return;
    mode = light;
    skyType = weather;
    wet = weather === "rain" || weather === "storm";
    storm = weather === "storm";
    const dim = weather !== "clear";
    flakes.visible = weather === "snow";
    const night = mode === "night",
      day = mode === "day";
    const [low, high, key, ambient, ocean, h, k, f, warm] = palette[mode];
    const grey = new T.Color(storm ? 0x344560 : 0x879cab);
    const tint = (c) =>
      new T.Color(c).lerp(grey, dim ? (night ? 0.18 : 0.74) : 0);
    const p = sky.attributes.position,
      c = sky.attributes.color;
    const top = tint(high);
    for (let i = 0; i < p.count; i++) {
      const color = tint(low).lerp(
        top,
        T.MathUtils.smoothstep(p.getY(i), -6, 37),
      );
      c.setXYZ(i, color.r, color.g, color.b);
    }
    c.needsUpdate = true;
    scene.background.copy(top);
    scene.fog.color.copy(tint(day ? 0xd5f7ff : low));
    sea.material.color.copy(tint(ocean));
    hemi.color.set(ambient);
    hemi.groundColor.set(night ? 0x998bb4 : 0xfbd4b3);
    hemi.intensity = h * (dim ? 0.78 : 1);
    sun.color.set(key);
    sun.position.set(mode === "dusk" ? 21 : -13, day ? 23 : 10, day ? 8 : -15);
    power = k * (dim ? 0.35 : 1);
    fill.intensity = f;
    for (const l of lamps) l.intensity = warm + (dim ? 10 : 0);
    orb.visible = !day && !dim;
    orb.scale.setScalar(night ? 2.9 : 4.3);
    orb.position.set(mode === "dusk" ? 26 : -25, night ? 15 : 7, -65);
    orb.material.color.set(night ? 0xfff7de : 0xffe08b);
    starscape.visible = night && !dim;
    rain.visible = beads.visible = wet;
  }
  function tick(t) {
    const strike =
      storm && t > 0 ? Math.max(0, 1 - Math.abs((t % 19) - 8) * 1.65) : 0;
    sun.intensity = power + strike * 1.25;
    palms.forEach((p, i) => {
      p.rotation.z = (storm ? 0.085 : 0.018) * Math.sin(t * 1.3 + i * 2);
    });
    if (flakes.visible) {
      const f = flakes.geometry.attributes.position;
      for (let i = 0; i < f.count; i++)
        f.setXYZ(
          i,
          drops[i * 3] + 0.32 * Math.sin(t + i),
          11 - ((i * 1.13453 + t * 1.32) % 12),
          drops[i * 3 + 2],
        );
      f.needsUpdate = true;
    }
    if (!wet) return;
    const p = rain.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 2) {
      const y = 11 - ((i * 1.13453 + t * (storm ? 13 : 8)) % 12);
      p.setY(i, y);
      p.setXYZ(i + 1, p.getX(i) + (storm ? 0.18 : 0.05), y - 0.34, p.getZ(i));
    }
    p.needsUpdate = true;
    const b = beads.geometry.attributes.position;
    for (let i = 0; i < b.count; i++)
      b.setY(
        i,
        3.7 - ((i * 0.31839 + t * (0.025 + (i % 9) ** 2 * 0.002)) % 3.6),
      );
    b.needsUpdate = true;
  }
  return {
    set,
    tick,
    get storm() {
      return storm;
    },
  };
}

// Filtered noise, entirely local. No audio context until the user opts in.
import { onAudioGesture } from "./audio-settings.js";
function rainSound() {
  let ctx, gain, filter;
  return (on, storm, enable = false) => {
    if (enable && on && !ctx && window.AudioContext) {
      ctx = new AudioContext();
      gain = ctx.createGain();
      gain.gain.value = 0;
      filter = ctx.createBiquadFilter();
      const src = ctx.createBufferSource();
      src.buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const samples = src.buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = 2 * Math.random() - 1;
      src.loop = true;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
    }
    if (!ctx) return;
    if (enable) ctx.resume().catch(() => {});
    filter.frequency.value = storm ? 1200 : 2200;
    gain.gain.setTargetAtTime(
      on ? (storm ? 0.16 : 0.074) : 0,
      ctx.currentTime,
      0.08,
    );
  };
}
export function skyControls(getModel, redraw) {
  const $ = (id) => document.getElementById(id);
  const time = $("dayTime"),
    weather = $("weather"),
    sound = $("rainSound"),
    sync = rainSound();
  const resolved = () =>
    weather.value === "auto"
      ? (weather.dataset.resolved ?? "clear")
      : weather.value;
  const raining = () => ["rain", "storm"].includes(resolved());
  let active = false,
    unlocked = false;
  onAudioGesture(() => {
    unlocked = true;
    update();
  });
  function update() {
    const day =
      time.value === "auto" ? period(new Date().getHours()) : time.value;
    const model = getModel();
    model?.set(day, resolved());
    sync(
      active && sound.checked && raining(),
      model?.storm,
      unlocked && sound.checked,
    );
    redraw();
  }
  sound.onchange = update;
  weather.addEventListener("skyupdate", update);
  window.addEventListener("pagehide", () => sync(false));
  update();
  return {
    enter(value) {
      if (value !== active) {
        active = value;
        update();
      }
    },
    get wet() {
      return raining() || resolved() === "snow";
    },
  };
}
