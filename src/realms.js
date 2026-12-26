import * as T from 'three'
import { group, box, tube, batch, mesh } from './armor.js'

const tau = Math.PI * 2
const glow = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })
const rock = (color, map) => new T.MeshStandardMaterial({ color, map, roughness: 0.78 })
const dice = (i) => 0.5 + 0.5 * Math.sin(41.34 * i + 13.2)
export function wilderness(g, tex, ice) {
  const base = rock(ice ? 0x32456c : 0x211920, tex.stone)
  const trim = rock(ice ? 0xb6edff : 0x874325, tex.stone)
  const fire = glow(ice ? 0x80ffff : 0xff681e),
    light = glow(ice ? 0xc2ffff : 0xffc353)
  const crystal = new T.MeshStandardMaterial({
    color: ice ? 0x48c7fc : 0x671919,
    emissive: ice ? 0x074e8c : 0x410605,
    metalness: 0.27,
    roughness: 0.25,
    flatShading: true,
  })
  for (let i = 0; i < 55; i++) {
    const a = (i * tau) / 55,
      r = 63 + dice(i) * 15,
      h = 9 + 21 * dice(i + 11)
    const peak = group(g, r * Math.sin(a), 0, r * Math.cos(a))
    peak.rotation.y = i
    peak.rotation.z = 0.37 * dice(i + 9) - 0.21
    tube(peak, base, 0, h * 0.41, 0, ice ? 0.1 : 3, 15, h * 1.21, 6)
    if (ice) tube(peak, trim, 0, h * 0.85, 0, 0.13, 4.7, h * 0.39, 6)
  }
  for (let i = 0; i < 4; i++) {
    const side = group(g)
    side.rotation.y = (i * tau) / 4
    for (let j = -20; j < 20; j++) {
      const x = j * 1.92,
        z = -39 - 4 * dice(j),
        h = 1 + 6 * dice(j + 17)
      tube(side, base, x, h * 0.47, z, 1.55, 1.72, h, 6)
      if (ice) {
        // Tiers of snow-capped evergreens behind the ice pillars.
        for (let n = 0; n < 4; n++) {
          const size = 3 + 6 * dice(j + n)
          const pine = group(side, x + n * 0.68, 0, z - n * 3)
          for (let k = 0; k < 3; k++)
            tube(
              pine,
              k === 2 ? trim : base,
              0,
              size * (0.32 + 0.21 * k),
              0,
              0,
              size * (0.22 - 0.036 * k),
              size * 0.63,
              7,
            )
        }
      } else {
        tube(side, fire, x, h + 0.1, z, 1.42, 1.53, 0.12, 6)
        if (j % 3 === 0) tube(side, crystal, x, h + 1, z, 1.31, 1.48, 1.92, 6)
      }
    }
    for (let j = -4; j <= 4; j++) {
      const x = j * 7.7,
        h = 9 + dice(j) * 7
      const spire = group(side, x, 0, -35.4)
      if (ice) {
        for (let b = -1; b <= 1; b++) {
          const shard = group(spire, b * 0.94, 0, 0)
          shard.rotation.z = -b * 0.29
          const y = b ? h * 0.48 : h
          tube(shard, crystal, 0, y * 0.38, 0, 0.62, 1.3, y * 0.83, 5)
          tube(shard, trim, 0, y * 0.9, 0, 0.01, 0.64, y * 0.23, 5)
          box(shard, fire, 0, y * 0.37, 0.855, 0.082, y * 0.47, 0.08)
        }
      } else {
        tube(spire, base, 0, h * 0.5, 0, 0.81, 1.69, h, 8)
        for (const y of [0.9, h * 0.65, h * 0.9, h]) {
          tube(spire, trim, 0, y, 0, 1.54, 1.57, 0.54, 8)
          tube(spire, fire, 0, y + 0.28, 0, 1.43, 1.46, 0.133, 8)
        }
        box(spire, fire, 0, h * 0.36, 1.29, 0.11, h * 0.53, 0.13)
        tube(spire, base, 0, h + 1, 0, 1.93, 0.72, 1.65, 8)
        for (let k = -2; k <= 2; k++) {
          const flame = tube(
            spire,
            k % 2 ? fire : light,
            k * 0.54,
            h + 2.66,
            0,
            0,
            0.613,
            1.87 + 2 * dice(k + j),
            5,
          )
          flame.rotation.z = k * 0.18
        }
      }
    }
  }
}
// A shader sky keeps the horizon continuous as the player turns.
export function sky(ice) {
  return new T.Mesh(
    new T.SphereGeometry(159, 40, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { cold: { value: ice ? 1 : 0 } },
      vertexShader: `varying vec3 direction;
    void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 direction;uniform float cold;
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
