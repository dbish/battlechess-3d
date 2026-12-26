import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const pi = Math.PI
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export function mesh(g, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material)
  m.position.set(x, y, z)
  g.add(m)
  return m
}
export function box(g, m, x, y, z, a, b, c) {
  return mesh(g, new T.BoxGeometry(a, b, c), m, x, y, z)
}
function ball(g, m, x, y, z, a, b = a, c = a) {
  const v = mesh(
    g,
    new T.SphereGeometry(1, m.userData.lite ? 8 : 14, m.userData.lite ? 6 : 10),
    m,
    x,
    y,
    z,
  )
  v.scale.set(a, b, c)
  return v
}
export function tube(g, m, x, y, z, top, bot, h, n = 16) {
  return mesh(
    g,
    new T.CylinderGeometry(top, bot, h, m.userData.lite && n < 30 ? Math.min(n, 10) : n),
    m,
    x,
    y,
    z,
  )
}
function panel(g, m, points, d, z, bevel = 0.005) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  return mesh(
    g,
    new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelSegments: 1,
      bevelThickness: bevel,
      bevelSize: bevel,
    }),
    m,
    0,
    0,
    z,
  )
}
// Vary the depth along the body separately from the width to shape the plates.
function shell(g, m, rows, n = 20) {
  const pts = [],
    uv = [],
    ix = []
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d, shift = 0] = rows[j]
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * pi * 2,
        k = j * (n + 1) + i
      pts.push(w * Math.sin(a), y, shift + d * Math.cos(a))
      uv.push(i / n, j / (rows.length - 1))
      if (i < n && j) ix.push(k - n - 1, k - n, k, k - n, k + 1, k)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ix)
  geo.computeVertexNormals()
  return mesh(g, geo, m)
}
// Bake rigid parts together to keep the number of calls independent of detail.
export function batch(g, spatial = false) {
  const byMaterial = new Map()
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert()
  g.traverse((m) => {
    if (!m.isMesh) return
    // Keep indexed geometry indexed. Repeating all shared vertices was
    // expensive on software renderers and low-power integrated GPUs.
    const geo = m.geometry.clone()
    if (!geo.index) {
      const count = geo.attributes.position.count
      const ids = count > 65535 ? new Uint32Array(count) : new Uint16Array(count)
      for (let i = 0; i < count; i++) ids[i] = i
      geo.setIndex(new T.BufferAttribute(ids, 1))
    }
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    let zone = 0
    if (spatial && !m.material.userData.tile) {
      const x = m.matrixWorld.elements[12],
        z = m.matrixWorld.elements[14]
      // Cull the wings behind the camera independently of the facing wall.
      zone = Math.abs(x) > Math.abs(z) ? (x < 0 ? 1 : 2) : z < 0 ? 3 : 4
    }
    const key = m.material.id * 5 + zone
    if (!byMaterial.has(key)) byMaterial.set(key, { mat: m.material, geos: [] })
    byMaterial.get(key).geos.push(geo)
  })
  g.clear()
  for (const { mat, geos } of byMaterial.values()) {
    const m = mesh(g, mergeGeometries(geos), mat)
    m.castShadow = m.receiveShadow = true
  }
  return g
}
function rivets(g, m, y, w, d, count = 12, r = 0.009) {
  for (let j = 0; j < count; j++) {
    const a = (2 * pi * j) / count
    const dot = mesh(g, new T.IcosahedronGeometry(r, 0), m, w * Math.sin(a), y, d * Math.cos(a))
    dot.scale.y = 0.88
  }
}
function circlet(g, m, y, w, d, h = 0.02) {
  tube(g, m, 0, y, 0, w, w, h, 24).scale.z = d / w
}
function crest(g, m, y, z, s, shadow) {
  const h = group(g, 0, y, z)
  h.scale.setScalar(s)
  panel(
    h,
    m,
    [
      [-0.11, 0.11],
      [-0.11, 0.15],
      [-0.07, 0.15],
      [-0.07, 0.11],
      [-0.025, 0.11],
      [-0.025, 0.15],
      [0.025, 0.15],
      [0.025, 0.11],
      [0.07, 0.11],
      [0.07, 0.15],
      [0.11, 0.15],
      [0.11, 0.065],
      [0.08, 0.04],
      [0.09, -0.09],
      [-0.09, -0.09],
      [-0.08, 0.04],
      [-0.11, 0.065],
    ],
    0.004,
    0,
  )
  box(h, m, 0, -0.1, 0.002, 0.211, 0.025, 0.013)
  box(h, m, 0, 0.038, 0.008, 0.184, 0.01, 0.014)
  if (shadow) {
    for (const i of [-1, 0, 1]) {
      const y = i ? 0.005 : -0.077,
        w = i ? 0.011 : 0.021
      box(h, shadow, 0.056 * i, y, 0.012, w * 2, 0.047, 0.005)
      tube(h, shadow, 0.056 * i, y + 0.023, 0.012, w, w, 0.006, 8).rotation.x = pi / 2
    }
    for (const i of [-1, 1]) for (const v of [0.036, -0.097]) ball(h, m, i * 0.078, v, 0.018, 0.006)
  }
}
// Separate cloth and metal recipes still share the arena's worn textures.
const orders = new WeakMap()
function regalia(p, t) {
  if (!orders.has(p)) orders.set(p, {})
  const cache = orders.get(p)
  if (cache[t]) return cache[t]
  const light = p.cloth.color.r > 0.5
  const pigments = {
    p: [0x385c72, 0x8d2828],
    n: [0x225979, 0xaf2e27],
    b: [0x4f93ac, 0x244566],
    r: [0x536068, 0x51212b],
    q: [0x663398, 0x441155],
    k: [0x87252a, 0x57102b],
  }
  const cloth = p.cloth.clone()
  cloth.color.setHex(pigments[t][light ? 0 : 1])
  const gem = new T.MeshBasicMaterial({
    color: t === 'b' ? 0x69edff : t === 'q' ? 0xf5aaff : 0xffc567,
    toneMapped: false,
  })
  const gold = p.trim.clone()
  gold.color.setHex(0xffbd58).multiplyScalar(2.8)
  return (cache[t] = { ...p, cloth, gem, gold })
}
function diamond(g, mat, x, y, z, w, h) {
  const jewel = mesh(g, new T.OctahedronGeometry(1), mat, x, y, z)
  jewel.scale.set(w, h, w * 0.74)
  return jewel
}
// Each blade of the diadem curves out from the brow. The dark silk veil
// keeps a narrow slit of violet fire visible under the centre stone.
function diadem(head, p) {
  shell(head, p.cloth, [
    [-0.28, 0.179, 0.164],
    [-0.12, 0.134, 0.136],
    [0.05, 0.144, 0.164],
    [0.16, 0.126, 0.137],
    [0.211, 0, 0],
  ])
  shell(head, p.dark, [
    [-0.105, 0.104, 0.148],
    [-0.015, 0.132, 0.178],
    [0.071, 0.143, 0.164],
  ])
  for (const s of [-1, 1]) {
    diamond(head, p.gem, s * 0.059, 0.006, 0.166, 0.037, 0.009).rotation.z = s * 0.13
    const lock = group(head, s * 0.139, -0.107, 0.087)
    lock.rotation.z = s * 0.16
    tube(lock, p.gold, 0, 0, 0, 0.027, 0.009, 0.314, 8)
    diamond(lock, p.gem, 0, -0.176, 0, 0.018, 0.046)
    for (let j = 0; j < 3; j++) {
      const a = group(head, s * (0.143 + j * 0.019), 0, -j * 0.08)
      a.rotation.x = 0.27 + j * 0.135
      tube(a, p.dark, 0, -0.192, 0, 0.052, 0.023, 0.595, 9)
      circlet(a, p.gold, -0.281, 0.038, 0.038, 0.024)
    }
  }
  circlet(head, p.gold, 0.079, 0.171, 0.184, 0.062)
  for (let j = 0; j < 12; j++) {
    const blade = group(head)
    blade.rotation.y = (j * pi) / 6
    const height = j % 2 ? 0.197 : 0.321
    const prong = group(blade, 0, 0.086, 0.164)
    prong.rotation.x = 0.38
    panel(
      prong,
      p.gold,
      [
        [-0.047, 0],
        [0, height],
        [0.047, 0],
        [0, -0.049],
      ],
      0.016,
      0,
    )
    diamond(prong, p.cloth, 0, height * 0.3, 0.018, 0.027, height * 0.33)
    diamond(prong, p.gem, 0, height * 0.32, 0.03, 0.014, 0.032)
    ball(prong, p.gem, 0, height, 0, 0.012)
  }
  diamond(head, p.gold, 0, 0.072, 0.195, 0.049, 0.101)
  diamond(head, p.gem, 0, 0.072, 0.215, 0.028, 0.054)
}
function mantle(hip, p, queen) {
  const gown = group(hip, 0, -0.008, -0.055)
  const w = queen ? 0.54 : 0.403
  shell(
    gown,
    p.cloth,
    [
      [-0.81, w, 0.445, -0.065],
      [-0.68, w * 0.92, 0.422, -0.044],
      [-0.09, 0.277, 0.242],
      [0.08, 0.205, 0.192],
    ],
    28,
  )
  for (let j = 0; j < 20; j++) {
    const fin = group(gown, 0, 0, 0)
    fin.rotation.y = (j * pi) / 10
    const length = 0.807
    const bottom = Math.hypot(w * Math.sin(fin.rotation.y), 0.445 * Math.cos(fin.rotation.y))
    const pleat = group(fin, 0, -0.398, (bottom + 0.228) / 2)
    pleat.rotation.x = -Math.atan((bottom - 0.228) / length)
    tube(pleat, j % 5 === 0 ? p.gold : p.cloth, 0, 0, 0, 0.013, j % 5 === 0 ? 0.022 : 0.052, 0.82, 6)
  }
  for (const y of [-0.787, -0.735]) circlet(group(gown, 0, 0, -0.062), p.gold, y, w, 0.453, 0.017)
  batch(gown)
  return gown
}
function spellOrb(parent, p) {
  const orb = group(parent)
  const core = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false })
  diamond(orb, p.gem, 0, 0, 0, 0.074, 0.109)
  diamond(orb, core, 0, 0, 0, 0.086, 0.047).rotation.y = pi / 4
  for (let i = 0; i < 3; i++) {
    const orbit = group(orb)
    orbit.rotation.set(i * 1.04, i * 0.6, 0)
    mesh(orbit, new T.TorusGeometry(0.116 + i * 0.016, 0.004, 5, 36), i === 1 ? p.gold : p.gem)
    diamond(orbit, core, 0, 0.116 + i * 0.016, 0, 0.012, 0.022)
  }
  for (let i = 0; i < 11; i++)
    diamond(
      orb,
      p.gem,
      Math.sin(i * 4) * 0.17,
      Math.cos(i * 4) * 0.157,
      Math.sin(i) * 0.077,
      0.007,
      0.015,
    )
  batch(orb)
  return (time, f) => {
    orb.visible = !f?.guard
    orb.rotation.set(0.45, time * 1.55, time * 0.44)
    orb.position.y = 0.213 + 0.024 * Math.sin(time * 3)
    orb.scale.setScalar(f?.load ? 0.43 : f?.pierce ? 1.29 : f?.attack?.kind === 'astral' ? 1.12 : 0.87)
  }
}
function helmet(g, t, p) {
  const { steel, trim, edge, dark, cloth, hide } = p
  const royal = t === 'q' || t === 'k',
    rook = t === 'r'
  const h = group(g, 0, 0.665, 0.04)
  h.scale.setScalar(rook ? 1.08 : 0.96)
  if (t === 'q') {
    h.rotation.set(-0.08, 0.125, 0)
    return diadem(h, p)
  }
  h.rotation.set(-0.135, 0.195, 0.052)
  shell(h, dark, [
    [-0.152, 0.106, 0.11],
    [-0.061, 0.14, 0.16],
    [0.04, 0.151, 0.169],
    [0.13, 0.104, 0.11],
    [0.17, 0, 0],
  ])
  shell(h, steel, [
    [-0.123, 0.13, 0.15, 0.017],
    [-0.091, 0.145, 0.174, 0.017],
    [0.002, 0.16, 0.185, 0.017],
    [0.012, 0.154, 0.18, 0.018],
  ])
  shell(h, steel, [
    [0.044, 0.161, 0.193, 0.009],
    [0.09, 0.159, 0.178],
    [0.148, rook ? 0.151 : 0.126, rook ? 0.168 : 0.137],
    [rook ? 0.155 : 0.186, 0.062, 0.08],
    [rook ? 0.155 : 0.195, 0, 0],
  ])
  circlet(h, trim, 0.051, 0.166, 0.2, 0.014)
  circlet(h, edge, -0.12, 0.134, 0.152, 0.018)
  box(h, trim, 0, 0.015, 0.201, 0.023, 0.085, 0.015)
  box(h, trim, 0, -0.052, 0.193, 0.017, 0.142, 0.014).rotation.x = 0.17
  for (const dy of [-0.094, -0.015, 0.042, 0.086])
    ball(h, trim, 0, dy, 0.208 + Math.min(0, dy) * 0.22, 0.006)
  if (rook) {
    circlet(h, trim, 0.005, 0.161, 0.188, 0.007)
    for (const i of [-1, 1])
      for (let j = 1; j <= 4; j++) {
        for (let k = 0; k < 3; k++) {
          const a = i * (j * 0.19 + 0.09 * (k % 2))
          const r = 0.16 - k * 0.005
          tube(
            h,
            dark,
            Math.sin(a) * r,
            -0.024 - k * 0.027,
            0.017 + Math.cos(a) * (r + 0.025),
            0.008,
            0.008,
            0.012,
            8,
          ).rotation.set(pi / 2, a, 0, 'YXZ')
        }
      }
  }
  for (const i of [-1, 1]) {
    ball(h, edge, i * 0.152, 0.025, 0, 0.023, 0.052, 0.055)
    ball(h, trim, i * 0.172, 0.025, 0, 0.009, 0.018, 0.019)
    if (!rook)
      for (let j = 1; j < 5; j++) {
        const a = i * j * 0.205
        box(
          h,
          dark,
          Math.sin(a) * 0.157,
          -0.052,
          0.019 + Math.cos(a) * 0.182,
          0.011,
          0.06,
          0.009,
        ).rotation.y = a
      }
  }
  rivets(h, trim, 0.083, 0.16, 0.18, 12, 0.006)
  if (t === 'p') {
    tube(h, steel, 0, 0.076, 0, 0.144, 0.23, 0.049, 24).scale.z = 1.1
    circlet(h, trim, 0.051, 0.231, 0.254, 0.008)
  } else if (royal || rook) {
    circlet(h, royal ? trim : steel, 0.136, 0.166, 0.185, 0.065)
    circlet(h, trim, 0.111, 0.17, 0.19, 0.014)
    for (let i = 0; i < 10; i++) {
      const a = (i * pi) / 5,
        x = 0.147 * Math.sin(a),
        z = 0.165 * Math.cos(a)
      if (rook) {
        box(h, steel, x, 0.193, z, 0.061, 0.071, 0.038).rotation.y = a
        box(h, trim, x, 0.229, z, 0.063, 0.007, 0.042).rotation.y = a
        ball(h, trim, x * 1.13, 0.196, z * 1.13, 0.006)
      } else {
        const size = i % 2 ? 0.096 : 0.144
        tube(h, trim, x, 0.164 + size * 0.38, z, 0.002, 0.052, size, 5)
        ball(h, trim, x, 0.16 + size * 0.88, z, 0.013)
      }
    }
    if (t === 'k') {
      box(h, trim, 0, 0.32, 0, 0.037, 0.18, 0.044)
      box(h, trim, 0, 0.355, 0, 0.121, 0.035, 0.04)
    }
  } else if (t === 'b') {
    shell(h, cloth, [
      [0.091, 0.165, 0.19],
      [0.19, 0.147, 0.146],
      [0.275, 0.115, 0.083],
      [0.39, 0, 0],
    ])
    circlet(h, trim, 0.115, 0.17, 0.185)
    box(h, trim, 0, 0.241, 0.107, 0.028, 0.28, 0.012).rotation.x = -0.58
    diamond(h, p.gem, 0, 0.166, 0.164, 0.037, 0.065)
  } else {
    for (let i = -2; i <= 2; i++) {
      const path = new T.CatmullRomCurve3([
        new T.Vector3(0, 0.16, 0),
        new T.Vector3(0.011 * i, 0.32, -0.1),
        new T.Vector3(0.02 * i, 0.28, -0.29),
        new T.Vector3(0.026 * i, 0.046 + i * 0.04, -0.45),
      ])
      mesh(h, new T.TubeGeometry(path, 10, 0.029, 6), i ? cloth : trim)
    }
    tube(h, trim, 0, 0.196, 0, 0.048, 0.062, 0.081)
  }
}
function armor(g, t, p) {
  const { steel, trim, edge, dark, cloth, hide } = p
  const wide = t === 'r' ? 1.17 : t === 'q' ? 0.92 : 1
  const a = group(g)
  a.scale.x = wide
  shell(a, cloth, [
    [-0.34, 0.28, 0.222],
    [-0.28, 0.286, 0.222],
    [0.03, 0.201, 0.147],
    [0.42, 0.262, 0.173],
    [0.513, 0.171, 0.124],
  ])
  shell(a, steel, [
    [0.033, 0.194, 0.167],
    [0.175, 0.212, 0.18],
    [0.308, 0.268, 0.228],
    [0.413, 0.275, 0.196],
    [0.48, 0.223, 0.144],
    [0.511, 0.118, 0.115],
  ])
  for (let i = 0; i < 3; i++) {
    const y = 0.12 - 0.075 * i,
      w = 0.224 + 0.014 * i
    shell(a, steel, [
      [y - 0.058, w, 0.192],
      [y + 0.02, w - 0.019, 0.171],
    ])
    circlet(a, i ? edge : trim, y - 0.058, w, 0.193, 0.012)
  }
  tube(a, p.mail, 0, 0.552, 0.01, 0.111, 0.148, 0.165)
  for (const i of [0, 1])
    circlet(a, i ? edge : steel, 0.49 + 0.033 * i, 0.185 - 0.021 * i, 0.158 - 0.016 * i, 0.032)
  circlet(a, hide, 0.001, 0.248, 0.203, 0.083)
  box(a, trim, 0, 0.002, 0.203, 0.129, 0.075, 0.021)
  box(a, hide, 0, 0.002, 0.218, 0.089, 0.043, 0.011)
  for (const i of [-1, 1]) {
    const tab = group(a, i * 0.14, -0.095, 0.134)
    tab.rotation.set(-0.21, i * 0.35, i * 0.19)
    for (let j = 0; j < 3; j++) {
      box(tab, steel, 0, -j * 0.067, 0.01 * j, 0.176, 0.082, 0.035)
      box(tab, trim, 0, -j * 0.067 - 0.036, 0.01 * j + 0.018, 0.175, 0.008, 0.005)
    }
    const belt = group(a, i * 0.166, 0.374, 0.162)
    belt.rotation.set(0.22, i * 0.62, -i * 0.54)
    box(belt, hide, 0, 0, 0, 0.073, 0.203, 0.02)
    box(belt, trim, 0, -0.04, 0.01, 0.074, 0.015, 0.01)
    ball(belt, trim, 0, -0.075, 0.013, 0.012)
  }
  // Heraldry gives each class a different silhouette and facing.
  if (t === 'q' || t === 'b') {
    diamond(a, p.gold, 0, 0.335, 0.227, 0.076, 0.123)
    diamond(a, p.gem, 0, 0.335, 0.254, 0.046, 0.084)
    for (const s of [-1, 1]) {
      const stole = group(a, s * 0.154, 0.239, 0.2)
      stole.rotation.z = s * -0.19
      box(stole, cloth, 0, 0, 0, 0.087, 0.46, 0.024)
      box(stole, p.gold, 0, 0, 0.017, 0.014, 0.46, 0.009)
      if (t === 'q') {
        const wing = group(a, 0.162 * s, 0.45, -0.087)
        wing.rotation.z = -s * 0.55
        panel(
          wing,
          p.gold,
          [
            [-0.074, 0],
            [0, 0.392],
            [0.104, 0],
          ],
          0.025,
          0,
        )
        panel(
          wing,
          p.cloth,
          [
            [-0.058, 0],
            [0, 0.353],
            [0.08, 0],
          ],
          0.027,
          0.008,
        )
      }
    }
  } else if (t === 'k') {
    for (let j = -7; j <= 7; j++) {
      const a1 = j * 0.146
      ball(
        a,
        j % 2 ? trim : p.gold,
        Math.sin(a1) * 0.267,
        0.298 + 0.137 * a1 * a1,
        0.235 * Math.cos(a1),
        0.025,
      )
    }
    diamond(a, p.gold, 0, 0.235, 0.237, 0.057, 0.084)
  } else if (t === 'r') crest(a, trim, 0.308, 0.229, 0.84, dark)
  else {
    panel(
      a,
      cloth,
      [
        [-0.112, 0.44],
        [0.112, 0.44],
        [0.09, 0.18],
        [0, 0.084],
        [-0.09, 0.18],
      ],
      0.005,
      0.232,
    )
    if (t === 'p') crest(a, p.gold, 0.304, 0.243, 0.49, dark)
    else
      for (const y of [0.25, 0.33])
        for (const s of [-1, 1])
          box(a, p.gold, 0.043 * s, y, 0.244, 0.1, 0.021, 0.012).rotation.z = s * 0.54
  }
  for (let n = 0; n < 3; n++) {
    const neck = group(a, 0, 0.475 - n * 0.024, 0.009)
    neck.rotation.x = 0.24
    circlet(neck, n === 0 ? trim : steel, 0, 0.165 + n * 0.024, 0.184 + n * 0.009, 0.029)
  }
  rivets(a, trim, 0.003, 0.25, 0.204, 16)
  if ('qkbn'.includes(t)) {
    const cape = panel(
      a,
      cloth,
      [
        [-0.24, 0.45],
        [0.24, 0.45],
        [0.411, -0.76],
        [0.204, -0.705],
        [0, -0.79],
        [-0.22, -0.708],
        [-0.421, -0.76],
      ],
      0.026,
      -0.298,
    )
    cape.rotation.x = 0.25
    for (const i of [-1, 1])
      box(a, trim, i * 0.305, -0.134, -0.334, 0.02, 1.22, 0.023).rotation.set(0.25, 0, i * 0.139)
  }
  helmet(g, t, p)
}
function leg(g, p, i) {
  const { steel, trim, dark, hide, edge } = p
  tube(g, dark, 0, -0.2, 0, 0.121, 0.078, 0.451)
  shell(g, steel, [
    [-0.385, 0.091, 0.11],
    [-0.27, 0.103, 0.119],
    [-0.112, 0.133, 0.13],
  ])
  const k = group(g, 0, -0.421, 0)
  ball(k, steel, 0, 0, 0.047, 0.099, 0.107, 0.102)
  ball(k, trim, i * 0.092, 0, 0.018, 0.02, 0.045, 0.042)
  shell(k, steel, [
    [-0.429, 0.074, 0.08],
    [-0.31, 0.069, 0.082],
    [-0.14, 0.094, 0.124, -0.019],
    [-0.084, 0.087, 0.107],
  ])
  circlet(k, trim, -0.095, 0.094, 0.114)
  circlet(k, edge, -0.397, 0.079, 0.089, 0.031)
  for (const sy of [-0.323, -0.164]) {
    circlet(k, hide, sy, 0.09, 0.104, 0.027)
    box(k, trim, i * 0.084, sy, 0.052, 0.013, 0.036, 0.048)
  }
  const foot = group(k, 0, -0.438, 0)
  ball(foot, hide, 0, -0.021, 0.066, 0.093, 0.083, 0.173)
  for (let j = 0; j < 3; j++)
    ball(foot, steel, 0, -0.015 + 0.012 * j, 0.177 - j * 0.046, 0.095, 0.064, 0.093)
  box(foot, dark, 0, -0.081, 0.068, 0.168, 0.035, 0.308)
  k.remove(foot)
  batch(foot)
  batch(k)
  k.add(foot)
  g.remove(k)
  batch(g)
  g.add(k)
  return { knee: k, foot }
}
export function glove(g, p) {
  ball(g, p.hide, 0, 0, 0, 0.074, 0.093, 0.069)
  for (let i = 0; i < 4; i++) {
    const y = 0.06 - i * 0.04
    const digit = group(g, -0.007, y, -0.048)
    digit.rotation.set(0.16, 0.3 + i * 0.09, 0.09)
    ball(digit, p.hide, 0, 0, 0, 0.072, 0.024, 0.033)
    ball(digit, p.hide, -0.032, 0.004, 0.026, 0.032, 0.023, 0.043).rotation.y = -0.48
    box(digit, p.steel, -0.01, 0.004, -0.029, 0.041, 0.031, 0.009)
    box(digit, p.dark, 0.019, 0.004, -0.03, 0.005, 0.033, 0.005)
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.059 - i * 0.041
    ball(g, p.hide, 0.022, y, 0.045, 0.062, 0.026, 0.048)
    box(g, p.steel, -0.014, y, 0.073, 0.071, 0.033, 0.032).rotation.y = -0.32
  }
  ball(g, p.hide, 0.063, 0.024, -0.009, 0.03, 0.051, 0.062).rotation.x = -0.64
}
export function weapon(g, t, p) {
  const { edge, steel, trim, hide, dark } = p
  const spear = t === 'p',
    mace = t === 'k',
    bow = t === 'b',
    hammer = t === 'r'
  const length = spear ? 1.07 : bow ? 0.42 : hammer ? 0.671 : mace ? 0.59 : 0.25
  tube(g, spear || hammer ? p.wood : hide, 0, length * 0.5 - 0.135, 0, 0.025, 0.027, length + 0.32)
  if (spear || hammer) {
    tube(g, hide, 0, 0.116, 0, 0.028, 0.027, 0.43)
    for (let j = 0; j < 17; j++)
      tube(g, j === 16 ? trim : dark, 0, -0.091 + j * 0.026, 0, 0.0287, 0.029, 0.005).rotation.z = 0.17
    for (let j = 0; j < 13; j++)
      tube(g, j % 4 === 0 ? trim : hide, 0, length - 0.018 * j, 0, 0.032, 0.034, 0.017).rotation.z = 0.16
  }
  for (let i = 0; i < 8; i++) circlet(g, trim, -0.147 + i * 0.041, 0.028, 0.028, 0.005)
  ball(g, trim, 0, -0.291, 0, 0.042, 0.049, 0.042)
  const h = group(g, 0, length, 0)
  circlet(h, trim, 0, 0.042, 0.042, 0.05)
  if (spear) {
    tube(h, steel, 0, 0.062, 0, 0.029, 0.039, 0.102)
    panel(
      h,
      edge,
      [
        [0, 0.1],
        [-0.082, 0.176],
        [0, 0.61],
        [0.082, 0.176],
      ],
      0.019,
      -0.009,
    )
    tube(h, steel, 0, 0.333, 0, 0.006, 0.029, 0.484, 4)
    for (const i of [-1, 1])
      box(h, trim, 0.026 * i, 0.244, -0.014, 0.009, 0.226, 0.009).rotation.z = 0.071 * i
    h.rotation.y = -0.13
    for (const s of [-1, 1]) box(h, trim, 0, s * 0.032, -0.04, 0.05, 0.021, 0.059)
    panel(
      h,
      p.cloth,
      [
        [-0.019, 0.022],
        [-0.326, -0.103],
        [-0.22, -0.117],
        [-0.3, -0.197],
        [-0.019, -0.065],
      ],
      0.004,
      0,
    )
  } else if (hammer) {
    box(h, steel, 0, 0.061, 0, 0.146, 0.17, 0.29)
    for (const s of [-1, 1]) box(h, trim, 0, 0.061, s * 0.086, 0.152, 0.178, 0.017)
    box(h, trim, 0, 0.155, 0, 0.086, 0.018, 0.093)
    box(h, edge, 0, 0.061, 0.172, 0.17, 0.19, 0.071)
    box(h, trim, 0, 0.061, 0.112, 0.157, 0.176, 0.021)
    tube(h, edge, 0, 0.061, -0.229, 0, 0.101, 0.21, 4).rotation.x = -pi / 2
    for (const i of [-1, 1]) ball(h, trim, 0.078 * i, 0.06, 0, 0.012, 0.044, 0.044)
  } else if (mace) {
    tube(h, steel, 0, 0.096, 0, 0.066, 0.057, 0.216)
    for (let i = 0; i < 8; i++) {
      const f = group(h)
      f.rotation.y = (pi * i) / 4
      panel(
        f,
        edge,
        [
          [0.02, 0],
          [0.12, 0.048],
          [0.137, 0.15],
          [0.044, 0.237],
          [0, 0.18],
        ],
        0.015,
        0,
      )
    }
    ball(h, trim, 0, 0.224, 0, 0.034)
  } else if (bow) {
    box(g, hide, 0, 0.25, 0, 0.082, 0.71, 0.089)
    box(g, steel, 0, 0.265, -0.046, 0.048, 0.68, 0.013)
    for (const i of [-1, 1]) {
      box(g, steel, i * 0.194, 0.391, 0, 0.429, 0.038, 0.056).rotation.z = -i * 0.396
      box(g, trim, i * 0.19, 0.171, 0, 0.478, 0.006, 0.009).rotation.z = i * 0.662
    }
    for (const i of [-1, 1]) {
      diamond(g, p.gem, i * 0.353, 0.318, 0, 0.042, 0.071)
      box(g, p.gem, i * 0.204, 0.394, 0.032, 0.35, 0.011, 0.009).rotation.z = -i * 0.396
    }
    tube(g, edge, 0, 0.31, -0.069, 0.009, 0.009, 0.56)
    tube(g, steel, 0, 0.616, -0.069, 0, 0.028, 0.085, 4)
  } else {
    const end = t === 'n' ? 0.83 : 1.103
    const bend = t === 'n' ? 0.149 : 0
    box(h, trim, 0, 0, 0, 0.394, 0.04, 0.055)
    for (const i of [-1, 1]) ball(h, trim, i * 0.196, 0, 0, 0.038, 0.03, 0.036)
    if (t === 'q') {
      for (const s of [-1, 1]) {
        diamond(h, p.gold, 0.14 * s, 0.047, 0, 0.036, 0.163).rotation.z = -s * 0.64
        for (let j = 0; j < 8; j++) diamond(h, p.gem, 0, 0.109 + j * 0.101, s * 0.016, 0.012, 0.031)
      }
    } else {
      mesh(h, new T.TorusGeometry(0.147, 0.015, 6, 20, pi), trim, 0, -0.124, 0).rotation.z = pi / 2
    }
    const profile = [
      [-0.05, 0],
      [0.05, 0],
      [0.044, end * 0.6],
      [0.029 + bend, end * 0.89],
      [bend * 1.2, end],
      [-0.04 + bend, end * 0.87],
      [-0.044, end * 0.6],
    ]
    panel(h, edge, profile, 0.018, -0.009)
    box(h, steel, 0, 0.31, 0, 0.038, 0.583, 0.026)
  }
}
export function shield(g, t, p) {
  const { steel, trim, dark, hide, edge } = p
  if (t === 'r') {
    const corners = [
      [-0.355, 0.55],
      [-0.355, 0.68],
      [-0.239, 0.68],
      [-0.239, 0.566],
      [-0.072, 0.566],
      [-0.072, 0.68],
      [0.072, 0.68],
      [0.072, 0.566],
      [0.238, 0.566],
      [0.238, 0.68],
      [0.355, 0.68],
      [0.355, -0.521],
      [0.28, -0.65],
      [-0.28, -0.65],
      [-0.355, -0.521],
    ]
    panel(g, trim, corners, 0.062, -0.038, 0.012)
    panel(
      g,
      steel,
      corners.map(([x, y]) => [x * 0.93, y * 0.95]),
      0.079,
      -0.047,
      0.007,
    )
    crest(g, trim, 0.05, 0.046, 2.03, dark)
    for (const y of [-0.615, 0.515])
      for (let i = -3; i < 4; i++) ball(g, trim, i * 0.083, y, 0.048, 0.009)
    for (const i of [-1, 1])
      for (let j = 0; j < 10; j++) ball(g, trim, i * 0.309, -0.5 + j * 0.11, 0.046, 0.012)
  } else {
    const r = t === 'k' ? 0.424 : 0.318
    for (const [m, w, d, z] of [
      [steel, r, 0.057, 0],
      [p.wood, r - 0.021, 0.063, 0],
      [steel, r - 0.036, 0.025, 0.022],
    ]) {
      const layer = tube(g, m, 0, 0, z, w, w, d, 36)
      layer.rotation.x = pi / 2
      layer.rotation.y = pi / 2
    }
    mesh(g, new T.TorusGeometry(r - 0.02, 0.016, 6, 40), steel, 0, 0, -0.031)
    for (let i = 0; i < 22; i++) {
      const a = (2 * pi * i) / 22
      ball(
        g,
        i % 3 === 0 ? trim : edge,
        (r - 0.022) * Math.sin(a),
        (r - 0.022) * Math.cos(a),
        -0.043,
        0.008,
      )
    }
    for (let j = -3; j <= 3; j++) {
      const x = 0.083 * j,
        h = Math.sqrt((r - 0.025) ** 2 - x * x)
      box(g, dark, x, 0, -0.032, 0.002, h * 2, 0.002)
    }
    for (const s of [-1, 1]) {
      box(g, hide, 0, s * 0.125, -0.037, r * 1.65, 0.047, 0.016)
      for (let j = -2; j <= 2; j++) ball(g, steel, j * 0.104, s * 0.125, -0.047, 0.013)
    }
    if (t === 'k') {
      for (let j = 0; j < 12; j++) {
        const ray = group(g)
        ray.rotation.z = (j * pi) / 6
        diamond(ray, p.gold, 0, 0.227, 0.041, 0.041, j % 2 ? 0.064 : 0.118)
      }
      mesh(g, new T.TorusGeometry(0.286, 0.011, 6, 36), p.gold, 0, 0, -0.055)
    }
    ball(g, edge, 0, 0, 0.036, r * 0.34, r * 0.34, r * 0.26)
    for (let i = 0; i < 16; i++)
      ball(
        g,
        trim,
        (r - 0.061) * Math.cos((i * pi) / 8),
        (r - 0.061) * Math.sin((i * pi) / 8),
        0.038,
        0.012,
      )
  }
  tube(g, hide, 0, 0, -0.088, 0.027, 0.026, 0.27)
  for (const s of [-1, 1]) box(g, steel, 0, 0.123 * s, -0.067, 0.051, 0.025, 0.083)
  if (t === 'r') for (const s of [-1, 1]) box(g, edge, s * 0.171, 0, -0.043, 0.034, 1.13, 0.013)
}
export function bracer(g, p) {
  shell(g, p.mail, [
    [-0.322, 0.067, 0.069],
    [-0.24, 0.073, 0.077],
    [-0.103, 0.096, 0.092],
    [0.006, 0.093, 0.088],
  ])
  circlet(g, p.hide, -0.302, 0.079, 0.081, 0.091)
  for (let i = 0; i < 10; i++) {
    const a = i * pi * 0.2
    ball(g, p.trim, 0.079 * Math.sin(a), -0.285, 0.081 * Math.cos(a), 0.006)
  }
  for (const j of [0, 1, 2])
    circlet(
      g,
      j === 1 ? p.hide : p.trim,
      -0.302 + j * 0.103,
      0.075 + j * 0.012,
      0.076 + j * 0.01,
      j === 1 ? 0.036 : 0.016,
    )
}
// Wind up, accelerate through contact and settle back into guard.
function stroke(f) {
  const progress = f?.attack ? f.attack.elapsed / f.attack.wind : 0
  const drive = T.MathUtils.smoothstep(progress, 0.62, 1)
  const wind = T.MathUtils.smoothstep(progress, 0, 0.57) * (1 - drive)
  const hit = f?.recover ? T.MathUtils.smoothstep(f.recover, 0, f.last === 'heavy' ? 0.88 : 0.72) : drive
  return { hit, wind }
}
function knife(g, p) {
  tube(g, p.hide, 0, 0, 0, 0.026, 0.027, 0.29)
  box(g, p.trim, 0, 0.136, 0, 0.159, 0.031, 0.049)
  panel(
    g,
    p.edge,
    [
      [-0.036, 0.151],
      [0.037, 0.151],
      [0.031, 0.414],
      [0, 0.551],
      [-0.034, 0.38],
    ],
    0.019,
    -0.01,
  )
}
function arm(g, i, t, p) {
  tube(g, p.mail, 0, -0.171, 0, 0.092, 0.075, 0.349)
  ball(g, p.steel, i * 0.015, 0, 0, 0.177, 0.177, 0.194)
  const pauldron = group(g, i * 0.028, 0.055, 0)
  pauldron.rotation.z = -i * 0.33
  shell(pauldron, p.steel, [
    [-0.121, 0.181, 0.203],
    [-0.01, 0.189, 0.212],
    [0.09, 0.143, 0.17],
    [0.137, 0.046, 0.042],
    [0.14, 0, 0],
  ])
  circlet(pauldron, p.trim, -0.118, 0.185, 0.207, 0.014)
  if (t === 'r') {
    for (const j of [-1, 0, 1]) box(pauldron, p.trim, j * 0.084, 0.14, 0, 0.052, 0.107, 0.121)
  }
  if (t === 'n' || t === 'q') {
    for (const j of [0, 1, 2]) {
      const quill = group(pauldron, i * 0.109, 0.043, -0.092 * j)
      quill.rotation.z = -i * (0.67 + 0.14 * j)
      diamond(quill, t === 'n' ? p.edge : p.gold, 0, 0.09, 0, 0.052, 0.16)
    }
  }
  rivets(pauldron, p.trim, -0.094, 0.184, 0.207, 12, 0.008)
  for (let j = 0; j < 3; j++) {
    const w = 0.152 - j * 0.013
    tube(g, p.steel, i * 0.012, -j * 0.06, 0, w * 0.92, w, 0.07).scale.z = 1.08
    circlet(g, p.trim, -j * 0.06 - 0.036, w + 0.011, w * 1.07, 0.009)
  }
  batch(g)
  const elbow = group(g, 0, -0.327, 0)
  ball(elbow, p.steel, 0, 0, 0, 0.1, 0.098, 0.095)
  bracer(elbow, p)
  batch(elbow)
  const hand = group(elbow, 0, -0.38, 0)
  glove(hand, p)
  if (i === -1) weapon(hand, t, p)
  else if (t === 'b') knife(hand, p)
  else if ('prk'.includes(t)) shield(group(hand, 0, 0, 0.139), t, p)
  batch(hand)
  return { g, elbow, hand }
}
export function actor(piece, p) {
  const t = piece.toLowerCase()
  p = regalia(p, t)
  const root = group(),
    hip = group(root, 0, 0.958, 0),
    trunk = group(hip)
  armor(trunk, t, p)
  batch(trunk)
  const skirt = 'qb'.includes(t) ? mantle(hip, p, t === 'q') : null
  const limbs = [-1, 1].map((i) => {
    const a = arm(group(hip, i * (t === 'r' ? 0.345 : 0.298), 0.387, 0), i, t, p)
    const thigh = group(hip, i * 0.133, 0, 0)
    return { ...a, i, thigh, ...leg(thigh, p, i) }
  })
  const orb = t === 'q' ? spellOrb(limbs[1].hand, p) : null
  root.scale.setScalar({ p: 0.972, r: 1.12, k: 1.049, q: 1.086 }[t] || 1)
  function pose(f, time, fall = 0) {
    const casting = t === 'q' && f?.last === 'astral'
    const motion = stroke(f)
    const swing = casting ? 0 : motion.wind
    const hit = casting ? 0 : motion.hit
    const walk = f?.walking || 0,
      step = f?.step || 0
    const block = !!(f?.guard || f?.buff),
      stun = (f?.stun || 0) > 0
    const crouch = f?.low ? 1 : 0
    const recoil = (f?.flash || 0) / 0.35
    const dir = f?.cut === 'left' ? -1 : 1
    hip.position.y =
      0.865 -
      0.31 * crouch +
      0.008 * Math.sin(time * 2) -
      0.023 * walk * Math.abs(Math.sin(step)) -
      0.76 * fall
    hip.rotation.x = -fall * 1.45 - recoil * 0.13
    hip.rotation.z = 0.026 * Math.sin(step) * walk + recoil * 0.14
    trunk.rotation.z = 0.075 + 0.024 * Math.sin(time * 2.7) + 0.048 * walk * Math.cos(step)
    if (skirt) {
      skirt.scale.y = 1 - 0.4 * crouch
      skirt.rotation.y = Math.sin(time * 2) * 0.06 + swing * 0.26
    }
    if (orb) orb(time, f)
    trunk.rotation.x =
      (t === 'q' ? 0.047 : t === 'b' ? 0.125 : 0.234) +
      crouch * 0.293 +
      (stun ? -0.258 : 0) +
      hit * 0.149
    trunk.rotation.y = -0.26 - swing * 0.37 * dir + hit * 0.67 * dir
    for (const { i, g, elbow, hand, thigh, knee, foot } of limbs) {
      const stride = i * Math.sin(step) * walk
      // Solve the two links to plant the soles, then lift the passing foot.
      const up = Math.max(0, i * Math.cos(step)) * walk * 0.147
      const down = Math.max(0.23, hip.position.y - 0.099 - up)
      const fore = -i * 0.272 * (1 - walk) + stride * 0.343
      const bend = Math.acos(
        T.MathUtils.clamp(
          (down * down + fore * fore - 0.421 ** 2 - 0.438 ** 2) / (2 * 0.421 * 0.438),
          -1,
          1,
        ),
      )
      const lean =
        -Math.atan2(fore, down) - Math.atan2(0.438 * Math.sin(bend), 0.421 + 0.438 * Math.cos(bend))
      thigh.rotation.set(lean, 0.13 * i, 0.163 * i)
      knee.rotation.x = bend
      foot.rotation.x = -bend - lean + up
      foot.rotation.z = -0.141 * i
      const sword = i === -1
      const offHand =
        (t === 'b' && !['bolt', 'frost'].includes(f?.last)) || (t === 'r' && f?.last === 'skill')
      const forward = sword !== offHand ? hit : block && !sword ? 1 : 0
      g.rotation.z = i * (0.23 + (sword ? swing * 0.82 : 0))
      g.rotation.x = -0.192 - forward * 1.026 + (sword ? -0.455 * swing : 0) + stride * 0.199
      elbow.rotation.x = -1.123 + forward * 0.87 - (sword ? swing * 1.297 : 0)
      hand.rotation.x =
        -(g.rotation.x + elbow.rotation.x) +
        (sword
          ? (t === 'p' || t === 'b' ? 1.157 : 0.32) +
            hit * (t === 'p' || t === 'b' ? 0.36 : 1.16) -
            swing * 0.67
          : 0)
      hand.rotation.y = sword ? 0.22 : block ? -0.06 : 0.32
      hand.rotation.z = sword ? 0.18 - swing * 0.53 + hit * 0.14 : 0
      g.position.x = i * (t === 'r' ? (sword ? 0.342 : 0.404) : 0.297) - i * forward * 0.176
      g.position.z = 0.125 + i * 0.061 + forward * 0.135
      if (sword) {
        const ready = (1 - hit) * (1 - swing)
        g.rotation.z -= ready * 0.24
        hand.rotation.z += ready * (t === 'r' ? 1.82 : t === 'p' ? 0.38 : t === 'b' ? 0 : 0.55)
        if (t === 'r') hand.rotation.x += ready * 0.54
      } else if (t === 'q') {
        g.rotation.z = 0.52 - (casting ? motion.hit * 0.45 : 0)
        g.rotation.x = -0.55 - (casting ? 0.65 * motion.wind + motion.hit * 0.92 : 0)
        elbow.rotation.x = -1.16 - 0.29 * Math.sin(time * 2.5) + (casting ? motion.hit : 0)
        hand.rotation.set(-g.rotation.x - elbow.rotation.x, 0, -0.46)
      } else if ('prk'.includes(t)) {
        g.rotation.x -= 0.24
        hand.rotation.x += 0.27
        hand.rotation.y -= 0.17
        hand.rotation.z -= 0.056
      }
      g.position.y = 0.387 - (f?.cut === 'low' ? 0.235 : 0) * forward
      if (sword) {
        if (f?.cut === 'left') hand.rotation.z += swing * 1.35 - hit * 0.54
        if (f?.cut === 'over') g.rotation.x -= swing * 0.91
        if (f?.cut === 'low') hand.rotation.x += 0.27 * hit
      }
    }
  }
  pose(null, 0)
  return { root, pose }
}
export function hands(t, p) {
  p = regalia(p, t)
  const root = group()
  root.scale.setScalar(0.43)
  const right = group(root),
    left = group(root),
    cuffs = []
  for (const [h, i] of [
    [right, -1],
    [left, 1],
  ]) {
    const arm = group(root)
    bracer(group(arm, 0, 0.387, 0), p)
    batch(arm)
    cuffs.push({ h, arm, i })
    glove(h, p)
    if (i < 0) weapon(h, t, p)
    else if (t === 'b') knife(h, p)
    else if ('prk'.includes(t)) shield(group(h, 0, 0, 0.124), t, p)
    batch(h)
    h.children.forEach((m) => {
      m.castShadow = m.receiveShadow = false
      m.frustumCulled = false
    })
  }
  const orb = t === 'q' ? spellOrb(left, p) : null
  const ranged = t === 'p' || t === 'b'
  function pose(f, time, aspect, fov = 69) {
    const zoom = Math.max(0.58, Math.min(1.32, Math.tan((fov * pi) / 360) / Math.tan((59 * pi) / 360)))
    root.position.z = 0.186 * (1 - 1 / zoom)
    const motion = (f?.walking || 0) * 0.022
    const casting = t === 'q' && f?.last === 'astral'
    const strokePose = stroke(f)
    const wind = casting ? 0 : strokePose.wind,
      strike = casting ? 0 : strokePose.hit
    const guard = f?.guard || f?.buff ? 1 : 0

    const sway = Math.sin(time * 2) * 0.008 + motion * Math.sin(f?.step || 0)
    const handSize = Math.min(0.965, 0.55 + aspect * 0.5)
    right.scale.setScalar(handSize)
    left.scale.setScalar(handSize)
    const w = Math.min(1, aspect * 0.94)
    const bow = t === 'b' && !f?.load
    right.position.set(
      (-(bow ? 0.16 : 0.338) + strike * 0.235 - wind * 0.047 + guard * 0.054) * w + sway,
      -0.265 + sway * 0.64 + strike * 0.138 + wind * 0.08 + guard * 0.083,
      0.493 + strike * 0.268 - wind * 0.149,
    )
    right.rotation.set(
      ranged ? 1.414 - wind * 0.26 + strike * 0.12 : 0.84 + strike * 1.02 - wind * 0.681,
      0.13 + strike * 0.046,
      ranged ? -0.009 : 0.21 + wind * 0.53 - strike * 0.87 - guard * 0.69,
      'YXZ',
    )
    if (t === 'p') {
      right.position.y += 0.036
      right.position.x -= 0.04 * w
      right.rotation.x += 0.097
      right.rotation.y += 0.029
    }
    const dir = f?.cut === 'left' ? -1 : 1
    if (f?.cut === 'right' || f?.cut === 'left') {
      right.position.x += dir * w * (0.17 * strike - 0.08 * wind)
      right.rotation.y += dir * (0.55 * strike - 0.44 * wind)
    }
    if (f?.cut === 'low') {
      right.position.y -= 0.18 * strike
      right.rotation.x += strike * 0.4
    }
    if (f?.cut === 'thrust' && strike) right.rotation.x += strike * (1.5 - right.rotation.x)
    left.position.set(
      ((t === 'r' ? 0.603 : 0.513) - guard * 0.379) * w + sway,
      -0.39 + sway + guard * 0.238 - (t === 'r' ? 0.22 : 0),
      0.56 + guard * 0.106,
    )
    left.rotation.set(0.09, -0.415 + guard * 0.28, 0.06)
    if (t === 'p') {
      left.position.x -= 0.052 * w
      left.position.y += 0.047
      left.rotation.y += 0.32
      left.rotation.z -= 0.24
    }
    if (!'prk'.includes(t)) left.position.set(0.323 * w, -0.355 + sway + guard * 0.143, 0.49)
    if (t === 'b') {
      const stab = !['bolt', 'frost'].includes(f?.last) ? strike : 0
      left.position.set((0.319 - stab * 0.253) * w, -0.296 + sway + stab * 0.24, 0.509 + stab * 0.373)
      left.rotation.set(0.89 + stab * 0.55, -0.04, -0.18)
      if (f?.last === 'frost') left.rotation.x -= 0.45 * wind
      right.position.y -= stab * 0.34
    }
    if (orb) {
      const draw = casting ? strokePose.wind : 0
      const push = casting ? strokePose.hit : 0
      left.position.set(
        (0.33 - 0.075 * draw - 0.23 * push) * w,
        -0.284 + sway + 0.065 * draw + 0.158 * push - 0.23 * guard,
        0.582 + push * 0.34,
      )
      right.position.y -= 0.12 * (draw + push)
      if (guard) {
        right.position.set(-0.27 * w, -0.19 + sway, 0.6)
        right.rotation.set(1.24, 0.04, -1.03, 'YXZ')
      }
      left.rotation.set(0.26, -0.24, 0.064)
      orb(time, f)
    }
    for (const { h, arm, i } of cuffs) {
      arm.position.copy(h.position)
      arm.rotation.set(i > 0 ? -2.17 : -2.4, 0, -i * 0.29)
    }
  }
  pose(null, 0, 1.5)
  return { root, pose }
}

// Board bystanders can be more than 60 m away. Keep their silhouettes and
// equipment but leave off the separate joints, rivets and individual plates.
export function sentry(piece, p) {
  const t = piece.toLowerCase(),
    g = group(),
    w = t === 'r' ? 1.2 : 1
  p = regalia(p, t)
  if ('kqnb'.includes(t))
    panel(
      g,
      p.cloth,
      [
        [-0.31, 1.4],
        [0.31, 1.4],
        [0.4, 0.176],
        [0, 0.09],
        [-0.4, 0.176],
      ],
      0.022,
      -0.3,
    )
  if ('qb'.includes(t)) tube(g, p.cloth, 0, 0.57, 0, 0.26, 0.44, 1, 12)
  if (t === 'q') {
    diamond(g, p.gem, 0.383, 1.41, 0.31, 0.111, 0.17)
    for (let j = 0; j < 7; j++)
      tube(
        g,
        p.gold,
        0.19 * Math.sin((j * 2 * pi) / 7),
        2.018,
        0.19 * Math.cos((j * 2 * pi) / 7),
        0,
        0.075,
        0.315,
        4,
      )
  }
  if (t === 'k') {
    box(g, p.gold, 0, 2.051, 0, 0.056, 0.31, 0.069)
    box(g, p.gold, 0, 2.107, 0, 0.213, 0.061, 0.061)
  }
  for (const i of [-1, 1]) {
    tube(g, p.steel, 0.131 * i, 0.518, 0, 0.12, 0.087, 0.934, 7).rotation.z = 0.05 * i
    box(g, p.dark, 0.15 * i, 0.079, 0.047, 0.179, 0.156, 0.309)
    tube(g, p.steel, i * 0.327 * w, 1.18, 0.127, 0.108, 0.075, 0.58, 8).rotation.x = -0.56
    tube(g, p.trim, i * 0.327 * w, 1.351, 0.016, 0.134, 0.129, 0.06, 8)
  }
  tube(g, p.cloth, 0, 0.849, 0, 0.183, 0.279, 0.453, 10)
  tube(g, p.steel, 0, 1.24, 0, 0.32 * w, 0.226, 0.459, 10).scale.z = 0.72
  tube(g, p.trim, 0, 1.026, 0, 0.254, 0.245, 0.092, 10)
  tube(g, p.steel, 0, 1.637, 0, 0.149, 0.136, 0.33, 10)
  tube(g, p.dark, 0, 1.671, 0, 0.155, 0.155, 0.045, 10)
  tube(g, p.trim, 0, 1.71, 0, 0.164, 0.164, 0.025, 10)
  if (t === 'p') tube(g, p.steel, 0, 1.768, 0, 0.049, 0.224, 0.119, 10)
  if (t === 'k' || t === 'q' || t === 'r') {
    tube(g, t === 'r' ? p.steel : p.trim, 0, 1.82, 0, 0.175, 0.15, 0.118, 10)
    for (let i = 0; i < 6; i++)
      tube(
        g,
        t === 'r' ? p.steel : p.trim,
        0.144 * Math.sin(i * 1.047),
        1.9,
        0.144 * Math.cos(i * 1.047),
        t === 'r' ? 0.049 : 0,
        0.052,
        0.125,
        4,
      )
  }
  if (t === 'b') tube(g, p.cloth, 0, 1.855, 0, 0.001, 0.174, 0.33, 8)
  if (t === 'n') tube(g, p.cloth, 0, 1.917, -0.074, 0.076, 0.049, 0.346, 6).rotation.x = -0.48
  if ('prk'.includes(t)) {
    if (t === 'r') box(g, p.steel, 0.32, 1.12, 0.47, 0.693, 1.289, 0.12)
    else tube(g, p.steel, 0.318, 1.071, 0.446, 0.29, 0.29, 0.097, 12).rotation.x = pi / 2
    box(g, p.trim, 0.325, 1.072, 0.548, 0.122, 0.129, 0.012)
  }
  const arm = group(g, -0.341, 1.013, 0.312)
  arm.rotation.x = t === 'b' ? 1.22 : 0.18
  tube(arm, t === 'p' ? p.hide : p.edge, 0, 0.262, 0, 0.024, 0.029, t === 'p' ? 2.14 : 1.15, 6)
  if (t === 'p') tube(arm, p.edge, 0, 1.44, 0, 0, 0.072, 0.296, 4)
  if (t === 'r') box(arm, p.trim, 0, 0.788, 0, 0.169, 0.17, 0.338)
  if (t === 'b') box(arm, p.steel, 0, 0.585, 0, 0.769, 0.069, 0.057)
  if (t === 'n' || t === 'q') box(arm, p.trim, 0, 0.163, 0, 0.345, 0.05, 0.049)
  g.scale.setScalar(t === 'r' ? 1.115 : 1)
  return batch(g)
}
