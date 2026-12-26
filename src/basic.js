import * as T from 'three'
import { Projector } from 'three/addons/renderers/Projector.js'
import { sentry } from './armor.js'
import { side } from './rules.js'

// A texture-free, CPU-rendered duel when WebGL or the asset host is down.
// Use the same world coordinates, combat simulation, camera and HUD.
export class BasicDuel {
  constructor(element) {
    this.canvas = document.createElement('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.camera = new T.PerspectiveCamera(69, 1, 0.05, 40)
    this.scene = new T.Scene()
    this.projector = new Projector()
    element.replaceChildren(this.canvas)
  }
  resize(settings) {
    this.canvas.width = innerWidth
    this.canvas.height = innerHeight
    this.camera.aspect = innerWidth / innerHeight
    this.camera.fov = settings.fov
    this.camera.updateProjectionMatrix()
  }
  mount(game, index, duel, settings) {
    this.resize(settings)
    const light = side(duel.foe.p) === 'w'
    const colors = {
      steel: light ? 0xe7dfc8 : 0x696d7c,
      edge: 0xffffff,
      trim: 0xe8b965,
      dark: 0x191a22,
      hide: 0x52372a,
      cloth: light ? 0x577088 : 0x963938,
    }
    this.model = sentry(
      duel.foe.p,
      Object.fromEntries(
        Object.entries(colors).map(([key, color]) => [key, new T.MeshBasicMaterial({ color })]),
      ),
    )
    this.scene.clear()
    this.scene.add(this.model)
  }
  flash() {}
  draw(duel, view, time, settings, fall = 0) {
    const { me, foe, realm } = duel
    const { camera, ctx, model } = this
    const w = innerWidth,
      h = innerHeight
    camera.position.set(me.x, 1.515 - (me.low ? 0.55 : 0) - (duel.won ? 0 : fall), me.z)
    camera.rotation.set(me.pitch - (settings.assist ? 0.067 : 0), me.dir + Math.PI, 0, 'YXZ')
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
    ring(0, 0, 0, realm === 'fire' ? duel.limit : 3.7, realm === 'fire' ? '#ff612e' : '#ede1c2')
    if (realm === 'ice' && !duel.rune.wait) ring(duel.rune.x, 0, duel.rune.z, 0.87, '#64eeff')
    ring(foe.x, 0, foe.z, 0.5, '#43372f')
    model.position.set(foe.x, 0, foe.z)
    model.rotation.set(duel.won ? -fall * 1.35 : 0, foe.dir, foe.attack ? -0.24 : 0, 'YXZ')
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
    for (const bolt of duel.bolts) ring(bolt.x, bolt.y, bolt.z, 0.15, bolt.frost ? '#83faff' : '#ffbb67')
    if (me.guard || me.attack) {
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
