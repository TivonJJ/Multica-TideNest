// Reusable local-space surfaces. Geometry is shared across outfits and edits.
import * as T from "three";
const forms = new Map(),
  materials = new Map();
function surface(p, key, color, build, roughness = 0.68) {
  if (!forms.has(key)) forms.set(key, build());
  const geometry = forms.get(key);
  const vertexColors = !!geometry.attributes.color;
  const matKey = [color, roughness, vertexColors].join("/");
  if (!materials.has(matKey)) {
    const mat = new T.MeshStandardMaterial({ color, vertexColors, roughness });
    // Stable object-space weave. Fade at distance to avoid shimmering in the office.
    if (roughness === 0.75)
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 garment;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n garment=position;",
          );
        shader.fragmentShader =
          "varying vec3 garment;\n" +
          shader.fragmentShader.replace(
            "#include <color_fragment>",
            `#include <color_fragment>
 vec2 weave = vec2(garment.x+garment.z*.73,garment.y)*790.;
 float strength = 1. - smoothstep(1.6,6.,length(fwidth(weave)));
 diffuseColor.rgb *= 1.+strength*.069*cos(weave.x)*sin(weave.y);
 `,
          );
      };
    materials.set(matKey, mat);
  }
  const obj = new T.Mesh(geometry, materials.get(matKey));
  obj.castShadow = obj.receiveShadow = true;
  p.add(obj);
  return obj;
}

// Each ring specifies height, lateral radius, depth radius, forward offset,
// fabric fold amplitude and ambient occlusion, from the bottom to the top.
export function tailor(p, color, rings, folds = 7) {
  return surface(
    p,
    JSON.stringify([rings, folds]),
    color,
    () => {
      const g = new T.BufferGeometry(),
        positions = [],
        colors = [],
        indices = [];
      const count = 32;
      rings.forEach(([y, w, d = w, z = 0, f = 0, light = 1], j) => {
        for (let i = 0; i < count; i++) {
          const a = (i * Math.PI * 2) / count;
          const r =
            1 +
            f * (Math.sin(a * folds + 2 * y) + 0.4 * Math.cos(a * 3 - y * 6));
          const x = Math.sin(a) * w * r;
          const depth = Math.cos(a) * d * r + z;
          positions.push(x, y, depth);
          const shade = light * (1 + 0.5 * (r - 1));
          colors.push(shade, shade, shade);
          if (j) {
            const m = (j - 1) * count + i,
              n = (j - 1) * count + ((i + 1) % count);
            indices.push(m, n, m + count, n, n + count, m + count);
          }
        }
      });
      g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      g.setIndex(indices);
      g.computeVertexNormals();
      return g;
    },
    0.75,
  );
}

// A tapered sweep along a spatial spline, for locks of hair, seams and laces.
export function strand(parent, color, points, radius, taper = true) {
  return surface(
    parent,
    JSON.stringify([points, radius, taper]),
    color,
    () => {
      const curve = new T.CatmullRomCurve3(
        points.map((pt) => new T.Vector3(...pt)),
      );
      const n = points.length * (taper && radius > 0.04 ? 7 : 4),
        sides = taper && radius > 0.04 ? 22 : 10;
      const geo = new T.TubeGeometry(curve, n, radius, sides, false);
      const pos = geo.attributes.position,
        colors = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const center = curve.getPointAt(t);
        const width = taper
          ? 0.008 + 0.992 * Math.pow(Math.sin(Math.PI * t ** 0.79), 0.79)
          : 1;
        for (let j = 0; j <= sides; j++) {
          const k = i * (sides + 1) + j;
          const pt = new T.Vector3()
            .fromBufferAttribute(pos, k)
            .lerp(center, 1 - width);
          if (taper && radius > 0.04) {
            const wave = Math.sin((5 * j * 2 * Math.PI) / sides + 0.76 * t);
            pt.sub(center)
              .multiplyScalar(1 + 0.024 * wave)
              .add(center);
          }
          pos.setXYZ(k, pt.x, pt.y, pt.z);
          const c = taper
            ? 0.68 +
              0.32 * Math.sin(Math.PI * t) +
              0.104 * Math.cos((j * 10 * Math.PI) / sides + 0.76 * t)
            : 1;
          colors.push(c, c, c);
        }
      }
      geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
      return geo;
    },
    taper ? 0.53 : 0.72,
  );
}

export function sculptHair(head, hair, cut) {
  const lock = (r, ...points) => strand(head, hair, points, r);
  const bob = cut === "bob" || cut === "long",
    twins = cut === "twins";
  tailor(head, hair, [
    [-0.19, 0.01, 0.01, 0.21],
    [-0.155, 0.252, 0.146, 0.189],
    [-0.064, 0.372, 0.204, 0.175],
    [0.066, 0.399, 0.255, 0.147],
    [0.158, 0.409, 0.324, 0.083],
    [0.243, 0.386, 0.34, 0.042],
    [0.344, 0.326, 0.297, 0.03],
    [0.42, 0.228, 0.233, 0.032],
    [0.464, 0.113, 0.106, 0.021],
    [0.47, 0.001],
  ]);
  for (const s of [-1, 1]) {
    // Temple and nape
    lock(
      0.079,
      [s * 0.21, 0.37, -0.15],
      [s * 0.354, 0.227, -0.13],
      [s * 0.361, 0.094, -0.131],
      [s * 0.352, -0.06, -0.126],
    );
    for (let j = -2; j <= 2; j++) {
      const a = 0.33 * j;
      const x = s * 0.351 * Math.cos(a),
        z = 0.119 + 0.34 * Math.sin(a);
      lock(
        0.081,
        [s * 0.12, 0.425, 0.08],
        [x, 0.27, z],
        [x * 1.035, 0.05, z + 0.035],
        [x * 0.94, -0.134, z + 0.04],
      );
    }
    if (!bob) {
      lock(
        0.042,
        [s * 0.26, 0.285, -0.199],
        [s * 0.326, 0.194, -0.197],
        [s * 0.344, 0.086, -0.174],
        [s * 0.317, -0.022, -0.166],
      );
    }
    if (bob) {
      lock(
        0.067,
        [s * 0.191, 0.32, -0.179],
        [s * 0.282, 0.219, -0.252],
        [s * 0.341, 0.03, -0.212],
        [s * 0.391, -0.111, -0.172],
        [s * 0.35, -0.224, -0.186],
        [s * 0.287, -0.244, -0.186],
      );
      if (cut === "long") {
        for (let k = 0; k < 6; k++) {
          const z = 0.074 * k;
          lock(
            0.098,
            [s * 0.19, 0.386, 0.014],
            [s * 0.32, 0.248, z],
            [s * 0.358, -0.045, z + 0.025],
            [s * (0.35 - 0.012 * k), -0.362, z + 0.093],
            [s * (0.388 - 0.024 * k), -0.614 + 0.037 * (k % 3), z + 0.147],
          );
        }
        continue;
      }
      for (let k = 0; k < 5; k++) {
        const z = -0.091 + 0.087 * k;
        lock(
          0.103,
          [s * 0.174, 0.41, 0.017],
          [s * 0.31, 0.236, z],
          [s * 0.368, 0.053, z],
          [s * (0.398 - 0.013 * k), -0.186, z],
          [s * (k % 2 ? 0.455 : 0.324), -0.314 + 0.021 * k, z - 0.037],
        );
      }
    }
    if (twins) {
      for (let k = -1; k <= 1; k++) {
        const z = 0.139 + k * 0.079;
        lock(
          0.094,
          [s * 0.245, 0.31, 0.096],
          [s * 0.406, 0.37, z],
          [s * 0.483, 0.244, z],
          [s * 0.429, 0.031, z],
          [s * 0.516, -0.189, z],
          [s * (0.483 + 0.033 * k), -0.347 + 0.026 * k, z - 0.058],
          [s * (0.387 + 0.023 * k), -0.368 + 0.039 * k, z - 0.09],
        );
      }
    }
  }
  if (cut === "curl") {
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.142,
        y = 0.305 - 0.028 * i * i,
        z = -0.271 + 0.032 * i * i;
      for (let k = 0; k < 2; k++) {
        const dy = y + 0.121 * k,
          dz = z + 0.172 * k;
        lock(
          0.083,
          [x - 0.08, dy + 0.014, dz + 0.1],
          [x - 0.03, dy + 0.081, dz],
          [x + 0.064, dy + 0.038, dz - 0.025],
          [x + 0.061, dy - 0.061, dz - 0.033],
          [x - 0.018, dy - 0.086, dz - 0.049],
          [x - 0.04, dy - 0.048, dz - 0.065],
        );
      }
    }
  } else {
    const sign = cut === "wave" ? -1 : 1;
    const sweep = (r, ...pts) =>
      lock(r, ...pts.map(([x, y, z]) => [x * sign, y, z]));
    sweep(
      0.109,
      [-0.165, 0.299, -0.141],
      [-0.041, 0.413, -0.2],
      [0.192, 0.324, -0.25],
      [0.347, 0.188, -0.218],
      [0.443, 0.216, -0.122],
    );
    sweep(
      0.079,
      [-0.098, 0.302, -0.151],
      [0.015, 0.33, -0.29],
      [0.151, 0.224, -0.302],
      [0.287, 0.195, -0.212],
    );
    sweep(
      0.097,
      [-0.067, 0.29, -0.199],
      [-0.192, 0.357, -0.235],
      [-0.316, 0.254, -0.201],
      [-0.412, 0.118, -0.117],
    );
    sweep(
      0.064,
      [-0.111, 0.32, -0.17],
      [-0.221, 0.247, -0.28],
      [-0.231, 0.145, -0.294],
      [-0.286, 0.08, -0.248],
    );
    sweep(
      0.036,
      [-0.103, 0.36, -0.185],
      [0.019, 0.427, -0.301],
      [0.172, 0.321, -0.361],
      [0.292, 0.232, -0.329],
      [0.42, 0.259, -0.248],
    );
    sweep(
      0.039,
      [-0.089, 0.296, -0.19],
      [-0.168, 0.357, -0.324],
      [-0.299, 0.254, -0.297],
      [-0.392, 0.195, -0.206],
    );
    if (twins) {
      sweep(
        0.048,
        [-0.119, 0.292, -0.206],
        [-0.046, 0.29, -0.335],
        [0.077, 0.173, -0.34],
        [0.181, 0.161, -0.303],
      );
      sweep(
        0.039,
        [-0.124, 0.26, -0.27],
        [-0.101, 0.209, -0.337],
        [-0.119, 0.127, -0.348],
        [-0.188, 0.09, -0.322],
      );
    }
    if (!bob && !twins) {
      sweep(
        0.056,
        [-0.179, 0.389, -0.11],
        [-0.095, 0.324, -0.298],
        [-0.074, 0.211, -0.347],
        [-0.009, 0.14, -0.35],
      );
      sweep(
        0.055,
        [0.009, 0.373, -0.188],
        [0.148, 0.399, -0.178],
        [0.316, 0.346, -0.142],
        [0.396, 0.374, -0.066],
      );
      sweep(
        0.042,
        [0.09, 0.384, 0.081],
        [0.012, 0.485, -0.032],
        [-0.093, 0.52, -0.046],
        [-0.166, 0.448, -0.086],
      );
    }
  }
}

// Hair surfaces are shared with the team. Cache a fitted version without
// changing the originals, so removing a hat restores the full hairstyle.
const underBrim = new WeakMap();
export function hatHair(hairGroup, hair, cut) {
  sculptHair(hairGroup, hair, cut);
  const bob = cut === "bob";
  // Short overlapping locks break up the smooth back of the hair cap.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.082,
      d = 0.4 - i * i * 0.007;
    strand(
      hairGroup,
      hair,
      [
        [x * 0.66, 0.235, d - 0.09],
        [x * 0.94 - 0.018, 0.14, d - 0.033],
        [x + 0.018, 0.024, d - 0.006],
        [x * 1.055, -0.077, d - 0.016],
        [
          x * 0.98 - 0.024,
          -0.173 - 0.025 * Math.sin(i * 4) - (bob ? 0.099 : 0),
          d - 0.088,
        ],
      ],
      0.076,
    );
  }

  for (const part of hairGroup.children) {
    const source = part.geometry;
    if (!underBrim.has(source)) {
      const geo = source.clone(),
        v = geo.attributes.position;
      for (let i = 0; i < v.count; i++) {
        const x = v.getX(i),
          y = v.getY(i),
          z = v.getZ(i);
        // Signed height along the tilted crown. Leave the fringe alone.
        const h = y + 0.109 * z - 0.218;
        const top = T.MathUtils.smoothstep(h, 0.02, 0.27);
        const r = Math.hypot(x / 0.413, (z - 0.013) / 0.388);
        const gather = Math.min(1, (1 - top * 0.52) / Math.max(0.001, r));
        const k = T.MathUtils.lerp(
          1,
          gather,
          T.MathUtils.smoothstep(h, -0.112, -0.018),
        );
        v.setXYZ(i, x * k, y - 0.34 * Math.max(0, h), 0.013 + (z - 0.013) * k);
      }
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
      underBrim.set(source, geo);
    }
    part.geometry = underBrim.get(source);
  }
}
