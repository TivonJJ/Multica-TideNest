import { fabric } from "./cast-fabric.js";

const shirt = `
  float x=abs(fit.x), y=fit.y;
  float cotton=.75+.22*abs(normal.z)+.055*normal.y;
  if (uv.y>.366 && col.g<.205 && y<1.37) {
    float fold=clamp(sqrt(max(0.,col.g))*3.55,.46,1.);
    col=vec3(.95,.968,1.)*cotton*(.51+.49*fold);
    if(fit.z<-.07){
      if(abs(x-.011)<.001)col*=.78;
      float button=length(vec2(x,mod(y-.005,.055)-.0275));
      if(button<.004 && y<1.25) col=button<.003?vec3(.91,.93,.99):vec3(.42,.48,.63);
    }
  }else col=mix(col,vec3(.965,.98,1.)*cotton,.55);
  // Navy sailor collar and paired pinstripes follow the shoulder seams.
  vec3 navy=vec3(.021,.045,.131)*cotton;
  float collar=fit.z<0.?y-1.205-x*1.05:y-1.217;
  if(x<.128 && collar>0. && y<1.359) {
    col=navy;
    if((abs(collar-.013)<.002 || abs(collar-.024)<.002) && y<1.335)
      col=vec3(.92,.94,1.)*cotton;
  }
  if(x>.216) {
    col=navy;
    if(abs(x-.231)<.002||abs(x-.242)<.002)col=vec3(.95,.97,1.)*cotton;
  }
  if(y<.973) col=vec3(.026,.062,.152)*(.48+abs(normal.z)*.46);
`;

const plaid = `
  vec2 f=fract(uv*vec2(13.,9.));
  vec2 crossBand=abs(f-.5);
  vec2 tartan=1.-smoothstep(vec2(.156),vec2(.18),crossBand);
  vec3 base=mix(vec3(.011,.042,.136),vec3(.152,.304,.538),.5*(tartan.x+tartan.y)) + .21*tartan.x*tartan.y;
  vec2 pin=abs(f-.13);
  if(min(pin.x,pin.y)<.017) base=mix(base,vec3(.88,.94,1.),.66);
  if(min(crossBand.x,crossBand.y)<.018) base*=.43;
  if(uv.y>.952)base=vec3(.054,.135,.284);
  col=base*clamp(.22+sqrt(max(col.g,0.))*4.8,.3,1.16);
`;

const ribbon = `
  float x=abs(fit.x),y=fit.y-1.31;
  vec3 dye=vec3(.39,.025,.054);
  float w=abs(y-.17*x);
  if(x>.037 && (x<.039 || x>.045))dye=vec3(.94,.42,.22);
  if(x<.01 && abs(y)<.014)dye=vec3(.23,.012,.03);
  if(length(vec2(fit.x,y))<.0058)dye=vec3(1.,.66,.22);
  col=dye*(.5+.5*col.b+.36*smoothstep(.0,.012,w));
`;

export function academy(mat) {
  const name = mat.name;
  if (name.includes("Tops")) fabric(mat, shirt);
  if (name.includes("Body_00_SKIN"))
    fabric(
      mat,
      `
    if(fit.y<.9) col=vec3(.016,.015,.023)*(.52+.52*abs(normal.z));
  `,
    );
  if (name.includes("Shoes"))
    fabric(
      mat,
      `
    col=vec3(.018,.015,.023)*(.65+col.r)+.073*pow(max(0.,dot(normal,normalize(vec3(.22,.72,.46)))),22.);
  `,
    );
  if (name.includes("Bottoms")) fabric(mat, plaid);
  if (name.includes("Accessory")) fabric(mat, ribbon);
  if (name.includes("_HAIR_02")) {
    mat.map = null;
    mat.shadeMultiplyTexture = null;
    mat.color.setHex(0xffc86f);
    mat.shadeColorFactor.setHex(0xbe6b35);
  }
  if (name.includes("_HAIR_01") || name.includes("HairBack"))
    fabric(
      mat,
      `
    float l=clamp(dot(col,vec3(.33,.38,.29)),.0,1.);
    col=vec3(.034,.012,.022)+vec3(1.62,.795,.585)*l;
    col+=vec3(.047,.013,.007)*smoothstep(.0,.38,1.56-fit.y);
  `,
    );
}
