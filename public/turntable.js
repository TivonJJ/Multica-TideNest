import { tr } from "./i18n.js";
import * as T from "three";

// Static screen and pickup arm, plus a single rotating LP. No per-frame canvas uploads.
export function turntable(tv, idle) {
  if (!tv) return;
  const scale = tv.surface.geometry.parameters.width / 1024;
  function layer(size, z) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const plane = new T.Mesh(
      new T.PlaneGeometry(size * scale, size * scale),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    plane.position.set(-229 * scale, 0, z);
    plane.renderOrder = z * 1000;
    tv.surface.add(plane);
    return plane;
  }
  function circle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  const vinyl = layer(456, 0.006),
    arm = layer(540, 0.012);
  vinyl.name = "lounge-vinyl";
  const grooves = vinyl.material.map.image.getContext("2d");
  grooves.translate(228, 228);
  const shine = grooves.createConicGradient(0, 0, 0);
  [
    "#101722",
    "#445465",
    "#11141e",
    "#11141e",
    "#445465",
    "#101722",
    "#101722",
  ].forEach((color, i) => shine.addColorStop(i / 6, color));
  circle(grooves, 0, 0, 226, shine);
  for (let r = 82; r < 225; r += 6) {
    grooves.strokeStyle = r % 24 === 10 ? "#ffffff45" : "#ffffff16";
    grooves.beginPath();
    grooves.arc(0, 0, r, 0, Math.PI * 2);
    grooves.stroke();
  }
  const bareVinyl = grooves.getImageData(0, 0, 456, 456);
  const pickup = arm.material.map.image.getContext("2d");
  pickup.lineCap = "round";
  circle(pickup, 487, 82, 42, "#192836");
  circle(pickup, 487, 82, 31, "#ffcc76");
  for (const [stroke, width] of [
    ["#102333", 23],
    ["#fff2d2", 13],
  ]) {
    pickup.beginPath();
    pickup.moveTo(487, 82);
    pickup.lineTo(467, 254);
    pickup.lineTo(404, 354);
    pickup.lineWidth = width;
    pickup.strokeStyle = stroke;
    pickup.stroke();
  }
  pickup.translate(404, 354);
  pickup.rotate(0.56);
  pickup.fillStyle = "#ff9958";
  pickup.fillRect(-17, -24, 34, 48);
  // Colour the ticks as the existing audio element advances through its loop.
  const bars = Array.from(
    { length: 27 },
    (_, i) => 10 + Math.abs(41 * Math.sin(2.5 * i) * Math.cos(i / 5)),
  );
  const elapsed = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial(),
    bars.length,
  );
  elapsed.name = "lounge-progress";
  bars.forEach((height, i) => {
    const matrix = new T.Matrix4().makeScale(7 * scale, height * scale, 1);
    matrix.setPosition((100.5 + i * 13.4) * scale, -110 * scale, 0.006);
    elapsed.setMatrixAt(i, matrix);
  });
  elapsed.computeBoundingSphere();
  tv.surface.add(elapsed);
  let progress;
  function play(track, fraction) {
    progress = fraction;
    vinyl.visible = arm.visible = elapsed.visible = !!track;
    if (!track) return tv.paint(idle);
    const warm = track.id === "latte";
    const accent = warm ? "#ffb256" : "#72e6cd";
    elapsed.material.color.set(accent);
    grooves.putImageData(bareVinyl, 0, 0);
    if (track.cover) {
      grooves.save();
      grooves.beginPath();
      grooves.arc(0, 0, 155, 0, Math.PI * 2);
      grooves.clip();
      grooves.drawImage(track.cover, -155, -155, 310, 310);
      grooves.restore();
    } else {
      circle(grooves, 0, 0, 76, accent);
      circle(grooves, 0, 0, 61, warm ? "#df6843" : "#2187ac");
      circle(grooves, 0, -34, 15, "#ffefaa");
    }
    circle(grooves, 0, 0, 9, "#141f28");
    vinyl.material.map.needsUpdate = true;
    tv.paint((c, h) => {
      const bg = c.createLinearGradient(0, 0, 960, h);
      bg.addColorStop(0, warm ? "#cd6741" : "#318e95");
      bg.addColorStop(1, warm ? "#492341" : "#102c50");
      c.fillStyle = bg;
      c.fillRect(0, 0, 1024, h);
      circle(c, 283, h / 2, 241, "#00000040");
      circle(c, 620, 114, 11, accent);
      c.fillStyle = accent;
      c.font = "bold 36px system-ui";
      c.fillText(
        track.id === "music"
          ? "Apple Music"
          : track.live
            ? "TideNest   LIVE"
            : "TideNest   FM",
        650,
        126,
      );
      c.fillStyle = "#fff6df";
      c.font = "bold 84px system-ui";
      c.fillText(track.title, 602, 250, 390);
      c.font = "bold 44px system-ui";
      c.fillText(track.genre, 607, 322, 385);
      c.fillStyle = "#ffffff65";
      bars.forEach((bar, i) =>
        c.fillRect(609 + i * 13.4, 406 - bar / 2, 7, bar),
      );
      c.font = "bold 35px system-ui";
      c.fillStyle = "#fff4df";
      c.fillText(tr("点击换碟   /   M"), 606, 508);
    });
  }
  play(null);
  return {
    play,
    tick(t) {
      if (!vinyl.visible) return;
      vinyl.rotation.z = (-t * Math.PI * 10) / 9;
      elapsed.count = Math.ceil(progress() * bars.length);
    },
  };
}
