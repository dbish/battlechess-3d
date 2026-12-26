import * as T from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { group, box, tube, batch, actor, hands, sentry } from './armor.js'
import { castle, atmosphere, emberMap } from './castle.js'
import { wetPaving } from './reflections.js'
import { realms } from './modes.js'
import { wilderness, sky, effects } from './realms.js'
import { rank, file, side } from './rules.js'

const pi = Math.PI,
  asset = '/assets/'
const loc = (i) => [(file(i) - 3.5) * 8, (rank(i) - 3.5) * 8]
function surface(color, metalness, roughness, map, normalMap, strength = 1) {
  const mat = new T.MeshStandardMaterial({
    color,
    metalness,
    roughness,
    map: map || null,
    normalMap: normalMap || null,
  })
  mat.normalScale.setScalar(strength)
  return mat
}
function palette(light, tex) {
  // The carbonized plate and ivory plate use the same dent and wear
  // patterns. Roughness varies across the surface as it turns into light.
  const metal = (color, r, brightness = 1) => {
    const m = surface(color, 0.69, r, tex.iron, tex.sn, 0.45)
    m.color.multiplyScalar(brightness)
    m.roughnessMap = tex.iron
    return m
  }
  return {
    steel: metal(light ? 0xfff7e8 : 0xb6b3af, 0.94, light ? 3.15 : 1.18),
    edge: metal(0xfff6e8, 0.67, 2.52),
    trim: metal(light ? 0xffcd7a : 0xf6b970, 0.91, 2.43),
    dark: surface(0x3b3335, 0.42, 0.72, tex.iron),
    cloth: surface(light ? 0xece0c5 : 0x451721, 0.03, 0.94, tex.stone, tex.sn, 0.27),
    wood: surface(0xae9f98, 0.06, 0.64, tex.oak, tex.sn, 0.47),
    hide: surface(0x9b8b83, 0.04, 0.69, tex.calfskin, tex.sn, 0.54),
    mail: surface(0xaaa7a1, 0.52, 0.6, tex.mail),
  }
}
function buildYard(scene, tex, game) {
  const realm = game.realm || 'court',
    size = game.layout === 'rush' ? 48 : 64
  const wall = surface(0xaaa8a1, 0.02, 0.92, tex.brick, tex.bn, 0.85)
  const stone = surface(0xccc7bc, 0.07, 0.78, tex.brick)
  const aged = surface(0x88847d, 0.08, 0.8, tex.brick)
  const roof = surface(0x20212a, 0.19, 0.83, tex.steel)
  const gold = surface(0xc39950, 0.53, 0.41)
  const dark = surface(0x110e0c, 0.1, 0.79)
  const block = group(scene)
  box(block, wall, 0, -1.56, 0, 84, 1, 84)
  if (game.layout !== 'rift') box(block, gold, 0, -0.293, 0, size + 0.3, 0.52, size + 0.3)
  const rim =
    game.layout === 'rift'
      ? new T.MeshBasicMaterial({ color: realm === 'ice' ? 0x65e9ff : 0xff7822, toneMapped: false })
      : null
  for (const [i, base] of realms[realm].tiles.entries()) {
    const paving = tex.stone.clone()
    paving.repeat.set(2, 2)
    paving.needsUpdate = true
    const floor = surface(base, 0.16, 0.64, paving, tex.floorN, 0.36)
    floor.userData.tile = true
    floor.roughnessMap = tex.rough
    for (let j = 0; j < 64; j++)
      if ((rank(j) + file(j)) % 2 === i) {
        const [x, z] = loc(j)
        if (game.board[j] === null) {
          if (rim) {
            box(block, dark, x, -1, z, 8, 0.16, 8)
            for (let side = 0; side < 4; side++) {
              const edge = group(block, x, 0, z)
              edge.rotation.y = (side * pi) / 2
              box(edge, aged, 0, -0.54, 3.96, 8, 0.94, 0.08)
              box(edge, rim, 0, -0.094, 3.9, 7.9, 0.04, 0.07)
              for (let k = -3; k <= 3; k++)
                box(edge, rim, k, -0.39, 3.9, 0.024, 0.42 + 0.23 * Math.cos(k * 9), 0.03)
            }
          }
          continue
        }
        const tile = box(block, floor, x, -0.059, z, 7.975, 0.118, 7.975)
        tile.rotation.y = (j % 4) * pi * 0.5
      }
  }
  // In the high camera, cut away the roofs and expose the stone plinth.
  const footing = surface(0x54463a, 0.06, 0.9, tex.brick)
  const edging = surface(0xd99c47, 0.56, 0.55)
  const oak = surface(0x382625, 0.02, 0.84, tex.oak)
  const steps = surface(0xa28e78, 0.13, 0.87, tex.brick)
  const bronze = surface(0x775741, 0.53, 0.54, tex.iron)
  const fire = new T.MeshBasicMaterial({
    color: realm === 'ice' ? 0xb6ecff : 0xffb65d,
    toneMapped: false,
  })
  const radiance = new T.MeshBasicMaterial({
    color: realm === 'ice' ? 0x44ceff : 0xff7728,
    map: emberMap(),
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.85,
  })
  radiance.userData.glow = true
  for (const m of [footing, edging, oak, steps, bronze, fire, radiance]) m.userData.plinth = true
  if (rim) rim.userData.rift = true
  box(block, footing, 0, -1.95, 0, 520, 1, 520)
  box(block, oak, 0, -0.77, 0, size + 3.4, 1.4, size + 3.4)
  for (let j = 0; j < 4; j++) {
    const edge = group(block)
    edge.rotation.y = (j * pi) / 2
    // The camera looks through the high curtain wall onto the lower
    // courses, stairs and lit braziers outside the playable squares.
    for (let i = 0; i < 4; i++) {
      const run = size + 5 + 2 * i
      box(edge, i === 0 ? steps : footing, 0, -0.59 - i * 0.25, size / 2 + 2.4 + i, run, 0.46, 0.984)
    }
    const radius = size / 2 + 9
    for (let j = -2; j <= 2; j++) {
      const base = group(edge, (radius * j) / 2, -1.24, radius)
      if (j < 2) {
        for (let n = 0; n < 3; n++) {
          const pos = ((n + 0.5) * radius) / 6
          box(base, steps, pos, 0.46, 0, radius / 6 - 0.08, 0.94, 2.56)
          box(base, footing, pos, 1.13, 0, radius / 6 - 0.04, 0.46, 2.81)
        }
      }
      if (j === 2) continue
      for (const [y, r, h] of [
        [0.21, 3, 0.76],
        [0.84, 2.63, 0.54],
        [1.93, 2.13, 1.74],
        [2.98, 2.57, 0.41],
      ])
        tube(base, steps, 0, y, 0, r, r, h, 8)
      tube(base, bronze, 0, 3.74, 0, 1.91, 1.15, 1.17, 12)
      tube(base, fire, 0, 4.43, 0, 1.39, 1.68, 0.28, 12)
      for (let k = 0; k < 9; k++) {
        const ang = (k * 2 * pi) / 9
        tube(
          base,
          fire,
          Math.cos(ang) * 0.85,
          4.83,
          Math.sin(ang) * 0.85,
          0,
          0.56,
          1.6 + Math.sin(k) * 0.71,
          5,
        )
      }
      const halo = new T.Mesh(new T.PlaneGeometry(18, 18), radiance)
      halo.rotation.x = -pi / 2
      halo.position.y = 6.03
      base.add(halo)
    }
    for (const r of [0.12, 1.18, 1.53])
      box(edge, edging, 0, -0.03, size / 2 + r, size + 2 * r, 0.11, 0.12)
    for (let k = 0; k <= size; k += 2) {
      const scale = k % 8 === 0 ? 0.51 : 0.18
      box(edge, edging, k - size / 2, 0, size / 2 + 0.68, scale, 0.09, scale).rotation.y = pi / 4
    }
  }
  if (realm !== 'court') wilderness(block, tex, realm === 'ice')
  block.sites = castle(block, tex, { wall, stone, aged, roof, gold, dark }, realm)
  // World scale UVs on large masonry surfaces.
  block.updateMatrixWorld(true)
  block.traverse((m) => {
    if (!m.isMesh || (m.material.map !== tex.brick && m.material.map !== tex.steel)) return
    const { position, normal, uv } = m.geometry.attributes
    if (!m.geometry.isBufferGeometry) return
    const v = new T.Vector3()
    const band = m.geometry.type === 'CylinderGeometry'
    const dx = m.position.x * 0.127,
      dy = m.position.y * 0.109
    const R = m.geometry.parameters?.radiusBottom || 1
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i)
      uv.setXY(
        i,
        (band
          ? uv.getX(i) * Math.round((2 * pi * R) / 5.5)
          : (Math.abs(normal.getX(i)) > 0.7 ? v.z : v.x) / 5.5) + dx,
        (Math.abs(normal.getY(i)) > 0.7 ? v.z : v.y) / 5.5 + dy,
      )
    }
  })
  batch(block, true)
  for (const m of block.children) {
    m.castShadow = !m.material.userData.tile
    if (m.material.map === tex.brick) {
      const { position, normal } = m.geometry.attributes,
        tint = new Float32Array(position.count * 3)
      for (let i = 0; i < position.count; i++) {
        const y = position.getY(i),
          x = position.getX(i),
          z = position.getZ(i)
        const occlusion =
          (0.46 + 0.51 * Math.min(1, Math.max(y * 0.32, 0))) *
          (0.92 + 0.09 * Math.sin(x + z * 0.7) * Math.sin(0.54 * y))
        const grade = occlusion * (normal.getY(i) < -0.2 ? 0.43 : 1)
        tint.set([grade, grade, grade], i * 3)
      }
      m.geometry.setAttribute('color', new T.BufferAttribute(tint, 3))
      m.material.vertexColors = true
    }
  }
  return block
}
function shadowMap() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 96
  const context = cv.getContext('2d')
  const grad = context.createRadialGradient(48, 48, 3, 48, 48, 47)
  grad.addColorStop(0, 'rgba(12,9,7,.84)')
  grad.addColorStop(0.44, 'rgba(12,9,7,.5)')
  grad.addColorStop(1, 'rgba(12,9,7,0)')
  context.fillStyle = grad
  context.fillRect(0, 0, 96, 96)
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false })
}
export class Arena {
  constructor(element) {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', {
      antialias: !matchMedia('(pointer:coarse)').matches,
      powerPreference: 'high-performance',
    })
    if (!context) throw new Error('WebGL 2 required')
    const debug = context.getExtension('WEBGL_debug_renderer_info')
    this.soft =
      debug && /swiftshader|llvmpipe|software/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL))
    this.renderer = new T.WebGLRenderer({ canvas, context })
    element.replaceChildren(this.renderer.domElement)
    const r = this.renderer
    r.toneMapping = T.ACESFilmicToneMapping
    r.toneMappingExposure = 1.04
    r.shadowMap.type = T.PCFSoftShadowMap
    const s = (this.scene = new T.Scene())
    s.background = new T.Color(0xd5d5d1)
    s.fog = new T.FogExp2(0xb9aba0, 0.0165)
    this.camera = new T.PerspectiveCamera(69, 1, 0.033, 215)
    this.camera.rotation.order = 'YXZ'
    s.add(this.camera)
    const light = (this.sun = new T.DirectionalLight(0xffdeb4, 4.25))
    light.castShadow = true
    light.shadow.mapSize.set(2048, 2048)
    Object.assign(light.shadow.camera, {
      left: -56,
      right: 56,
      bottom: -43,
      top: 49,
      near: 0.5,
      far: 188,
    })
    light.shadow.normalBias = 0.027
    light.shadow.bias = -0.00012
    s.add(light, light.target, new T.HemisphereLight(0xdbebff, 0xb19886, this.soft ? 1.5 : 0.72))
    const fill = (this.fill = new T.DirectionalLight(0xd5e5ff, this.soft ? 1.43 : 0.76))
    fill.position.set(6, 4, 10)
    s.add(fill)
    this.climate = group(s)
    this.fx = effects(s, this.climate)
    this.static = group(s)
    this.local = group(s)
    this.staticCache = {}
    this.dynamicCache = {}
    this.handCache = {}
    this.shadow = shadowMap()
    this.targets = []
    this.ready = this.load()
  }
  async load() {
    const tex = {}
    const loader = new T.TextureLoader()
    const maps = {
      brick: 'brick',
      bn: 'brick-n',
      stone: 'stone',
      floorN: 'stone-n',
      rough: 'stone-r',
      steel: 'steel',
      sn: 'steel-n',
      iron: 'iron',
      calfskin: 'calfskin',
      oak: 'oak',
      mail: 'mail',
      highlands: 'highlands',
      portal: 'portal',
      rose: 'rose',
      niche: 'niche',
      lancets: 'lancets',
    }
    await Promise.all([
      !this.soft &&
        new HDRLoader().loadAsync(asset + 'alps.hdr').then((bg) => {
          bg.mapping = T.EquirectangularReflectionMapping
          this.bg = bg
          if (!this.soft) this.scene.environment = bg
          this.scene.environmentIntensity = 0.69
          this.scene.backgroundIntensity = 0.71
        }),
      ...Object.entries(maps).map(async ([key, id]) => {
        const t = (tex[key] = await loader.loadAsync(asset + id + '.webp'))
        t.wrapS = t.wrapT = T.RepeatWrapping
        if (!['sn', 'bn', 'floorN', 'rough'].includes(key)) t.colorSpace = T.SRGBColorSpace
        t.anisotropy = this.soft ? 1 : 4
      }),
    ])
    tex.lite = this.soft
    this.tex = tex
    this.pal = { w: palette(true, tex), b: palette(false, tex) }
    if (this.soft) {
      // Skip environment convolution on machines with no GPU. Retain
      // specular response and worn surfaces using the local lights.
      for (const team of Object.values(this.pal)) {
        for (const [key, mat] of Object.entries(team)) {
          const metal = mat.metalness > 0.5
          const replacement = new T.MeshPhongMaterial({
            map: mat.map,
            color: mat.color,
            specular: metal ? 0x9e9384 : 0x22211f,
            shininess: metal ? 45 : 12,
          })
          replacement.color.multiplyScalar(metal ? 0.65 : 1)
          replacement.userData.lite = true
          team[key] = replacement
        }
      }
    }
    const border = (this.border = group())
    const amber = new T.MeshBasicMaterial({ color: 0xffbd4d, toneMapped: false })
    for (let i of [-1, 1]) {
      box(border, amber, 3.986 * i, 0.011, 0, 0.037, 0.02, 8)
      box(border, amber, 0, 0.011, 3.986 * i, 8, 0.02, 0.037)
    }
    this.ring = new T.Mesh(new T.RingGeometry(0.72, 0.775, 36), amber)
    this.ring.rotation.x = -pi / 2
    this.magic = group()
    tube(
      this.magic,
      new T.MeshBasicMaterial({ color: 0x88fcff }),
      0,
      0,
      0,
      0,
      0.137,
      0.87,
      6,
    ).rotation.x = Math.PI / 2
    this.star = group()
    const violet = new T.MeshBasicMaterial({ color: 0xda77ff, toneMapped: false })
    this.star.add(new T.Mesh(new T.IcosahedronGeometry(0.144, 1), violet))
    for (const side of [-1, 1]) {
      const arc = new T.Mesh(
        new T.TorusGeometry(0.19, 0.013, 5, 18),
        new T.MeshBasicMaterial({ color: 0xffeaff }),
      )
      arc.rotation.y = side * 0.66
      this.star.add(arc)
    }
    this.bolt = group()
    const projectile = new T.MeshBasicMaterial({ color: 0xffea9e })
    box(this.bolt, projectile, 0, 0, 0, 0.037, 0.034, 0.64)
    const warning = new T.MeshBasicMaterial({ color: 0xff5a24, transparent: true, opacity: 0.72 })
    this.warning = box(group(), warning, 0, 0, 0, 0.095, 0.02, 12)
    this.shade = new T.Mesh(new T.PlaneGeometry(1.93, 1.65), this.shadow)
    this.shade.rotation.x = -pi / 2
    this.sparks = []
    for (let i = 0; i < 14; i++) {
      const s = box(this.scene, amber, 0, 0, 0, 0.009, 0.009, 0.056)
      s.visible = false
      this.sparks.push(s)
    }
    this.flare = new T.PointLight(0xff9044, 0, 5)
    this.scene.add(this.flare)
  }
  setField(game) {
    const realm = game.realm || 'court',
      key = realm + '-' + game.layout
    if (this.fieldKey === key) return
    if (this.yard) {
      this.air?.dispose()
      this.air = null
      if (this.mirror) {
        this.mirror.removeFromParent()
        this.mirror.dispose()
        this.mirror.geometry.dispose()
        this.mirror = null
      }
      this.yard.removeFromParent()
      for (const m of this.yard.children) {
        m.geometry.dispose()
        if (m.material.userData.tile || m.material.userData.glow) m.material.map.dispose()
        m.material.dispose()
      }
      if (this.sky) {
        this.sky.removeFromParent()
        this.sky.material.dispose()
        this.sky.geometry.dispose()
        this.sky = null
      }
    }
    this.fieldKey = key
    this.realm = realm
    const ice = realm === 'ice',
      fire = realm === 'fire'
    this.scene.fog.color.setHex(ice ? 0x6d9ebd : fire ? 0xad4130 : 0xb9aba0)
    this.scene.fog.density = ice ? 0.015 : fire ? 0.016 : 0.0118
    this.sun.color.setHex(ice ? 0xabcaff : fire ? 0xffa35a : 0xffdeb4)
    this.fill.color.setHex(ice ? 0x92fff6 : fire ? 0xffb895 : 0xd5e5ff)
    this.scene.environmentIntensity = ice ? 0.57 : fire ? 0.49 : 0.69
    this.scene.background = this.bg || new T.Color(0xabc6df)
    if (ice || fire) {
      this.sky = sky(ice, this.tex)
      this.scene.add(this.sky)
    }
    this.yard = buildYard(this.scene, this.tex, game)
    if (this.yard.sites) this.air = atmosphere(this.scene, this.tex, this.yard.sites)
    if (!this.soft && this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.mirror = wetPaving(game.board, this.tex, matchMedia('(pointer:coarse)').matches)
      this.scene.add(this.mirror)
    }
    const fallback = new Map()
    if (this.soft)
      for (const part of this.yard.children) {
        const m = part.material
        if (!m.isMeshStandardMaterial) continue
        if (fallback.has(m)) {
          part.material = fallback.get(m)
          continue
        }
        part.material = m.userData.tile
          ? new T.MeshPhongMaterial({
              map: m.map,
              color: m.color,
              specular: 0xb0a297,
              shininess: 36,
              normalMap: this.tex.floorN,
              normalScale: new T.Vector2(0.36, 0.36),
            })
          : new T.MeshLambertMaterial({
              map: m.map,
              color: m.color,
              emissive: m.emissive,
              emissiveMap: m.emissiveMap,
              vertexColors: m.vertexColors,
              side: m.side,
            })
        fallback.set(m, part.material)
        part.material.userData = m.userData
        m.dispose()
      }
  }
  resize(settings) {
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = settings.fov
    this.camera.updateProjectionMatrix()
    const r = this.renderer
    const mobile = matchMedia('(pointer:coarse)').matches
    const cap = (
      this.soft
        ? [54000, 112000, 280000]
        : mobile
          ? [365000, 710000, 1220000]
          : [720000, 1520000, 2660000]
    )[settings.quality]
    const ratio = Math.min(devicePixelRatio, Math.sqrt(cap / (innerWidth * innerHeight)), 1.7)
    if (!this.scale || this.quality !== settings.quality) this.scale = 1
    this.quality = settings.quality
    const pixelRatio = ratio * this.scale
    if (
      r.getPixelRatio() !== pixelRatio ||
      r.domElement.style.width !== innerWidth + 'px' ||
      r.domElement.style.height !== innerHeight + 'px'
    ) {
      r.setPixelRatio(pixelRatio)
      r.setSize(innerWidth, innerHeight)
    }
    r.shadowMap.enabled = settings.quality > (mobile ? 1 : 0) && !this.soft
  }
  mount(game, index, duel, settings, options = []) {
    this.resize(settings)
    this.setField(game)
    this.field = !duel && game.field
    this.camera.far = this.field ? 1200 : 215
    this.camera.near = this.field ? 1 : 0.033
    this.camera.updateProjectionMatrix()
    this.air?.show(!this.field)
    if (this.sky) this.sky.visible = !this.field
    this.climate.visible = !this.field
    for (const m of this.yard.children) {
      const { plinth, tile, rift } = m.material.userData
      m.visible = this.field ? !!(plinth || tile || rift) : !plinth
    }
    this.renderer.toneMappingExposure = this.field ? 1.42 : 1.04
    this.fill.intensity = this.field ? 2.2 : this.soft ? 1.43 : 0.76
    this.size = game.layout === 'rush' ? 24 : 32
    this.reverse = game.player === 'b'
    this.scene.fog.density = this.field
      ? 0.002
      : this.realm === 'ice'
        ? 0.015
        : this.realm === 'fire'
          ? 0.016
          : 0.0118
    const [x, z] = loc(index)
    this.base = { x, z }
    this.climate.position.set(x, 0, z)
    this.samples = 0
    this.elapsed = 0
    this.prevTime = 0
    this.sun.position.set(-85, this.field ? 76 : 34, -25)
    this.sun.target.position.set(0, 0, 0)
    const s = this.static
    s.clear()
    this.local.clear()
    this.local.position.set(x, 0, z)
    this.local.add(this.border)
    this.border.visible = !this.field || game.turn === game.player
    this.hands?.root.removeFromParent()
    this.targets = []
    this.watchers = []
    game.board.forEach((piece, i) => {
      if (!piece || (!this.field && index === i) || (duel && i === game.pending.from)) return
      const [px, pz] = loc(i)
      if (!this.staticCache[piece]) {
        const obj = sentry(piece, this.pal[side(piece)])
        this.staticCache[piece] = obj
        obj.children.forEach((m) => {
          m.castShadow = false
        })
      }
      const model = this.staticCache[piece].clone()
      model.position.set(px, 0, pz)
      model.scale.multiplyScalar(this.field ? 2.58 : 1.19)
      model.rotation.y = side(piece) === 'w' ? pi : 0
      s.add(model)
      const spot = this.shade.clone()
      spot.position.set(px, 0.016, pz)
      if (this.field) spot.scale.setScalar(2.5)
      s.add(spot)
      this.watchers.push({ model, spot, index: i, home: model.rotation.y })
      if (this.field && game.log.at(-1)?.to === i) {
        const latest = this.ring.clone()
        latest.position.set(px, 0.022, pz)
        latest.scale.setScalar(3.7)
        s.add(latest)
      }
      if (!duel && !this.field && side(piece) === game.player)
        this.targets.push({ i, x: px, z: pz, friend: true, piece })
    })
    if (!duel) this.destinations(game, options)
    const p = duel ? duel.me.p : game.board[index]
    this.hands = this.handCache[p] ??= hands(p.toLowerCase(), this.pal[side(p)])
    if (!this.field) this.camera.add(this.hands.root)
    this.hands.root.rotation.y = pi
    this.vfx = []
    if (duel) {
      const q = duel.foe.p
      this.enemy = this.dynamicCache[q] ??= actor(q, this.pal[side(q)])
      this.foeShade = this.shade.clone()
      this.local.add(this.enemy.root, this.foeShade)
      for (let j = 0; j < 4; j++) {
        const bolt = this.bolt.clone(),
          magic = this.magic.clone(),
          star = this.star.clone(),
          line = this.warning.clone()
        this.local.add(bolt, line, magic, star)
        this.vfx.push({ bolt, line, magic, star })
      }
    }
    this.low = 0
    this.flare.intensity = 0
    this.sparkTime = -1
  }
  destinations(game, options) {
    this.rings = []
    for (const i of options) {
      const [px, pz] = loc(i)
      const ring = this.ring.clone()
      ring.position.set(px, 0.026, pz)
      if (this.field) ring.scale.setScalar(game.board[i] ? 3.8 : 2.8)
      this.static.add(ring)
      this.rings.push(ring)
      this.targets.push({ i, x: px, z: pz, piece: game.board[i] })
    }
  }
  select(game, index, options) {
    const [x, z] = loc(index)
    this.local.position.set(x, 0, z)
    for (const ring of this.rings) ring.removeFromParent()
    this.targets = []
    this.destinations(game, options)
    this.renderer.render(this.scene, this.camera)
  }
  // Fit the near corners and the far rank in perspective, leaving the
  // bottom strip for controls. The ray used for a drop uses this same camera.
  fieldCamera() {
    const cam = this.camera
    const pitch = cam.aspect < 1 ? 1.13 : 0.94
    const tangent = Math.tan(0.33)
    const inset = innerHeight < 510 ? 0.265 : 0.196
    const distance =
      this.size *
      (Math.cos(pitch) +
        Math.max(1.045 / (tangent * cam.aspect), Math.sin(pitch) / (tangent * (1 - inset))))
    cam.fov = (0.66 * 180) / pi
    cam.position.set(0, distance * Math.sin(pitch), (this.reverse ? -1 : 1) * distance * Math.cos(pitch))
    cam.rotation.set(-pitch, this.reverse ? pi : 0, 0, 'YXZ')
    cam.updateProjectionMatrix()
    const far = (this.size * Math.sin(pitch)) / ((distance + this.size * Math.cos(pitch)) * tangent)
    const near = (this.size * Math.sin(pitch)) / ((distance - this.size * Math.cos(pitch)) * tangent)
    cam.projectionMatrix.elements[9] = -(near - far) / 2 - (cam.aspect < 0.95 ? 0.015 : 0.062)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    cam.updateMatrixWorld()
  }
  pick(x, y) {
    // Prefer a fighter's silhouette to the paving visible behind its head.
    const pos = new T.Vector3()
    for (const { model, index } of this.watchers) {
      pos.copy(model.position).project(this.camera)
      const dx = Math.abs(((pos.x + 1) * innerWidth) / 2 - x)
      const base = ((1 - pos.y) * innerHeight) / 2
      pos.copy(model.position).addScaledVector(T.Object3D.DEFAULT_UP, 4.8).project(this.camera)
      const top = ((1 - pos.y) * innerHeight) / 2
      if (dx < Math.max(8, (base - top) * 0.44) && y >= top && y <= base) return index
    }
    pos.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).unproject(this.camera)
    const dir = pos.sub(this.camera.position)
    const ground = this.camera.position.clone().addScaledVector(dir, -this.camera.position.y / dir.y)
    if (Math.max(Math.abs(ground.x), Math.abs(ground.z)) >= this.size) return -1
    return Math.floor(ground.x / 8 + 4) + 8 * Math.floor(ground.z / 8 + 4)
  }
  move({ from, to }, t, view) {
    const [x, z] = loc(from),
      [endX, endZ] = loc(to)
    const moving = this.watchers.find((w) => w.index === from)
    if (moving) {
      moving.model.position.set(x + (endX - x) * t, Math.sin(t * pi) * 0.56, z + (endZ - z) * t)
      moving.spot.position.set(moving.model.position.x, 0.016, moving.model.position.z)
    } else {
      view.x = (endX - x) * t
      view.z = (endZ - z) * t
    }
  }
  draw(duel, view, time, settings, fall = 0) {
    // Keep the full silhouettes framed at the approach, then widen the
    // view for grappling range. Respect the reduced camera motion option.
    const framing = duel && this.camera.aspect > 1.12
    const closeness = framing && settings.motion ? Math.min(1, Math.max(0, (duel.dist - 1.6) / 1.55)) : 0
    const goal = Math.max(50, settings.fov - 10 * closeness)
    const shift = this.field ? 0 : (goal - this.camera.fov) * (time === 0 ? 1 : 0.12)
    if (Math.abs(shift) > 0.005) {
      this.camera.fov += shift
      this.camera.updateProjectionMatrix()
    }
    const f = duel ? duel.me : view
    const cam = this.camera
    const bob = settings.motion && f.walking ? 0.026 * Math.sin(f.step * 2) : 0
    this.low += ((f.low ? 0.55 : 0) - this.low) * 0.29
    cam.position.set(
      this.base.x + f.x,
      1.515 - this.low + bob - (duel && !duel.won ? fall : 0),
      this.base.z + f.z,
    )
    cam.rotation.set(
      f.pitch - (duel && settings.assist ? 0.067 : 0),
      f.dir + pi,
      duel && !duel.won ? fall * 0.74 : 0,
      'YXZ',
    )
    if (duel && settings.motion && !duel.done) {
      // Weight the impact without shifting the player's actual aim.
      const impulse = T.MathUtils.clamp(1 - (time - this.sparkTime) / 0.17, 0, 1)
      cam.rotation.z += impulse * impulse * (f.flash ? -0.042 : 0.016)
      cam.position.y -= impulse * (f.flash ? 0.049 : 0.014)
    }
    if (this.field) this.fieldCamera()
    else this.hands.pose(f, time, cam.aspect, this.camera.fov)
    this.flare.intensity *= 0.74
    for (const spark of this.sparks) {
      const age = time - this.sparkTime
      spark.visible = !!duel && age >= 0 && age < 0.265
      if (spark.visible) {
        spark.position.copy(this.flare.position).addScaledVector(spark.userData.speed, age)
        spark.position.y -= 5 * age * age
        spark.scale.setScalar(1 - age * 3.76)
      }
    }
    if (duel) {
      const b = duel.foe
      this.enemy.root.position.set(b.x, 0, b.z)
      this.foeShade.position.set(b.x, 0.016, b.z)
      this.enemy.root.rotation.y = b.dir
      this.enemy.pose(b, time, duel.won ? fall : 0)
      this.vfx.forEach(({ bolt, line, magic, star }, i) => {
        const o = duel.bolts[i]
        line.visible = !!o && o.delay > 0
        magic.visible = !!o?.frost
        star.visible = !!o?.astral
        bolt.visible = !!o && !line.visible && !o.frost && !o.astral
        if (!o) return
        bolt.position.set(o.x, o.y, o.z)
        star.position.copy(bolt.position)
        star.rotation.set(time * 3, o.dir, time * 2)
        magic.position.copy(bolt.position)
        magic.rotation.y = o.dir
        line.position.set(0, 0.022, 0)
        bolt.rotation.y = line.rotation.y = o.dir
      })
    }
    // Nearby sentries follow the fight with their gaze and shift their
    // weight. Clone transforms only, all the armor buffers are shared.
    for (const { model, index, home } of this.watchers) {
      const a = settings.motion ? Math.sin(time * 1.45 + index * 3.62) : 0
      model.rotation.y = duel
        ? Math.atan2(this.base.x - model.position.x, this.base.z - model.position.z) + a * 0.046
        : home + a * 0.078
      model.rotation.z = 0.011 * a
    }
    this.fx(duel, time, this.realm, settings.motion)
    if (!this.field) this.air?.update(time, cam, settings.motion)
    if (this.mirror)
      this.mirror.visible =
        !this.field &&
        settings.quality > 0 &&
        this.scale > 0.68 &&
        (!matchMedia('(pointer:coarse)').matches || settings.quality === 2)
    this.renderer.render(this.scene, cam)
    // Ignore paused or hidden tabs, sample sustained frame time, avoid resizing every frame.
    const dt = time - this.prevTime
    this.prevTime = time
    if (dt > 0 && dt < 0.45 && !this.soft) {
      this.elapsed += dt
      if (++this.samples >= 48) {
        const before = this.scale,
          ms = (this.elapsed * 1000) / this.samples
        if (ms > 26) this.scale = Math.max(0.58, this.scale - 0.14)
        else if (ms < 17.7) this.scale = Math.min(1, this.scale + 0.04)
        if (before !== this.scale) this.resize(settings)
        this.samples = 0
        this.elapsed = 0
      }
    }
  }
  flash(d) {
    const a = d.me,
      b = d.foe
    this.flare.position.set(this.base.x + (a.x + b.x) / 2, 1.33, this.base.z + (a.z + b.z) / 2)
    this.flare.intensity = 4.5
    this.sparkTime = performance.now() / 1000
    for (const spark of this.sparks) {
      const v = new T.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.27,
        Math.random() - 0.5,
      ).multiplyScalar(3.7)
      spark.userData.speed = v
      spark.rotation.set(Math.random() * pi, Math.random() * pi, 0)
    }
  }
  badges() {
    const pos = new T.Vector3()
    return this.watchers.map(({ model, index }) => {
      pos.copy(model.position)
      pos.z += (this.reverse ? -1 : 1) * 1.82
      pos.project(this.camera)
      return { index, x: (1 + pos.x) * 50, y: (1 - pos.y) * 50 }
    })
  }
  labels() {
    const v = new T.Vector3()
    return this.targets
      .map((t) => {
        v.set(t.x, this.field ? 0.08 : t.piece ? 2.57 : 0.33, t.z).project(this.camera)
        return { ...t, left: (1 + v.x) * 50, top: (1 - v.y) * 50, depth: v.z }
      })
      .filter(
        (t) =>
          t.depth < 1 &&
          t.depth > 0 &&
          t.left > 2 &&
          t.left < 98 &&
          t.top > (this.field ? 2 : 10) &&
          t.top < 88,
      )
  }
}
