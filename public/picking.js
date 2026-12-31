import { tr } from "./i18n.js";
import * as T from "three";
import { streetView } from "./walk.js";
import { nameDisplay } from "./name-display.js";

const cries = {
  cat: tr("喵呜～"),
  dog: tr("汪汪！"),
  lizard: tr("咔嗒、咔嗒"),
  gull: tr("啾——"),
  coach: tr("再来一局吧！"),
};
export function pickObject(camera, point, roots) {
  const ray = new T.Raycaster();
  ray.setFromCamera(point, camera);
  for (const hit of ray.intersectObjects(roots)) {
    let o = hit.object;
    while (o?.visible) o = o.parent;
    if (o) continue;
    for (let obj = hit.object; obj; obj = obj.parent)
      if (roots.includes(obj)) return obj;
  }
  return null;
}
export function villaPicking({
  host,
  scene,
  camera,
  canvas,
  walk,
  actors,
  inVilla,
  solo,
  talk,
  openRoom,
  redraw,
}) {
  const $ = (id) => document.getElementById(id);
  const names = $("names"),
    bubble = $("chirp"),
    point = new T.Vector3();
  const visible = nameDisplay($("showNames"), redraw);
  const interactables = [],
    workDisplays = [];
  const privateView = () =>
    inVilla() &&
    streetView(camera.position, walk.active ? walk.position : null);
  const boards = [];
  let indexed = false;
  function indexScene() {
    scene.traverse((o) => {
      if (o.userData.workDisplay) workDisplays.push(o);
      if (o.userData.animal || o.userData.station) interactables.push(o);
      if (o.userData.station) boards.push(o);
    });
    indexed = true;
  }
  const sight = new T.Raycaster();
  function behindBoard(head) {
    if (!walk.active || !boards.length) return false;
    sight.setFromCamera(
      {
        x: (2 * head.x) / host.clientWidth - 1,
        y: 1 - (2 * head.y) / host.clientHeight,
      },
      camera,
    );
    const hit = sight.intersectObjects(boards, false)[0];
    return hit && hit.point.project(camera).z < head.z;
  }
  const buttons = new Map();
  let start, cry, timer, pending;
  function cancel() {
    clearTimeout(pending?.timer);
    pending = null;
  }
  function choose(id) {
    const double = pending?.id === id;
    cancel();
    if (double) {
      talk(id, false);
      return;
    }
    pending = {
      id,
      timer: setTimeout(() => {
        pending = null;
        if (
          !document.querySelector("dialog[open]") &&
          actors().some((v) => v.agent.id === id)
        )
          talk(id, true);
      }, 300),
    };
  }
  window.addEventListener("blur", cancel);
  window.addEventListener("keydown", cancel);
  function feedPet() {
    const kind = cry?.userData.animal;
    if (!cry?.visible || !["cat", "dog"].includes(kind)) return;
    cry.userData.fedUntil = performance.now() + 1250;
    bubble.textContent = "♥　" + cries[kind];
    walk.effect(kind);
    clearTimeout(timer);
    timer = setTimeout(() => {
      cry = null;
      bubble.hidden = true;
      redraw();
    }, 1380);
    redraw();
  }
  bubble.onclick = feedPet;
  function project(root, h) {
    root.getWorldPosition(point);
    point.y += h;
    point.project(camera);
    return {
      x: Math.round(((1 + point.x) * host.clientWidth) / 2),
      y: Math.round(((1 - point.y) * host.clientHeight) / 2),
      z: point.z,
    };
  }
  function frame(active, held) {
    if (!indexed && inVilla()) indexScene();
    camera.updateMatrixWorld();
    const outside = privateView();
    for (const screen of workDisplays) screen.visible = !outside;
    const show = !outside && active && visible() && (inVilla() || !solo());
    names.hidden = !show;
    if (cry) {
      const { x, y, z } = project(
        cry,
        cry.userData.animal === "coach" ? 2.2 : 0.74,
      );
      bubble.hidden = !active || !cry.visible || !inVilla() || Math.abs(z) > 1;
      bubble.style.transform =
        "translate(" + x + "px," + y + "px) translate(-50%,-100%)";
    }
    if (!show) return;
    const ids = new Set(),
      placed = [];
    const width = host.clientWidth,
      height = host.clientHeight;
    const people = actors()
      .filter(
        (v) =>
          v.agent.id !== held &&
          v.body.visible &&
          (!walk.active || v.body.position.distanceTo(camera.position) <= 13),
      )
      .map((v) => ({
        v,
        head: project(v.cast?.head ?? v.head, 0),
        above: project(v.cast?.head ?? v.head, v.cast ? 0.44 : 0.65),
      }))
      .filter(
        ({ head: p }) =>
          Math.abs(p.z) <= 1 &&
          !behindBoard(p) &&
          p.x >= 0 &&
          p.x <= width &&
          p.y >= 0 &&
          p.y <= height,
      );
    const dense = people.length > 12;
    names.classList.toggle("dense", dense);
    for (const { v, head, above } of people) {
      const a = v.agent;

      let b = buttons.get(a.id);
      if (!b) {
        b = document.createElement("button");
        b.onclick = (e) => {
          if (e.detail !== 0) return choose(a.id);
          cancel();
          talk(a.id, true);
        };
        names.append(b);
        buttons.set(a.id, b);
      }
      ids.add(a.id);
      if (b.textContent !== a.name) {
        b.textContent = a.name;
      }
      const run = a.work?.[0];
      const task = run?.issue?.title || run?.about || run?.label;
      const caption = task || a.blocked[0]?.title || "";
      if (b.dataset.task !== caption) {
        b.dataset.task = caption;
        b.title = [a.name, caption].filter(Boolean).join(" · ");
      }
      b.classList.toggle("selectedMember", $("recipient").value === a.id);
      b.classList.toggle("inReach", !!walk.thirdView && !!v.attentive);
      b.classList.toggle("calling", !!v.notice);
      b.classList.toggle("delivered", v.notice === "done");
      b.classList.toggle("blocked", !!a.blocked.length);
      const w = Math.min(
        dense ? 74 : 91,
        Math.max(
          34,
          Array.from(a.name).reduce(
            (n, c) => n + (c.charCodeAt(0) > 255 ? 12 : 7),
            20,
          ),
        ),
      );
      const clamp = (x) => Math.max(w / 2 + 2, Math.min(width - w / 2 - 2, x));
      let left = clamp(above.x),
        top = Math.max(24, above.y);
      const overlaps = (x, y) =>
        placed.some(
          (p) =>
            Math.abs(p.x - x) < (p.w + w) / 2 + 2 && Math.abs(p.y - y) < 21,
        );
      // In a crowded row, try the side of the head before covering the
      // person behind it. Keep the preferred overhead position otherwise.
      const clear = (x, y) =>
        !overlaps(x, y) &&
        !people.some(
          ({ head: p, v: other }) =>
            other !== v &&
            Math.abs(p.x - x) < w / 2 + 12 &&
            Math.abs(p.y - y + 10) < 21,
        );
      if (!clear(left, top)) {
        const side = [-1, 1]
          .map((dir) => clamp(head.x + dir * (w / 2 + 15)))
          .find(
            (x) => Math.abs(x - head.x) > w / 2 + 9 && clear(x, head.y + 7),
          );
        if (side != null) {
          left = side;
          top = head.y + 7;
        } else for (let i = 0; i < 3 && overlaps(left, top); i++) top -= 22;
      }
      b.hidden = top < 23 || overlaps(left, top);
      if (b.hidden) continue;
      placed.push({ x: left, y: top, w });
      b.style.transform =
        "translate(" + left + "px," + top + "px) translate(-50%,-100%)";
    }
    for (const [id, b] of buttons)
      if (!ids.has(id)) {
        b.remove();
        buttons.delete(id);
      }
  }
  function click(e) {
    if ($("talk").open || walk.inspecting || walk.carriedId) return false;
    const bounds = canvas.getBoundingClientRect();
    const pointer =
      document.pointerLockElement === canvas || document.documentElement.hasAttribute("data-native-look")
        ? { x: 0, y: 0 }
        : {
            x: (2 * (e.clientX - bounds.left)) / bounds.width - 1,
            y: 1 - (2 * (e.clientY - bounds.top)) / bounds.height,
          };
    const who = privateView()
      ? []
      : actors().filter((v) => v.agent.id !== "local:visitor");
    const roots = who.map((v) => v.body);
    if (inVilla()) roots.push(...interactables);
    const target = pickObject(camera, pointer, roots);
    if (!target) {
      cancel();
      return false;
    }
    if (target.userData.station) {
      cancel();
      openRoom(target.userData.station);
      return true;
    }
    if (target.userData.animal) {
      cancel();
      const kind = target.userData.animal;
      if (walk.active && walk.petMenu(target)) return true;
      if (cry === target && ["dog", "cat"].includes(kind)) {
        feedPet();
        return true;
      }
      target.userData.attentionUntil = performance.now() + 1500;
      cry = target;
      clearTimeout(timer);
      bubble.textContent =
        cries[kind] + (["cat", "dog"].includes(kind) ? tr(" · 喂食") : "");
      if (kind !== "coach") walk.effect(kind);
      timer = setTimeout(() => {
        cry = null;
        bubble.hidden = true;
      }, 1450);
      redraw();
    } else choose(who.find((v) => v.body === target).agent.id);
    return true;
  }
  canvas.addEventListener("pointerdown", (e) => {
    start =
      !walk.active && e.button === 0 && e.isPrimary
        ? [e.clientX, e.clientY]
        : null;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (start && Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 5)
      start = null;
  });
  canvas.addEventListener("pointerup", (e) => {
    if (start && !walk.active && e.button === 0) click(e);
    start = null;
  });
  return {
    frame,
    click,
    get memberClick() {
      return !!pending;
    },
  };
}
