import * as T from 'three'
import { group, box, tube, batch, mesh } from './armor.js'

const tau = Math.PI * 2
const glow = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })
const rock = (color, map) => new T.MeshStandardMaterial({ color, map, roughness: 0.78 })
const dice = (i) => 0.5 + 0.5 * Math.sin(41.34 * i + 13.2)
export function wilderness(g, tex, ice) {
  // Cliffs wrap the exposed sides of the fortress. Displace the rock
  // geometry before recomputing normals to break up the ridge silhouettes.
  const stone = rock(ice ? 0x92a4b3 : 0x766469, tex.brick)
  const crust = rock(ice ? 0xf6fcff : 0x9f7969, tex.stone)
  const glowstone = new T.MeshStandardMaterial({
    map: tex.stone,
    color: ice ? 0x83c9ff : 0x451c15,
    emissive: ice ? 0x0b445f : 0xff530c,
    emissiveMap: tex.iron,
    emissiveIntensity: ice ? 0.9 : 2.25,
    metalness: 0.23,
    roughness: ice ? 0.24 : 0.74,
    flatShading: true,
  })
  function outcrop(node, m, x, y, z, w, h, d, seed, detail = 1) {
    const geo = new T.IcosahedronGeometry(1, detail)
    const pos = geo.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const v = new T.Vector3().fromBufferAttribute(pos, i)
      const k = dice(v.x * 2.1 + v.z + v.y * 4.29 + seed)
      v.multiplyScalar(0.86 + k * 0.32)
      v.x += v.y * 0.16
      pos.setXYZ(i, v.x * w, v.y * h, v.z * d)
    }
    const uv = geo.attributes.uv
    for (let i = 0; i < pos.count; i++)
      uv.setXY(i, (pos.getX(i) + pos.getZ(i) * 0.43) / 4, pos.getY(i) / 4)
    geo.computeVertexNormals()
    return mesh(node, geo, m, x, y, z)
  }
  for (let j = 0; j < 4; j++) {
    const side = group(g)
    side.rotation.y = (j * tau) / 4
    const gap = ice ? j === 2 : j === 0 || j === 3
    if (gap) {
      for (let i = -9; i <= 9; i++) {
        const x = i * 4.1,
          h = 2 + 9 * dice(i + j * 29)
        outcrop(side, stone, x, 0, -42, 5.7, h + 2, 4.8, i, 2)
        outcrop(side, crust, x, h * 0.79, -42, 5.2, h * 0.31, 4.4, i + 1)
        if (!ice) {
          const lava = box(side, glowstone, x, 0.01, -37, 4.3, 0.28, 5)
          lava.rotation.z = 0.11 * Math.sin(i)
        }
      }
    }
    for (let k = 0; k < 7; k++) {
      const x = -30 + k * 10 + 2 * dice(j * 9 + k),
        seed = k + j * 17
      if (!gap && dice(seed) < 0.6) continue
      const z = -34.4
      for (let i = 0; i < 9; i++) {
        const h = (gap ? 5.8 : 1.6) * dice(seed + i) + 0.4
        outcrop(side, i % 3 === 1 ? crust : stone, x + dice(i) * 4 - 2, 0, z - 0.3, 1.14, h, 1.3, i * 11)
        if (ice) {
          outcrop(side, crust, x + dice(i) * 4 - 2, 0, z + 0.31, 1.4, 0.81, 1.04, i)
          const shard = group(side, x + dice(i + 1) * 5 - 2, 0.1, z)
          shard.rotation.z = 0.55 * (dice(i) - 0.5)
          const height = h * (1 + dice(seed + 1) * 0.65)
          tube(shard, glowstone, 0, height * 0.45, 0, 0.36, 0.8, height, 5)
          tube(shard, crust, 0, height * 1.075, 0, 0.01, 0.36, height * 0.25, 5)
        } else {
          const stack = group(side, x + dice(i + 1) * 4 - 2, 0.1, z)
          stack.rotation.z = 0.41 * (dice(i * 7) - 0.5)
          tube(stack, stone, 0, h * 0.56, 0, 0.64, 0.83, h * 1.33, 6)
          tube(stack, glowstone, 0, h * 1.235, 0, 0.62, 0.62, 0.12, 6)
          tube(stack, crust, 0, h * 1.29, 0, 0.62, 0.64, 0.24, 6)
        }
      }
    }
  }
}
// A shader sky keeps the horizon continuous as the player turns.
export function sky(ice, tex) {
  return new T.Mesh(
    new T.SphereGeometry(159, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { panorama: { value: tex.highlands }, cold: { value: ice ? 1 : 0 } },
      vertexShader: `varying vec3 direction;
    void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 direction;uniform float cold;uniform sampler2D panorama;
  void main(){
    vec3 d=normalize(direction);float h=max(d.y,0.);
    vec3 shade=mix(vec3(.26,.038,.013),vec3(.08,.24,.45),cold)*exp(-5.*h);
    float a=atan(d.z,d.x);
    if(cold>.5){
      float ribbon=abs(h-.37-.09*sin(3.*a)-.06*sin(a*8.));
      shade+=vec3(.015,.58,.47)*exp(-17.*ribbon)*(.5+.24*sin(160.*a)+.26*cos(a*32.));
      shade+=vec3(.036,.013,.14);
      shade+=vec3(.75)*step(.998,fract(sin(dot(floor(d.xy*290.),vec2(93.17,2.17)))*3758.));
    }else{
      shade+=vec3(.9,.17,.028)*exp(-4.*h)+vec3(.045,.005,.04);
    }
    vec2 u=vec2(abs(a)/3.14159,clamp(.247+h*.98,0.,1.));
    vec3 hills=texture2D(panorama,u).rgb;
    float density=smoothstep(.18,.39,h);
    float light=dot(hills,vec3(.34,.53,.13));
    vec3 ridges=mix(vec3(.61,.14,.046),vec3(.33,.64,.97),cold)*light;
    shade=mix(.12*shade+ridges,shade*(.63+light*.76),density);
    float disc=length(d-normalize(vec3(-.61,.45,-.8)));
    shade+=mix(vec3(1.,.32,.04),vec3(.6,.84,1.),cold)*(.2*exp(-4.*disc)+1.-smoothstep(.058,.062,disc));
    gl_FragColor=vec4(shade,1.);
    #include <colorspace_fragment>
  }`,
    }),
  )
}
function circle(parent, mat, r, w) {
  const o = mesh(parent, new T.RingGeometry(r - w, r, 64), mat)
  o.rotation.x = -Math.PI / 2
  return o
}
function glyph(mat, r) {
  const g = group()
  circle(g, mat, r, 0.026)
  circle(g, mat, r * 0.78, 0.012)
  for (let i = 0; i < 12; i++) {
    const spoke = group(g)
    spoke.rotation.y = (i * tau) / 12
    box(spoke, mat, 0, 0, r * 0.8, 0.031, 0.016, i % 2 ? 0.15 : 0.32)
    if (i % 2 === 0) box(spoke, mat, 0, 0, r * 0.42, 0.098, 0.01, 0.098).rotation.y = 0.785
  }
  return batch(g)
}
export function effects(scene, local) {
  const frost = glow(0x6de7ff),
    purple = glow(0xe89eff),
    orange = glow(0xff5b1d)
  const fire = circle(local, orange, 1, 0.026)
  const rune = glyph(frost, 0.87)
  local.add(rune)
  const aura = [0, 1].map(() => {
    const ring = glyph(purple, 0.63),
      ice = group()
    for (let i = 0; i < 13; i++) {
      const a = (i * tau) / 13
      tube(
        ice,
        frost,
        Math.cos(a) * 0.39,
        0.22,
        Math.sin(a) * 0.39,
        0.005,
        0.087,
        0.37 + dice(i) * 0.51,
        5,
      ).rotation.z = -Math.cos(a) * 0.23
    }
    batch(ice)
    local.add(ring, ice)
    return { ring, ice }
  })
  const position = new T.BufferAttribute(new Float32Array(1100 * 3), 3)
  for (let i = 0; i < position.count; i++)
    position.setXYZ(i, Math.random() * 42 - 21, Math.random() * 13, Math.random() * 42 - 21)
  const cloud = new T.Points(
    new T.BufferGeometry().setAttribute('position', position),
    new T.PointsMaterial({
      color: 0xffffff,
      size: 0.045,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    }),
  )
  local.add(cloud)
  let prev = 0
  return (d, time, realm, motion) => {
    const dt = Math.max(0, Math.min(0.08, time - prev))
    prev = time
    cloud.visible = realm !== 'court' && motion
    if (cloud.visible) {
      cloud.material.color.setHex(realm === 'ice' ? 0xddfaff : 0xff7129)
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i) + dt * (realm === 'ice' ? -1.4 : 2.2)
        position.setY(i, (y + 13) % 13)
      }
      cloud.position.x = Math.sin(time * 0.39) * 1.4
      position.needsUpdate = true
    }
    fire.visible = d?.realm === 'fire'
    rune.visible = d?.realm === 'ice' && !d.rune.wait
    if (fire.visible) {
      fire.position.y = 0.03
      fire.scale.setScalar(d.limit)
    }
    if (rune.visible) {
      rune.position.set(d.rune.x, 0.033, d.rune.z)
      rune.rotation.y = time * 0.64
    }
    aura.forEach(({ ring, ice }, i) => {
      const f = i ? d?.foe : d?.me
      ice.visible = !!f?.ice
      ring.visible = !!f?.pierce
      if (ice.visible) ice.position.set(f.x, 0.021, f.z)
      if (ring.visible) {
        ring.position.set(
          f.phase ? f.origin.x : f.x,
          0.072 + Math.sin(time * 4) * 0.038,
          f.phase ? f.origin.z : f.z,
        )
        ring.rotation.y = time * 3
      }
    })
  }
}
