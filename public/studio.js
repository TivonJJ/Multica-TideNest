import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { createRio } from "./rio.js";
import { arrange, frame } from "./framing.js";
import {
  buildFloor,
  workstation,
  signal,
  animate,
  lightStatus,
} from "./island.js";
const V = T.Vector3;
export function createOffice(host, { onSelect }) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.035, 2200);
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const canvas = renderer.domElement;
  host.append(canvas);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.78;
  controls.maxDistance = 130;
  controls.maxPolarAngle = Math.PI * 0.49;
  const hemi = new T.HemisphereLight(0xffffff, 0xe5d6ce),
    ambient = new T.AmbientLight(0xfff1dc),
    sun = new T.DirectionalLight();
  scene.add(
    hemi,
    ambient,
    sun,
    sun.target,
    new T.HemisphereLight(0xfff9ee, 0xe7dae8, 1.1),
  );
  const rio = createRio(scene, { hemi, ambient, sun, shoreline: true });
  rio.root.rotation.y = Math.PI;
  rio.root.position.z = 102;
  const light = new T.DirectionalLight(0xfff5dc, 1.35);
  light.position.set(-6, 38, -6);
  light.target.position.set(0, 26, 0);
  scene.add(light, light.target);
  renderer.shadowMap.enabled = true;
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.normalBias = 0.012;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const bar = document.createElement("div");
  bar.className = "shots";
  bar.innerHTML =
    '<button data-mode="1">1 全景</button><button data-mode="2">2 小组</button><button data-mode="3">3 工位</button><button data-mode="4">4 跟随</button><button data-step="-1" aria-label="上一组">‹</button><span></span><button data-step="1" aria-label="下一组">›</button><select aria-label="选择成员"></select><output></output>';
  host.append(bar);
  const picker = bar.querySelector("select"),
    note = bar.querySelector("output");
  const actors = new Map(),
    ray = new T.Raycaster(),
    pointer = new T.Vector2();
  let dirty = true;
  controls.addEventListener("change", () => (dirty = true));
  let floor,
    layout,
    signature,
    selected,
    index = 0,
    mode = 1,
    paused = true,
    flight,
    grouping,
    last = 0,
    manual = false;
  function select(id) {
    selected = actors.has(id) ? id : null;
    picker.value = selected ?? "";
    if (selected) index = actors.get(selected).seat.island;
  }
  function shot(next, instant = false) {
    if (!layout) return;
    const actor = actors.get(selected);
    if (next > 2 && !actor) {
      note.textContent = "请先选择成员";
      return;
    }
    dirty = true;
    mode = next;
    manual = false;
    note.textContent = actor ? actor.label.textContent : "";
    bar.querySelector("span").textContent =
      "岛 " + (index + 1) + " / " + layout.islands.length;
    for (const b of bar.querySelectorAll("[data-mode]"))
      b.setAttribute("aria-pressed", Number(b.dataset.mode) === mode);
    const f = frame(mode, camera.aspect, layout, index, actor?.seat);
    const to = new V(...f.position),
      aim = new V(...f.target);
    to.y += 26;
    aim.y += 26;
    flight = {
      start: camera.position.clone(),
      from: controls.target.clone(),
      to,
      aim,
      fov: f.fov,
      initial: camera.fov,
      t: 0,
    };
    if (instant || reduce.matches) move(1);
  }
  function move(dt) {
    const f = flight;
    f.t = reduce.matches ? 1 : Math.min(1, f.t + dt / 0.8);
    const k = f.t * f.t * (3 - 2 * f.t);
    camera.position.lerpVectors(f.start, f.to, k);
    camera.position.y +=
      Math.sin(Math.PI * k) * Math.min(3, f.start.distanceTo(f.to) * 0.26);
    controls.target.lerpVectors(f.from, f.aim, k);
    camera.fov = T.MathUtils.lerp(f.initial, f.fov, k);
    camera.updateProjectionMatrix();
    controls.update();
    if (f.t === 1) flight = null;
  }
  function focus(id) {
    select(id);
    if (!selected) {
      note.textContent = "当前建筑中未找到成员";
      return;
    }
    shot(3);
  }
  function choose(id) {
    focus(id);
    onSelect(id);
  }
  picker.onchange = () => {
    if (picker.value) choose(picker.value);
    else {
      select(null);
      onSelect(null);
      shot(1);
    }
  };
  bar.onclick = (e) => {
    if (e.target.dataset.mode) shot(+e.target.dataset.mode);
    if (e.target.dataset.step) {
      index =
        (index + Number(e.target.dataset.step) + layout.islands.length) %
        layout.islands.length;
      select(null);
      onSelect(null);
      shot(2);
    }
  };
  window.addEventListener("keydown", (e) => {
    if (
      paused ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest("input,select,textarea,[contenteditable]")
    )
      return;
    if (/^[1-4]$/.test(e.key)) shot(+e.key);
  });
  controls.addEventListener("start", () => {
    dirty = true;
    flight = null;
    manual = true;
    bar
      .querySelectorAll("[data-mode]")
      .forEach((b) => b.setAttribute("aria-pressed", "false"));
    note.textContent = "自由视角";
  });
  let start;
  canvas.onpointerdown = (e) => {
    start = [e.clientX, e.clientY];
  };
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      1 - ((e.clientY - r.top) / r.height) * 2,
    );
    ray.setFromCamera(pointer, camera);
    let obj = ray
      .intersectObjects([...actors.values()].map((v) => v.root))
      .find((h) => {
        for (let p = h.object; p; p = p.parent) if (!p.visible) return false;
        return true;
      })?.object;
    while (obj && !obj.userData.id) obj = obj.parent;
    return obj?.userData.id;
  }
  canvas.onclick = (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 5) {
      const id = pick(e);
      if (id) choose(id);
    }
  };
  canvas.ondblclick = (e) => {
    if (!pick(e)) shot(1);
  };
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(host.clientWidth, host.clientHeight);
    if (!manual) shot(mode, !flight);
  }
  new ResizeObserver(resize).observe(host);
  function update(data) {
    dirty = true;
    const agents = data.agents.filter(
      (a) =>
        grouping?.mode !== "um" ||
        (grouping.groupBy === "machine"
          ? a.machine
          : a.machine + " · " + a.provider) === grouping.key,
    );
    const next = arrange(agents),
      key = JSON.stringify(next.seats);
    if (signature !== key) {
      signature = key;
      layout = next;
      for (const v of actors.values()) v.label.remove();
      actors.clear();
      if (floor) scene.remove(floor);
      floor = buildFloor(scene, layout);
      const w = layout.width / 2 + 2,
        d = layout.depth / 2 + 2;
      rio.setMasks([{ x0: -w, x1: w, z0: 102 - d, z1: 102 + d }]);
      const extent = Math.hypot(w, d);
      Object.assign(light.shadow.camera, {
        left: -extent,
        right: extent,
        top: extent,
        bottom: -extent,
      });
      light.shadow.camera.updateProjectionMatrix();
      picker.replaceChildren(new Option("选择成员", ""));
      for (const seat of layout.seats) {
        const v = workstation(floor, seat);
        v.label = document.createElement("button");
        v.label.className = "seat-name";
        v.label.onclick = () => choose(seat.id);
        host.append(v.label);
        actors.set(seat.id, v);
      }
      index = 0;
      select(selected);
      if (!selected) mode = 1;
      resize();
    }
    for (const a of agents) {
      const v = actors.get(a.id);
      v.agent = a;
      if (!v.option) {
        v.option = new Option(a.name, a.id);
        picker.add(v.option);
      }
      const [state, color] = signal(a);
      v.label.textContent =
        (a.blocked.length && state !== "阻塞" ? "◆ 阻塞 / " : "") +
        state +
        " · " +
        a.name;
      v.label.classList.toggle("attention", !!a.blocked.length);
      v.body.visible = a.state !== "offline";
      lightStatus(v, color);
    }
    if (!manual && selected)
      note.textContent = actors.get(selected).label.textContent;
  }
  function draw(ms) {
    if (paused || !floor || (reduce.matches && !dirty)) return;
    dirty = false;
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    const t = reduce.matches ? 0 : ms / 1000;
    if (!reduce.matches) rio.tick(t);
    sun.position.copy(sun.userData.dir).multiplyScalar(40);
    for (const v of actors.values()) animate(v, t);
    if (flight) move(dt);
    else if (!manual && mode === 4 && selected) {
      const v = actors.get(selected);
      const delta = v.root
        .getWorldPosition(new V())
        .add(new V(0, 0.95, -0.36 * v.seat.side))
        .sub(controls.target)
        .multiplyScalar(1 - Math.exp(-7 * dt));
      if (!reduce.matches && delta.lengthSq() > 1e-8) {
        controls.target.add(delta);
        camera.position.add(delta);
        controls.update();
      }
    }
    camera.updateMatrixWorld();
    const occupied = [];
    const width = canvas.clientWidth,
      height = canvas.clientHeight;
    for (const [id, v] of actors) {
      const close = !manual && mode === 3;
      const target = actors.get(selected);
      // Clear only the foreground seat between the lens and the selected face.
      const offset = target
        ? (v.seat.x - target.seat.x) * target.seat.cameraSide
        : 0;
      v.root.visible = !(
        close &&
        target &&
        target.seat.island === v.seat.island &&
        v.seat.side === target.seat.side &&
        offset > 0 &&
        offset < 2
      );
      const show =
        v.root.visible &&
        (mode === 2
          ? v.seat.island === index
          : mode === 1 && (id === selected || v.agent.blocked.length));
      v.label.hidden = true;
      if (!show || occupied.length >= 6) continue;
      const pos = new V(v.seat.x, 27.76, v.seat.z).project(camera);
      const x = ((pos.x + 1) * width) / 2,
        y = ((1 - pos.y) * height) / 2;
      if (
        Math.abs(pos.z) > 1 ||
        x < 80 ||
        x > width - 80 ||
        y < 36 ||
        occupied.some((p) => Math.abs(x - p.x) < 168 && Math.abs(y - p.y) < 32)
      )
        continue;
      occupied.push({ x, y });
      v.label.hidden = false;
      v.label.style.transform =
        "translate(" + x + "px," + y + "px) translate(-50%,-100%)";
    }
    renderer.render(scene, camera);
    host.dataset.shot = manual ? "free" : String(mode);
  }
  reduce.addEventListener("change", () => {
    dirty = true;
  });
  renderer.setAnimationLoop(draw);
  return {
    update,
    focus,
    setSelected: select,
    setCampus(next) {
      grouping = next;
    },
    setPaused(value) {
      paused = value;
      if (!value) resize();
    },
    overview() {
      shot(1, true);
    },
  };
}
