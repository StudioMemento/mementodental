// Alpha is remapped in scene-linear space to retain contact density after AgX.
export function workstationContactShadow(THREE, texture) {
  texture.flipY = true
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  const material = new THREE.MeshBasicMaterial({
    map: texture, color: 0x020305,
    transparent: true,
    depthWrite: false,
    toneMapped: false
  })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 
      '#include <map_fragment>\n diffuseColor.a = 1.0 - pow(1.0 - diffuseColor.a, 2.55);')
  }
  material.blending = THREE.CustomBlending
  material.blendSrc = THREE.SrcAlphaFactor
  material.blendDst = THREE.OneMinusSrcAlphaFactor
  material.blendSrcAlpha = THREE.ZeroFactor
  material.blendDstAlpha = THREE.OneFactor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), material)
  floor.position.set(0, -0.003, 0.12)
  floor.rotation.x = -Math.PI / 2
  floor.name = 'Workstation contact shadow'
  return floor
}
