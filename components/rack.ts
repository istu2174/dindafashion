import * as THREE from 'three'

// Draws every [data-kind] rail element in 3D on one canvas that covers the viewport. One world unit is one CSS pixel,
// so pieces line up with the page. The cloth comes from scripts/drape.ts, the sway is added in the vertex shader.
const KIND: Record<string, { id: number; drop: number; scale: number; long: number }> = {
  gamis: { id: 0, drop: 40, scale: 1, long: 322 },
  abaya: { id: 1, drop: 40, scale: 1.02, long: 331 },
  outer: { id: 2, drop: 40, scale: 1.04, long: 303 },
  tunik: { id: 3, drop: 40, scale: 1.22, long: 214 },
  bawahan: { id: 4, drop: 34, scale: 1.14, long: 283 },
}
const RAIL = 2.7, PAD = 80, FAR = 2400

const SWAY_PARS = 'uniform vec4 uLag; uniform vec4 uWind;'
const SWAY = `
  float sd=clamp((-position.y-uWind.z)/uWind.w,0.,1.), sq=sd*sd;
  float sa=uLag.y*sq, sc=cos(sa), ss=sin(sa);
  float sp=position.x*.034+position.y*.021-uWind.x*.9, sp2=position.x*.061-position.y*.03-uWind.x*1.4;
  float sw=(sin(sp)+.5*sin(sp2))*sq*uWind.y;
`
const SWAY_NORMAL = `${SWAY}
  objectNormal.xz=mat2(sc,-ss,ss,sc)*objectNormal.xz;
  objectNormal.xy-=objectNormal.z*uWind.y*sq*(cos(sp)*vec2(.034,.021)+.5*cos(sp2)*vec2(.061,-.03));
  objectNormal.y+=(objectNormal.x*uLag.x+objectNormal.z*uLag.z)*sd*1.1; objectNormal=normalize(objectNormal);`
const SWAY_POS = `
  transformed.xz=mat2(sc,-ss,ss,sc)*transformed.xz;
  transformed.x+=uLag.x*sq*uWind.w*.6; transformed.z+=uLag.z*sq*uWind.w*.6+sw;
  transformed.y+=(uLag.x*uLag.x+uLag.z*uLag.z)*sq*uWind.w*.3;`

// Seams, hems, buttons and trim, drawn in pattern space. vCut is the distance to an open edge, the distance to a seam, and front or back.
const DETAIL_PARS = 'varying vec2 vFlat; varying vec3 vCut; float ruler(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f,w+f,abs(d));}'
const DETAIL = `
  float gEdge=ruler(vCut.x-3.6,.22), along=vFlat.x+vFlat.y*1.3;
  float groove=max(gEdge*(.45+.55*step(.35,fract(along*.55))),ruler(vCut.y,.3)*.8)*.34+ruler(vCut.x,.5)*.12, gloss=0.;
  vec3 ink=diffuseColor.rgb; float ax=abs(vFlat.x), front=step(.02,vCut.z), lum=dot(ink,vec3(.3,.59,.11));
  #if KIND==0
    float sash=smoothstep(5.6,5.2,abs(vFlat.y+122.))*step(ax,72.); ink=mix(ink,ink*.62+.012,sash); gloss=sash*.2;
    groove+=ruler(abs(vFlat.y+122.)-5.4,.3)*.4*step(ax,72.);
    groove+=front*ruler(ax-3.4,.2)*step(-74.,vFlat.y)*.35;
    vec2 bq=vec2(vFlat.x,mod(vFlat.y+22.,9.)-4.5); float bd=length(bq), bt=front*(1.-smoothstep(1.35,1.6,bd))*step(-67.,vFlat.y)*step(vFlat.y,-22.);
    ink=mix(ink,mix(vec3(.86,.8,.74),ink,.25),bt); groove+=front*ruler(bd-1.75,.25)*.35*step(-67.,vFlat.y)*step(vFlat.y,-22.); gloss+=bt*.5;
  #elif KIND==1
    float band=smoothstep(.3,.6,vCut.x-4.6)*smoothstep(.3,.6,11.4-vCut.x)*step(-175.,vFlat.y)*max(step(100.,ax),step(-40.,vFlat.y)*step(ax,40.));
    float plack=front*smoothstep(.3,.6,5.2-ax)*smoothstep(.3,.6,ax-1.2)*step(vFlat.y,-13.);
    float u=plack>0.?vFlat.y:ax>60.?(ax+vFlat.y)*.707:vFlat.x, w=plack>0.?ax-3.2:(vCut.x-8.)*.6;
    float lace=max(ruler(w-sin(u*.8)*1.5,.28),ruler(w+sin(u*.8)*1.5,.28)); lace=max(lace,1.-smoothstep(.45,.7,length(vec2(mod(u,3.927)-1.96,w*1.1))));
    float gold=max(band*step(abs(w),2.),plack)*lace; ink=mix(ink,vec3(.62,.42,.2),gold*.85); gloss=gold*.45;
    groove+=front*ruler(vFlat.x,.22)*.5;
  #elif KIND==3
    groove+=front*ruler(ax-3.6,.2)*step(-72.,vFlat.y)*.4+front*step(ax,3.6)*ruler(vFlat.y+72.,.25)*.4;
    vec2 bq=vec2(vFlat.x,mod(vFlat.y+18.,11.)-5.5); float bd=length(bq), hole=1.-smoothstep(.22,.36,length(abs(bq)-.5));
    float on=front*step(-71.,vFlat.y)*step(vFlat.y,-18.), bt=on*(1.-smoothstep(1.7,1.95,bd));
    ink=mix(ink,vec3(.83,.78,.7)*(1.-.7*hole),bt); groove+=on*ruler(bd-2.2,.3)*.35; gloss=bt*.4;
  #elif KIND==4
    groove+=ruler(vFlat.y+11.,.25)*.45+front*ruler(vFlat.x,.22)*step(-84.,vFlat.y)*.4;
    groove+=front*ruler(ax-74.+(-vFlat.y-12.)*.16,.3)*step(-62.,vFlat.y)*step(vFlat.y,-11.)*.4;
  #endif
  diffuseColor.rgb=ink*(1.-clamp(groove,0.,.6))+groove*.02*step(lum,.03);
`

type Piece = {
  el: HTMLElement; kind: string; root: any; swing: any; turn: any; cloth: any; mat: any; lag: any; wind: any
  a: number[]; v: number[]; b: number[]; w: number[] // swing z, turn y, push x: hanger angle and speed, cloth lag and speed
  slide: number; rest: number; face: number; seen: boolean; hover: boolean; drag: number | null; rail: [number, number]; fresh: boolean
}

/** Weave plus faint crumple, as a tiling normal map. */
function weave() {
  const n = 256, h = new Float32Array(n * n), px = new Uint8Array(n * n * 4)
  let seed = 5
  const rnd = () => (((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 16) & 0x7fff) / 0x7fff
  const slub = Array.from({ length: 128 }, () => 0.75 + rnd() * 0.5)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const tx = x >> 2, ty = y >> 2, over = (tx + ty) & 1
      const u = ((x & 3) + 0.5) / 4, v = ((y & 3) + 0.5) / 4
      h[y * n + x] = (over ? Math.sin(v * Math.PI) * slub[ty] : Math.sin(u * Math.PI) * slub[tx + 64]) * 0.9 + rnd() * 0.25
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const at = (a: number, b: number) => h[((b + n) % n) * n + ((a + n) % n)]
      const dx = (at(x - 1, y) - at(x + 1, y)) * 0.9, dy = (at(x, y - 1) - at(x, y + 1)) * 0.9, l = Math.hypot(dx, dy, 1)
      px.set([128 + (dx / l) * 127, 128 + (dy / l) * 127, 128 + 127 / l, 255], (y * n + x) * 4)
    }
  const t = new THREE.DataTexture(px, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.needsUpdate = true
  return t
}

/** Long softboxes in a dark room, so metal gets streaks instead of a flat grey. */
function studio(renderer: any) {
  const room = new THREE.Scene()
  room.background = new THREE.Color(0x2a2628)
  const box = (color: number, power: number, w: number, h: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }))
    m.position.set(x, y, z)
    m.lookAt(0, 0, 0)
    room.add(m)
  }
  box(0xfff8f0, 9, 5, 9, -8, 4, 5)
  box(0xffe9e2, 3.2, 3, 10, 9, 1, 3)
  box(0xffffff, 5, 12, 3, 0, 9, 2)
  box(0xffb9c0, 1.4, 12, 4, 0, -2, -9)
  box(0xfff0dc, 1, 14, 5, 0, -9, 3)
  const gen = new THREE.PMREMGenerator(renderer)
  const map = gen.fromScene(room, 0.03).texture
  gen.dispose()
  return map
}

/** One round of Loop subdivision. The first three numbers of a vertex are its position, the others are only averaged. */
function smooth(v: number[][], tri: ArrayLike<number>) {
  const n = v.length, verts = v.map((p) => p.slice()), faces: number[] = []
  const edges = new Map<number, number[]>() // a, b, the far corners
  for (let t = 0; t < tri.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = tri[t + k], b = tri[t + ((k + 1) % 3)], id = Math.min(a, b) * n + Math.max(a, b)
      const e = edges.get(id)
      if (e) e.push(tri[t + ((k + 2) % 3)]); else edges.set(id, [a, b, tri[t + ((k + 2) % 3)]])
    }
  const ring: number[][] = v.map(() => []), rim: number[][] = v.map(() => [])
  const mid = new Map<number, number>()
  for (const [id, [a, b, c, d]] of edges) {
    const m = v[a].map((x, i) => (x + v[b][i]) / 2)
    if (d !== undefined) for (let i = 0; i < 3; i++) m[i] = m[i] * 0.75 + (v[c][i] + v[d][i]) / 8
    else { rim[a].push(b); rim[b].push(a) }
    ring[a].push(b); ring[b].push(a)
    mid.set(id, verts.push(m) - 1)
  }
  for (let a = 0; a < n; a++) {
    const open = rim[a].length >= 2, r = open ? rim[a].slice(0, 2) : ring[a]
    const w = open ? 1 / 8 : r.length === 3 ? 3 / 16 : 3 / (8 * r.length)
    for (let i = 0; i < 3; i++) verts[a][i] = v[a][i] * (1 - w * r.length) + w * r.reduce((s, b) => s + v[b][i], 0)
  }
  for (let t = 0; t < tri.length; t += 3) {
    const c = [tri[t], tri[t + 1], tri[t + 2]]
    const [ab, bc, ca] = [0, 1, 2].map((k) => mid.get(Math.min(c[k], c[(k + 1) % 3]) * n + Math.max(c[k], c[(k + 1) % 3]))!)
    faces.push(c[0], ab, ca, ab, c[1], bc, ca, bc, c[2], ab, bc, ca)
  }
  return { verts, faces }
}

async function load(kind: string) {
  const res = await fetch(`/models/${kind}.bin`)
  if (!res.ok) throw new Error(`model ${kind}: ${res.status}`)
  const b = await res.arrayBuffer()
  const [n, t] = new Uint32Array(b, 0, 2)
  const xyz = new Int16Array(b, 8, n * 3), flat = new Int16Array(b, 8 + n * 6, n * 2), tri = new Uint16Array(b, 8 + n * 10, t)
  const side = new Int8Array(b, 8 + n * 10 + t * 2, n), rest = new Uint8Array(b, 8 + n * 10 + t * 2 + n, n * 3)
  const v: number[][] = Array.from({ length: n }, (_, i) => [
    xyz[i * 3] / 64, xyz[i * 3 + 1] / 64 - KIND[kind].drop, xyz[i * 3 + 2] / 64, flat[i * 2] / 64, flat[i * 2 + 1] / 64,
    rest[i] / 255, (rest[n + i] / 255) * 24, (rest[2 * n + i] / 255) * 24, side[i],
  ])
  const { verts, faces } = smooth(v, tri)
  const g = new THREE.BufferGeometry()
  const put = (name: string, from: number, size: number, of = (x: number) => x) =>
    g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from({ length: verts.length * size }, (_, i) => of(verts[(i / size) | 0][from + (name === 'color' ? 0 : i % size)])), size))
  put('position', 0, 3)
  put('uv', 3, 2, (x) => x / 46)
  put('color', 5, 3)
  put('cut', 6, 3)
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(faces), 1))
  g.computeVertexNormals()
  return g
}

const tube = (pts: number[][], r: number, seg = 48) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 12)

export function startRack(host: HTMLElement, fail: () => void) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const cv = document.createElement('canvas')
  host.append(cv)
  const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  scene.environment = studio(renderer)
  scene.environmentIntensity = 0.5
  const camera = new THREE.PerspectiveCamera(20, 1, FAR - 700, FAR + 700)
  camera.position.z = FAR
  const sun = new THREE.DirectionalLight(0xfffaf3, 2.6)
  sun.castShadow = true
  sun.shadow.bias = -0.0012
  sun.shadow.normalBias = 0.9
  sun.shadow.radius = 2.2
  const rim = new THREE.DirectionalLight(0xffe4dc, 0.5)
  rim.position.set(900, 200, -500)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.26 }))
  wall.receiveShadow = true
  wall.material.onBeforeCompile = (s: any) => { // a wide blur, the piece hangs well off the wall
    const soft = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/shadow = \(\s*texture\( shadowMap[\s\S]*?\) \* 0\.2;/,
      'shadow=0.; for(int i=0;i<14;i++) shadow+=texture(shadowMap,vec3(shadowCoord.xy+vogelDiskSample(i,14,phi)*radius*9.,shadowCoord.z))/14.;')
    s.fragmentShader = s.fragmentShader.replace('#include <shadowmap_pars_fragment>', soft)
  }
  scene.add(sun, sun.target, rim, wall)

  const normalMap = weave()
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfcbc8, metalness: 1, roughness: 0.24, envMapIntensity: 2.2 })
  const wood = new THREE.MeshPhysicalMaterial({ color: 0x8a5a38, roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 1.6 })
  const pipe = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).rotateZ(Math.PI / 2)
  const ball = new THREE.SphereGeometry(1, 28, 18)

  // the hook rides the rail in the plane across it, and the hanger swivels under the hook
  const r = RAIL + 1.1
  const hook = (end: number) => tube([...Array.from({ length: 11 }, (_, i) => { const a = 3.7 - i * 0.39; return [0, Math.sin(a) * r, -Math.cos(a) * -r] }), [0, -r * 1.5, r * 0.42], [0, -r * 2.5, 0], [0, end, 0]], 0.95, 70)
  const hookGeo = hook(-44), hookShort = hook(-25)
  const woodGeo = tube([[-53, -20, 0], [-45, -16, 0], [-30, -10.4, 0], [-13, -5.4, 0], [0, -4, 0], [13, -5.4, 0], [30, -10.4, 0], [45, -16, 0], [53, -20, 0]], 3.1)
  const barGeo = tube([[-48, 9, 0], [0, 9, 0], [48, 9, 0]], 1.3)
  const clipGeo = new THREE.CapsuleGeometry(3.6, 9, 6, 20).scale(1, 1, 0.85)

  const models = new Map<string, any>() // kind to geometry, or to the promise while it loads
  const pieces = new Map<HTMLElement, Piece>()
  const rails: any[] = []

  const build = (el: HTMLElement, kind: string, geo: any): Piece => {
    const k = KIND[kind]
    const lag = new THREE.Vector4(), wind = new THREE.Vector4(Math.random() * 50, 0, k.drop + 24, k.long)
    const mat = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, vertexColors: true, roughness: 0.82, sheen: 0.55, sheenRoughness: 0.45, normalMap, normalScale: new THREE.Vector2(0.45, 0.45) })
    mat.defines.KIND = k.id
    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide })
    mat.onBeforeCompile = (s: any) => {
      Object.assign(s.uniforms, { uLag: { value: lag }, uWind: { value: wind } })
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY_PARS}`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${SWAY_NORMAL}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY_POS}\nvFlat=uv*46.;vCut=cut;`)
        .replace('#include <common>', '#include <common>\nattribute vec3 cut; varying vec2 vFlat; varying vec3 vCut;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${DETAIL_PARS}`)
        .replace('#include <color_fragment>', DETAIL + '#include <color_fragment>')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor-=gloss;')
    }
    depth.onBeforeCompile = (s: any) => {
      Object.assign(s.uniforms, { uLag: { value: lag }, uWind: { value: wind } })
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY_PARS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}${SWAY_POS}`)
    }
    const cloth = new THREE.Mesh(geo, mat)
    cloth.customDepthMaterial = depth
    const root = new THREE.Group(), swing = new THREE.Group(), turn = new THREE.Group()
    const add = (to: any, g: any, m: any, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); to.add(o); return o }
    turn.add(cloth)
    add(swing, kind === 'bawahan' ? hookShort : hookGeo, chrome)
    if (kind === 'bawahan') {
      add(turn, barGeo, chrome, 0, -k.drop)
      add(turn, clipGeo, chrome, -37, -k.drop + 3)
      add(turn, clipGeo, chrome, 37, -k.drop + 3)
    } else add(turn, woodGeo, wood, 0, -k.drop - 1.8)
    swing.add(turn)
    root.add(swing)
    root.traverse((o: any) => { o.castShadow = o.receiveShadow = true; o.frustumCulled = false })
    scene.add(root)
    const i = pieces.size
    const rest = [-0.2, 0.15, -0.1, 0.22, 0.08, -0.17][i % 6]
    const p: Piece = { el, kind, root, swing, turn, cloth, mat, lag, wind, a: [0, 0, 0], v: [0, 0, 0], b: [0, 0, 0], w: [0, 0, 0], slide: 0, rest, face: 0, seen: false, hover: false, drag: null, rail: [0, 0], fresh: true }
    return p
  }

  let W = 1, H = 1, ratio = Math.min(devicePixelRatio, 2), raf = 0, last = 0, clock = 0, pace = 16, lastY = scrollY, push = 0, born = 0, slow = 0
  let mx = -1e4, my = -1e4, mvx = 0
  const fit = () => {
    W = host.clientWidth
    H = cv.clientHeight
    renderer.setPixelRatio(ratio)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.fov = (Math.atan(H / 2 / FAR) * 360) / Math.PI
    camera.updateProjectionMatrix()
    wall.scale.set(W * 1.3, H * 1.3, 1)
    const c = sun.shadow.camera, R = Math.hypot(W, H) / 2 + 60
    Object.assign(c, { left: -W / 2 - 220, right: W / 2 + 80, top: H / 2 + 120, bottom: -H / 2 - 120, near: 1, far: 3000 })
    c.updateProjectionMatrix()
    const s = Math.min(renderer.capabilities.maxTextureSize, R > 700 ? 3072 : 2048)
    sun.shadow.mapSize.set(s, s)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
    sun.position.set(-520, 560, 1150)
    for (const p of pieces.values()) railOf(p)
    kick()
  }
  const railOf = (p: Piece) => {
    const s = getComputedStyle(p.el, '::before')
    p.rail = [parseFloat(s.left) || 0, parseFloat(s.right) || 0]
  }

  const within = (x: number, most: number) => Math.max(-most, Math.min(most, x))
  const spring = (dt: number, x: number, v: number, to: number, k: number, c: number): [number, number] => {
    v += ((to - x) * k - v * c) * dt
    return [x + v * dt, v]
  }

  const frame = (now: number) => {
    raf = 0
    if (renderer.getContext().isContextLost()) return
    const raw = now - last, ms = Math.min(raw, 50), dt = ms / 1000
    last = now
    clock += dt
    const els = [...document.querySelectorAll<HTMLElement>('.rail[data-kind]')].filter((e) => !e.closest('.lines'))
    for (const [el, p] of pieces) if (!el.isConnected || el.dataset.kind !== p.kind) { scene.remove(p.root); p.mat.dispose(); p.cloth.customDepthMaterial.dispose(); pieces.delete(el) }
    // Let the canvas travel with the page, so a late frame never makes pieces slip. A sticky piece wants a still canvas.
    const still = els.length > 0 && els.every((e) => { const s = e.closest('.stick'); return s && getComputedStyle(s).position === 'sticky' })
    cv.style.position = still ? 'fixed' : 'absolute'
    cv.style.transform = `translateY(${still ? -PAD : scrollY - PAD}px)`
    const dy = scrollY - lastY
    lastY = scrollY
    push += (within(dy * 0.0008, 0.035) - push) * Math.min(1, dt * 6)
    mvx *= Math.exp(-dt * 8)

    const lines: { y: number; x0: number; x1: number; s: number }[] = []
    let busy = false
    for (const el of els) {
      const q = el.getBoundingClientRect()
      const on = q.width > 0 && q.bottom > -PAD * 2 && q.top < H && q.right > -60 && q.left < W + 60
      let p = pieces.get(el)
      if (!p) {
        const kind = KIND[el.dataset.kind!] ? el.dataset.kind! : 'gamis'
        el.dataset.kind = kind
        if (!on) continue
        const geo = models.get(kind)
        if (!geo) models.set(kind, load(kind).then((g) => { models.set(kind, g); kick() }, (e) => { console.error(e); models.set(kind, 'bad') }))
        if (!geo?.isBufferGeometry) continue
        p = build(el, kind, geo)
        pieces.set(el, p)
        railOf(p)
        el.dataset.live = ''
      }
      p.root.visible = on
      if (!on) { p.seen = false; continue }
      busy = true
      const s = q.width / 300, railY = H / 2 - (q.top + PAD + q.height * 0.056), cx = q.left + q.width / 2 - W / 2
      if (!p.seen) {
        p.seen = true
        if (!calm) { p.slide = 34; p.v[0] = -0.28; p.v[1] = 0.5 }
      }
      p.slide *= Math.exp(-dt * 4.2)
      const color = new THREE.Color(el.dataset.color)
      if (calm || p.fresh) p.mat.color.copy(color)
      else p.mat.color.lerp(color, 1 - Math.exp(-dt * 7))
      p.fresh = false
      // a light cloth has a light sheen, a dark one picks up a little rose
      p.mat.sheenColor.copy(p.mat.color).lerp(new THREE.Color(0xfff0ea), 0.35)

      const near = mx > q.left - 30 && mx < q.right + 30 && my > q.top && my < q.bottom
      const ux = (mx - q.left) / q.width - 0.5
      const aim = p.drag !== null ? p.drag : p.face * Math.PI + (near ? ux * 0.3 : 0) + p.rest * (near ? 0.4 : 1)
      const nudge = near && p.drag === null ? within(mvx * 0.004, 0.035) : 0 // a brush of the pointer, about two degrees at most
      const n = calm ? 0 : Math.ceil(dt / 0.008), h = dt / (n || 1)
      for (let i = 0; i < n; i++) {
        ;[p.a[0], p.v[0]] = spring(h, p.a[0], p.v[0], nudge, 22, 4.6)
        ;[p.a[1], p.v[1]] = spring(h, p.a[1], p.v[1], aim, p.drag !== null ? 120 : 12, p.drag !== null ? 22 : 6.2)
        ;[p.a[2], p.v[2]] = spring(h, p.a[2], p.v[2], push, 22, 5.5)
        for (let j = 0; j < 3; j++) [p.b[j], p.w[j]] = spring(h, p.b[j], p.w[j], p.a[j], 24, 6)
      }
      if (calm) p.a[1] = p.b[1] = aim
      p.root.position.set(cx + p.slide * s, railY, 0)
      p.root.scale.setScalar(s * KIND[p.kind].scale)
      p.swing.rotation.set(p.a[2], 0, p.a[0])
      p.turn.rotation.y = p.a[1]
      // lag is in the turning frame of the hanger
      const lx = p.b[0] - p.a[0], lz = p.b[2] - p.a[2], c = Math.cos(p.a[1]), t = Math.sin(p.a[1])
      p.lag.set(within(lx * c - lz * t, 0.06), within(p.b[1] - p.a[1], 0.3), within(lx * t + lz * c, 0.06), 0)
      p.wind.x += dt
      p.wind.y = calm ? 0 : 0.9 + Math.min(0.8, Math.abs(p.v[1]) * 0.3)
      lines.push({ y: railY, x0: q.left + p.rail[0] - W / 2, x1: q.right - p.rail[1] - W / 2, s })
    }
    // one rail per row
    const rows: typeof lines = []
    for (const l of lines) {
      const same = rows.find((o) => Math.abs(o.y - l.y) < 2)
      if (same) { same.x0 = Math.min(same.x0, l.x0); same.x1 = Math.max(same.x1, l.x1) } else rows.push({ ...l })
    }
    rows.forEach((l, i) => {
      const g = (rails[i] ??= (() => {
        const g = new THREE.Group()
        g.add(new THREE.Mesh(pipe, chrome), new THREE.Mesh(ball, chrome), new THREE.Mesh(ball, chrome))
        g.traverse((o: any) => { o.castShadow = true; o.frustumCulled = false })
        scene.add(g)
        return g
      })())
      const x0 = Math.max(l.x0, -W / 2 - 220), x1 = Math.min(l.x1, W / 2 + 60), R = RAIL * l.s
      g.position.y = l.y
      g.children[0].position.x = (x0 + x1) / 2
      g.children[0].scale.set(x1 - x0, R, R)
      g.children[1].position.x = x0
      g.children[2].position.x = x1
      g.children[1].scale.setScalar(R * 1.9)
      g.children[2].scale.setScalar(R * 1.9)
    })
    rails.forEach((g, i) => (g.visible = i < rows.length))
    wall.position.z = -56 * (lines[0]?.s ?? 1)
    renderer.render(scene, camera)
    if (!calm && busy) {
      born ||= now
      pace += (ms - pace) * 0.04
      // steadily under 15 frames a second: use the drawn pieces. One long hitch, or a hidden tab, is not enough.
      slow = raw > 66 ? slow + Math.min(raw, 400) : Math.max(0, slow - raw * 3)
      if (slow > 4000) return lost()
      if (pace > 25 && ratio > 1 && now - born > 2500) { ratio = Math.max(1, ratio * 0.8); pace = 16; fit() } // slow GPU
    }
    if (busy && !calm) raf ||= requestAnimationFrame(frame)
  }
  const kick = () => { raf ||= requestAnimationFrame(frame) }

  const move = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') { mvx = within(mvx + e.movementX * 0.25, 9); mx = e.clientX; my = e.clientY }
    if (calm) kick()
  }
  const out = () => { mx = my = -1e4 }
  // drag a piece on the product page to see its back
  const down = (e: PointerEvent) => {
    const el = (e.target as Element).closest?.<HTMLElement>('.product-art .rail[data-live]')
    const p = el && pieces.get(el)
    if (!p) return
    el.setPointerCapture(e.pointerId)
    const x = e.clientX, from = p.a[1]
    p.drag = from
    const go = (m: PointerEvent) => { p.drag = from + (m.clientX - x) * 0.011; if (calm) kick() }
    const end = () => {
      p.face = Math.round((p.drag! + p.v[1] * 0.12) / Math.PI)
      p.drag = null
      el.removeEventListener('pointermove', go)
      el.removeEventListener('pointerup', end)
      el.removeEventListener('pointercancel', end)
      kick()
    }
    el.addEventListener('pointermove', go)
    el.addEventListener('pointerup', end)
    el.addEventListener('pointercancel', end)
  }
  const stop = () => {
    cancelAnimationFrame(raf)
    raf = -1
    sized.disconnect()
    swapped.disconnect()
    removeEventListener('scroll', kick, { capture: true })
    removeEventListener('pointermove', move)
    document.documentElement.removeEventListener('pointerleave', out)
    removeEventListener('pointerdown', down)
    cv.removeEventListener('webglcontextlost', lost)
    for (const p of pieces.values()) delete p.el.dataset.live
    renderer.dispose()
    renderer.forceContextLoss()
    cv.remove()
  }
  const lost = () => { stop(); fail() } // the drawn pieces take over until the next load
  const sized = new ResizeObserver((all) => (all.some((o) => o.target === cv) ? fit() : kick()))
  sized.observe(cv)
  sized.observe(document.body)
  const swapped = new MutationObserver(kick)
  swapped.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-color', 'data-kind'] })
  addEventListener('scroll', kick, { passive: true, capture: true })
  addEventListener('pointermove', move, { passive: true })
  document.documentElement.addEventListener('pointerleave', out)
  addEventListener('pointerdown', down)
  cv.addEventListener('webglcontextlost', lost)
  return stop
}
