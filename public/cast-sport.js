import { fabric } from "./cast-fabric.js";

// Lan has a continuous skinned base layer. Shade the rash guard and trunks
// in bind space so they follow each stroke without a second skeleton.
export function sportswear(vrm) {
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const m = o.material[0] ?? o.material;
    if (/Tops|Bottoms|Shoes/.test(m.name)) o.visible = false;
  });
  for (const m of vrm.materials) {
    if (!m.isMToonMaterial || m.isOutline || !m.name.includes("Body_00_SKIN"))
      continue;
    fabric(
      m,
      `
      float x=abs(fit.x);
      float y=fit.y;
      if(y<.26)col=mix(vec3(.013,.052,.09),vec3(.04,.48,.44),smoothstep(.12,.145,y));
      if(y>.724 && y<1.49 && x<.346){
        vec3 ocean=vec3(.008,.245,.284);
        vec3 ink=vec3(.012,.041,.089);
        vec3 mint=vec3(.32,.95,.76);
        float seam=y-.33*x;
        vec3 kit=y<1.057||x>.209||seam<1.19?ink:ocean;
        if(abs(y-.75)<.008 || abs(y-1.047)<.009 || abs(seam-1.19)<.009 || abs(x-.326)<.009) kit=mint;
        col=kit*(.54+.56*col.r);
      }`,
    );
  }
}
