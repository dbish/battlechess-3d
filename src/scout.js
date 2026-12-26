import * as T from 'three'
import { file, rank, side, targets } from './rules.js'

export const loc = (i) => [(file(i) - 3.5) * 8, (rank(i) - 3.5) * 8]

export function destinations(game, index) {
  if (game.turn !== game.player) return []
  return targets(game.board, index).map((i) => {
    const [x, z] = loc(i)
    return { i, x, z, piece: game.board[i] }
  })
}

// Pick the actual ground or a fighter's silhouette with the first-person camera.
// Coordinates are normalized device coordinates. The reticle is (0, 0).
export function sight(camera, board, index, options, x = 0, y = 0) {
  const origin = camera.position
  const ray = new T.Vector3(x, y, 0.5).unproject(camera).sub(origin).normalize()
  let nearest = Infinity,
    hit = -1
  for (let i = 0; i < board.length; i++) {
    if (!board[i] || i === index) continue
    const [px, pz] = loc(i)
    const dx = px - origin.x,
      dz = pz - origin.z
    const t = (dx * ray.x + dz * ray.z) / (ray.x ** 2 + ray.z ** 2)
    const height = origin.y + t * ray.y
    if (t <= 0 || t >= nearest || height < 0 || height > 2.6) continue
    if (Math.hypot(dx - t * ray.x, dz - t * ray.z) < 0.68) {
      hit = i
      nearest = t
    }
  }
  if (hit >= 0 && (side(board[hit]) === side(board[index]) || options.some((o) => o.i === hit)))
    return hit
  if (ray.y >= 0) return -1
  const t = (0.04 - origin.y) / ray.y
  const px = origin.x + t * ray.x,
    pz = origin.z + t * ray.z
  return options.find((o) => Math.abs(o.x - px) < 4 && Math.abs(o.z - pz) < 4)?.i ?? -1
}

// Keep a distant landing selected as the ground slides under the reticle.
// A new look or releasing movement lets the player choose another distance.
export function walk(view, options, aim, forward, right, dt) {
  view.walking = Math.min(1, Math.hypot(forward, right))
  if (!view.walking) {
    view.headingTo = null
    return
  }
  view.step += view.walking * dt * 10
  const ang = view.dir - Math.atan2(right, forward)
  const dx = Math.sin(ang),
    dz = Math.cos(ang)
  const [x, z] = loc(view.index)
  let best = Math.cos(Math.PI / 8),
    distance = Infinity,
    target = null
  for (const o of options) {
    const ox = o.x - x,
      oz = o.z - z
    const d = Math.hypot(ox, oz)
    const alignment = (dx * ox + dz * oz) / d
    if (alignment < Math.cos(Math.PI / 8)) continue
    if (o.i === (view.headingTo?.i ?? aim)) {
      target = o
      break
    }
    if (alignment > best + 1e-6 || (Math.abs(alignment - best) <= 1e-6 && d < distance)) {
      best = alignment
      distance = d
      target = o
    }
  }
  view.headingTo = target
  const step = view.walking * dt * 4
  const nextX = view.x + dx * step,
    nextZ = view.z + dz * step
  const edge = target ? 4 : 3.7
  view.x = T.MathUtils.clamp(nextX, -edge, edge)
  view.z = T.MathUtils.clamp(nextZ, -edge, edge)
  if (target && ((nextX * dx > 0 && Math.abs(nextX) >= 4) || (nextZ * dz > 0 && Math.abs(nextZ) >= 4))) {
    return target.i
  }
}

export function move({ from, to, startX, startZ }, t, view, watchers) {
  const [x, z] = loc(from),
    [endX, endZ] = loc(to)
  const moving = watchers.find((w) => w.index === from)
  if (moving) {
    moving.model.position.set(x + (endX - x) * t, Math.sin(t * Math.PI) * 0.56, z + (endZ - z) * t)
    moving.spot?.position.set(moving.model.position.x, 0.016, moving.model.position.z)
  } else {
    view.x = T.MathUtils.lerp(startX, endX - x, t)
    view.z = T.MathUtils.lerp(startZ, endZ - z, t)
  }
}
