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
  return mesh(g, new T.CylinderGeometry(top, bot, h, m.userData.lite ? Math.min(n, 10) : n), m, x, y, z)
}
function panel(g, m, points, d, z, bevel = 0.005) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)))
  return mesh(
    g,
    new T.ExtrudeGeometry(shape, { depth: d, bevelSegments: 1, bevelThickness: bevel, bevelSize: bevel }),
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
export function batch(g) {
  const byMaterial = new Map()
  g.updateWorldMatrix(true, true)
  const inv = g.matrixWorld.clone().invert()
  g.traverse((m) => {
    if (!m.isMesh) return
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    if (!byMaterial.has(m.material)) byMaterial.set(m.material, [])
    byMaterial.get(m.material).push(geo)
  })
  g.clear()
  for (const [mat, geos] of byMaterial) {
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
function crest(g, m, y, z, s) {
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
  for (const i of [-1, 1]) box(h, m, i * 0.087, -0.114, 0, 0.16, 0.016, 0.01).rotation.z = i * 0.1
}
function helmet(g, t, p) {
  const { steel, trim, edge, dark, cloth, hide } = p
  const royal = t === 'q' || t === 'k',
    rook = t === 'r'
  const h = group(g, 0, 0.665, 0.04)
  h.scale.setScalar(rook ? 1.1 : 1)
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
  for (const i of [-1, 1]) {
    ball(h, edge, i * 0.152, 0.025, 0, 0.023, 0.052, 0.055)
    ball(h, trim, i * 0.172, 0.025, 0, 0.009, 0.018, 0.019)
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
      if (rook) box(h, steel, x, 0.193, z, 0.064, 0.071, 0.038).rotation.y = a
      else {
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
  tube(a, dark, 0, 0.552, 0.01, 0.106, 0.127, 0.165)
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
    box(a, trim, i * 0.096, 0.33, 0.213, 0.009, 0.206, 0.009).rotation.z = -i * 0.72
  }
  crest(a, trim, 0.308, 0.229, 0.57)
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
  ball(k, hide, 0, -0.459, 0.066, 0.093, 0.083, 0.173)
  for (let j = 0; j < 3; j++)
    ball(k, steel, 0, -0.453 + 0.012 * j, 0.177 - j * 0.046, 0.095, 0.064, 0.093)
  box(k, dark, 0, -0.519, 0.068, 0.168, 0.035, 0.308)
  batch(k)
  g.remove(k)
  batch(g)
  g.add(k)
  return k
}
export function glove(g, p) {
  ball(g, p.hide, 0, 0, 0, 0.074, 0.093, 0.079)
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
  const length = spear ? 1.27 : bow ? 0.42 : hammer ? 0.671 : mace ? 0.59 : 0.25
  tube(g, hide, 0, length * 0.5 - 0.145, 0, 0.025, 0.027, length + 0.32)
  for (let i = 0; i < 8; i++) circlet(g, trim, -0.147 + i * 0.041, 0.028, 0.028, 0.005)
  ball(g, trim, 0, -0.173, 0, 0.042, 0.049, 0.042)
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
  } else if (hammer) {
    box(h, steel, 0, 0.061, 0, 0.146, 0.17, 0.29)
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
    tube(g, edge, 0, 0.31, -0.069, 0.009, 0.009, 0.56)
    tube(g, steel, 0, 0.616, -0.069, 0, 0.028, 0.085, 4)
  } else {
    const end = t === 'n' ? 0.83 : 1.103
    const bend = t === 'n' ? 0.149 : 0
    box(h, trim, 0, 0, 0, 0.394, 0.04, 0.055)
    for (const i of [-1, 1]) ball(h, trim, i * 0.196, 0, 0, 0.038, 0.03, 0.036)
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
    crest(g, trim, 0, 0.046, 1.74)
    for (const i of [-1, 1])
      for (let j = 0; j < 10; j++) ball(g, trim, i * 0.309, -0.5 + j * 0.11, 0.046, 0.012)
  } else {
    const r = t === 'k' ? 0.424 : 0.318
    for (const [m, w, d, z] of [
      [trim, r, 0.048, 0],
      [hide, r - 0.021, 0.051, 0],
      [steel, r - 0.036, 0.025, 0.022],
    ]) {
      tube(g, m, 0, 0, z, w, w, d, 36).rotation.x = pi / 2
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
  box(g, hide, 0, 0, -0.091, 0.044, 0.289, 0.083)
  for (const s of [-1, 1]) box(g, edge, s * 0.171, 0, -0.043, 0.034, t === 'r' ? 1.13 : 0.43, 0.013)
}
export function bracer(g, p) {
  shell(g, p.steel, [
    [-0.322, 0.067, 0.069],
    [-0.24, 0.073, 0.077],
    [-0.103, 0.096, 0.092],
    [0.006, 0.093, 0.088],
  ])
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
  const hit = f?.recover ? T.MathUtils.smoothstep(f.recover, 0, f.last === 'heavy' ? 0.4 : 0.24) : drive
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
  tube(g, p.dark, 0, -0.171, 0, 0.092, 0.075, 0.349)
  ball(g, p.steel, i * 0.015, 0, 0, 0.143, 0.14, 0.163)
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
  const root = group(),
    hip = group(root, 0, 0.958, 0),
    trunk = group(hip)
  armor(trunk, t, p)
  batch(trunk)
  const limbs = [-1, 1].map((i) => {
    const a = arm(group(hip, i * (t === 'r' ? 0.345 : 0.298), 0.387, 0), i, t, p)
    const thigh = group(hip, i * 0.133, 0, 0)
    return { ...a, i, thigh, knee: leg(thigh, p, i) }
  })
  root.scale.setScalar({ p: 0.972, r: 1.12, k: 1.049 }[t] || 1)
  function pose(f, time, fall = 0) {
    const { wind: swing, hit } = stroke(f)
    const walk = f?.walking || 0,
      step = f?.step || 0
    const block = !!(f?.guard || f?.buff),
      stun = (f?.stun || 0) > 0
    const crouch = f?.low ? 1 : 0
    const recoil = (f?.flash || 0) / 0.35
    const dir = f?.cut === 'left' ? -1 : 1
    hip.position.y =
      0.956 -
      0.31 * crouch +
      0.008 * Math.sin(time * 2) -
      0.036 * walk * Math.abs(Math.sin(step)) -
      0.76 * fall
    hip.rotation.x = -fall * 1.45 - recoil * 0.13
    hip.rotation.z = 0.026 * Math.sin(step) * walk + recoil * 0.14
    trunk.rotation.x = 0.093 + crouch * 0.293 + (stun ? -0.258 : 0) + hit * 0.149
    trunk.rotation.y = -0.16 - swing * 0.37 * dir + hit * 0.67 * dir
    for (const { i, g, elbow, hand, thigh, knee } of limbs) {
      const stride = i * Math.sin(step) * walk
      thigh.rotation.set(-0.2 - 0.71 * crouch + 0.44 * stride + i * 0.136, 0, 0.153 * i)
      knee.rotation.x = 0.35 + 1.32 * crouch + Math.max(0, -stride * 0.55)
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
      g.position.x = i * (t === 'r' ? 0.342 : 0.297) - i * forward * 0.176
      g.position.z = 0.035 + forward * 0.135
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
  const ranged = t === 'p' || t === 'b'
  function pose(f, time, aspect) {
    const motion = (f?.walking || 0) * 0.022
    const { wind, hit: strike } = stroke(f)
    const guard = f?.guard || f?.buff ? 1 : 0

    const sway = Math.sin(time * 2) * 0.008 + motion * Math.sin(f?.step || 0)
    const handSize = Math.min(1, 0.55 + aspect * 0.5)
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
    if (!'prk'.includes(t)) left.position.set(0.323 * w, -0.355 + sway + guard * 0.143, 0.49)
    if (t === 'b') {
      const stab = !['bolt', 'frost'].includes(f?.last) ? strike : 0
      left.position.set((0.319 - stab * 0.253) * w, -0.296 + sway + stab * 0.24, 0.509 + stab * 0.373)
      left.rotation.set(0.89 + stab * 0.55, -0.04, -0.18)
      if (f?.last === 'frost') left.rotation.x -= 0.45 * wind
      right.position.y -= stab * 0.34
    }
    for (const { h, arm, i } of cuffs) {
      arm.position.copy(h.position)
      arm.rotation.set(-2.4, 0, -i * 0.32)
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
  if (t === 'p') tube(arm, p.edge, 0, 1.44, 0, 0.052, 0.296, 4)
  if (t === 'r') box(arm, p.trim, 0, 0.788, 0, 0.169, 0.17, 0.338)
  if (t === 'b') box(arm, p.steel, 0, 0.585, 0, 0.769, 0.069, 0.057)
  if (t === 'n' || t === 'q') box(arm, p.trim, 0, 0.163, 0, 0.345, 0.05, 0.049)
  g.scale.setScalar(t === 'r' ? 1.115 : 1)
  return batch(g)
}
