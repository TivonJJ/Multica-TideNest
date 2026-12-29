import * as T from "three";
import { fabric, mount } from "./cast-fabric.js";

// A second cut of the male base. Keep the original spring chains and the
// knitted folds, with silver hair and a contrasting zip-front sailing jacket.
export function styleHeng(vrm) {
  // Sweep the long central fringe aside so the bridge of the glasses reads.
  const edited = new Set();
  vrm.scene.traverse((o) => {
    if (
      !o.isSkinnedMesh ||
      !(o.material[0] ?? o.material).name.includes("_HAIR")
    )
      return;
    const p = o.geometry.attributes.position;
    if (edited.has(p)) return;
    edited.add(p);
    for (const i of new Set(o.geometry.index.array)) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (z > -0.057) continue;
      const blend =
        (1 - T.MathUtils.smoothstep(y, 1.573, 1.686)) *
        (1 - T.MathUtils.smoothstep(Math.abs(x), 0.025, 0.077)) *
        T.MathUtils.smoothstep(-z, 0.057, 0.08);
      p.setXYZ(i, x - 0.048 * blend, y + 0.024 * blend, z);
    }
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial || m.isOutline) continue;
    if (m.name.includes("_HAIR"))
      fabric(
        m,
        `
      float silver=clamp(3.85*sqrt(max(col.r,.0)),0.,1.);
      col=mix(vec3(.086,.082,.111),vec3(.986,.896,.747),silver);
      col*=.77+.28*smoothstep(1.55,1.74,fit.y);
    `,
      );
    if (m.name.includes("Tops"))
      fabric(
        m,
        `
      float x=abs(fit.x),h=fit.y;
      float l=.48+.46*clamp(col.r,0.,1.)+.09*normal.y;
      vec3 canvas=vec3(.995,.882,.689);
      vec3 piping=vec3(.034,.126,.126);
      vec3 rust=vec3(.931,.317,.078);
      col=canvas;
      if(h>1.339+.128*x || x>.54 || h<.922) col=piping;
      if(abs(x-.531)<.006 || abs(h-.936)<.004)col=rust;
      if(fit.z<0. && h<1.35) {
        if (x<.006)col=piping;
        if (x<.0018)col=vec3(.68,.544,.336);
        if(abs(x-.112-(h-1.072)*.46)<.004 && h<1.115 && h>.992)col=piping;
        vec2 crest=vec2(fit.x+.086,h-1.243);
        if(length(crest)<.035)col=piping;
        if(length(crest)<.028)col=canvas;
        if(length(crest)<.022)col=rust;
        if(abs(crest.y+.006*sin(crest.x*74.))<.004 && abs(crest.x)<.026)col=canvas;
      }
      col*=l;
    `,
      );
    if (m.name.includes("Bottoms"))
      fabric(m, "col=vec3(.049,.089,.102)*(.43+.65*col.r);");
  }
  const frames = mount(vrm, "head", new T.Group());
  const metal = new T.MeshStandardMaterial({
    color: 0x69503a,
    metalness: 0.27,
    roughness: 0.32,
  });
  const wire = (path, r = 0.0019) =>
    frames.add(
      new T.Mesh(
        new T.TubeGeometry(
          new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p))),
          16,
          r,
          7,
        ),
        metal,
      ),
    );
  for (const s of [-1, 1]) {
    const lens = new T.Mesh(new T.TorusGeometry(0.035, 0.0021, 8, 44), metal);
    lens.position.set(s * 0.042, 1.599, -0.103);
    lens.scale.y = 0.82;
    lens.rotation.y = -s * 0.25;
    frames.add(lens);
    wire([
      [s * 0.075, 1.604, -0.095],
      [s * 0.087, 1.605, -0.056],
      [s * 0.091, 1.599, 0.002],
    ]);
  }
  wire([
    [-0.009, 1.605, -0.111],
    [0, 1.61, -0.114],
    [0.009, 1.605, -0.111],
  ]);
}
