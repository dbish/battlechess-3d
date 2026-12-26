import * as T from 'three'
import { group, mesh, box, tube } from './armor.js'

const pi = Math.PI
// Dimensions are in metres. Each facade is built facing local +Z, with the
// playing surface at y=0. Keep all solid architecture outside the board.
export function castle(root, tex, stonework, realm) {
  const court = realm === 'court',
    ice = realm === 'ice',
    fire = realm === 'fire'
  const { wall, stone, aged, dark, gold, roof } = stonework
  let seed = 37592
  const roll = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const material = (map, color = 0xcac2b6, roughness = 0.87) =>
    new T.MeshStandardMaterial({ map, color, roughness })
  const reliefs = {
    portal: material(tex.portal),
    rose: material(tex.rose),
    niche: material(tex.niche),
    lancets: material(tex.lancets),
  }
  const timber = material(tex.oak, 0x7a634e)
  const moss = material(tex.stone, 0x596135)
  const charcoal = material(tex.iron, 0x292938)
  const limestone = material(tex.brick, 0xe6e0d3)
  const flags = [],
    fires = []
  function facing(parent, x, z, angle) {
    const g = group(parent, x, 0, z)
    g.rotation.y = angle
    return g
  }
  function detail(parent, key, x, y, z, w, h) {
    // Project the carved and inlaid surfaces on a recessed stone surround.
    box(parent, aged, x, y + h / 2, z, w + 0.38, h + 0.32, 0.34)
    mesh(parent, new T.PlaneGeometry(w, h), reliefs[key], x, y + h / 2, z + 0.18)
    for (const dy of [0, h + 0.1]) box(parent, stone, x, y + dy, z + 0.1, w + 0.57, 0.2, 0.52)
    if (key === 'rose') {
      for (let i = 0; i < 2; i++)
        mesh(
          parent,
          new T.TorusGeometry(w * (0.46 + i * 0.035), 0.1, 6, 36),
          i ? stone : aged,
          x,
          y + h * 0.53,
          z + 0.2,
        )
    }
  }
  function battlements(g, x, y, z, width) {
    const n = Math.round(width / 1.85)
    box(g, stone, x, y, z, width + 0.2, 0.32, 1.2)
    for (let j = 0; j < n; j++) {
      const u = x + ((j + 0.5 - n / 2) * width) / n
      box(g, wall, u, y + 0.68, z, 1.13, 1.17, 0.96)
      box(g, stone, u, y + 1.25, z, 1.23, 0.13, 1.05)
      box(g, aged, u, y - 0.4, z + 0.28, 0.4, 0.59, 0.55)
    }
  }
  function spire(parent, x, y, z, r, h, cap = true) {
    const g = group(parent, x, y, z)
    tube(g, wall, 0, h / 2, 0, r, r * 1.15, h, 10)
    for (const [dy, s] of [
      [0, 1.24],
      [0.21, 1.17],
      [h - 0.69, 1.08],
      [h - 0.27, 1.22],
    ])
      tube(g, stone, 0, dy, 0, r * s, r * s, 0.23, 10)
    tube(g, cap ? roof : aged, 0, h + r * 1.54, 0, 0.04, r * 1.29, r * 3.3, 10)
    tube(g, gold, 0, h + r * 3.45, 0, 0.025, 0.09, r, 6)
  }
  function tower(g, x, z, r, h, style) {
    const t = group(g, x, 0, z)
    const n = tex.lite ? 10 : 16
    tube(t, wall, 0, h * 0.5 - 0.4, 0, r, r + 0.32, h + 0.8, n)
    for (const [dy, upper, lower, b] of [
      [0.46, 0.5, 1, 1.52],
      [1.32, 0.52, 0.54, 0.25],
      [h * 0.44, 0.37, 0.17, 0.32],
      [h - 5, 0.26, 0.18, 0.25],
      [h - 1, 0.55, 0.06, 1.27],
      [h - 0.29, 0.69, 0.58, 0.25],
      [h, 0.55, 0.55, 0.45],
    ]) {
      tube(t, dy === 0.46 ? aged : stone, 0, dy, 0, r + upper, r + lower, b, n)
    }
    for (let i = 0; i < n; i++) {
      const a = facing(t, 0, 0, ((i + 0.5) * pi * 2) / n)
      box(a, aged, 0, h - 1.4, r + 0.04, 0.39, 1.7, 0.62)
      if (style !== 'spire') {
        box(a, wall, 0, h + 0.64, r, 0.96, 1.23, 0.87)
        box(a, stone, 0, h + 1.27, r, 1.06, 0.15, 0.98)
      }
      for (const y of i % 2 === 0 ? [h - 3.37] : [h * 0.43 - 1.74]) {
        const depth = r + 0.32 * (1 - y / h) - r * (tex.lite ? 0.048 : 0.018)
        box(a, aged, 0, y, depth, 0.63, 2.18, 0.18)
        box(a, dark, 0, y, depth + 0.096, 0.24, 1.65, 0.08)
        box(a, stone, 0, y - 0.98, depth, 0.77, 0.17, 0.58)
      }
    }
    if (style === 'spire') {
      tube(t, roof, 0, h + 5.86, 0, 0.084, r + 0.96, 11.8, n)
      for (let i = 0; i < 3; i++)
        tube(t, aged, 0, h + 0.3 + i * 0.38, 0, r + 0.42 - i * 0.15, r + 0.62 - i * 0.15, 0.125, n)
      tube(t, gold, 0, h + 12, 0, 0.033, 0.12, 2.4, 8)
      flags.push({ parent: t, x: 0, y: h + 12.96, z: 0, width: 3.5, height: 1.21, fly: true })
    }
    if (style === 'watch') spire(t, 0, h, 0, r * 0.61, 3.4)
  }
  function buttress(g, x, h, z = 0, finial = true) {
    box(g, wall, x, h / 2, z, 1.43, h, 1.95)
    for (const i of [-1, 1]) tube(g, stone, x + i * 0.58, h * 0.5, z + 0.9, 0.21, 0.31, h, 8)
    for (const [y, w, b] of [
      [0.4, 2.1, 1.45],
      [1.36, 2, 0.28],
      [h * 0.58, 1.79, 0.32],
      [h - 0.3, 1.89, 0.37],
      [h, 2, 0.2],
    ])
      box(g, y === 0.4 ? aged : stone, x, y, z, w, b, w + 0.69)
    if (finial) spire(g, x, h + 0.2, z, 0.65, 1.34, false)
  }
  function arch(g, x, y, z, w, rise, broken = 0) {
    // Two curved voussoirs meet at a Gothic point. Multiple nested ribs
    // leave a real opening for the mountains and sun to show through.
    const ring = (s, inset, d, mat, front, depth, n) => {
      const path = new T.Shape()
      const point = (f, off) => {
        const r = w * 0.5 - inset + off
        const angle = Math.atan2(rise, r * 0.55)
        return [
          x + (s * r * (Math.cos(angle * f) - Math.cos(angle))) / (1 - Math.cos(angle)),
          y + ((rise - inset + off) * Math.sin(angle * f)) / Math.sin(angle),
        ]
      }
      const end = broken ? (s === broken ? 0.24 : 0.56) : 1
      path.moveTo(...point(0, 0))
      for (let i = 1; i <= n; i++) path.lineTo(...point((end * i) / n, 0))
      for (let i = n; i >= 0; i--) path.lineTo(...point((end * i) / n, d))
      path.closePath()
      mesh(g, new T.ExtrudeGeometry(path, { depth, bevelEnabled: false }), mat, 0, 0, z + front - depth)
    }
    for (const s of [-1, 1]) {
      ring(s, 0, 0.85, wall, 0.45, 1.55, 10)
      ring(s, 0.1, 0.19, stone, 0.65, 0.4, 12)
      ring(s, -0.52, 0.15, aged, 0.63, 0.23, 12)
      if (!broken) {
        ring(s, 0.28, 0.105, limestone, 0.44, 0.49, 10)
        const tracery = new T.QuadraticBezierCurve3(
          new T.Vector3(x + s * w * 0.474, y - 0.03, z + 0.18),
          new T.Vector3(x + s * w * 0.47, y + rise * 0.57, z + 0.18),
          new T.Vector3(x + s * w * 0.066, y + rise * 0.635, z + 0.18),
        )
        mesh(g, new T.TubeGeometry(tracery, 12, 0.108, 6), stone)
        const spoke = box(g, stone, x + s * w * 0.208, y + rise * 0.76, z + 0.13, 0.146, w * 0.212, 0.22)
        spoke.rotation.z = -s * 1.15
        box(g, aged, x + s * w * 0.472, y, z + 0.17, 0.7, 0.28, 1.26)
      }
    }
    if (!broken) {
      mesh(g, new T.TorusGeometry(w * 0.123, 0.137, 6, 24), stone, x, y + rise * 0.744, z + 0.15)
      for (let k = 0; k < 4; k++)
        mesh(
          g,
          new T.TorusGeometry(w * 0.05, 0.07, 4, 12),
          stone,
          x + Math.sin((k * pi) / 2) * w * 0.064,
          y + rise * 0.744 + Math.cos((k * pi) / 2) * w * 0.064,
          z + 0.15,
        )
      box(g, stone, x, y + rise + 0.36, z, 0.7, 1.17, 1.62)
    }
  }
  function standard(g, x, y, z, w = 1.9, h = 5.6) {
    tube(g, gold, x, y, z, 0.07, 0.07, w + 0.65, 8).rotation.z = pi * 0.5
    box(g, timber, x, y, z - 0.46, 0.13, 0.15, 1.11)
    flags.push({ parent: g, x, y, z, width: w, height: h, fly: false })
  }
  function steps(g, x, z, w, count) {
    for (let j = 0; j < count; j++)
      box(g, j % 2 ? stone : aged, x, j * 0.22 + 0.08, z - j * 0.48, w - j * 0.32, 0.26, 0.58)
  }
  function brazier(g, x, z) {
    tube(g, aged, x, 1.05, z, 0.49, 0.68, 2.1, 8)
    for (const y of [0.13, 1.93, 2.14]) tube(g, stone, x, y, z, 0.74, 0.74, 0.21, 8)
    tube(g, charcoal, x, 2.48, z, 0.89, 0.42, 0.64, 10)
    tube(g, gold, x, 2.72, z, 0.91, 0.86, 0.075, 10)
    for (let j = 0; j < 8; j++)
      tube(
        g,
        dark,
        x + 0.84 * Math.cos((j * pi) / 4),
        2.93,
        z + 0.84 * Math.sin((j * pi) / 4),
        0.021,
        0.077,
        0.65,
        5,
      )
    fires.push({ parent: g, x, z, y: 2.87 })
  }
  // Change the silhouette and sight lines of each stronghold.
  const north = facing(root, 0, -39, 0),
    west = facing(root, -39, 0, pi * 0.5)
  const south = facing(root, 0, 39, pi),
    east = facing(root, 39, 0, -pi * 0.5)
  // North gate, flanked by towers with a covered passage to the east.
  if (!fire) {
    const gate = group(north, -7, 0, 0)
    box(gate, wall, 0, 7, -2, 17, 15, 5)
    detail(gate, 'portal', 0, 0.93, 0.54, 9.6, 10.4)
    steps(gate, 0, 3.15, 12, 5)
    for (const s of [-1, 1]) {
      tower(gate, s * 8, 0.1, 3.46, 17 + s * 0.62, s < 0 ? 'watch' : 'battlement')
      standard(gate, s * 8, 12, 4)
      brazier(gate, s * 5.2, 4.35)
      box(gate, aged, 0, 12.49 + s * 0.99, 0.55, 10, 0.25, 0.66)
    }
    battlements(gate, 0, 14.65, 0.4, 11)
    for (let i = -2; i <= 2; i++) box(gate, dark, i * 1.57, 12.57, 0.54, 0.4, 1.31, 0.1)
    box(north, wall, 19, 5.8, -1.6, 36, 13, 3.2)
    for (let j = 0; j < 4; j++) {
      detail(north, 'lancets', 7 + j * 8, 3.8, 0.03, 5.84, 6.96)
      buttress(north, 11 + j * 8, 12.36, 0, false)
    }
    battlements(north, 19, 12.2, 0, 35)
    tower(north, 24, -4, 4.6, 20, 'spire')
  }
  // The western cloister lost its roof. Partial ribs, rubble and low
  // balustrades interrupt the rhythm of the remaining high bays.
  for (const [side, start, count, span, baseY, high] of [
    [west, -35, 8, 9, 6.6, 6.7],
    [north, -37, 2, 10, 5, 6.3],
  ]) {
    for (let j = 0; j <= count; j++) {
      const x = start + j * span
      const ruined = side === west && (j === 2 || j === 3 || j === 6)
      buttress(side, x, ruined ? baseY + 2.5 : high + baseY + 0.42, 0, !ruined)
      if (j % 3 === 1 && !ruined) standard(side, x, baseY + 2.25, 1.85, 2.18, 6.32)
      if (j === count) continue
      const broken = side === west ? [0, 1, -1, 0, 0, 1, -1, 0][j] : 0
      arch(side, x + span * 0.5, baseY, 0, span - 1.1, high, broken)
      box(side, wall, x + span * 0.5, 0.28, -0.32, span, 1.55, 1.92)
      box(side, aged, x + span * 0.5, 1.1, -0.32, span, 0.23, 2.13)
      if (!broken) {
        box(side, aged, x + span * 0.5, high + baseY + 0.36, 0, span, 0.59, 1.83)
        for (const s of [-1, 1])
          box(
            side,
            wall,
            x + span * (s > 0 ? 0.8 : 0.2),
            baseY + high - 0.23,
            -0.25,
            span * 0.32,
            1.06,
            1.34,
          )
      } else {
        for (let k = 0; k < 23; k++) {
          const a = box(
            side,
            k % 4 ? aged : moss,
            x + roll() * span,
            0.09,
            1 + roll() * 3,
            0.22 + roll(),
            0.2 + roll() * 0.65,
            0.39 + roll(),
          )
          a.rotation.set(roll() * 0.5, roll() * pi, roll() * 0.6)
        }
      }
    }
  }
  // The keep has a stepped roof line and arrow loops on its return walls.
  if (!ice) {
    const keep = group(south, 8, 0, 0)
    box(keep, wall, 0, 11, -6, 26, 23, 13)
    for (const y of [1, 9.3, 19.25, 21.46]) box(keep, stone, 0, y, -6, 26.7, 0.51, 13.93)
    for (const s of [-1, 1]) {
      tower(keep, s * 12, 0, 3.87, 25, s > 0 ? 'spire' : 'watch')
      detail(keep, 'niche', s * 6, 0.4, 0.54, 4.4, 7.9)
      standard(keep, s * 11.86, 17.3, 4.35, 2.24, 8.36)
      brazier(keep, s * 6.4, 4.2)
    }
    for (let i = -1; i <= 1; i++) detail(keep, 'lancets', i * 5.86, 10.49, 0.52, 5.2, 7.52)
    detail(keep, 'portal', 0, 0.45, 0.51, 7, 8.3)
    battlements(keep, 0, 22.6, 0, 25)
    steps(keep, 0, 2, 7, 3)
    for (const [x, w, h] of [
      [-21, 33, 7.6],
      [29, 17, 5.3],
    ]) {
      box(south, wall, x, h * 0.5, -1, w, h, 2.13)
      battlements(south, x, h, 0, w)
    }
  }
  // East chapel, lancet windows and a rose set into the stone gable.
  if (!fire) {
    box(east, wall, -3, 7, -1, 69, 14, 2.2)
    for (let j = -3; j <= 3; j++) {
      detail(east, 'lancets', j * 10, 2.2, 0.13, 7.26, 9.7)
      buttress(east, j * 10 + 5, 14.4)
    }
    const nave = group(east, 7, 0, 2)
    box(nave, wall, 0, 9.59, -4, 16, 19.33, 8.12)
    const gable = new T.Shape()
    gable.moveTo(-8, 0)
    gable.lineTo(0, 10)
    gable.lineTo(8, 0)
    gable.closePath()
    mesh(nave, new T.ExtrudeGeometry(gable, { depth: 11, bevelEnabled: false }), wall, 0, 19.21, -11)
    detail(nave, 'rose', 0, 10.64, 0.08, 9.39, 9.39)
    detail(nave, 'portal', 0, 0.4, 0.1, 8, 9.24)
    steps(nave, 0, 1.5, 9, 2)
    for (const s of [-1, 1]) {
      box(nave, roof, s * 4.1, 24.39, -5, 13.85, 0.6, 12).rotation.z = -s * 0.89
      buttress(nave, s * 7.53, 20.14, 0.48)
      spire(nave, s * 7.53, 19.2, 0, 1.23, 3.47)
    }
  }
  tower(root, 36, -36, 4, 18, 'watch')
  tower(root, 36, 36, 4.7, 21, 'spire')
  tower(root, -36, 36, 4.4, 16, 'battlement')
  // Far buildings stand beyond the playable court and the curtain walls.
  for (const [x, z, r, h] of [
    [-54, -72, 5, 19],
    [46, -58, 6, 24],
    [-28, 58, 6, 23],
    [62, 19, 7, 29],
  ])
    tower(root, x, z, r, h, 'spire')
  for (const g of [east, west, north, south]) {
    box(g, aged, 0, -0.28, 3.58, 78, 0.36, 7.12)
    for (let k = 0; k < 34; k++) {
      const x = roll() * 70 - 35,
        z = roll() * 4 + 1.5
      const a = box(
        g,
        k % 3 === 0 ? moss : aged,
        x,
        0,
        z,
        0.15 + roll() * 0.48,
        0.07 + roll() * 0.3,
        0.18 + roll() * 0.39,
      )
      a.rotation.set(0.12, roll() * pi, 0.21)
    }
  }
  if (court && !tex.lite) {
    // Climbing ivy clings to the broken stone rather than floating on a flat backdrop.
    const leaves = new T.MeshLambertMaterial({ color: 0x888746, side: T.DoubleSide, map: tex.stone })
    const leaf = new T.PlaneGeometry(0.23, 0.33)
    for (const [x, y, z] of [
      [-26, 13.68, 0.93],
      [-17, 8.69, 1.11],
      [-8, 9, 1.04],
      [9.8, 13.1, 1.12],
      [19, 9.01, 1.08],
      [28, 14.5, 1.1],
    ]) {
      const g = group(west, x, y, z)
      for (let j = 0; j < 7; j++) {
        const n = 9 + Math.floor(28 * roll())
        for (let k = 0; k < n; k++) {
          const a = mesh(
            g,
            leaf,
            leaves,
            (j - 3) * 0.19 + Math.sin(k * 0.52) * 0.11,
            -0.12 * k,
            0.24 + roll() * 0.14,
          )
          a.rotation.set(roll() * 0.93, roll() * 1.16, roll() * pi)
          a.scale.setScalar(0.74 + roll() * 0.83)
        }
      }
    }
  }
  // Wind-stunted firs grow beyond the open arcade. Build irregular
  // boughs as connected triangles, sharing one draw with all the trees.
  if (!fire) {
    const needles = new T.MeshLambertMaterial({
      color: ice ? 0x889dae : 0x243a30,
      side: T.DoubleSide,
      flatShading: true,
    })
    const positions = [],
      uv = []
    function branch(a, b, c) {
      positions.push(...a, ...b, ...c)
      uv.push(0, 0, 1, 0, 0.5, 1)
    }
    for (let j = 0; j < (tex.lite ? 14 : 36); j++) {
      const x = -46 - roll() * 14,
        z = -44 + roll() * 88
      const h = 7 + roll() * 10.5,
        base = -5 - roll() * 6
      tube(root, timber, x, base + h * 0.45, z, 0.065, 0.21, h, 5)
      for (let i = 0; i < 87; i++) {
        const f = i / 87,
          y = base + h * (0.26 + f * 0.74),
          angle = i * 2.4
        const l = h * (0.026 + 0.19 * (1 - f)) * (0.55 + roll() * 0.58)
        const px = l * Math.cos(angle),
          pz = l * Math.sin(angle)
        const a = [x, y + l * 0.37, z],
          b = [x + px, y - l * 0.4, z + pz],
          c = [x - pz * 0.42, y, z + px * 0.42],
          d = [x + pz * 0.45, y, z - px * 0.45]
        branch(a, b, c)
        branch(a, b, d)
      }
    }
    const canopy = new T.BufferGeometry()
    canopy.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    canopy.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    canopy.computeVertexNormals()
    mesh(root, canopy, needles)
  }
  root.updateMatrixWorld(true)
  for (const obj of [...flags, ...fires]) {
    const pt = obj.parent.localToWorld(new T.Vector3(obj.x, obj.y, obj.z))
    obj.pos = pt
    obj.orientation = obj.parent.getWorldQuaternion(new T.Quaternion())
    delete obj.parent
  }
  return { flags, fires, realm }
}

// Map the mountain panorama only to the horizon. The world inside it is
// traversed with a perspective camera, including the distant watch towers.
function horizon(tex) {
  tex.highlands.wrapS = T.MirroredRepeatWrapping
  tex.highlands.wrapT = T.ClampToEdgeWrapping
  const geo = new T.SphereGeometry(155, 64, 32)
  const { uv } = geo.attributes
  for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * 2, (uv.getY(j) - 0.5) * 2.78 + 0.246)
  const sky = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      map: tex.highlands,
      side: T.BackSide,
      fog: false,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  sky.rotation.y = -0.21
  return sky
}
export function emberMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 96
  const c = canvas.getContext('2d')
  const gradient = c.createRadialGradient(48, 48, 1, 48, 48, 47)
  for (const [p, a] of [
    [0, 1],
    [0.08, 0.85],
    [0.17, 0.4],
    [0.42, 0.12],
    [1, 0],
  ])
    gradient.addColorStop(p, 'rgba(255,246,215,' + a + ')')
  c.fillStyle = gradient
  c.fillRect(0, 0, 96, 96)
  return new T.CanvasTexture(canvas)
}
export function atmosphere(parent, tex, sites) {
  const world = group(parent)
  const court = sites.realm === 'court',
    ice = sites.realm === 'ice'
  if (court) world.add(horizon(tex))
  const glow = emberMap()
  const cloth = new T.MeshLambertMaterial({
    color: ice ? 0x183966 : 0x721b25,
    side: T.DoubleSide,
    map: tex.calfskin,
  })
  const trim = new T.MeshLambertMaterial({ color: 0xf5c483, side: T.DoubleSide })
  const fabrics = sites.flags.map(({ pos, width, height, fly, orientation }) => {
    const pole = group(world)
    pole.position.copy(pos)
    pole.quaternion.copy(orientation)
    const geometry = new T.PlaneGeometry(width, height, tex.lite ? 6 : 12, tex.lite ? 6 : 15)
    const banner = mesh(pole, geometry, cloth)
    banner.castShadow = true
    const edge = geometry.attributes.position
    const emblem = group(pole, 0, -height * 0.42, 0.11)
    if (!fly) {
      box(emblem, trim, 0, 0, 0, 0.57, 0.71, 0.018)
      for (let i = -1; i <= 1; i++) box(emblem, trim, i * 0.24, 0.38, 0, 0.13, 0.27, 0.019)
      for (const y of [-0.29, 0.18]) box(emblem, trim, 0, y, 0.01, 0.75, 0.094, 0.02)
    }
    return (t) => {
      const gust = Math.sin(t * 1.43 + pos.x) * 0.28
      for (let j = 0; j < edge.count; j++) {
        const u = geometry.attributes.uv.getX(j),
          v = 1 - geometry.attributes.uv.getY(j)
        const a = u * 9 - v * 3 - t * 2 + pos.z
        if (fly)
          edge.setXYZ(
            j,
            width * u,
            -height * v + u * (0.25 * Math.sin(a) + 0.33 * v - 0.27),
            u * Math.cos(a),
          )
        else
          edge.setXYZ(
            j,
            (u - 0.5) * width + v * v * gust,
            -height * v + v ** 6 * 1.54 * Math.abs(u - 0.5),
            0.08 * Math.sin(u * 22) + v * v * 0.4 * (1 + Math.sin(a)),
          )
      }
      if (!fly)
        emblem.position.set(0.176 * gust, -height * 0.42, 0.22 + 0.064 * Math.sin(3.24 - t * 2 + pos.z))
      edge.needsUpdate = true
      geometry.computeVertexNormals()
    }
  })
  const embers = new T.SpriteMaterial({
    color: 0xff8523,
    map: glow,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  })
  const core = new T.MeshBasicMaterial({ color: 0xffc255, toneMapped: false })
  const torches = sites.fires.map(({ pos }) => {
    const g = group(world)
    g.position.copy(pos)
    const plume = new T.Sprite(embers)
    plume.position.y = 0.4
    g.add(plume)
    const flames = Array.from({ length: 7 }, (_, j) =>
      tube(g, core, Math.sin(j * 2.6) * 0.38, 0.2, Math.cos(j * 2.6) * 0.34, 0.015, 0.19, 0.94, 5),
    )
    return (t) => {
      plume.scale.set(5.3, 6 + Math.sin(t * 9 + pos.x), 1)
      flames.forEach((m, i) => {
        m.scale.y = 0.81 + Math.sin(t * 7 + i * 12.14 + pos.x) * 0.38
        m.rotation.z = Math.sin(t * 8 + pos.z + i) * 0.19 + 0.17
      })
    }
  })
  const sunlight = new T.SpriteMaterial({
    map: glow,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    color: 0xffce8a,
    opacity: 0.85,
    fog: false,
    toneMapped: false,
  })
  const sun = new T.Sprite(sunlight)
  sun.position.set(-106, 37, -38)
  sun.scale.set(148, 148, 1)
  sun.visible = court
  world.add(sun)
  // Atmospheric sunlight in the ruined arcade. Each volume starts at
  // an opening and falls off toward the ground along the key light.
  if (court) {
    const mat = new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `varying vec2 v;
        void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
        void main(){
          float taper=smoothstep(0.,.16,v.y)*(1.-smoothstep(.84,1.,v.y));
          float dust=exp(-pow(abs(v.x-.5)*3.9,2.))*(.78+.12*cos(17.*v.x)+.1*sin(52.*v.x));
          gl_FragColor=vec4(1.,.8,.53,dust*taper*.126);
        }`,
    })
    for (let k = 0; k < (tex.lite ? 4 : 8); k++) {
      const x = -37,
        z = 31 - k * (tex.lite ? 18 : 9)
      const sheet = new T.PlaneGeometry(1, 1)
      const p = sheet.attributes.position
      for (let j = 0; j < p.count; j++) {
        const f = 0.5 - p.getY(j),
          w = p.getX(j) * (8 + f * 6)
        p.setXYZ(j, x + f * 34 + w * 0.36, 12 - f * 12 + w * 0.41, z + f * 10 + w)
      }
      world.add(new T.Mesh(sheet, mat))
    }
  }
  const bits = new Float32Array(420 * 3)
  for (let i = 0; i < bits.length; i++) bits[i] = (Math.random() - 0.5) * (i % 3 === 1 ? 12 : 26)
  const motes = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(bits, 3)),
    new T.PointsMaterial({
      color: 0xffe4ad,
      opacity: 0.48,
      size: 0.015,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  world.add(motes)
  return {
    show(visible) {
      world.visible = visible
    },
    update(time, cam, motion) {
      const t = motion ? time : 0
      motes.visible = motion && court
      motes.position.set(cam.position.x + Math.sin(t * 0.45), 3 + 0.4 * Math.sin(t), cam.position.z)
      for (const simulate of fabrics) simulate(t)
      for (const simulate of torches) simulate(t)
    },
    dispose() {
      world.removeFromParent()
      world.traverse((o) => {
        if (!o.isSprite) o.geometry?.dispose()
        o.material?.dispose()
      })
      glow.dispose()
    },
  }
}
