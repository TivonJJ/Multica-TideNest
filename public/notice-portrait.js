import * as T from "three";
import { currentStyle } from "./cast.js";
import { figure } from "./island.js";
import { reactFace } from "./face.js";

// Render a separate bust only when a notification arrives. A temporary
// expression must never override the live agent's pose or speaking mouth.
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
  function thumbnail(agent, mood) {
    const style = currentStyle(agent);
    const pool = castPool?.();
    const key = JSON.stringify([style, mood, pool && agent.characterId]);
    if (cache.has(key)) return cache.get(key);
    const v = figure(studio, agent.id, style, true);
    const { body, head } = v;
    v.agent = agent;
    v.motion = { stand: 1, phase: "pose" };
    const previous = renderer.getRenderTarget();
    try {
      reactFace(head, mood);
      pool?.present(v, 1);
      const center = (v.cast?.head ?? head).getWorldPosition(new T.Vector3());
      if (v.cast) center.y += 0.048;
      camera.zoom = v.cast ? 2.38 : 1;
      camera.updateProjectionMatrix();
      camera.position.set(0.22, center.y, -3);
      camera.lookAt(center);
      studio.background = new T.Color(mood === "joy" ? 0xa9ecdc : 0xffddb0);
      renderer.setRenderTarget(target);
      renderer.render(studio, camera);
      const pixels = new Uint8Array(size * size * 4);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext("2d");
      const frame = ctx.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        const from = (size - y - 1) * size * 4;
        frame.data.set(pixels.subarray(from, from + size * 4), y * size * 4);
      }
      ctx.putImageData(frame, 0, 0);
      const url = canvas.toDataURL();
      if (cache.size >= 40) cache.delete(cache.keys().next().value);
      cache.set(key, url);
      return url;
    } finally {
      renderer.setRenderTarget(previous);
      v.cast?.dispose();
      studio.remove(body);
    }
  }
  return async (card, item) => {
    card.querySelector(".noticeFace")?.remove();
    const agent = members().find((a) => a.id === item.agentId);
    if (!agent) return;
    const mood = {
      blocked: "worried",
      failure: "shock",
      done: "joy",
      success: "joy",
      in_review: "smile",
    }[item.status ?? item.kind];
    const photo = new Image();
    photo.alt = "";
    photo.className = "noticeFace";
    photo.dataset.mood = mood;
    try {
      // A studio notification can reference a member outside the preview.
      const pool = castPool?.();
      const pending = pool?.prepare([agent.characterId]);
      if (pending) {
        card.prepend(photo);
        await pending;
        if (photo.parentNode !== card || pool !== castPool()) {
          photo.remove();
          return;
        }
      }
      photo.src = thumbnail(agent, mood);
      card.prepend(photo);
    } catch {
      photo.remove();
      // Notifications and audio remain available during graphics context loss.
    }
  };
}
