let ac,
  out,
  wind,
  clang,
  cheer,
  lastCheer = -10
export function levels({ volume, muted }) {
  if (out) out.gain.value = muted ? 0 : volume / 100
}
export function enable(settings) {
  if (!window.AudioContext) return
  if (!ac) {
    ac = new AudioContext()
    out = ac.createGain()
    out.connect(ac.destination)
    levels(settings)
    const load = (name) =>
      fetch('/assets/' + name + '.mp3')
        .then((r) => r.arrayBuffer())
        .then((b) => ac.decodeAudioData(b))
    load('court')
      .then((b) => {
        wind = ac.createBufferSource()
        wind.buffer = b
        wind.loop = true
        wind.connect(out)
        wind.start()
      })
      .catch(() => {})
    load('cheer')
      .then((b) => (cheer = b))
      .catch(() => {})
    load('clash')
      .then((b) => (clang = b))
      .catch(() => {})
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {})
}
export function sound(kind, fatal = false) {
  if (!ac) return
  const when = ac.currentTime
  if (
    cheer &&
    !fatal &&
    (kind === 'finish' || (['hit', 'parry'].includes(kind) && when - lastCheer > 2.6))
  ) {
    const crowd = ac.createBufferSource(),
      level = ac.createGain()
    crowd.buffer = cheer
    crowd.playbackRate.value = 0.91 + Math.random() * 0.2
    level.gain.value = kind === 'finish' ? 0.83 : kind === 'parry' ? 0.55 : 0.37
    crowd.connect(level).connect(out)
    crowd.start(when + 0.14)
    lastCheer = when
  }
  if (kind === 'finish') return
  const metallic = ['hit', 'block', 'break', 'parry', 'stun'].includes(kind)
  if (metallic && clang) {
    const s = ac.createBufferSource(),
      gain = ac.createGain()
    s.buffer = clang
    s.playbackRate.value = (kind === 'hit' ? 0.61 : 0.9) + Math.random() * 0.24
    gain.gain.value = kind === 'hit' ? 0.54 : 0.8
    s.connect(gain).connect(out)
    s.start()
  }
  const noise = ['swing', 'hit', 'move', 'bow', 'miss', 'step'].includes(kind)
  const magic = {
    rally: [370, 1450],
    cast: [120, 1110],
    blink: [890, 95],
    freeze: [2450, 640],
    rune: [310, 1820],
  }[kind]
  const length = magic
    ? 0.42
    : kind === 'swing'
      ? 0.21
      : kind === 'signal'
        ? 0.55
        : kind === 'move'
          ? 0.125
          : 0.08
  const gain = ac.createGain(),
    filter = ac.createBiquadFilter()
  gain.connect(out)
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(
    kind === 'ui' ? 0.065 : kind === 'step' ? 0.26 : noise ? 0.57 : 0.16,
    when + length * 0.15,
  )
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length)
  let src
  if (noise) {
    src = ac.createBufferSource()
    src.buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * length), ac.sampleRate)
    const data = src.buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(
      kind === 'bow' ? 3200 : kind === 'move' ? 630 : kind === 'step' ? 420 : 1350,
      when,
    )
    filter.frequency.exponentialRampToValueAtTime(120, when + length)
    src.connect(filter).connect(gain)
  } else {
    src = ac.createOscillator()
    src.type = magic || kind === 'signal' ? 'sine' : 'triangle'
    src.frequency.setValueAtTime(
      magic ? magic[0] : kind === 'ui' ? 415 : kind === 'signal' ? 720 : 175,
      when,
    )
    src.frequency.exponentialRampToValueAtTime(
      magic ? magic[1] : kind === 'signal' ? 1320 : 54,
      when + length,
    )
    src.connect(gain)
  }
  src.start()
  src.stop(when + length)
}
