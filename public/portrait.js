import * as T from "three";
import { shapes } from "./island.js";
const { soft, group, oval, mesh, round } = shapes;

// Warm seamless paper sweep for the wardrobe. Keep the villa lighting separate.
export function photoStudio() {
  const s = new T.Scene();
  s.background = new T.Color(0xffe0c3);
  const geometry = new T.PlaneGeometry(60, 30, 1, 64);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const v = pos.getY(i);
    const angle = Math.min(Math.max(v, 0) / 2, Math.PI / 2);
    pos.setY(i, 2 * (1 - Math.cos(angle)) + Math.max(v - Math.PI, 0));
    pos.setZ(i, -4 - Math.min(0, v) - 2 * Math.sin(angle));
  }
  geometry.computeVertexNormals();
  const floor = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      vertexShader:
        "varying vec3 point; void main(){point=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec3 point; void main(){
 float glow=exp(-.014*point.x*point.x-.053*(point.y-1.)*(point.y-1.));
 float sky=smoothstep(.02,3.4,point.y);
 vec3 color=mix(vec3(.945,.815,.668),vec3(.57,.805,.795),sky);
 color=mix(color,vec3(1.,.966,.885),.68*pow(glow,3.));
 color-=vec3(.036,.052,.065)*exp(-.6*point.z*point.z);
 float rim=length(point.xz);
 color+=vec3(.05,.053,.031)*(1.-smoothstep(.003,.014,abs(rim-1.29)));
 color+=vec3(.042,.036,.019)*(1.-smoothstep(.006,.018,abs(rim-1.24)));
 gl_FragColor=vec4(color,1.);}`,
    }),
  );
  floor.receiveShadow = true;
  s.add(floor);
  s.add(new T.HemisphereLight(0xfff9f6, 0xffbe9d, 1.11));
  const key = new T.DirectionalLight(0xffebcf, 2.02);
  key.position.set(-4, 6, 4);
  key.castShadow = true;
  Object.assign(key.shadow.camera, {
    left: -5,
    right: 5,
    bottom: -4,
    top: 4,
    near: 0.5,
    far: 18,
  });
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.00011;
  key.shadow.normalBias = 0.003;
  key.shadow.radius = 4;
  s.add(key);
  const rim = new T.DirectionalLight(0xffefcb, 3.06);
  rim.position.set(1, 4, -4);
  s.add(rim);
  const bounce = new T.DirectionalLight(0xdfe9ff, 0.86);
  bounce.position.set(4, 1, 1);
  s.add(bounce);
  return s;
}
const patch = new T.PlaneGeometry(1, 1);
const shade = new T.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader:
    "varying vec2 st; void main(){st=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "varying vec2 st; void main(){gl_FragColor=vec4(.32,.14,.07,.42*exp(-17.*dot(st,st)));}",
});
function shadow(parent, x, z, w, d) {
  const sm = new T.Mesh(patch, shade);
  sm.rotation.x = -Math.PI / 2;
  sm.position.set(x, 0.002, z);
  sm.scale.set(w, d, 1);
  parent.add(sm);
}
export function accessories(v, style) {
  const { outfit, accent } = style;
  v.look = style;
  const p = v.spine;
  shadow(v.body.parent, 0, 0, 1.46, 0.66);
  shadow(v.body.parent, 0.27, -0.14, 1.73, 0.59);
  for (const sign of [-1, 1])
    shadow(v.body.parent, sign * 0.158, 0.092, 0.53, 0.69);
  const gold = 0xfac365;
  if (
    ["shirt", "blazer", "pinafore"].includes(outfit) &&
    style.accessory !== "beret"
  ) {
    const pad = group(p, -0.21, 0.176, -0.269);
    pad.rotation.set(0.047, 0.18, 0.22);
    const tablet = outfit === "shirt",
      file = outfit === "blazer";
    soft(
      pad,
      tablet ? 0x42404b : file ? 0xc67c39 : 0xb58350,
      0,
      0,
      0,
      0.276,
      0.363,
      0.031,
    );
    if (tablet) {
      oval(pad, 0x25272b, 0.101, 0.137, -0.019, 0.025, 0.025, 0.012);
      oval(pad, 0xded6bd, 0, 0, -0.017, 0.049, 0.054, 0.008);
    } else if (!file) {
      soft(pad, 0xfff9dc, 0, 0, -0.019, 0.248, 0.331, 0.01);
      soft(pad, 0x83817d, 0, 0.163, -0.033, 0.105, 0.05, 0.019);
      for (let i = 0; i < 4; i++) {
        soft(
          pad,
          0x4a9c85,
          0.082,
          0.087 - i * 0.06,
          -0.027,
          0.032,
          0.032,
          0.005,
        );
        soft(
          pad,
          0x998c77,
          -0.027,
          0.087 - i * 0.06,
          -0.027,
          0.124,
          0.008,
          0.005,
        );
      }
    } else soft(pad, gold, 0.091, 0, -0.019, 0.014, 0.357, 0.008);
  }
  if (outfit === "hoodie") {
    soft(p, 0x916542, 0, 0.215, 0.194, 0.412, 0.474, 0.199);
    for (const sign of [-1, 1]) {
      soft(
        p,
        0xd6a375,
        sign * 0.21,
        0.336,
        -0.104,
        0.067,
        0.258,
        0.069,
      ).rotation.x = 0.33;
      soft(p, gold, sign * 0.21, 0.224, -0.151, 0.066, 0.05, 0.038);
    }
  }
  if (style.accessory === "beret") {
    const pen = group(v.limbs[1].wrist, 0, -0.052, -0.037);
    mesh(pen, round, 0xfff8ee, 0, 0, 0, 0.032, 0.383, 0.032);
    pen.rotation.x = -1.036;
    oval(pen, gold, 0, 0.181, 0, 0.032, 0.076, 0.032);
  }
  if (outfit === "jacket") {
    oval(v.limbs[1].wrist, v.look.skin, 0, -0.114, -0.036, 0.069, 0.157, 0.083);
    soft(p, accent, -0.128, 0.203, -0.17, 0.109, 0.027, 0.027);
  }
}
export function pose(v) {
  const { outfit, cut, accessory } = v.look;
  const tablet =
    outfit === "shirt" ||
    outfit === "blazer" ||
    (outfit === "pinafore" && accessory !== "beret");
  const wave = outfit === "jacket" || accessory === "beret" || cut === "twins";
  const lean =
    outfit === "hoodie"
      ? -0.147
      : cut === "twins"
        ? 0.126
        : outfit === "shirt"
          ? 0.083
          : outfit === "blazer"
            ? -0.106
            : 0.069;
  v.head.rotation.z = lean;
  v.head.rotation.y = lean * 1.45;
  v.spine.rotation.z = -lean * 0.34;
  v.body.rotation.y -= lean * 1.4;
  for (const [i, part] of v.limbs.entries()) {
    const sign = i * 2 - 1;
    const { hip, ankle, shoulder, elbow, wrist } = part;
    hip.rotation.z =
      sign * (outfit === "hoodie" || cut === "twins" ? 0.094 : 0.033) +
      lean * 0.41;
    ankle.position.y = -0.36 - 0.72 * (1 / Math.cos(hip.rotation.z) - 1);
    ankle.rotation.z = -hip.rotation.z;
    ankle.rotation.y = sign * -0.22;
    const hold = tablet && i === 0,
      raise = wave && i === 1;
    const pocket = !hold && !raise && outfit !== "pinafore";
    shoulder.rotation.set(
      raise ? 0.17 : hold ? 0.06 : pocket ? -0.224 : -0.13,
      0,
      sign * (raise ? 0.68 : hold ? 0.22 : pocket ? 0.395 : 0.612),
      "ZXY",
    );
    elbow.rotation.set(
      raise ? 2.54 : hold ? 1.87 : pocket ? 0.697 : 0.815,
      0,
      sign * (raise ? 0.21 : hold ? -1 : pocket ? -1.19 : -1.455),
      "ZXY",
    );
    wrist.rotation.set(0, 0, raise ? sign * -0.482 : 0);
    if (pocket) {
      wrist.rotation.z = -sign * 0.21;
      wrist.scale.setScalar(0.9);
    }
  }
}
