// The cheeks, nose and features share one surface in head-local space (-Z forward).
import * as T from "three";
import { strand } from "./sculpt.js";

const faces = new Map(),
  skins = new Map(),
  features = new Map();
const profiles = {
  peach: { width: 1, chin: 0.275, roundness: 2.12, eyeX: 0.151, eyeY: -0.036 },
  heart: {
    width: 0.944,
    chin: 0.285,
    roundness: 1.84,
    eyeX: 0.144,
    eyeY: -0.033,
  },
  oval: {
    width: 0.949,
    chin: 0.31,
    roundness: 2.04,
    eyeX: 0.148,
    eyeY: -0.027,
  },
};
const exp = Math.exp,
  sq = (x) => x * x;
function section(profile, y) {
  const lower = y < -0.022;
  const f = lower
    ? Math.max(0, (-y - 0.022) / (profile.chin - 0.022))
    : Math.max(0, (y + 0.022) / 0.427);
  const exponent = lower ? profile.roundness : 2.28;
  const r = Math.max(0, 1 - f ** exponent) ** (1 / exponent);
  const cheek = exp(-sq((y + 0.107) / 0.081));
  return [
    (0.383 + cheek * 0.007) * profile.width * r,
    0.363 * r,
    lower ? -0.079 * f * f : 0,
  ];
}
function front(profile, x, y) {
  const [w, d, offset] = section(profile, y);
  const a = Math.min(1, Math.abs(x) / Math.max(0.00001, w));
  const nose = 0.008 * exp(-sq(x / 0.025) - sq((y + 0.086) / 0.023));
  const cheek =
    0.006 * exp(-sq((Math.abs(x) - 0.211) / 0.11) - sq((y + 0.113) / 0.058));
  return offset - d * Math.sqrt(1 - a ** 2.32) - nose - cheek;
}
function base(profile) {
  const pos = [],
    colors = [],
    indices = [],
    n = 96;
  for (let j = 0; j <= 64; j++) {
    const t = j / 64;
    const y =
      -profile.chin +
      (0.405 + profile.chin) * (0.5 - 0.5 * Math.cos(Math.PI * t));
    const [w, d, offset] = section(profile, y);
    for (let i = 0; i < n; i++) {
      const theta = (i * 2 * Math.PI) / n;
      const x = w * Math.sin(theta),
        back = Math.cos(theta) > 0;
      const z = back ? offset + d * Math.cos(theta) : front(profile, x, y);
      pos.push(x, y, z);
      const blush = back
        ? 0
        : exp(-sq((Math.abs(x) - 0.231) / 0.077) - sq((y + 0.112) / 0.046));
      const light =
        (1 - 0.17 * T.MathUtils.smoothstep(y, 0.105, 0.24)) *
        (1 - 0.08 * (1 - Math.abs(Math.cos(theta))));
      const glow = back
        ? 0
        : 0.082 *
          exp(-sq((Math.abs(x) - 0.21) / 0.069) - sq((y + 0.094) / 0.024));
      colors.push(
        light * (1 + 0.11 * blush + glow),
        light * (1 - 0.56 * blush + glow),
        light * (1 - 0.044 * blush + glow),
      );
      if (j) {
        const k = (j - 1) * n + i,
          l = (j - 1) * n + ((i + 1) % n);
        indices.push(k, l, k + n, l, l + n, k + n);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// Curved patches follow the face even at a three-quarter view. Local UVs keep
// catchlights, iris gradients and the lip line attached during a blink.
function patch(profile, x, y, w, h, lift) {
  const key = [profile.width, x, y, w, h, lift].join("/");
  if (features.has(key)) return features.get(key);
  const g = new T.PlaneGeometry(2, 2, 18, 18);
  const position = g.attributes.position;
  const center = front(profile, x, y);
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i),
      v = position.getY(i);
    position.setXYZ(
      i,
      u * w,
      v * h,
      front(profile, x + u * w, y + v * h) -
        center -
        0.002 -
        lift * Math.max(0, 1 - u * u - v * v),
    );
  }
  g.computeVertexNormals();
  features.set(key, g);
  return g;
}
function enamel(paint) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `varying vec2 point;
 void main(){point=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 point;
 float dotMask(vec2 p,float r){float d=length(p);float a=max(.006,fwidth(d)*.5);return 1.-smoothstep(r-a,r+a,d);}
 void main(){vec2 p=point;vec3 col;
 ${paint}
 gl_FragColor=vec4(col,1.);}`,
  });
}
const iris = enamel(`
 p.x*=1.17;
 float d=length(p);
 if(d>.94)discard;
 vec3 ink=vec3(.148,.075,.089);
 col=mix(vec3(.74,.385,.165),ink,smoothstep(-.95,.36,p.y));
 col=mix(col,ink,smoothstep(.74,.9,d));
 col=mix(col,ink,dotMask(p-vec2(0.,.17),.585));
 col+=vec3(.11,.085,.107)*smoothstep(.31,.99,p.y);
 col=mix(col,vec3(1.,.99,.96),dotMask(p-vec2(.274,.416),.209));
 col=mix(col,vec3(1.,.872,.616),dotMask(p-vec2(-.386,-.397),.105));
 col+=vec3(.12,.098,.056)*dotMask((p-vec2(.13,-.62))*vec2(1.,2.5),.24);
`);
const grin = enamel(`
 float rim=.33+.17*p.x*p.x;
 float bottom=.48-1.32*sqrt(max(0.,1.-p.x*p.x));
 if(abs(p.x)>.982||p.y>rim||p.y<bottom)discard;
 col=mix(vec3(.4,.118,.128),vec3(.21,.047,.057),smoothstep(-.5,.5,p.y));
 col=mix(col,mix(vec3(.882,.294,.341),vec3(1.,.55,.483),smoothstep(-.85,-.21,p.y)),dotMask((p-vec2(.019,-.95))*vec2(.8,1.),.814));
`);
function addPatch(parent, profile, x, y, w, h, lift, material) {
  const m = new T.Mesh(patch(profile, x, y, w, h, lift), material);
  m.position.set(x, y, front(profile, x, y));
  parent.add(m);
  return m;
}
export function sculptFace(
  head,
  { face = "peach", expression = "soft", skin, hair, accessory },
) {
  const profile = profiles[face];
  if (!faces.has(face)) faces.set(face, base(profile));
  if (!skins.has(skin)) {
    const material = new T.MeshStandardMaterial({
      color: skin,
      vertexColors: true,
      roughness: 0.8,
      emissive: skin,
      emissiveIntensity: 0.204,
    });
    skins.set(skin, material);
  }
  const surface = new T.Mesh(faces.get(face), skins.get(skin));
  surface.castShadow = surface.receiveShadow = true;
  head.add(surface);
  const eyes = [];
  const ink = 0x3b1b1d;
  const line = (color, radius, points) =>
    strand(
      head,
      color,
      points.map(([x, y]) => [x, y, front(profile, x, y) - 0.005]),
      radius,
    );
  const { eyeX, eyeY } = profile;
  for (const s of [-1, 1]) {
    const x = eyeX * s,
      y = eyeY;
    const happy = expression === "crescent";
    const eye = new T.Group();
    eye.userData.happy = happy;
    eye.position.set(x, y, front(profile, x, y));
    head.add(eye);
    if (!happy) {
      const size = face === "oval" ? 0.072 : 0.077;
      const pupil = addPatch(eye, profile, x, y, size, size, 0.012, iris);
      pupil.position.set(0, 0, 0);
    }
    const lid = line(
      ink,
      happy ? 0.012 : 0.008,
      happy
        ? [
            [x - 0.063, y - 0.018],
            [x - 0.03, y + 0.017],
            [x + 0.004, y + 0.024],
            [x + 0.041, y + 0.01],
            [x + 0.062, y - 0.014],
          ]
        : [
            [x - s * 0.051, y + 0.039],
            [x - s * 0.017, y + 0.068],
            [x + s * 0.024, y + 0.065],
            [x + s * 0.054, y + 0.046],
            [x + s * 0.073, y + 0.05],
          ],
    );
    eye.add(lid);
    lid.position.copy(eye.position).negate();
    eyes.push(eye);
    const brow = y + (accessory === "glasses" ? 0.164 : 0.14);
    line(hair, 0.011, [
      [x - s * 0.062, brow - 0.014],
      [x - s * 0.017, brow + 0.002],
      [x + s * 0.023, brow - 0.001],
      [x + s * 0.056, brow - 0.018],
    ]);
  }
  const mouthY = eyeY - (accessory === "glasses" ? 0.119 : 0.103);
  if (expression === "soft")
    line(0x682b25, 0.0072, [
      [-0.043, mouthY + 0.009],
      [-0.021, mouthY - 0.007],
      [0.006, mouthY - 0.011],
      [0.033, mouthY],
      [0.045, mouthY + 0.012],
    ]);
  else addPatch(head, profile, 0, mouthY, 0.058, 0.063, 0.002, grin);
  return eyes;
}
