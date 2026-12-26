import * as T from 'three'
import { Projector } from 'three/addons/renderers/Projector.js'
import { sentry } from './armor.js'
import { loc } from './scout.js'
import { side, rank, file } from './rules.js'

// A texture-free, CPU-rendered arena when WebGL or the asset host is down.
// Use the same world coordinates, combat simulation, camera and HUD.
export class BasicArena {
  constructor(element) {
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.camera = new T.PerspectiveCamera(69, 1, 0.05, 110)
    this.scene = new T.Scene()
    this.models = {}
    this.projector = new Projector()
    element.replaceChildren(this.canvas)
  }
  resize(settings) {
    this.lastFrame = null
    this.canvas.width = innerWidth
    this.canvas.height = innerHeight
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = settings.fov
    this.camera.updateProjectionMatrix()
  }
  mount(game, index, duel, settings) {
    this.resize(settings)
    this.game = game
    this.scene.clear()
    this.watchers = []
    if (duel) {
      this.model = this.fighter(duel.foe.p)
      this.scene.add(this.model)
    } else {
      game.board.forEach((p, i) => {
        if (!p || i === index) return
        const [x, z] = loc(i)
        const model = this.fighter(p)
        model.position.set(x, 0, z)
        model.rotation.y = side(p) === 'w' ? Math.PI : 0
        model.scale.multiplyScalar(1.19)
        this.watchers.push({ model, index: i })
        this.scene.add(model)
      })
    }
  }
  fighter(p) {
    if (this.models[p]) return this.models[p].clone()
    const light = side(p) === 'w'
    const colors = {
      steel: light ? 0xe7dfc8 : 0x696d7c,
      edge: 0xffffff,
      trim: 0xe8b965,
      dark: 0x191a22,
      hide: 0x52372a,
      cloth: light ? 0x577088 : 0x963938,
    }
    this.models[p] = sentry(
      p,
      Object.fromEntries(
        Object.entries(colors).map(([key, color]) => [key, new T.MeshBasicMaterial({ color })]),
      ),
    )
    return this.models[p].clone()
  }
  flash() {}
  draw(duel, view, time, settings, fall = 0) {
    const { me, foe, realm } = duel || { me: view, realm: this.game.realm }
    const [x, z] = duel ? [0, 0] : loc(view.index)
    const { camera, ctx, model } = this
    const w = innerWidth,
      h = innerHeight
    if (!duel) {
      // The CPU fallback has no idle animation. Keep the last painted frame
      // while the player is planning, but still animate either army's travel.
      const state = [me.x, me.z, me.dir, me.pitch, me.focus]
      if (
        this.game.turn === this.game.player &&
        state.every((value, i) => value === this.lastFrame?.[i])
      )
        return
      this.lastFrame = state
    }
    camera.position.set(x + me.x, 1.515 - (me.low ? 0.55 : 0) - (duel?.won ? 0 : fall), z + me.z)
    camera.rotation.set(me.pitch - (duel && settings.assist ? 0.067 : 0), me.dir + Math.PI, 0, 'YXZ')
    camera.updateMatrixWorld()
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, realm === 'fire' ? '#963c23' : '#385373')
    sky.addColorStop(0.46, '#c5b9a3')
    sky.addColorStop(1, '#24232a')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    const point = new T.Vector3()
    function ring(x, y, z, r, color) {
      ctx.beginPath()
      let pen = false
      for (let i = 0; i <= 64; i++) {
        const a = (i * Math.PI) / 32
        point.set(x + r * Math.cos(a), y, z + r * Math.sin(a)).project(camera)
        if (Math.abs(point.z) >= 1) {
          pen = false
          continue
        }
        ctx[pen ? 'lineTo' : 'moveTo'](((point.x + 1) * w) / 2, ((1 - point.y) * h) / 2)
        pen = true
      }
      ctx.strokeStyle = color
      ctx.lineWidth = 3
      ctx.stroke()
    }
    if (!duel) {
      // Clip each floor polygon to the near plane before projecting it.
      const projection = new T.Matrix4().multiplyMatrices(
        camera.projectionMatrix,
        camera.matrixWorldInverse,
      )
      this.game.board.forEach((piece, i) => {
        if (piece === null) return
        const [x, z] = loc(i)
        const corners = [
          [-4, -4],
          [4, -4],
          [4, 4],
          [-4, 4],
        ].map(([dx, dz]) => new T.Vector4(x + dx, 0, z + dz, 1).applyMatrix4(projection))
        ctx.beginPath()
        function vertex(p) {
          ctx.lineTo(((1 + p.x / p.w) * w) / 2, ((1 - p.y / p.w) * h) / 2)
        }
        corners.forEach((a, j) => {
          const b = corners[(j + 1) % 4]
          if (a.w > 0.05) vertex(a)
          if (a.w > 0.05 !== b.w > 0.05) vertex(a.clone().lerp(b, (0.05 - a.w) / (b.w - a.w)))
        })
        ctx.closePath()
        ctx.fillStyle = (file(i) + rank(i)) % 2 ? '#4b4650' : '#b4a58d'
        ctx.fill()
        if (i === view.index) {
          ctx.lineWidth = 3
          ctx.strokeStyle = '#ffcf64'
          ctx.stroke()
        }
      })
      for (const o of view.options) {
        const color = o.piece ? '#ff5135' : '#ffcd4b'
        ring(o.x, 0.04, o.z, 1.7, color)
        if (view.focus === o.i) ring(o.x, 0.04, o.z, 2.35, '#fff8ba')
      }
    } else {
      ring(0, 0, 0, realm === 'fire' ? duel.limit : 3.7, realm === 'fire' ? '#ff612e' : '#ede1c2')
      if (realm === 'ice' && !duel.rune.wait) ring(duel.rune.x, 0, duel.rune.z, 0.87, '#64eeff')
      ring(foe.x, 0, foe.z, 0.5, '#43372f')
      model.position.set(foe.x, 0, foe.z)
      model.rotation.set(duel.won ? -fall * 1.35 : 0, foe.dir, foe.attack ? -0.24 : 0, 'YXZ')
    }
    const tint = new T.Color()
    for (const face of this.projector.projectScene(this.scene, camera, true, true).elements) {
      ctx.fillStyle = tint
        .copy(face.material.color)
        .multiplyScalar(0.7 + face.normalModel.y * 0.45)
        .getStyle()
      ctx.beginPath()
      for (const v of [face.v1, face.v2, face.v3]) {
        const { x, y } = v.positionScreen
        ctx.lineTo(((1 + x) * w) / 2, ((1 - y) * h) / 2)
      }
      ctx.fill()
    }
    if (!duel) return
    for (const bolt of duel.bolts)
      ring(bolt.x, bolt.y, bolt.z, 0.15, bolt.frost ? '#83faff' : bolt.astral ? '#eb8fff' : '#ffbb67')
    if (me.t === 'q' && !me.guard) {
      const cast = me.attack?.kind === 'astral' ? me.attack.elapsed / me.attack.wind : 0
      const x = w * (0.24 + cast * 0.23),
        y = h * (0.78 - cast * 0.24)
      const r = Math.min(w, h) * (me.load ? 0.02 : 0.047)
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 2)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.4, '#ce7dff')
      glow.addColorStop(1, '#bb53ff00')
      ctx.fillStyle = glow
      ctx.fillRect(x - 2 * r, y - 2 * r, 4 * r, 4 * r)
    } else if (me.guard || me.attack) {
      const swing = me.attack ? me.attack.elapsed / me.attack.wind : 0
      ctx.beginPath()
      ctx.moveTo(w * 0.8, h)
      ctx.lineTo(w * (0.76 - 0.4 * swing), h * 0.34)
      ctx.lineWidth = 12
      ctx.strokeStyle = me.guard ? '#ffda8f' : '#e1e9ff'
      ctx.stroke()
    }
  }
}
