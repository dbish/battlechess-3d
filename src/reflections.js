import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// A single reflected camera covers all the paving. Leave the open chasms
// out of the geometry so their recessed walls never reflect a false floor.
export function wetPaving(board, tex, mobile) {
  const planes = []
  for (let i = 0; i < 64; i++)
    if (board[i] !== null) {
      planes.push(
        new T.PlaneGeometry(7.97, 7.97).translate(((i % 8) - 3.5) * 8, (3.5 - Math.floor(i / 8)) * 8, 0),
      )
    }
  const mesh = new Reflector(mergeGeometries(planes), {
    textureWidth: mobile ? 360 : 640,
    textureHeight: mobile ? 230 : 400,
    multisample: 0,
    clipBias: 0.002,
  })
  const mat = mesh.material
  mat.transparent = true
  mat.depthWrite = false
  mat.uniforms.grain = { value: tex.floorN }
  mat.uniforms.wear = { value: tex.rough }
  mat.vertexShader = mat.vertexShader.replace(
    'void main() {',
    'varying vec2 paving; void main(){ paving=position.xy;',
  )
  mat.fragmentShader = `
 varying vec4 vUv;
 varying vec2 paving;
 uniform sampler2D tDiffuse;
 uniform sampler2D grain;
 uniform sampler2D wear;
 void main(){
   vec2 patchUV=paving*.29;
   vec2 distort=texture2D(grain,patchUV).xy-.5;
   float gloss=texture2D(wear,patchUV*.59).g;
   float puddle=smoothstep(.35,.74,gloss+distort.x*.9);
   vec2 q=vUv.xy/vUv.w+distort*.078;
   vec3 reflection=texture2D(tDiffuse,q).rgb;
   reflection+=texture2D(tDiffuse,q+vec2(.001,.005)).rgb;
   reflection+=texture2D(tDiffuse,q-vec2(.001,.005)).rgb;
   gl_FragColor=vec4(reflection/3.,.12+.39*puddle);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
 }`
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.004
  mesh.renderOrder = -5
  return mesh
}
