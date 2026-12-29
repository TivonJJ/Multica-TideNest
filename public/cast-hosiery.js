import { fabric } from "./cast-fabric.js";

// Linear colours. The fine yarn, doubled cuff and skin undertone are shaded
// in one opaque pass so they can be seen through the separate chiffon mesh.
const styles = {
  ink: { top: ".615", yarn: ".019,.017,.029", warmth: ".023", gloss: ".038" },
  lace: { top: ".654", yarn: ".97,.92,.901", warmth: ".33", gloss: ".23" },
  pearl: { top: ".723", yarn: ".918,.925,.99", warmth: ".245", gloss: ".16" },
  satin: { top: ".863", yarn: ".011,.008,.019", warmth: ".068", gloss: ".077" },
};

export function hosiery(mat, style) {
  const { top, yarn, warmth, gloss } = styles[style];
  const lace = style === "lace";
  fabric(
    mat,
    `
  {
    float h=fit.y;
    float px=max(.0001,fwidth(h));
    // Follow the calf centreline in the bind pose. Aki's base mesh has
    // longer shins, so the same knit reaches the knee a little higher.
    float level=h-${lace ? ".04" : "0."};
    float axisX=.047+.012*smoothstep(.105,.389,level)+.016*smoothstep(.565,.75,level);
    float axisZ=(.033+.011*smoothstep(.17,.34,level))*(1.-smoothstep(.394,.586,level));
    float angle=atan(abs(fit.x)-axisX,fit.z-axisZ);
    float top=${top};
    ${
      lace
        ? `
    float detail=1.-smoothstep(.07,.35,max(px*28.,fwidth(angle)*3.183099));
    top+=.004*cos(20.*angle)*detail;
    // Hide the source model's baked-in sock above the scalloped edge.
    if(h<.94) col=vec3(.99,.694,.571)*(.67+.33*abs(dot(normal,viewDir)));
    `
        : ""
    }
    ${style === "satin" ? "if(h<1.12) col=vec3(.012,.012,.021);" : ""}
    float depth=top-h;
    // Rest-space yarn stays attached when sitting or walking. Fade both
    // thread directions before their spacing falls below two screen pixels.
    vec2 stitch=vec2(angle*(104./6.2831853),h*382.);
    vec2 visibleYarn=1.-smoothstep(vec2(.12),vec2(.43),fwidth(stitch));
    // The contour of constant rest height is a thread running around the
    // limb. Its view-space direction rotates with the skinned surface.
    vec3 ring=dFdx(vViewPosition)*dFdy(h)-dFdy(vViewPosition)*dFdx(h);
    ring-=normal*dot(normal,ring);
    ring*=inversesqrt(max(dot(ring,ring),1.e-24));
    if(depth>-px) {
      float facing=clamp(abs(dot(normal,viewDir)),0.,1.);
      vec3 keyDir=vec3(-.53,.59,.61);
      #if NUM_DIR_LIGHTS > 0
        keyDir=directionalLights[0].direction;
      #endif
      float lit=clamp(.5+.5*dot(normal,keyDir),0.,1.);
      vec3 halfDir=normalize(1.32*viewDir+keyDir);
      float across=dot(ring,halfDir);
      float along=dot(cross(normal,ring),halfDir);
      float shine=exp2(-45.*across*across-3.8*along*along)
        *smoothstep(.32,.79,dot(normal,halfDir));
      float knee=1.-smoothstep(.009,.082,abs(level-.514));
      float ankle=1.-smoothstep(.09,.205,h);
      float weave=dot(cos(stitch*6.2831853)*visibleYarn,vec2(.022,.019));
      float density=(.86+.14*knee-.26*ankle)*facing*facing;
      vec3 fiber=vec3(${yarn});
      vec3 dye=mix(fiber,vec3(1.,.586,.439),${warmth}*density);
      float shade=.475+.33*facing+.22*lit;
      shade*=.926+.074*smoothstep(.0,.14,depth)-.085*ankle;
      vec3 cloth=dye*(shade+weave)*mix(vec3(.897,.911,1.),vec3(1.),facing);
      cloth+=vec3(.96,.949,1.)*${gloss}*(shine+.19*pow(1.-facing,3.));
      ${
        lace
          ? `
      vec2 cell=fract(vec2(angle*3.183099,(h-.615)*28.))-.5;
      float rose=.27+.081*cos(5.*atan(cell.y,cell.x));
      float petal=1.-smoothstep(.02,.095,abs(length(cell)-rose));
      float seam=1.-smoothstep(.001,.003+px,min(depth,.046-depth));
      float motif=mix(.36,max(petal,seam),detail);
      vec3 trim=mix(cloth*.84,fiber*(shade+.16),.34+.66*motif);
      cloth=mix(trim,cloth,smoothstep(.046-px,.046+px,depth));
      `
          : style !== "satin"
            ? `
      float band=1.-smoothstep(.036-px,.036+px,depth);
      float hem=1.-smoothstep(.0008,.0019+px,abs(abs(depth-.018)-.013));
      vec3 rib= fiber*(shade*.97+weave*1.5+.122*hem);
      cloth=mix(cloth,rib,band);
      `
            : ""
      }
      #if NUM_DIR_LIGHTS > 0
        cloth*=.76+.24*clamp(directionalLights[0].color,vec3(.0),vec3(1.12));
      #endif
      col=mix(col,cloth,smoothstep(-.5*px,.5*px,depth));
    }
  }
  `,
  );
}
