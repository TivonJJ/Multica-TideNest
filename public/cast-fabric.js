// Use bind-space positions for trim that follows the skinned VRM mesh.
export function fabric(mat, fragment) {
  const entry = "void main() {";
  mat.vertexShader =
    "varying vec3 fit;\n" +
    mat.vertexShader.replace(entry, entry + "\n fit=position;");
  const end = "gl_FragColor = vec4( col, diffuseColor.a );";
  const at = mat.fragmentShader.lastIndexOf(end);
  mat.fragmentShader =
    "varying vec3 fit;\n" +
    mat.fragmentShader.slice(0, at) +
    fragment +
    "\n" +
    mat.fragmentShader.slice(at);
}

// Geometry authored in the original VRM coordinates can ride any raw bone.
export function mount(vrm, boneName, group) {
  const bone = vrm.humanoid.getRawBoneNode(boneName);
  vrm.scene.updateMatrixWorld(true);
  group.applyMatrix4(
    bone.matrixWorld.clone().invert().multiply(vrm.scene.matrixWorld),
  );
  bone.add(group);
  return group;
}
