import * as T from "three";
import { currentStyle } from "./cast.js";
import { figure } from "./island.js";
import { reactFace } from "./face.js";
import { affection } from "./affection.js";

const moods = {
  blocked: "worried",
  failure: "shock",
  done: "joy",
  success: "joy",
  in_review: "smile",
};

// The first frame must tell the whole story, including with reduced motion.
export function noticeSequence(mood, id) {
  const { tilt, mood: smile } = affection(id);
  const rest = mood === "shock" || mood === "worried" ? "worried" : "smile";
  return [
    { face: mood, tilt: 0, duration: 820 },
    { face: rest, tilt: tilt * 0.5, duration: 530 },
    { face: rest, tilt: tilt * 0.5, blink: true, duration: 135 },
    { face: mood === "joy" ? smile : rest, tilt, duration: 870 },
    { reuse: 1, duration: 460 },
  ];
}

// Render isolated busts once per pose. Replay the small pixel buffers, never
// an extra WebGL scene per animation tick or a live teammate's skeleton.
export function noticePortrait(renderer, members, castPool) {
  const size = 112;
  const target = new T.WebGLRenderTarget(size, size, {
    colorSpace: T.SRGBColorSpace,
  });
  const studio = new T.Scene();
  const light = new T.DirectionalLight(0xfff3da, 1.75);
  light.position.set(-2, 3, -4);
  studio.add(light, new T.HemisphereLight(0xffffff, 0xffedcd, 1.55));
  const camera = new T.OrthographicCamera(-0.55, 0.55, 0.55, -0.55, 0.1, 6);
  const cache = new Map();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const toggle = document.getElementById("animateNotices");

  async function capture(v, frame) {
    const previous = renderer.getRenderTarget();
    const pixels = new Uint8Array(size * size * 4);
    let read;
    try {
      reactFace(v.head, frame.face, frame.blink);
      // Sample the existing VRM blink at its peak, independently of agent seed.
      v.cast?.pose((frame.blink ? 3.2 : 3.0) - (v.seed % 17));
      const head = v.cast?.head ?? v.head;
      if (!v.cast) head.rotation.z = 0;
      head.rotation.z += frame.tilt;
      head.updateMatrix();
      const center = head.getWorldPosition(new T.Vector3());
      if (v.cast) center.y += 0.048;
      camera.zoom = v.cast ? 2.38 : 1;
      camera.updateProjectionMatrix();
      camera.position.set(0.22, center.y, -3);
      camera.lookAt(center);
      renderer.setRenderTarget(target);
      renderer.render(studio, camera);
      read = renderer.readRenderTargetPixelsAsync(
        target,
        0,
        0,
        size,
        size,
        pixels,
      );
    } finally {
      renderer.setRenderTarget(previous);
    }
    await read;
    const image = new ImageData(size, size);
    for (let y = 0; y < size; y++) {
      const from = (size - y - 1) * size * 4;
      image.data.set(pixels.subarray(from, from + size * 4), y * size * 4);
    }
    return image;
  }

  return async (card, item) => {
    card.querySelector(".noticeFace")?.remove();
    const agent = members().find((a) => a.id === item.agentId);
    if (!agent) return;
    const mood = moods[item.status ?? item.kind] ?? "smile";
    const photo = document.createElement("canvas");
    photo.width = photo.height = size;
    photo.setAttribute("aria-hidden", "true");
    photo.className = "noticeFace";
    photo.dataset.mood = mood;
    const ctx = photo.getContext("2d");
    const pool = castPool?.();
    const style = currentStyle(agent);
    const key = JSON.stringify([style, mood, agent.characterId, !!pool]);
    const sequence = noticeSequence(mood, agent.characterId);
    const active = () =>
      photo.isConnected && !card.hidden && pool === castPool?.();
    const animated = () =>
      !item.still && active() &&
      !document.hidden &&
      !reduced.matches &&
      toggle?.checked !== false;
    card.prepend(photo);
    let v;
    const frames = cache.get(key) ?? [];
    try {
      for (let i = 0; i < sequence.length; i++) {
        if (i && !animated()) break;
        if (sequence[i].reuse !== undefined)
          frames[i] = frames[sequence[i].reuse];
        if (!frames[i]) {
          if (!v) {
            const pending = pool?.prepare([agent.characterId]);
            if (pending) await pending;
            if (!active()) return;
            v = figure(studio, agent.id, style, true);
            v.agent = agent;
            v.motion = { stand: 1, phase: "pose" };
            pool?.present(v, 1);
          }
          if (!active()) return;
          studio.background = new T.Color(mood === "joy" ? 0xa9ecdc : 0xffddb0);
          studio.add(v.body);
          const read = capture(v, sequence[i]);
          // Other cards may render while this GPU read is pending.
          studio.remove(v.body);
          frames[i] = await read;
          if (!active()) return;
        }
        if (!i) ctx.putImageData(frames[0], 0, 0);
      }
      if (!cache.has(key) && cache.size >= 24)
        cache.delete(cache.keys().next().value);
      cache.set(key, frames);
    } catch {
      photo.remove();
      return;
    } finally {
      v?.cast?.dispose();
      v?.body.removeFromParent();
    }
    if (!animated() || frames.length < sequence.length) return;
    let index = 0;
    function step() {
      if (!active()) return;
      if (!animated()) {
        ctx.putImageData(frames[0], 0, 0);
        return;
      }
      index = (index + 1) % sequence.length;
      ctx.putImageData(frames[index], 0, 0);
      setTimeout(step, sequence[index].duration);
    }
    setTimeout(step, sequence[0].duration);
  };
}
