import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { group, tube, box } from './armor.js'

// Each stand faces inward. Leave the portals, towers and braziers open.
const galleries = [
  [0, 15, true],
  [0, -25, false],
  [1, -14, false],
  [1, 14, false],
  [2, -14, true],
  [2, 26, false],
  [3, -12, false],
  [3, 22, false],
].map(([side, x, royal]) => ({
  angle: (side * Math.PI) / 2,
  x,
  royal,
  width: Math.abs(x) > 20 ? 10 : 17,
}))

export function stands(root, tex) {
  const oak = new T.MeshStandardMaterial({ map: tex.oak, color: 0xb29273 })
  const gold = new T.MeshStandardMaterial({ color: 0xffce70, metalness: 0.38 })
  const cloth = [0x951e36, 0x205596].map((color) => {
    const mat = new T.MeshStandardMaterial({ color, map: tex.calfskin, roughness: 0.9 })
    mat.color.multiply(new T.Color().setRGB(3, 6, 8))
    return mat
  })
  for (const { angle, x, width, royal } of galleries) {
    const side = group(root)
    side.rotation.y = angle
    const g = group(side, x, 0, -33.5)
    const silk = cloth[Number(x < 0)]
    box(g, oak, 0, 0.36, -0.6, width, 1.1, 3.1)
    box(g, oak, 0, 1.26, -1.38, width, 0.86, 1.46)
    for (const floor of [0.25, 0.56, 0.87]) box(g, oak, 0, floor, 0.95, width, 0.29, 0.14)
    for (const y of [1.18, 1.86]) box(g, oak, 0, y, 0.95, width, 0.13, 0.14)
    for (let j = 0; j <= 6; j++) {
      const pos = width * (j / 6 - 0.5)
      box(g, oak, pos, 1.43, 0.95, 0.17, 1.4, 0.17)
      tube(g, gold, pos, 2.15, 0.95, 0.025, 0.14, 0.29, 6)
      if (j === 6) continue
      const bx = pos + width / 12
      box(g, silk, bx, 1.12, 1.04, width / 6 - 0.17, 1.56, 0.06)
      for (const y of [0.46, 1.79]) box(g, gold, bx, y, 1.08, width / 6 - 0.17, 0.052, 0.04)
      for (const dir of [-1, 1]) {
        box(g, gold, bx + dir * (width / 12 - 0.177), 1.12, 1.08, 0.032, 1.55, 0.03)
        box(g, gold, bx, 1.12 + dir * 0.563, 1.08, width / 6 - 0.21, 0.015, 0.026)
      }
      // Triple-spired heraldic device echoed by the title crest.
      box(g, gold, bx, 0.98, 1.095, 0.53, 0.215, 0.04)
      box(g, gold, bx, 0.823, 1.095, 0.58, 0.045, 0.04)
      for (let k = -1; k <= 1; k++) {
        box(g, gold, bx + k * 0.21, 1.172, 1.095, 0.108, k ? 0.31 : 0.48, 0.04).rotation.z = -0.16 * k
        box(g, gold, bx + k * 0.253, k ? 1.369 : 1.456, 1.095, 0.083, 0.083, 0.04).rotation.z =
          Math.PI / 4
      }
    }
    if (!royal) continue
    box(g, oak, 0, 1.9, -1.33, 5.8, 0.59, 1.6)
    // The royal box has its own raised rail and tasseled velvet hanging.
    box(g, silk, 0, 2.6, -0.68, 5.65, 0.99, 0.09)
    box(g, oak, 0, 3.09, -0.68, 5.78, 0.106, 0.143)
    box(g, gold, 0, 3.13, -0.6, 5.72, 0.035, 0.037)
    for (let j = -7; j <= 7; j++) tube(g, gold, j * 0.36, 2.37, -0.62, 0.016, 0.052, 0.25, 5)
    for (const s of [-1, 1]) {
      tube(g, oak, s * 2.86, 3.32, -0.63, 0.11, 0.13, 3.32, 8)
      tube(g, gold, s * 2.86, 5.14, -0.63, 0, 0.21, 0.72, 8)
      box(g, silk, s * 1.6, 5.28, -1.2, 3.56, 0.16, 3.2).rotation.z = -s * 0.34
      box(g, gold, s * 1.6, 5.28, 0.41, 3.58, 0.14, 0.12).rotation.z = -s * 0.34
    }
    for (let i = -7; i <= 7; i++) {
      box(g, silk, i * 0.42, 4.35, 0.24, 0.289, 0.289, 0.039).rotation.z = Math.PI / 4
      box(g, gold, i * 0.42, 4.27, 0.275, 0.055, 0.055, 0.046).rotation.z = Math.PI / 4
    }
    box(g, silk, 0, 4.56, 0.29, 6.47, 0.39, 0.12)
    box(g, gold, 0, 4.36, 0.29, 6.5, 0.07, 0.15)
    tube(g, gold, 0, 6.08, -1.22, 0, 0.22, 0.75, 8)
  }
}

// Sew a profile into a closed garment, alternating pleats along the hem.
// Colors are baked once per costume. Each moving part uses a single draw.
function garment(root, fabric, profile, folds = 0) {
  const n = 16,
    positions = [],
    indices = [],
    uv = []
  for (const [j, [y, width, depth]] of profile.entries()) {
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n
      const hem = folds * (1 - j / (profile.length - 1)) * (i % 2 ? 1 : -1)
      positions.push(Math.sin(a) * (width + hem), y, Math.cos(a) * (depth + hem))
      uv.push(i / n, j / profile.length)
      if (j) {
        const v = j * n + i,
          w = j * n + ((i + 1) % n)
        indices.push(v - n, w - n, w, v - n, w, v)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  root.add(new T.Mesh(geo, fabric))
}
function oval(g, m, x, y, z, rx, ry, rz) {
  const part = new T.Mesh(new T.SphereGeometry(1, 7, 5), m)
  part.position.set(x, y, z)
  part.scale.set(rx, ry, rz)
  g.add(part)
  return part
}

function bake(root) {
  return mergeGeometries(
    root.children.map((m) => {
      m.updateMatrix()
      const geo = m.geometry.applyMatrix4(m.matrix)
      const rgb = m.material.color
      const { position, normal } = geo.attributes
      const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
      for (let i = 0; i < position.count; i++) {
        const ao = 0.84 + 0.16 * normal.getY(i)
        colors.setXYZ(i, rgb.r * ao, rgb.g * ao, rgb.b * ao)
      }
      return geo.setAttribute('color', colors)
    }),
  )
}

function costume(id, cloth, mantle, complexion, hairColor, hat) {
  const body = group(),
    upper = group(),
    lower = group(),
    head = group()
  const tint = (color) => new T.MeshBasicMaterial({ color })
  const royal = hat === 'crown'
  const robe = tint(cloth),
    cape = tint(mantle),
    skin = tint(complexion),
    hair = tint(hairColor)
  const gold = tint(royal ? 0xffd16a : 0xe8b966),
    leather = tint(0x392317),
    linen = tint(0xe7d7b7)
  const width = [1, 4, 5, 8].includes(id) ? 0.91 : 1.03
  garment(
    body,
    robe,
    [
      [0.04, 0.274, 0.223],
      [0.56, 0.227, 0.185],
      [0.91, 0.173, 0.142],
      [1.05, 0.158, 0.126],
      [1.28, 0.222, 0.158],
      [1.4, 0.214, 0.119],
      [1.47, 0.071, 0.07],
    ],
    0.024,
  )
  garment(body, leather, [
    [0.956, 0.181, 0.152],
    [1.029, 0.175, 0.147],
  ])
  box(body, gold, 0, 0.99, 0.151, 0.072, 0.057, 0.014)
  box(body, leather, 0, 0.99, 0.16, 0.046, 0.034, 0.01)
  // A short shoulder mantle, linen collar and metal clasp above the tunic.
  garment(
    body,
    cape,
    [
      [1.268, 0.283, 0.182],
      [1.394, 0.264, 0.154],
      [1.459, 0.162, 0.128],
      [1.497, 0.071, 0.08],
    ],
    0.016,
  )
  garment(
    body,
    royal ? gold : linen,
    [
      [1.259, 0.286, 0.185],
      [1.283, 0.287, 0.186],
    ],
    0.015,
  )
  tube(body, skin, 0, 1.493, 0, 0.074, 0.081, 0.138, 8)
  for (const s of [-1, 1]) {
    oval(body, royal ? linen : cape, s * 0.115, 1.434, 0.089, 0.141, 0.049, 0.058).rotation.z = s * 0.43
    box(body, gold, s * 0.096, 1.34, 0.179, 0.009, 0.237, 0.008).rotation.z = -s * 0.98
  }
  oval(body, gold, 0, 1.346, 0.184, 0.036, 0.041, 0.017)
  oval(body, robe, 0, 1.345, 0.198, 0.023, 0.027, 0.009)
  if (royal) {
    garment(
      body,
      cape,
      [
        [0.08, 0.372, 0.233],
        [1.02, 0.254, 0.186],
        [1.36, 0.26, 0.118],
      ],
      0.021,
    )
    for (let i = 0; i < 6; i++) box(body, gold, 0, 1.23 - i * 0.061, 0.201, 0.017, 0.024, 0.017)
  }
  // Head origin at the base of the neck. Leave the facial surface exposed.
  oval(head, hair, 0, 0.15, -0.019, 0.111, 0.147, 0.119)
  for (const s of [-1, 1]) {
    oval(head, skin, s * 0.102, 0.132, 0.032, 0.019, 0.038, 0.022)
    if (hat === 'veil' || hat === 'hood' || id === 8 || hat === 'braid') {
      const m = hat === 'hood' ? cape : hat === 'veil' ? linen : hair
      oval(head, m, 0.105 * s, 0.094, -0.024, 0.045, 0.158, 0.106).rotation.z = -s * 0.12
      oval(head, m, s * 0.123, -0.008, 0.045, 0.041, 0.123, 0.057).rotation.x = -0.51
    }
  }
  if (id === 0 || id === 3 || id === 7) {
    oval(head, hair, 0, 0.031, 0.051, 0.074, 0.061, 0.061)
    for (const s of [-1, 1])
      oval(head, hair, s * 0.08, 0.065, 0.037, 0.025, 0.064, 0.037).rotation.z = -s * 0.31
  }
  if (hat === 'veil' || hat === 'hood') {
    const m = hat === 'hood' ? cape : linen
    oval(head, m, 0, 0.207, -0.038, 0.147, 0.121, 0.161)
    oval(head, m, 0, 0.065, -0.099, 0.146, 0.186, 0.093)
    oval(head, m, 0, 0.251, 0.025, 0.132, 0.052, 0.119)
  } else if (hat === 'cap' || hat === 'beret') {
    const brim = hat === 'cap' ? 0.169 : 0.14
    oval(head, cape, 0.032, 0.295, -0.019, brim, 0.084, 0.157).rotation.z = -0.26
    tube(head, robe, 0, 0.229, 0, 0.135, 0.128, 0.068, 12)
    oval(head, gold, 0.066, 0.265, 0.113, 0.026, 0.027, 0.01)
  } else if (royal) {
    tube(head, gold, 0, 0.261, 0, 0.144, 0.134, 0.071, 12)
    for (let j = 0; j < 9; j++) {
      const a = (2 * Math.PI * j) / 9
      tube(
        head,
        gold,
        0.126 * Math.sin(a),
        0.33,
        0.126 * Math.cos(a),
        0.007,
        0.046,
        j % 3 ? 0.113 : 0.168,
        5,
      )
    }
    oval(head, robe, 0, 0.276, 0.14, 0.021, 0.031, 0.012)
  } else {
    for (let i = -2; i <= 2; i++)
      oval(head, hair, 0.037 * i, 0.239 - 0.01 * Math.abs(i), 0.062, 0.048, 0.04, 0.059)
  }
  oval(upper, robe, 0, -0.092, 0, 0.089, 0.149, 0.094)
  tube(upper, robe, 0, -0.21, 0, 0.093, 0.064, 0.26, 8)
  tube(upper, cape, 0, -0.213, 0, 0.088, 0.085, 0.045, 8)
  tube(lower, robe, 0, -0.128, 0, 0.078, 0.05, 0.29, 8)
  tube(lower, royal ? gold : linen, 0, -0.26, 0, 0.059, 0.062, 0.058, 8)
  oval(lower, skin, 0, -0.327, 0, 0.047, 0.067, 0.034)
  for (let j = 0; j < 4; j++) {
    const digit = tube(
      lower,
      skin,
      (j - 1.5) * 0.021,
      -0.393,
      0,
      0.013,
      0.009,
      0.087 - Math.abs(1 - j) * 0.012,
      5,
    )
    digit.rotation.x = 0.16
    digit.rotation.z = (j - 1.5) * 0.064
  }
  oval(lower, skin, 0, -0.34, 0.037, 0.022, 0.052, 0.022).rotation.x = -0.36
  return {
    parts: [bake(body), bake(upper), bake(lower), bake(head), face(id)],
    width,
    royal,
    people: [],
  }
}

// Fit one tile of the portrait atlas to the cheeks, jaw, brow and nose.
// Texture edges tuck into the hair at the temples.
function face(id) {
  const xyz = [],
    uv = [],
    indices = []
  const profile = [
    // height, half width, forward extent, nose relief, vertical texture fraction
    [0.012, 0.038, 0.112, 0, 0.98],
    [0.047, 0.078, 0.132, 0, 0.85],
    [0.066, 0.092, 0.132, 0.003, 0.69],
    [0.091, 0.099, 0.127, 0.034, 0.55],
    [0.115, 0.101, 0.128, 0.018, 0.38],
    [0.141, 0.102, 0.12, 0.012, 0.245],
    [0.16, 0.102, 0.125, 0.002, 0.137],
    [0.195, 0.094, 0.11, 0, 0.028],
    [0.235, 0.084, 0.09, 0, 0.022],
  ]
  const slices = [-1, -0.88, -0.6, -0.32, -0.15, 0, 0.15, 0.32, 0.6, 0.88, 1]
  const n = slices.length
  profile.forEach(([height, width, z, nose, v], row) => {
    slices.forEach((u, col) => {
      const curve = Math.sqrt(1 - u * u)
      xyz.push(u * width, height, 0.021 + curve * (z - 0.021) + nose * Math.exp(-u * u * 35))
      uv.push(((id % 3) + 0.5 + Math.sin(u * 1.46) * 0.48) / 3, 1 - (Math.floor(id / 3) + v) / 3)
      if (row && col) {
        const i = row * n + col
        indices.push(i - n - 1, i - n, i, i - n - 1, i, i - 1)
      }
    })
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function audience(scene, atlas = null, grain = null) {
  const cloth = new T.MeshLambertMaterial({ vertexColors: true })
  const velvet = cloth.clone()
  if (grain) {
    velvet.map = grain.clone()
    velvet.map.colorSpace = T.NoColorSpace
    velvet.map.needsUpdate = true
    velvet.color.setRGB(2.7, 4.1, 5.2)
  }
  const faces = new T.MeshLambertMaterial({ map: atlas })
  const costumes = [
    [0x894631, 0x342922, 0xd19067, 0x813f21, 'cap'],
    [0x44677b, 0x362939, 0xe3ac8c, 0x47312a, 'veil'],
    [0x9d6c34, 0x423428, 0xae6e48, 0x201716, 'beret'],
    [0x533534, 0x756443, 0xb27c59, 0x877461, 'hood'],
    [0x5f2f4a, 0xb5915c, 0x985732, 0x281d19, 'braid'],
    [0x35564f, 0x252d32, 0xe2af91, 0x80391c, 'braid'],
    [0x414c64, 0x6d3528, 0x76432e, 0x1f1713, 'cap'],
    [0x80152b, 0x542026, 0xd89e74, 0xaa8a68, 'crown'],
    [0x532458, 0x342248, 0xc98761, 0x35211d, 'crown'],
  ].map((args, id) => costume(id, ...args))
  let seed = 7561
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  for (const { angle, x, royal, width } of galleries) {
    const front = []
    for (let row = 0; row < 2; row++) {
      const recent = []
      const count = royal && row ? 20 : Math.floor(width / 0.79)
      for (let j = 0; j < count; j++) {
        const offset = (j + 0.5 - count / 2) * 0.79
        const noble = royal && row && Math.abs(offset) < 2.68
        if (noble && Math.abs(offset) > 0.5) continue
        const pos = new T.Vector3(
          x + (noble ? offset * 1.72 : offset + 0.22 * (random() - 0.5)),
          row ? (noble ? 2.2 : 1.69) : 0.91,
          -33.5 + (row ? -1.3 : 0.31) + 0.34 * (random() - 0.5),
        )
        pos.applyAxisAngle(T.Object3D.DEFAULT_UP, angle)
        const choices = [0, 1, 2, 3, 4, 5, 6].filter(
          (k) => !recent.includes(k) && front[j] !== k && (!row || front[j - 1] !== k),
        )
        const suit = noble ? (offset < 0 ? 7 : 8) : choices[Math.floor(random() * choices.length)]
        if (!row) front.push(suit)
        recent.push(suit)
        if (recent.length > 4) recent.shift()
        const person = costumes[suit]
        person.people.push({
          pos,
          angle,
          scale: noble ? 1.09 : 0.92 + random() * 0.16,
          phase: random() * Math.PI * 2,
          speed: 0.8 + random() * 0.44,
          style: noble ? 1 : Math.floor(random() * 4),
          delay: random() * 0.29,
          width: person.width * (0.91 + random() * 0.19),
          tint: new T.Color().setHSL(random(), 0.29, 0.62 + random() * 0.29),
        })
      }
    }
  }
  for (const suit of costumes) {
    suit.instances = suit.parts.map((geo, i) => {
      const paired = i === 1 || i === 2
      const mesh = new T.InstancedMesh(
        geo,
        i === 4 ? faces : i < 2 ? velvet : cloth,
        suit.people.length * (paired ? 2 : 1),
      )
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.frustumCulled = false
      if (i < 3) {
        mesh.setColorAt(0, new T.Color())
        mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      }
      scene.add(mesh)
      return mesh
    })
  }
  const torso = new T.Object3D(),
    head = new T.Object3D(),
    arm = new T.Object3D()
  const down = new T.Vector3(0, -1, 0),
    elbow = new T.Vector3(),
    direction = new T.Vector3(),
    palm = new T.Vector3()
  const frustum = new T.Frustum(),
    projection = new T.Matrix4(),
    bounds = new T.Sphere(new T.Vector3(), 1.28)
  let start = -10,
    strength = 0
  return {
    reset() {
      strength = 0
    },
    react(kind) {
      start = performance.now() / 1000
      strength = kind === 'finish' ? 1 : kind === 'parry' ? 0.86 : 0.67
    },
    update(time, eye, motion, camera) {
      if (camera) {
        camera.updateMatrixWorld()
        frustum.setFromProjectionMatrix(
          projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        )
      }
      for (const {
        people,
        royal,
        instances: [bodies, sleeves, cuffs, heads, portraits],
      } of costumes) {
        // Compact the visible seats into each shared mesh's active range.
        let count = 0
        people.forEach(({ pos, angle, scale, width, phase, speed, style, delay, tint }) => {
          bounds.center.copy(pos)
          bounds.center.y += 1.1
          if (camera && !frustum.intersectsSphere(bounds)) return
          const i = count++
          bodies.setColorAt(i, tint)
          const t = (motion ? time : 0) * speed + phase
          const age = (time - start - delay) * speed
          const cheer =
            motion && age > 0 ? strength * Math.max(0, Math.min(1, age * 5, (1.64 - age) * 1.7)) : 0
          const wave = Math.sin(6 * t)
          const watch = Math.atan2(eye.x - pos.x, eye.z - pos.z) - angle
          const turn = Math.atan2(Math.sin(watch), Math.cos(watch))
          const lean = 0.053 * Math.cos(t) + 0.1 * cheer * (style === 0 ? 1 : -0.5)
          torso.position.copy(pos)
          torso.scale.set(scale * width, scale, scale)
          torso.rotation.set(0.015, angle + turn * 0.48, 0.028 * Math.cos(t), 'YXZ')
          torso.updateMatrix()
          bodies.setMatrixAt(i, torso.matrix)
          head.position.set(0, 1.487 + 0.012 * Math.sin(2 * t), 0.021 + 0.38 * lean)
          head.rotation.set(
            0.11 + lean + cheer * wave * 0.09,
            turn * 0.5 + 0.13 * Math.sin(1.71 * t),
            0.034 * Math.cos(t),
            'YXZ',
          )
          head.updateMatrix()
          head.matrix.premultiply(torso.matrix)
          heads.setMatrixAt(i, head.matrix)
          portraits.setMatrixAt(i, head.matrix)
          for (let j = 0; j < 2; j++) {
            sleeves.setColorAt(i * 2 + j, tint)
            cuffs.setColorAt(i * 2 + j, tint)
            const s = j ? 1 : -1
            const clap = style === 1 ? cheer : 0
            const raise = style === 2 || (style === 3 && s > 0) ? cheer : 0
            const swing = 0.13 + 0.065 * Math.sin(t + s)
            arm.position.set(0.219 * s, 1.356, 0.018)
            arm.rotation.set(-swing - clap * 0.63 - raise * 2.48, 0, s * (0.135 + 0.29 * raise), 'YXZ')
            arm.updateMatrix()
            elbow.set(0, -0.312, 0).applyMatrix4(arm.matrix)
            sleeves.setMatrixAt(i * 2 + j, arm.matrix.premultiply(torso.matrix))
            // Aim the forearm from the actual elbow. The palms meet at
            // chest height on a clap and separate on the next half-beat.
            palm.set(s * (0.153 + swing * 0.2), 0.82 + 0.13 * (1 + Math.sin(phase)), 0.37)
            if (clap)
              palm.lerp(
                direction.set(s * (0.035 + 0.089 * (1 + Math.sin(17 * t))), royal ? 1.29 : 1.38, 0.417),
                clap,
              )
            if (raise)
              palm.lerp(direction.set(s * (0.436 + 0.115 * wave), 2.02, 0.253 + 0.1 * wave), raise)
            if (style === 0) palm.z += 0.2 * cheer
            arm.position.copy(elbow)
            arm.quaternion.setFromUnitVectors(down, direction.subVectors(palm, elbow).normalize())
            arm.updateMatrix()
            cuffs.setMatrixAt(i * 2 + j, arm.matrix.premultiply(torso.matrix))
          }
        })
        for (const part of [bodies, sleeves, cuffs, heads, portraits]) {
          part.count = part === sleeves || part === cuffs ? count * 2 : count
          part.instanceMatrix.needsUpdate = true
          if (part.instanceColor) part.instanceColor.needsUpdate = true
        }
      }
    },
  }
}
