import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const $ = (id) => document.getElementById(id),
  pi = Math.PI,
  sin = Math.sin,
  cos = Math.cos,
  clamp = T.MathUtils.clamp
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas: $('world'),
    antialias: true,
    powerPreference: 'high-performance',
  })
} catch (e) {
  $('start').textContent = 'WebGL 2 required'
  $('help').textContent = 'Enable hardware acceleration and reload.'
  throw e
}
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(60, 1, 0.06, 280)
scene.fog = new T.FogExp2(0xffac98, 0.0125)
const ambient = new T.HemisphereLight(0xffe1f4, 0xb59ade, 1.68)
scene.add(ambient)
const sunlight = new T.DirectionalLight(0xffd39a, 2.5)
sunlight.position.set(6, 7, -6)
scene.add(sunlight)
const rim = new T.DirectionalLight(0xffa6bb, 1.05)
rim.position.set(-5, 3, 6)
scene.add(rim)
let seed = 107
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const choose = (a) => a[Math.floor(rand() * a.length)]
function put(g, o, x = 0, y = 0, z = 0) {
  g.add(o)
  o.position.set(x, y, z)
  return o
}
const group = (g, ...p) => put(g, new T.Group(), ...p)
const mats = new Map(),
  geo = new Map()
function material(c) {
  if (c.isMaterial) return c
  if (!mats.has(c))
    mats.set(
      c,
      c[0] == '!'
        ? new T.MeshBasicMaterial({ color: c.slice(1) })
        : new T.MeshLambertMaterial({ color: c }),
    )
  return mats.get(c)
}
function form(g, b, c, x, y, z, w = 1, h = 1, d = 1) {
  const m = put(g, new T.Mesh(b, material(c)), x, y, z)
  m.scale.set(w, h, d)
  return m
}
const cube = new T.BoxGeometry(),
  sphere = new T.SphereGeometry(1, 12, 9),
  flat = new T.PlaneGeometry(),
  soft = new RoundedBoxGeometry(1, 1, 1, 2, 0.16)
const box = (g, c, ...p) => form(g, cube, c, ...p),
  egg = (g, c, ...p) => form(g, sphere, c, ...p),
  round = (g, c, ...p) => form(g, soft, c, ...p)
function tube(g, c, x, y, z, top, bottom, h, n = 10) {
  const key = top + ',' + bottom + ',' + h + ',' + n
  if (!geo.has(key)) geo.set(key, new T.CylinderGeometry(top, bottom, h, n))
  return form(g, geo.get(key), c, x, y, z)
}
function line(g, c, a, b, r) {
  const v = new T.Vector3(...b).sub(new T.Vector3(...a)),
    m = tube(g, c, ...a, r, r, 1, 6)
  m.scale.y = v.length()
  m.position.addScaledVector(v, 0.5)
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return m
}
const paint = (w, h, fn) => {
  let cvs = document.createElement('canvas')
  cvs.width = w
  cvs.height = h
  fn(cvs.getContext('2d'), w, h)
  let map = new T.CanvasTexture(cvs)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return map
}
function sticker(g, map, x, y, z, w, h, rot = 0) {
  const m = form(
    g,
    flat,
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    x,
    y,
    z,
    w,
    h,
  )
  m.rotation.y = rot
  return m
}
// Combine the non-moving, solid-colour geometry of each block into two draws.
function batch(root) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert(),
    sets = [[], []],
    remove = []
  root.traverse((m) => {
    if (
      !m.isMesh ||
      m.material.map ||
      m.material.transparent ||
      m.material.vertexColors
    )
      return
    const b = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    b.applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld))
    b.deleteAttribute('uv')
    const a = new Float32Array(b.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) m.material.color.toArray(a, i)
    b.setAttribute('color', new T.BufferAttribute(a, 3))
    sets[+!!m.material.isMeshBasicMaterial].push(b)
    remove.push(m)
  })
  remove.forEach((m) => m.removeFromParent())
  sets.forEach((s, i) => {
    if (s.length)
      root.add(
        new T.Mesh(
          mergeGeometries(s),
          new (i ? T.MeshBasicMaterial : T.MeshLambertMaterial)({
            vertexColors: true,
            side: T.DoubleSide,
          }),
        ),
      )
  })
  return root
}
const shadowMap = paint(128, 128, (c) => {
  let grd = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, '#140d2acc')
  grd.addColorStop(0.55, '#2217358a')
  grd.addColorStop(1, '#20143300')
  c.fillStyle = grd
  c.fillRect(0, 0, 128, 128)
})
function shade(g, x, z, w, d) {
  let o = sticker(g, shadowMap, x, 0.021, z, w, d)
  o.rotation.x = -pi / 2
  return o
}
const skyMap = paint(4096, 1536, (c, w, h) => {
  const grad = c.createLinearGradient(0, 0, 0, h)
  ;[
    '#271b65',
    '#563689',
    '#9251ad',
    '#f35297',
    '#ff8d6a',
    '#ffdb86',
    '#ffaf9c',
  ].forEach((v, i) =>
    grad.addColorStop([0, 0.2, 0.38, 0.57, 0.74, 0.94, 1][i], v),
  )
  c.fillStyle = grad
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 240; i++) {
    c.fillStyle = '#fff8e0aa'
    c.fillRect(rand() * w, rand() * h * 0.6, rand() * 3, 2)
  }
  for (let i = 0; i < 75; i++) {
    let x = rand() * w,
      y = h * (0.5 + rand() * 0.49)
    c.fillStyle = choose(['#ffb9a333', '#ffcdac50', '#9f38844d'])
    c.beginPath()
    c.ellipse(x, y, 40 + rand() * 390, 2 + rand() * 11, 0, 0, pi * 2)
    c.fill()
  }
  const x = w * 0.616,
    y = h * 0.752,
    r = 236
  let halo = c.createRadialGradient(x, y, r * 0.3, x, y, r * 2.4)
  halo.addColorStop(0, '#fffea7')
  halo.addColorStop(0.46, '#ffbf5faf')
  halo.addColorStop(1, '#ff885200')
  c.fillStyle = halo
  c.fillRect(0, 0, w, h)
  c.beginPath()
  c.arc(x, y, r, 0, pi * 2)
  c.clip()
  let sun = c.createLinearGradient(0, y - r, 0, y + r)
  sun.addColorStop(0, '#ffffed')
  sun.addColorStop(0.58, '#fff49a')
  sun.addColorStop(1, '#ff914d')
  c.fillStyle = sun
  c.fillRect(x - r, y - r, 2 * r, r * 1.16)
  for (let j = 0; j < 9; j++)
    c.fillRect(x - r, y + r * 0.16 + j * 22, 2 * r, 19 - j * 1.5)
})
const sky = form(
  scene,
  flat,
  new T.MeshBasicMaterial({ map: skyMap, fog: false, depthWrite: false }),
  0,
  79,
  -212,
  565,
  212,
)
sky.renderOrder = -10
const horizon = group(scene)
for (let i = 0; i < 75; i++) {
  const x = rand() * 275 - 135,
    y = 4 + rand() ** 3 * 29
  box(horizon, '#483162', x, y / 2 - 2, -95 - rand() * 22, 3 + rand() * 8, y, 8)
}
batch(horizon)
const seaMap = paint(1024, 512, (c, w, h) => {
  c.fillStyle = '#37658a'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 5300; i++) {
    c.fillStyle = choose(['#64c9cb99', '#122c6788', '#ff80a464', '#ffcfa169'])
    c.fillRect(rand() * w, rand() * h, 4 + rand() * 53, rand() * 3)
  }
})
seaMap.wrapS = seaMap.wrapT = T.RepeatWrapping
seaMap.repeat.set(10, 12)
const sea = form(
  scene,
  flat,
  new T.MeshBasicMaterial({ map: seaMap }),
  0,
  -1.25,
  -57,
  300,
  200,
)
sea.rotation.x = -pi / 2
const asphalt = paint(768, 1536, (c, w, h) => {
  c.fillStyle = '#423953'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 105000; i++) {
    let x = rand() * w
    c.fillStyle = choose(['#150d292e', '#ffdbbe20', '#190f242e'])
    c.fillRect(x, rand() * h, rand() * 2 + 1, rand() * 4 + 1)
  }
  for (let x of [50, 205, 308, 460, 563, 718]) {
    let g = c.createLinearGradient(x - 34, 0, x + 34, 0)
    g.addColorStop(0, '#100b2100')
    g.addColorStop(0.5, '#190f2442')
    g.addColorStop(1, '#100b2100')
    c.fillStyle = g
    c.fillRect(x - 34, 0, 68, h)
  }
  for (let x of [24, w - 30]) {
    c.fillStyle = '#ffbf67'
    c.fillRect(x, 0, 6, h)
  }
  for (let x of [256, 512]) {
    c.fillStyle = '#ffedcd'
    for (let y = 0; y < h; y += 384) c.fillRect(x - 4, y, 8, 161)
  }
  for (let i = 0; i < 8000; i++) {
    c.fillStyle = '#35294a60'
    c.fillRect(rand() * w, rand() * h, rand() * 10, 1)
  }
})
asphalt.wrapT = T.RepeatWrapping
asphalt.repeat.y = 9
const street = form(
  scene,
  flat,
  new T.MeshBasicMaterial({ map: asphalt }),
  0,
  0,
  -75,
  10.8,
  194.4,
)
street.rotation.x = -pi / 2
const glow = paint(96, 96, (c) => {
  let gr = c.createRadialGradient(48, 48, 0, 48, 48, 48)
  gr.addColorStop(0, '#fffdeaff')
  gr.addColorStop(0.17, '#ffda8aad')
  gr.addColorStop(0.5, '#ff994342')
  gr.addColorStop(1, '#ff714400')
  c.fillStyle = gr
  c.fillRect(0, 0, 96, 96)
})
function flare(g, x, y, z, s) {
  const m = sticker(g, glow, x, y, z, s, s)
  m.material.blending = T.AdditiveBlending
  return m
}
function label(text, bg, fg, sub = '') {
  return paint(512, 128, (c, w, h) => {
    c.fillStyle = bg
    c.fillRect(0, 0, w, h)
    c.strokeStyle = fg
    c.lineWidth = 4
    c.strokeRect(7, 7, w - 14, h - 14)
    c.fillStyle = fg
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.shadowColor = fg
    c.shadowBlur = 9
    c.font = '900 italic ' + (sub ? 65 : 78) + 'px sans-serif'
    c.fillText(text, 256, sub ? 50 : 67, 464)
    if (sub) {
      c.font = 'bold 22px sans-serif'
      c.fillText(sub, 256, 99, 455)
    }
  })
}
const palm = new T.Group()
for (let i = 0; i < 9; i++) {
  let a = i / 9,
    b = (i + 1) / 9
  line(
    palm,
    i % 2 ? '#573346' : '#653945',
    [a * a * 0.93, i * 0.85, 0],
    [b * b * 0.93, (i + 1) * 0.85 + 0.03, 0],
    0.215 - i * 0.011,
  )
}
for (let i = 0; i < 13; i++) {
  let g = group(palm, 0.93, 7.64, 0)
  g.rotation.y = i * 2.4
  g.rotation.z = 0.52 + (i % 4) * 0.22
  let l = 3.3 + rand() * 1.9,
    pts = []
  for (let j = 0; j < 16; j++) {
    let t = j / 16,
      q = t + 0.06,
      y = (a) => -a * a * l * 0.97,
      x = (a) => l * a,
      w = 0.88 * sin(pi * q) ** 0.7
    for (let s of [-1, 1])
      pts.push(
        l * t,
        y(t),
        0,
        x(q),
        y(q),
        0,
        x(q + 0.07),
        y(q + 0.07) - 0.2,
        w * s,
        x(t),
        y(t),
        0,
        x(q + 0.07),
        y(q + 0.07) - 0.2,
        w * s,
        x(t + 0.08),
        y(t + 0.08) - 0.18,
        w * s * 0.87,
      )
  }
  let b = new T.BufferGeometry()
  b.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  b.computeVertexNormals()
  form(
    g,
    b,
    choose(['#124144', '#09605a', '#21745a', '#133349', '#15514d']),
    0,
    0,
    0,
  )
}
batch(palm)

const names = [
  ['MALABAR', '#401649', '#ff78ac', 'H O T E L   &   R O O F T O P'],
  ['TODDY SHOP', '#8a243c', '#ffea94', 'K A L L U    •    M E E N'],
  ['COCHIN', '#082a4d', '#5fffea', 'P A L A C E   C I N E M A'],
  ['CHAYA', '#144042', '#ffca79', 'C O F F E E   &   S N A C K S'],
  ['MARINA', '#4b1d53', '#ff8ed1', 'R O O M S   •   A / C'],
  ['BAKERY', '#8a2d39', '#fff4b1', 'F R E S H   B U N S'],
]
const signs = names.map((t) => label(...t))
const panes = paint(512, 512, (c, w, h) => {
  c.fillStyle = '#302b50'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 12; j++) {
      c.fillStyle = choose([
        '#ffb372',
        '#76d3ed',
        '#30385f',
        '#524066',
        '#2c2544',
        '#ff9a78',
      ])
      c.fillRect(i * 64 + 6, j * 42 + 4, 54, 29)
    }
})
const reflections = []
const beamMap = paint(128, 256, (c, w, h) => {
  for (let j = 0; j < h; j++) {
    let t = j / h
    c.fillStyle =
      'rgba(255,255,255,' + (0.07 + rand() * 0.42) * sin(t * pi) + ')'
    let a = 7 + rand() * 48
    c.fillRect(w / 2 - a, j, a * 2, 0.9)
  }
})
const blocks = [],
  length = 24
function makeBlock(i) {
  let g = group(scene)
  box(g, '#83657a', -7, -0.23, 0, 3.2, 0.83, 24)
  box(g, '#ac8a89', 6.5, -0.23, 0, 2.2, 0.83, 24)
  for (let s of [-1, 1])
    for (let j = 0; j < 16; j++)
      box(
        g,
        j % 2 ? '#efe1bc' : '#373549',
        s * 5.43,
        0.09,
        j * 1.5 - 11.25,
        0.22,
        0.24,
        1.5,
      )
  for (let j = 0; j < 8; j++)
    box(g, '#224359', 7.42, 0.63, j * 3 - 12, 0.11, 1.12, 0.13)
  for (let y of [0.58, 1.1]) box(g, '#392846', 7.42, y, 0, 0.12, 0.085, 24)
  for (let k = 0; k < 2; k++) {
    const z = k * 12 - 6,
      j = (i * 2 + k) % 6,
      wall = choose(['#cf6d72', '#47a9a7', '#ca9670', '#b36989', '#6d82ba']),
      ht = 7 + Math.floor(rand() * 4) * 3
    box(g, wall, -13, ht / 2, z, 9, ht, 11.8)
    box(g, '#251d3e', -8.44, 1.82, z, 0.2, 3.1, 11.55)
    for (let a = -4; a <= 4; a += 2) {
      box(g, '#ffbf82', -8.29, 1.94, z + a, 0.06, 2.32, 1.76)
      box(g, '#4c3047', -8.24, 1.14, z + a, 0.05, 0.64, 1.78)
      box(g, '#512648', -8.2, 2.5, z + a, 0.07, 0.047, 1.82)
    }
    for (let u = 0; u < 12; u++) {
      box(
        g,
        u % 2 ? '#f87073' : '#ffdbb2',
        -7.86,
        3.32,
        z + u - 5.5,
        1.68,
        0.16,
        1,
      ).rotation.z = -0.26
      box(
        g,
        u % 2 ? '#f87073' : '#ffdbb2',
        -7.05,
        3,
        z + u - 5.5,
        0.08,
        0.25,
        1,
      )
    }
    for (let y = 5; y < ht; y += 3) {
      for (let a = -4; a <= 4; a += 2) {
        box(g, '#292843', -8.44, y, z + a, 0.16, 1.88, 1.37)
        box(
          g,
          choose(['#325273', '#fbab75', '#212946']),
          -8.33,
          y,
          z + a,
          0.1,
          1.67,
          1.16,
        )
        box(g, '#332547', -8.26, y, z + a, 0.065, 1.74, 0.075)
      }
      box(g, '#ffb793', -8.12, y - 1.02, z, 1.22, 0.19, 11.94)
      for (let yy of [-0.55, -0.24])
        box(g, '#563157', -7.55, y + yy, z, 0.085, 0.054, 11.82)
      for (let a = -5; a <= 5; a++)
        box(g, '#523452', -7.55, y - 0.6, z + a, 0.06, 0.8, 0.06)
    }
    box(g, '#fee3ac', -12.78, ht, z, 10, 0.36, 12)
    for (let y of [ht + 0.24, 3.86])
      box(g, k ? '!#ff648b' : '!#7effe4', -7.68, y, z, 0.1, 0.094, 11.92)
    box(g, '#452b4a', -7.04, 4.46, z - 1, 3.8, 1.12, 0.28)
    sticker(g, signs[j], -7.04, 4.46, z - 0.848, 3.74, 1.04)
    sticker(g, signs[j], -8.2, 3.86, z + 2.3, 5.1, 1.13, pi / 2)
    if (k) {
      const h = 16 + rand() * 22
      box(g, '#3b456f', -19, h / 2, z, 11, h, 11)
      sticker(g, panes, -13.4, h * 0.5, z, 10.8, h * 0.98, pi / 2)
      sticker(g, panes, -19, h * 0.5, z + 5.58, 10.8, h * 0.98)
    }
  }
  for (let s of [-1, 1]) {
    let tree = put(g, palm.clone(), s * 6.55, 0.2, s > 0 ? -5 + rand() * 4 : 5)
    tree.rotation.y = rand() * pi * 2
    tree.scale.setScalar(0.75 + rand() * 0.5)
    let x = s * 5.93,
      z = s > 0 ? 6 : -6
    line(g, '#24223e', [x, 0.1, z], [x, 6.45, z], 0.083)
    line(g, '#262942', [x, 6.4, z], [x - s * 1.95, 6.95, z], 0.067)
    box(g, '#3e304a', x - s * 2, 6.95, z, 1.13, 0.15, 0.41)
    box(g, '!#fff5ba', x - s * 2, 6.85, z, 0.98, 0.06, 0.38)
    flare(g, x - s * 2, 6.8, z + 0.12, 2.15)
    if (s < 0)
      for (let a = 0; a < 6; a++)
        line(
          g,
          '#252237',
          [x, 6.29 - sin((a * pi) / 6) * 0.8, z + a * 4],
          [x, 6.29 - sin(((a + 1) * pi) / 6) * 0.8, z + a * 4 + 4],
          0.02,
        )
  }
  if (i % 2 === 0) {
    const boat = group(g, 15, -0.85, 1)
    boat.rotation.y = -0.34
    box(boat, '#563046', 0, 0, 0, 2.6, 1, 8)
    box(boat, '#e59555', 0, 0.55, 0, 2.8, 0.25, 8.2)
    box(boat, '#ffde98', 0, 1.23, 0, 2.25, 1.35, 5)
    for (let q = -2; q <= 2; q++)
      box(boat, '#372749', 0, 1.35, q, 2.29, 0.8, 0.75)
    tube(boat, '#99562e', 0, 2.14, 0, 1.52, 1.52, 5.7, 10).rotation.x = pi / 2
    box(boat, '#f4b977', 0, 1.1, 0, 2.4, 0.37, 5.9)
  }
  for (let side of [-1, 1]) {
    const patch = sticker(g, beamMap, side * 4.2, 0.032, side * 5, 2.8, 11)
    patch.rotation.x = -pi / 2
    patch.material.blending = T.AdditiveBlending
    patch.material.color.set(side > 0 ? '#569bff' : '#ff368f')
    reflections.push(patch)
  }
  if (i === 1 || i === 5) {
    // Cantilevered shore nets, with counterweights on the landward arms.
    const fish = group(g, 9, -0.3, -1)
    for (let sign of [-1, 1]) {
      line(fish, '#483041', [0, -1, sign * 1.9], [0, 5.8, 0], 0.102)
      line(fish, '#422c45', [-1.3, 2.9, 0], [8, 1.85, sign * 4.2], 0.079)
      line(fish, '#45314c', [0, 5.8, 0], [8, 1.85, sign * 4.2], 0.028)
      line(fish, '#403043', [8, 1.85, sign * 4.2], [6, -1, 0], 0.036)
      line(fish, '#45314c', [-1.3, 2.9, 0], [0, 5.8, 0], 0.034)
    }
    for (let u = 0; u <= 12; u++)
      line(
        fish,
        '#643854',
        [8, 1.85, u * 0.7 - 4.2],
        [5, -1, u * 0.41 - 2.46],
        0.016,
      )
    box(fish, '#58334a', 0, 0.59, 0, 2.35, 0.24, 4.7)
  }
  if (i === 3) {
    const beacon = group(g, 25, -1, -6)
    tube(beacon, '#643652', 0, 0.54, 0, 4, 5, 1.2)
    for (let j = 0; j < 6; j++)
      tube(
        beacon,
        j % 2 ? '#e9474f' : '#fff4d6',
        0,
        2 + j * 2,
        0,
        2 - j * 0.15,
        2.15 - j * 0.15,
        2.02,
        18,
      )
    tube(beacon, '#292847', 0, 13, 0, 1.94, 1.94, 0.33)
    tube(beacon, '!#fff9ab', 0, 14, 0, 0.92, 1, 1.68)
    tube(beacon, '#923451', 0, 15.42, 0, 0.14, 1.63, 1.37)
    flare(beacon, 0, 14, 1.22, 6)
  }
  if (i % 3 === 1) {
    for (let a = 0; a < 9; a++)
      box(g, '#ffe5ce', a * 1.12 - 4.48, 0.012, 9, 0.59, 0.006, 2.2)
    for (let j = 0; j < 18; j++) {
      const x = (j - 8.5) * 0.7,
        y = 6.36 + 0.024 * x * x
      line(
        g,
        '#462545',
        [x - 0.35, y - 0.015 * x, 0],
        [x + 0.35, y + 0.015 * x, 0],
        0.014,
      )
      tube(
        g,
        choose(['#ff546b', '#14bfc8', '#fbb337']),
        x,
        y - 0.25,
        0,
        0.28,
        0,
        0.49,
        3,
      )
    }
  }
  batch(g)
  blocks.push(g)
}
for (let i = 0; i < 6; i++) makeBlock(i)
const sunset = new T.Color(0xffac98),
  dusk = new T.Color(0x66448b),
  whiteLight = new T.Color(0xffffff),
  night = new T.Color(0x6253b1)
function moveStreet(m) {
  const n = clamp((0.31 - cos((m * pi) / 620)) * 1.6, 0, 1)
  scene.fog.color.copy(sunset).lerp(dusk, n)
  sky.material.color.copy(whiteLight).lerp(night, n)
  street.material.color.copy(whiteLight).lerp(night, n * 0.59)
  sea.material.color.copy(whiteLight).lerp(night, n * 0.8)
  ambient.intensity = 1.68 - 0.48 * n
  sunlight.intensity = 2.5 - 1.49 * n
  rim.color.set(0xffa6bb).lerp(night, n * 0.57)
  reflections.forEach((o) => (o.material.opacity = 0.09 + n * 0.54))
  asphalt.offset.y = m / 21.6
  seaMap.offset.y = (m * 12) / 200
  blocks.forEach(
    (g, i) => (g.position.z = ((m - i * length + 112 + 144) % 144) - 112),
  )
}
moveStreet(0)

const black = '#141327',
  skin = '#ab5a39',
  white = '#fff0d1',
  gold = '#ffb427',
  red = '#df3349'
function person(kind = 'hero') {
  const g = new T.Group(),
    body = group(g, 0, 0.89, 0),
    hero = kind === 'hero',
    cop = kind === 'police',
    dad = kind === 'father'
  const shirt = hero
      ? '#ee405a'
      : cop
        ? '#c1975f'
        : dad
          ? '#fff1cf'
          : '#4a9dcc',
    hair = dad ? '#94857f' : black
  const chest = group(body)
  round(chest, shirt, 0, 0.308, 0, 0.528, 0.615, 0.316)
  egg(chest, shirt, 0, 0.501, 0, 0.312, 0.147, 0.16)
  tube(chest, skin, 0, 0.65, 0, 0.097, 0.117, 0.18)
  tube(chest, shirt, 0, 0.61, 0, 0.146, 0.164, 0.067)
  if (hero) {
    for (let i = 0; i < 15; i++) {
      const x = ((i % 4) - 1.5) * 0.111,
        y = 0.114 + Math.floor(i / 4) * 0.125
      for (let j = 0; j < 3; j++)
        egg(
          chest,
          '#ffb07a',
          x + sin(j * 2) * 0.015,
          y + cos(j * 2) * 0.017,
          0.16,
          0.009,
          0.025,
          0.004,
        ).rotation.z = -j * 2
    }
    for (let s of [-1, 1]) {
      line(
        chest,
        '#ffcf82',
        [0, 0.59, s * 0.14],
        [0.23, 0.52, s * 0.156],
        0.009,
      )
      line(
        chest,
        '#ffcf82',
        [0, 0.59, s * 0.14],
        [-0.23, 0.52, s * 0.156],
        0.009,
      )
    }
  }
  if (cop || kind === 'collector') {
    round(chest, cop ? '#785737' : '#202643', 0, -0.07, 0, 0.48, 0.2, 0.32)
    box(chest, black, 0, 0.04, 0, 0.52, 0.065, 0.34)
    box(chest, gold, 0, 0.04, -0.18, 0.09, 0.052, 0.02)
  } else {
    const cloth = tube(chest, white, 0, -0.119, 0, 0.253, 0.326, 0.39, 20)
    cloth.scale.z = 0.67
    for (let y of [-0.261, -0.293])
      tube(
        chest,
        gold,
        0,
        y,
        0,
        0.327,
        0.327,
        y > -0.27 ? 0.029 : 0.01,
        20,
      ).scale.z = 0.68
    tube(chest, white, 0, 0.056, 0, 0.287, 0.287, 0.087, 18).scale.z = 0.77
  }
  batch(chest)
  const head = group(body, 0, 0.85, -0.034)
  egg(head, skin, 0, 0, 0, 0.188, 0.228, 0.189)
  for (let s of [-1, 1]) {
    egg(head, skin, 0.178 * s, 0, 0, 0.034, 0.061, 0.044)
    egg(head, black, 0.073 * s, 0.001, -0.168, 0.061, 0.039, 0.022)
    egg(
      head,
      black,
      0.049 * s,
      -0.076,
      -0.174,
      0.073,
      0.026,
      0.019,
    ).rotation.z = s * -0.16
  }
  egg(head, skin, 0, -0.033, -0.184, 0.033, 0.037, 0.042)
  egg(head, hair, 0, 0.101, 0.028, 0.21, 0.184, 0.213)
  egg(head, hair, 0, 0.027, 0.092, 0.18, 0.171, 0.138)
  if (cop) {
    tube(head, '#997247', 0, 0.208, 0, 0.232, 0.193, 0.136)
    egg(head, black, 0, 0.151, -0.184, 0.18, 0.021, 0.123)
  } else
    for (let i = 0; i < 14; i++)
      egg(
        head,
        hair,
        sin(i * 2.4) * 0.151,
        0.17 + cos(i * 3) * 0.039,
        cos(i * 2.4) * 0.128,
        0.082,
        0.099,
        0.09,
      )
  batch(head)
  let limbs = []
  for (let s of [-1, 1]) {
    const arm = group(body, s * 0.291, 0.501, 0),
      elbow = group(arm, 0, -0.324, 0)
    tube(arm, shirt, 0, -0.077, 0, 0.102, 0.094, 0.193)
    egg(arm, shirt, 0, 0.005, 0, 0.104, 0.084, 0.105)
    tube(arm, skin, 0, -0.25, 0, 0.077, 0.066, 0.176)
    tube(arm, hero ? '#ffc280' : shirt, 0, -0.153, 0, 0.097, 0.097, 0.022)
    egg(elbow, skin, 0, -0.106, 0, 0.072, 0.18, 0.074)
    egg(elbow, skin, 0, -0.28, 0, 0.068, 0.096, 0.079)
    if (hero && s === 1)
      tube(elbow, '#174145', 0, -0.192, 0, 0.069, 0.069, 0.047)
    if (dad && s === 1)
      line(elbow, '#5c3020', [0, -0.28, 0], [0, -0.72, 0.82], 0.023)
    if (kind === 'collector' && s === 1)
      round(elbow, '#7b3931', 0, -0.36, 0, 0.14, 0.29, 0.43)
    const thigh = group(body, 0.13 * s, -0.016, 0),
      knee = group(thigh, 0, -0.407, 0)
    const c = cop ? '#956739' : kind === 'collector' ? '#2a2b45' : skin
    tube(thigh, c, 0, -0.21, 0, 0.115, 0.081, 0.41)
    egg(knee, c, 0, -0.165, 0, 0.079, 0.234, 0.084)
    round(knee, hero ? '#472836' : black, 0, -0.39, -0.055, 0.16, 0.114, 0.3)
    if (hero) round(knee, '#ffb735', 0, -0.432, -0.055, 0.16, 0.04, 0.31)
    limbs.push({ s, arm, elbow, thigh, knee })
  }
  g.pose = (t, running, air, bike, lean) => {
    const a = sin(t),
      bob = running && !air && !bike ? Math.abs(cos(t)) * 0.075 : 0.008 * sin(t)
    body.position.y = (bike ? 0.92 : 0.88) + bob
    body.rotation.x = bike ? -0.24 : running ? -0.16 : -0.04
    body.rotation.y = bike ? 0 : running ? a * 0.15 : 0.15
    body.rotation.z = -lean * 0.14
    head.rotation.y = running ? -0.09 * a : 0.38 + 0.08 * sin(t)
    for (const { s, arm, elbow, thigh, knee } of limbs) {
      const swing = a * s
      arm.rotation.z = s * (air ? 0.98 : 0.14)
      arm.rotation.x = bike
        ? 1.13
        : air
          ? 0.5 + s * 0.85
          : running
            ? -0.52 - swing * 0.82
            : cop
              ? 0.98
              : -0.1
      elbow.rotation.x = bike ? 0.57 : running ? 1.22 : 0.28
      thigh.rotation.x = bike
        ? 1.44
        : air
          ? 1 + s * 0.5
          : running
            ? 0.31 + swing * 0.84
            : 0.01
      knee.rotation.x = bike
        ? -1.19
        : air
          ? -1.05
          : running
            ? -0.06 - 1.39 * Math.max(0, -cos(t) * s)
            : -0.015
    }
  }
  g.pose(0, false, false, false, 0)
  return g
}
const hero = put(scene, person()),
  shadow = shade(scene, 0, 0, 1.42, 1.06)
function wheel(g, x, y, z, r) {
  for (let [a, w, c] of [
    [1, 0.166, black],
    [0.68, 0.18, '#d8c9ac'],
    [0.39, 0.19, '#423651'],
  ])
    tube(g, c, x, y, z, r * a, r * a, w, 16).rotation.z = pi / 2
}
function scooter() {
  const g = new T.Group(),
    blue = '#14a7c2'
  for (let s of [-1, 1]) {
    wheel(g, 0, 0.27, s * 0.67, 0.27)
    line(g, black, [s * 0.11, 0.27, -0.67], [s * 0.11, 1, -0.46], 0.043)
  }
  round(g, blue, 0, 0.32, -0.09, 0.54, 0.146, 1.36)
  round(g, blue, 0, 0.6, 0.36, 0.64, 0.51, 1.02)
  round(g, '#352132', 0, 0.87, 0.32, 0.59, 0.158, 1)
  round(g, blue, 0, 0.734, -0.55, 0.62, 0.73, 0.166).rotation.x = 0.24
  round(g, blue, 0, 1.12, -0.485, 0.55, 0.245, 0.24)
  round(g, '!#ff273c', 0, 0.699, 0.885, 0.392, 0.132, 0.06)
  box(g, '#fff5c2', 0, 0.534, 0.895, 0.34, 0.115, 0.05)
  sticker(g, label('KL 07', '#fff1cc', '#101521'), 0, 0.538, 0.923, 0.326, 0.1)
  line(g, black, [-0.46, 1.13, -0.487], [0.46, 1.13, -0.487], 0.034)
  for (let s of [-1, 1]) {
    line(g, '#b5b9bf', [s * 0.27, 1.14, -0.46], [s * 0.45, 1.45, -0.54], 0.016)
    egg(g, '#392d42', s * 0.46, 1.45, -0.54, 0.12, 0.078, 0.036)
    egg(g, '#ffba84', s * 0.46, 1.45, -0.518, 0.104, 0.067, 0.028)
  }
  return batch(g)
}
const bike = put(scene, scooter())
const helmet = group(hero.children[0], 0, 0.88, -0.028)
egg(helmet, '#eda928', 0, 0.08, 0, 0.249, 0.246, 0.263)
egg(helmet, black, 0, 0.026, -0.098, 0.253, 0.131, 0.209)
egg(helmet, white, 0, 0.08, 0, 0.038, 0.252, 0.267)
batch(helmet)
const actors = {}
for (let kind of ['police', 'father', 'collector']) {
  let a = person(kind)
  a.rotation.y = pi
  actors[kind] = a
}
let crate = new T.Group()
box(crate, '#bc5d22', 0, 0.505, 0, 1.48, 1, 0.96)
for (let y of [0.1, 0.88]) box(crate, '#fba34b', 0, y, 0, 1.56, 0.135, 1)
for (let x of [-0.61, 0, 0.61])
  box(crate, '#fbb658', x, 0.5, 0, 0.112, 0.99, 1.013)
actors.crate = batch(crate)
let coin = new T.Group()
tube(coin, '!#ffb316', 0, 0, 0, 0.36, 0.36, 0.115, 24).rotation.x = pi / 2
for (let s of [-1, 1]) {
  tube(coin, '!#ffea60', 0, 0, s * 0.064, 0.297, 0.297, 0.028, 24).rotation.x =
    pi / 2
  box(coin, '!#ef8500', 0, 0, s * 0.08, 0.19, 0.19, 0.023).rotation.z = pi / 4
}
actors.coin = batch(coin)
let drink = new T.Group()
tube(drink, '#33865b', 0, 0, 0, 0.218, 0.21, 0.6)
tube(drink, '#39805c', 0, 0.36, 0, 0.09, 0.22, 0.19)
tube(drink, '#317454', 0, 0.54, 0, 0.09, 0.09, 0.21)
tube(drink, '!#ffbd35', 0, 0.655, 0, 0.11, 0.11, 0.08)
tube(drink, '!#9bffda', 0, 0, 0, 0.227, 0.227, 0.29)
actors.boost = batch(drink)
function auto() {
  const g = new T.Group()
  for (let s of [-1, 1]) wheel(g, s * 0.74, 0.32, -0.76, 0.32)
  wheel(g, 0, 0.32, 1, 0.32)
  round(g, black, 0, 0.68, -0.13, 1.67, 0.77, 2.11)
  round(g, '#ffae11', 0, 1, 0.83, 1.58, 0.62, 0.58)
  round(g, black, 0, 1.89, -0.06, 1.78, 0.4, 2.26)
  round(g, '#1d3456', 0, 1.5, 0.97, 1.55, 0.52, 0.065)
  for (let x of [-0.73, 0, 0.73])
    box(g, '#ffb122', x, 1.5, 0.997, 0.069, 0.66, 0.086)
  for (let x of [-0.55, 0.55])
    egg(g, '!#ffedb3', x, 0.935, 1.11, 0.134, 0.134, 0.04)
  box(g, '#e58e12', 0, 1.18, -0.8, 1.56, 1.29, 0.26)
  box(g, '#ffbb26', 0, 0.56, 1, 0.34, 0.19, 0.54)
  return batch(g)
}
actors.auto = auto()
const loader = new GLTFLoader()
async function loadCars() {
  await Promise.all(
    ['police', 'taxi', 'sedan_sports'].map(async (n, i) => {
      const kind = ['jeep', 'taxi', 'car'][i]
      try {
        const g = (await loader.loadAsync(n + '.glb')).scene,
          bb = new T.Box3().setFromObject(g),
          size = bb.getSize(new T.Vector3()),
          s = 2.04 / size.x
        g.scale.setScalar(s)
        g.position.y = -s * bb.min.y
        const holder = new T.Group()
        holder.add(g)
        actors[kind] = holder
        if (!i)
          for (let x of [-0.36, 0.36])
            flare(holder, x, size.y * s, 0.19, 1.48).material.color.set(
              x < 0 ? '#ff2233' : '#4366ff',
            )
      } catch {
        actors[kind] = actors.auto
      }
    }),
  )
}

let mode = 'home',
  riding = false,
  m = 0,
  x = 0,
  y = 0,
  vel = 0,
  lane = 0,
  clock = 0,
  stride = 0,
  lean = 0,
  boost = 0,
  jumps = 0,
  speed = 0,
  coins = 0,
  points = 0
const homeProps = group(scene)
function resize() {
  const w = innerWidth,
    h = innerHeight
  renderer.setPixelRatio(
    Math.min(devicePixelRatio, 1.65, Math.sqrt(1850000 / (w * h))),
  )
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  if (homeProps.children.length) render()
}
resize()
window.addEventListener('resize', resize)
function render() {
  const home = mode === 'home',
    portrait = camera.aspect < 1
  homeProps.visible = home
  const px = home ? (portrait ? 0 : 1.32) : x,
    pz = home ? 1.2 : 0
  hero.position.set(px, y, pz)
  hero.rotation.y = home ? -0.31 : lean * -0.23
  hero.pose(home ? clock * 2 : stride, !home, y > 0.02 && !riding, riding, lean)
  bike.visible = helmet.visible = riding
  bike.position.copy(hero.position)
  bike.rotation.y = hero.rotation.y
  bike.rotation.z = -lean * 0.13
  shadow.position.set(px, 0.024, pz + 0.12)
  shadow.scale.set(riding ? 1.67 : 1.42, riding ? 2.66 : 1.1, 1)
  shadow.material.opacity = 1 - y * 0.24
  camera.fov = (portrait ? 73 : 58) + (boost ? 5 : 0)
  if (home) {
    camera.position.set(
      portrait ? -0.6 : -0.36,
      portrait ? 1.35 : 1.42,
      portrait ? 5.55 : 4.94,
    )
    camera.lookAt(portrait ? 1.68 : -0.1, portrait ? 1.32 : 1.24, -10)
  } else {
    camera.position.set(x * 0.72, 3.04 + y * 0.18, 5.17 + (portrait ? 1.55 : 0))
    camera.lookAt(x * 0.58, 1.1 + y * 0.13, -6.5)
  }
  camera.updateProjectionMatrix()
  sky.scale.x = Math.max(565, camera.aspect * 323)
  renderer.render(scene, camera)
}
function init() {
  const palmNear = put(homeProps, palm.clone(), 6.2, 0, -1.9)
  palmNear.rotation.y = pi
  palmNear.scale.setScalar(0.67)
  const heroCar = put(homeProps, actors.car.clone(), -2.4, 0, -6)
  heroCar.rotation.y = 0.31
  shade(homeProps, -2.4, -6, 3.6, 6)
  put(homeProps, actors.auto.clone(), 3.7, 0, -9).rotation.y = -0.21
  shade(homeProps, 3.7, -9, 2.8, 4)
  put(homeProps, actors.taxi.clone(), 0.1, 0, -25).rotation.y = pi
  $('start').disabled = false
  $('start').textContent = 'Start chase   →'
}
loadCars().then(() => {
  init()
  select(false)
})
const music = $('music')
let context,
  master,
  engine,
  hum,
  unmuted = read('kg3sound', 1) > 0
function read(k, d = 0) {
  try {
    return Number(localStorage.getItem(k) ?? d) || 0
  } catch {
    return d
  }
}
function write(k, v) {
  try {
    localStorage.setItem(k, String(v))
  } catch {}
}
function initSound() {
  try {
    if (!context) {
      context = new (window.AudioContext || window.webkitAudioContext)()
      master = context.createGain()
      master.connect(context.destination)
      engine = context.createOscillator()
      engine.type = 'triangle'
      hum = context.createGain()
      hum.gain.value = 0
      engine.connect(hum).connect(master)
      engine.start()
    }
    if (context.state !== 'running') context.resume().catch(() => {})
  } catch {}
}
function syncSound() {
  $('waves').toggleAttribute('hidden', !unmuted)
  $('silent').toggleAttribute('hidden', unmuted)
  $('sound').setAttribute('aria-pressed', String(unmuted))
  if (master) master.gain.value = unmuted ? 0.58 : 0
  if (hum) hum.gain.value = riding && mode === 'play' ? 0.135 : 0
  if (mode === 'play' && unmuted) {
    music.volume = 0.4
    music.play().catch(() => {})
  } else music.pause()
}
function sound(a, b, d = 0.15, v = 0.16, type = 'sine', delay = 0) {
  if (!context || !unmuted) return
  const t = context.currentTime + delay,
    o = context.createOscillator(),
    g = context.createGain()
  o.type = type
  o.frequency.setValueAtTime(a, t)
  o.frequency.exponentialRampToValueAtTime(b, t + d)
  g.gain.setValueAtTime(0.001, t)
  g.gain.linearRampToValueAtTime(v, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.001, t + d)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + d + 0.03)
}
$('sound').onclick = () => {
  unmuted = !unmuted
  write('kg3sound', +unmuted)
  if (unmuted) initSound()
  syncSound()
  sound(400, 840)
}
syncSound()
const full = $('full')
if (!document.fullscreenEnabled && !document.webkitFullscreenEnabled)
  full.hidden = true
full.onclick = async () => {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement)
      await (document.exitFullscreen || document.webkitExitFullscreen).call(
        document,
      )
    else
      await (
        document.documentElement.requestFullscreen ||
        document.documentElement.webkitRequestFullscreen
      ).call(document.documentElement)
  } catch {
    full.hidden = true
  }
}
const items = [],
  pools = {},
  lanes = [-3.6, 0, 3.6],
  prompts = {
    father: 'Achan: Deey! Ividae vaa!',
    collector: 'Sir… EMI?',
    police: 'Nikkada!',
    jeep: 'Police! Move over!',
    auto: 'Auto! Auto!',
    car: 'Watch the road!',
    taxi: 'Taxi on the way!',
    crate: 'Mind the crates!',
    sandal: 'Chappal incoming!',
  }
const chappal = new T.Group()
round(chappal, '#ec492a', 0, 0, 0, 0.57, 0.14, 1.17)
for (let s of [-1, 1])
  line(chappal, '#ffd03a', [s * 0.22, 0.08, 0.16], [0, 0.23, -0.38], 0.06)
actors.sandal = batch(chappal)
let next = 0,
  wave = 0,
  powerAt = 0,
  notice = 0,
  footbeat = 0,
  charge = 1,
  horn = 0,
  prev = 0,
  pausedReason = '',
  touch = null,
  high = 0
const key = () => (riding ? 'kg3-ride' : 'kg3-run')
function select(value) {
  riding = value
  high = read(key())
  $('foot').setAttribute('aria-pressed', String(!riding))
  $('ride').setAttribute('aria-pressed', String(riding))
  $('best').textContent = 'Personal best   ' + high.toLocaleString()
  $('help').textContent = riding
    ? 'Dodge traffic. Use turbo to smash through.'
    : 'Dodge traffic. Double-jump over barriers.'
  if (mode === 'home' && homeProps.children.length) render()
}
$('foot').onclick = () => select(false)
$('ride').onclick = () => select(true)
function add(type, track, distance) {
  const pool = (pools[type] ??= [])
  let obj = pool.pop()
  if (!obj) {
    obj = group(scene)
    const o = put(obj, actors[type].clone())
    if (!['coin', 'boost', 'sandal'].includes(type))
      shade(
        obj,
        0,
        0,
        2.4,
        ['car', 'taxi', 'jeep', 'auto'].includes(type) ? 4.6 : 1.5,
      )
    if (type === 'boost')
      flare(obj, 0, 1, -0.33, 2.25).material.color.set('#4affde')
  }
  obj.visible = true
  obj.position.set(lanes[track], 0, -distance)
  items.push({
    obj,
    type,
    model: obj.children[0],
    said: false,
    track,
    hit: false,
  })
}
function removeItem(i) {
  const { obj, type } = items[i]
  obj.visible = false
  pools[type].push(obj)
  items.splice(i, 1)
}
function say(s, d = 1.3) {
  $('message').textContent = s
  notice = d
}
function updateHud() {
  $('score').textContent = points.toLocaleString()
  $('coins').textContent = coins
  $('dist').textContent = Math.floor(m) + ' m'
  $('power').hidden = !boost && !riding
  $('powerName').textContent = boost
    ? 'Shield active'
    : charge >= 1
      ? 'Turbo ready'
      : 'Charging'
  $('level').style.transform = 'scaleX(' + (boost ? boost / 4.5 : charge) + ')'
  $('action').textContent = riding
    ? boost
      ? 'Go!'
      : charge >= 1
        ? 'Turbo'
        : Math.ceil((1 - charge) * 12) + ' s'
    : 'Jump'
}
function laneShift(n) {
  if (mode === 'play') lane = clamp(lane + n, -1, 1)
}
function rush() {
  boost = 4.5
  say('Full speed • Shield on!', 1.12)
  sound(140, 950, 0.59, 0.21, 'triangle')
  sound(210, 1440, 0.7, 0.12, 'triangle', 0.12)
}
function action() {
  if (mode !== 'play') return
  if (riding) {
    if (!boost && charge >= 1) {
      charge = 0
      rush()
    } else if (horn <= 0) {
      horn = 0.4
      sound(370, 375, 0.25, 0.12, 'square')
      sound(440, 445, 0.29, 0.09, 'square')
    }
    return
  }
  if (jumps < 2) {
    jumps++
    vel = jumps === 1 ? 8.7 : 7.6
    sound(jumps * 190, 570 + jumps * 150, 0.27, 0.19, 'triangle')
  }
}
function generate() {
  let t = Math.floor(rand() * 3),
    k = choose([
      'jeep',
      'police',
      'auto',
      'father',
      'collector',
      'taxi',
      'car',
      'crate',
    ])
  if (wave === 0) {
    k = 'crate'
    t = 1
  }
  if (wave % 9 === 6) {
    k = 'sandal'
    t = lane + 1
  }
  add(k, t, next - m)
  let safe = (t + (rand() < 0.5 ? 1 : 2)) % 3
  if (wave > 3 && rand() < Math.min(0.63, 0.19 + m / 1900) && k !== 'sandal')
    add(
      choose(['crate', 'father', 'collector', 'police']),
      3 - t - safe,
      next - m,
    )
  for (let i = 0; i < 4; i++) add('coin', safe, next - m - 4.2 + i * 2.8)
  if (next >= powerAt) {
    add('boost', safe, next - m + 8)
    powerAt += 270
  }
  next +=
    Math.max(riding ? 28 : 21, (riding ? 36 : 28) - m * 0.006) + rand() * 5
  wave++
}
function collect(i, type) {
  if (type === 'coin') {
    coins++
    sound(920, 1460, 0.11, 0.15)
    sound(1560, 1960, 0.14, 0.11, 'sine', 0.06)
  } else if (type === 'boost') {
    rush()
  } else {
    sound(153, 35, 0.16, 0.29, 'triangle')
  }
  removeItem(i)
}
function tick(dt) {
  speed =
    ((riding ? 16 : 10.5) + Math.min(riding ? 10 : 8, m / 160)) *
    (boost > 0 ? 1.38 : 1)
  const step = speed * dt
  m += step
  stride += step * 1.33
  footbeat -= dt
  horn -= dt
  if (footbeat <= 0 && !riding && y === 0) {
    footbeat = 2.45 / speed
    sound(120, 43, 0.095, 0.085, 'triangle')
  }
  if (engine) engine.frequency.value = 39 + speed * 2 + sin(clock * 24) * 2
  if (notice > 0 && (notice -= dt) <= 0) say('', 0)
  boost = Math.max(0, boost - dt)
  if (!boost) charge = Math.min(1, charge + dt / 12)
  const target = lane * 3.6
  lean += ((target - x) * 0.41 - lean) * Math.min(1, dt * 10)
  x += clamp(target - x, -dt * 15, dt * 15)
  vel -= 23 * dt
  y += dt * vel
  if (y <= 0) {
    y = vel = jumps = 0
  }
  if (y > 3.45) {
    y = 3.45
    vel = Math.min(vel, 0)
  }
  moveStreet(m)
  while (next - m < 83) generate()
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i],
      { obj, type, model } = it,
      p = obj.position
    const vehicle = ['jeep', 'car', 'taxi', 'auto'].includes(type),
      token = type === 'coin' || type === 'boost'
    p.z += step
    if (p.z > 8) {
      removeItem(i)
      continue
    }
    if (token) {
      model.rotation.y = clock * 3.5 + p.z * 0.08
      model.position.y = 1 + sin(clock * 3 + p.z * 0.26) * 0.1
    }
    if (type === 'sandal') {
      model.rotation.x = clock * 10
      model.position.y = 0.87
    }
    if (!it.said && !token && p.z > -(riding ? 29 : 19)) {
      it.said = true
      if (!boost && (notice <= 0.1 || type === 'sandal'))
        say(prompts[type], 1.04)
      if (type === 'jeep' || type === 'police') {
        sound(535, 904, 0.52, 0.12)
        sound(904, 520, 0.57, 0.12, 'sine', 0.49)
      }
      if (type === 'auto' || type === 'taxi' || type === 'car') {
        sound(305, 298, 0.26, 0.087, 'square')
        sound(390, 370, 0.2, 0.07, 'square', 0.25)
      }
      if (type === 'sandal') sound(1280, 220, 0.63, 0.12, 'triangle')
    }
    if (type === 'jeep')
      for (const f of model.children.slice(1))
        f.visible = sin(clock * 18 + f.position.x * 4) > 0
    const near = Math.abs(p.x - x)
    if (token) {
      if (near < 1.35 && Math.abs(p.z) < 1.4 && y < 1.65) collect(i, type)
      continue
    }
    const zLimit =
      (vehicle ? 1.99 : type === 'crate' ? 0.52 : 0.37) + (riding ? 0.79 : 0.2)
    const reach =
      (vehicle ? 1 : type === 'crate' ? 0.77 : 0.39) + (riding ? 0.37 : 0.28)
    if (
      Math.abs(p.z) < zLimit &&
      near < reach &&
      y <
        (vehicle
          ? 2.16
          : type === 'crate'
            ? 1.02
            : type === 'sandal'
              ? 1.29
              : 1.94)
    ) {
      if (boost) {
        collect(i, type)
        continue
      }
      finish(type)
      return
    }
  }
  points = Math.floor(m) + coins * 10
  updateHud()
}
const panel = $('panel')
function show(title, caption, body, actionName) {
  $('heading').textContent = title
  $('kicker').textContent = caption
  $('copy').textContent = body
  $('again').textContent = actionName
  $('quit').hidden = mode === 'home'
  if (!panel.open) panel.showModal()
}
function finish(type) {
  mode = 'over'
  window.kgBoard?.finish(points)
  syncSound()
  sound(160, 24, 0.6, 0.5, 'sawtooth')
  sound(91, 27, 0.46, 0.42, 'triangle', 0.12)
  say('')
  $('actions').hidden = $('pause').hidden = $('power').hidden = true
  const record = points > high
  if (record) {
    high = points
    write(key(), points)
  }
  show(
    type === 'sandal'
      ? 'Chappal hit!'
      : type === 'collector'
        ? 'EMI due!'
        : type === 'father'
          ? 'Achan caught you!'
          : type === 'jeep' || type === 'police'
            ? 'Caught!'
            : 'Ayyoo!',
    record ? 'New personal best' : 'Chase over',
    points.toLocaleString() +
      ' points   /   Best ' +
      high.toLocaleString() +
      '\n' +
      Math.floor(m) +
      ' m travelled   /   ' +
      coins +
      ' coins\n\n' +
      (riding
        ? 'Switch lanes early or use turbo to get through.'
        : 'Tap jump twice to clear tall obstacles.'),
    'Try again',
  )
}
function clear() {
  while (items.length) removeItem(0)
  m =
    y =
    x =
    vel =
    lane =
    lean =
    stride =
    points =
    coins =
    boost =
    jumps =
    wave =
    footbeat =
    horn =
      0
  charge = 1
  next = riding ? 51 : 35
  powerAt = 104
  touch = null
  say('')
  moveStreet(0)
}
function setView(game) {
  document.body.classList.toggle('play', game)
  for (const id of ['home', 'bottom', 'back']) $(id).hidden = game
  for (const id of ['hud', 'pause', 'actions']) $(id).hidden = !game
  $('power').hidden = true
}
function start() {
  window.kgBoard?.start()
  panel.close()
  initSound()
  clear()
  mode = 'play'
  setView(true)
  syncSound()
  for (let i = 0; i < 4; i++) add('coin', 1, 9 + i * 3)
  say(riding ? 'Dodge traffic • Turbo is ready' : 'Dharu! Run, run!', 1.35)
  sound(360, 760, 0.18)
  sound(680, 1050, 0.24, 0.14, 'sine', 0.17)
  updateHud()
  prev = performance.now()
}
function home() {
  window.kgBoard?.reset()
  panel.close()
  mode = 'home'
  clear()
  setView(false)
  syncSound()
  select(riding)
}
function pause() {
  if (mode !== 'play') return
  mode = 'pause'
  syncSound()
  touch = null
  show(
    'Paused',
    riding ? 'Scooter' : 'On foot',
    points +
      ' points   /   ' +
      Math.floor(m) +
      ' m\n' +
      (riding
        ? 'Dodge traffic or activate turbo.'
        : 'Double-jump over traffic or change lanes.'),
    'Resume',
  )
}
function resume() {
  panel.close()
  mode = 'play'
  prev = performance.now()
  initSound()
  syncSound()
}
$('info').onclick = () =>
  show(
    'How to play',
    'Marine Drive • Kochi',
    'Swipe left or right to change lanes. Tap or swipe up to jump. Jump twice to clear a car. On the scooter, tap to use turbo.\n\nEvery metre earns 1 point. Coins add 10 each. Green bottles give you 4.5 seconds of speed and protection.\n\nKeyboard: ← → or A/D to steer, Space for jump or turbo, P to pause. Best scores stay on this device.',
    'Got it',
  )
$('start').onclick = start
$('again').onclick = () =>
  mode === 'over' ? start() : mode === 'pause' ? resume() : panel.close()
$('quit').onclick = home
panel.oncancel = (e) => {
  e.preventDefault()
  mode === 'pause' ? resume() : mode === 'over' ? home() : panel.close()
}
$('pause').onclick = pause
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('blur', pause)
window.addEventListener('keydown', (e) => {
  if (e.repeat || $('ranks')?.open) return
  if (e.code === 'KeyP' || (e.code === 'Escape' && !panel.open)) {
    if (mode === 'play') pause()
    else if (mode === 'pause') resume()
    return
  }
  if (panel.open) return
  if (e.code === 'Space' && e.target.tagName === 'BUTTON' && mode === 'home')
    return
  if (e.code === 'Space') {
    e.preventDefault()
    mode === 'home' ? start() : action()
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW') action()
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') laneShift(-1)
  if (e.code === 'ArrowRight' || e.code === 'KeyD') laneShift(1)
})
for (let [id, fn] of [
  ['left', () => laneShift(-1)],
  ['right', () => laneShift(1)],
  ['action', action],
]) {
  $(id).onpointerdown = (e) => {
    e.preventDefault()
    fn()
  }
  $(id).onclick = (e) => {
    if (e.detail === 0) fn()
  }
}
$('world').onpointerdown = (e) => {
  if (mode === 'play') {
    touch = [e.clientX, e.clientY]
    e.target.setPointerCapture(e.pointerId)
  }
}
$('world').onpointerup = (e) => {
  if (!touch) return
  let dx = e.clientX - touch[0],
    dy = e.clientY - touch[1]
  touch = null
  if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy)) laneShift(Math.sign(dx))
  else if (dy < 22) action()
}
$('world').onpointercancel = () => (touch = null)
function frame(now) {
  requestAnimationFrame(frame)
  if (mode !== 'play') return
  let dt = clamp((now - prev) / 1000, 0, 0.1)
  prev = now
  clock += dt
  while (dt > 0 && mode === 'play') {
    let d = Math.min(dt, 1 / 60)
    tick(d)
    dt -= d
  }
  render()
}
requestAnimationFrame(frame)
