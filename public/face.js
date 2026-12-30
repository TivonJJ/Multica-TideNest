// The cheeks, nose and features share one surface in head-local space (-Z forward).
import * as T from "three";
import { strand } from "./sculpt.js";

const masks = new WeakMap();
const faces = new Map(),
  skins = new Map(),
  features = new Map();
// The temples stay nearly vertical. A separate rounded jaw tapers below
// the cheekbones without spreading sideways or flattening the chin.
const profiles = {
  peach: { width: 0.382, chin: 0.343, taper: 0.36, eyeX: 0.15, eyeY: -0.055 },
  heart: { width: 0.368, chin: 0.354, taper: 0.605, eyeX: 0.145, eyeY: -0.046 },
  oval: { width: 0.359, chin: 0.369, taper: 0.25, eyeX: 0.144, eyeY: -0.047 },
};
const exp = Math.exp,
  sq = (x) => x * x;
function section(profile, y) {
  const cheek = -0.069;
  if (y >= cheek) {
    const t = (y - cheek) / (0.405 - cheek);
    const r = Math.sqrt(Math.max(0, 1 - t ** 2.47));
    return [profile.width * r, 0.36 * r, 0];
  }
  const t = (cheek - y) / (profile.chin + cheek);
  const curve = Math.sqrt(Math.max(0, 1 - t * t));
  const jaw = curve * Math.sqrt(1 - profile.taper * t * t * t);
  return [profile.width * jaw, 0.36 * curve, -0.144 * t * t];
}
function front(profile, x, y) {
  const [w, d, offset] = section(profile, y);
  const a = Math.min(1, Math.abs(x) / Math.max(0.00001, w));
  const nose = 0.016 * exp(-sq(x / 0.024) - sq((y + 0.12) / 0.026));
  const cheek =
    0.005 * exp(-sq((Math.abs(x) - 0.21) / 0.105) - sq((y + 0.133) / 0.052));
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
        : exp(-sq((Math.abs(x) - 0.227) / 0.074) - sq((y + 0.137) / 0.042));
      const light =
        (1 - 0.17 * T.MathUtils.smoothstep(y, 0.105, 0.24)) *
        (1 - 0.08 * (1 - Math.abs(Math.cos(theta))));
      const glow = back
        ? 0
        : 0.082 *
          exp(-sq((Math.abs(x) - 0.21) / 0.069) - sq((y + 0.116) / 0.024));
      const tip = back ? 0 : exp(-sq(x / 0.017) - sq((y + 0.114) / 0.013));
      const shadow = back ? 0 : exp(-sq(x / 0.015) - sq((y + 0.137) / 0.007));
      colors.push(
        light * (1 + 0.11 * blush + glow + 0.105 * tip - 0.16 * shadow),
        light * (1 - 0.56 * blush + glow + 0.14 * tip - 0.31 * shadow),
        light * (1 - 0.044 * blush + glow + 0.085 * tip - 0.29 * shadow),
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
// Curved upper lid, translucent amber lower iris and two reflected lights.
// Local coordinates are shared by both eyes to keep the light direction stable.
const iris = enamel(`
 vec2 q=vec2(p.x*1.135,(p.y+.013)*1.017);
 float d=length(q);
 float top=.755-.386*p.x*p.x;
 if(d>1. || p.y>top)discard;
 vec3 ink=vec3(.129,.072,.102);
 vec3 sclera=mix(vec3(.989,.868,.791),vec3(.713,.52,.49),smoothstep(.018,.82,p.y));
 vec2 uv=vec2(p.x*1.265,p.y-.008);
 float r=length(uv);
 col=mix(vec3(.76,.409,.211),vec3(.29,.129,.141),smoothstep(-.86,.36,p.y));
 col=mix(col,ink,smoothstep(.78,.99,r));
 col=mix(col,ink,dotMask((uv-vec2(0.,.108))*vec2(1.11,.873),.608));
 col=mix(col,vec3(.3,.209,.302),.49*smoothstep(.05,.57,p.y));
 col+=vec3(.117,.092,.057)*dotMask((uv-vec2(.05,-.676))*vec2(1.,3.2),.35);
 sclera=mix(sclera,vec3(.693,.396,.337),smoothstep(.942,1.,d));
 col=mix(sclera,col,1.-smoothstep(.944,1.01,r));
 col=mix(col,ink,smoothstep(top-.118,top-.025,p.y));
 col=mix(col,vec3(1.,.994,.978),dotMask((p-vec2(.238,.356))*vec2(1.,.885),.175));
 col=mix(col,vec3(1.,.898,.767),dotMask(p-vec2(-.315,-.367),.091));
 col=mix(col,vec3(1.,.964,.862),dotMask(p-vec2(.408,.1),.049));
`);
const grin = enamel(`
 float rim=.376+.078*p.x*p.x;
 float bottom=.48-1.32*sqrt(max(0.,1.-p.x*p.x));
 if(abs(p.x)>.982||p.y>rim||p.y<bottom)discard;
 col=mix(vec3(.4,.118,.128),vec3(.21,.047,.057),smoothstep(-.5,.5,p.y));
 col=mix(col,vec3(1.,.87,.79),smoothstep(.135,.202,p.y-.31*p.x*p.x));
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
  surface.name = "face";
  surface.castShadow = surface.receiveShadow = true;
  head.add(surface);
  const first = head.children.length;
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
      const size = face === "oval" ? 0.077 : 0.082;
      const pupil = addPatch(
        eye,
        profile,
        x,
        y,
        size,
        size * 0.955,
        0.009,
        iris,
      );
      pupil.position.set(0, 0, 0);
    }
    const lid = line(
      ink,
      happy ? 0.011 : 0.009,
      happy
        ? [
            [x - 0.063, y - 0.018],
            [x - 0.03, y + 0.017],
            [x + 0.004, y + 0.024],
            [x + 0.041, y + 0.01],
            [x + 0.062, y - 0.014],
          ]
        : [
            [x - s * 0.067, y + 0.028],
            [x - s * 0.03, y + 0.055],
            [x + s * 0.019, y + 0.059],
            [x + s * 0.057, y + 0.044],
            [x + s * 0.091, y + 0.049],
          ],
    );
    eye.add(lid);
    lid.position.copy(eye.position).negate();
    if (!happy) {
      const lash = line(ink, 0.005, [
        [x + s * 0.047, y + 0.045],
        [x + s * 0.063, y + 0.034],
        [x + s * 0.084, y + 0.03],
      ]);
      eye.add(lash);
      lash.position.copy(eye.position).negate();
    }
    eyes.push(eye);
    const brow = y + (accessory === "glasses" ? 0.168 : 0.133);
    line(hair, face === "oval" ? 0.008 : 0.009, [
      [x - s * 0.062, brow - (face === "heart" ? 0.006 : 0.014)],
      [x - s * 0.017, brow + 0.002],
      [x + s * 0.023, brow - 0.001],
      [x + s * 0.056, brow - (face === "oval" ? 0.009 : 0.018)],
    ]);
  }
  const mouthY = eyeY - (accessory === "glasses" ? 0.137 : 0.128);
  if (expression === "soft")
    line(0x682b25, 0.0072, [
      [-0.043, mouthY + 0.009],
      [-0.021, mouthY - 0.007],
      [0.006, mouthY - 0.011],
      [0.033, mouthY],
      [0.045, mouthY + 0.012],
    ]);
  else addPatch(head, profile, 0, mouthY, 0.06, 0.054, 0.003, grin);
  masks.set(head, {
    profile,
    hair,
    accessory,
    mouthY,
    mouth: head.children.at(-1),
    original: head.children.slice(first),
    variants: new Map(),
  });
  return eyes;
}

// Quantized openings reuse the curved geometry cache. Only the lips move,
// keeping the character's own brows, blink and smile between replies.
export function speakingMouth(head, openness = null) {
  const state = masks.get(head);
  if (!state || state.kind) return;
  const { mouth, profile, mouthY } = state;
  mouth.visible = openness === null;
  if (openness === null) {
    if (state.speech) state.speech.visible = false;
    return;
  }
  const step = Math.round(Math.max(0, Math.min(1, openness)) * 6);
  const height = 0.011 + 0.006 * step;
  state.speech ??= addPatch(
    head,
    profile,
    0,
    mouthY,
    0.053,
    height,
    0.003,
    grin,
  );
  state.speech.visible = true;
  state.speech.geometry = patch(profile, 0, mouthY, 0.053, height, 0.003);
}

// Eyelids, brows and mouth sit on the same curved surface as the saved face.
// Build only the expressions a character actually uses. Keep the original
// meshes intact, including a custom smile and blink state.
const surprise = enamel(`
 if(length(p)>.9)discard;
 col=mix(vec3(.98,.51,.49),vec3(.3,.072,.11),smoothstep(-.7,-.29,p.y));`);
const drop = enamel(`
 if(length(vec2(p.x*(1.15+max(0.,p.y)*2.),p.y))>.94)discard;
 col=mix(vec3(.25,.71,.99),vec3(.92,.99,1.),dotMask(p-vec2(.22,-.32),.19));`);

function expressionGroup({ profile, hair, accessory, mouthY }, kind, blink) {
  const mask = new T.Group();
  mask.name = "reaction-" + kind;
  const ink = 0x452129;
  const line = (points, width = 0.009, tint = ink) =>
    strand(
      mask,
      tint,
      points.map(([x, y]) => [x, y, front(profile, x, y) - 0.006]),
      width,
    );
  const { eyeX, eyeY: y } = profile;
  const upset = kind === "hurt" || kind === "worried";
  for (const s of [-1, 1]) {
    const x = eyeX * s;
    const trace = (points, width, color) =>
      line(
        points.map(([u, v]) => [x + s * u, y + v]),
        width,
        color,
      );
    if (blink) {
      trace([[-0.064, 0], [0, -0.014], [0.064, 0.004]], 0.01);
    } else if (kind === "hurt") {
      trace(
        [
          [0.062, 0.044],
          [-0.046, 0.006],
          [0.066, -0.022],
        ],
        0.013,
      );
      addPatch(
        mask,
        profile,
        x + s * 0.046,
        y - 0.075,
        0.022,
        0.042,
        0.008,
        drop,
      );
    } else if (kind === "joy" || (kind === "wink" && s === 1)) {
      trace(
        [
          [-0.064, -0.013],
          [-0.032, 0.022],
          [0.001, 0.032],
          [0.039, 0.022],
          [0.069, -0.011],
        ],
        0.013,
      );
    } else {
      const size = kind === "shock" ? 0.089 : 0.078;
      addPatch(mask, profile, x, y, size, size, 0.009, iris);
      if (kind === "worried" && s === 1)
        addPatch(
          mask,
          profile,
          x + 0.104,
          y + 0.044,
          0.021,
          0.045,
          0.006,
          drop,
        );
    }
    const b =
      accessory === "glasses" ? 0.164 : kind === "shock" ? 0.155 : 0.124;
    trace(
      upset
        ? [
            [-0.067, b + 0.032],
            [-0.041, b + 0.005],
            [0.018, b - 0.021],
            [0.066, b - 0.028],
          ]
        : [
            [-0.061, b - 0.008],
            [-0.008, b + 0.018],
            [0.037, b + 0.016],
            [0.061, b - 0.004],
          ],
      0.01,
      hair,
    );
  }
  if (kind === "shock")
    addPatch(mask, profile, 0, mouthY, 0.039, 0.056, 0.005, surprise);
  else if (upset)
    line(
      [
        [-0.06, mouthY - 0.024],
        [-0.031, mouthY + 0.005],
        [0, mouthY + 0.012],
        [0.033, mouthY + 0.005],
        [0.06, mouthY - 0.024],
      ],
      0.009,
    );
  else if (kind === "smile")
    line(
      [
        [-0.067, mouthY + 0.019],
        [-0.027, mouthY - 0.017],
        [0.015, mouthY - 0.021],
        [0.062, mouthY + 0.014],
      ],
      0.009,
    );
  else addPatch(mask, profile, 0, mouthY, 0.077, 0.068, 0.004, grin);
  return mask;
}

export function reactFace(head, kind = null, blink = false) {
  head.userData.mood = kind;
  const state = masks.get(head);
  const key = blink && kind ? kind + "-blink" : kind;
  if (!state || state.kind === key) return;
  if (state.current) state.current.visible = false;
  state.kind = key;
  for (const item of state.original) item.visible = !kind;
  if (!kind) return;
  if (!state.variants.has(key)) {
    const variant = expressionGroup(state, kind, blink);
    head.add(variant);
    state.variants.set(key, variant);
  }
  state.current = state.variants.get(key);
  state.current.visible = true;
}
