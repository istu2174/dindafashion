// Builds the 3D clothes in public/models. Each pattern is cut flat, sewn front to back, hung and dropped under gravity
// (position based cloth), so the folds come from the cloth itself. Run: node scripts/drape.ts [name]
import { mkdirSync, writeFileSync } from 'node:fs'

type P = [number, number]
/** Right half of the front, from the neck down to the hem. true = sewn to the back, false = an open edge. */
type Edge = { to: P; sewn: boolean; via?: P }
type Pattern = {
  neck: number // depth of the front neckline
  start: P
  edges: Edge[]
  openFront?: boolean
  clips?: number // trousers hang from clips at this half width
  gathers?: { y: number; band: number; by: number; x?: [number, number] }[]
  bend: number
  air: number
  fuller?: [from: number, top: number, hem: number, pleat: number] // below a seam: cloth per width at the top and hem, pleat width
}

const STEP = 5
const PATTERNS: Record<string, Pattern> = {
  gamis: {
    neck: 16, start: [21, 0], bend: 3e-5, fuller: [-127, 1.45, 1.35, 23], air: 420,
    edges: [
      { to: [60, -15], sewn: true }, { to: [172, -138], sewn: true, via: [94, -44] }, { to: [147, -163], sewn: false }, { to: [56, -64], sewn: true },
      { to: [52, -122], sewn: true, via: [50, -92] }, { to: [128, -287], sewn: true, via: [84, -200] }, { to: [0, -322], sewn: false, via: [66, -322] },
    ],
    gathers: [{ y: -122, band: 5, by: 0.74, x: [0, 70] }],
  },
  abaya: {
    neck: 13, start: [21, 0], bend: 3e-5, fuller: [-80, 1.02, 1.28, 34], air: 420,
    edges: [
      { to: [62, -14], sewn: true }, { to: [176, -126], sewn: true, via: [106, -44] }, { to: [134, -168], sewn: false }, { to: [64, -72], sewn: true },
      { to: [138, -302], sewn: true, via: [86, -190] }, { to: [0, -326], sewn: false, via: [72, -326] },
    ],
  },
  tunik: {
    neck: 18, start: [23, 0], bend: 3e-5, fuller: [-113, 1.4, 1.2, 21], air: 420,
    edges: [
      { to: [60, -15], sewn: true }, { to: [150, -114], sewn: true, via: [92, -42] }, { to: [128, -134], sewn: false }, { to: [57, -62], sewn: true },
      { to: [54, -108], sewn: true, via: [52, -86] }, { to: [94, -196], sewn: true, via: [70, -150] }, { to: [0, -214], sewn: false, via: [48, -214] },
    ],
    gathers: [{ y: -108, band: 5, by: 0.82, x: [0, 70] }],
  },
  outer: {
    neck: 9, start: [21, 0], bend: 3e-5, air: 420, openFront: true,
    edges: [
      { to: [61, -14], sewn: true }, { to: [170, -134], sewn: true, via: [94, -42] }, { to: [142, -158], sewn: false }, { to: [58, -66], sewn: true },
      { to: [92, -292], sewn: true, via: [64, -180] }, { to: [0, -300], sewn: false, via: [46, -300] },
    ],
  },
  bawahan: {
    neck: 0, start: [62, 0], bend: 3e-5, fuller: [-14, 1.22, 1.1, 25], air: 420, clips: 37,
    edges: [
      { to: [104, -272], sewn: true, via: [78, -120] }, { to: [9, -280], sewn: false, via: [56, -281] }, { to: [0, -84], sewn: true, via: [4, -170] },
    ],
    gathers: [{ y: -4, band: 10, by: 0.66 }],
  },
}

let seed = 7
const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 16 & 0x7fff) / 0x7fff
const len = (a: P, b: P) => Math.hypot(a[0] - b[0], a[1] - b[1])
const key = (p: P) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`

function outline(p: Pattern, back: boolean) {
  const half: { p: P; sewn: boolean }[] = []
  const walk = (a: P, e: Edge) => {
    const n = Math.max(1, Math.round((e.via ? len(a, e.via) + len(e.via, e.to) : len(a, e.to)) / STEP))
    for (let i = 0; i < n; i++) {
      const t = i / n
      const q: P = e.via
        ? [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * e.via[0] + t * t * e.to[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * e.via[1] + t * t * e.to[1]]
        : [a[0] + (e.to[0] - a[0]) * t, a[1] + (e.to[1] - a[1]) * t]
      half.push({ p: q, sewn: e.sewn || (i === 0 && half.length > 0 && half.at(-1)!.sewn) })
    }
    return e.to
  }
  const depth = back ? Math.min(p.neck, 5) : p.neck
  let at: P = walk([0, -depth], { to: p.start, sewn: false, via: [p.start[0] * 0.8, -depth] })
  const first = half.length
  for (const e of p.edges) at = walk(at, e)
  half[first].sewn = true
  half.push({ p: at, sewn: !!p.clips })
  if (p.openFront && !back) return [half] // two separate fronts, the other one is mirrored below
  const left = half.slice(1, p.clips ? undefined : -1).filter((h) => h.p[0] > 0.01).map((h) => ({ p: [-h.p[0], h.p[1]] as P, sewn: h.sewn })).reverse()
  return [[...half, ...left]]
}

const inside = (q: P, poly: P[]) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]]
    if (a[1] > q[1] !== b[1] > q[1] && q[0] < ((b[0] - a[0]) * (q[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c
  }
  return c
}

function delaunay(pts: P[]) {
  const n = pts.length
  const all: P[] = [...pts.map((p) => [p[0] + (rnd() - 0.5) * 1e-3, p[1] + (rnd() - 0.5) * 1e-3] as P), [-5000, -5000], [5000, -5000], [0, 6000]]
  type T = [number, number, number, number, number, number]
  const tri = (a: number, b: number, c: number): T => {
    const [ax, ay] = all[a], [bx, by] = all[b], [cx, cy] = all[c]
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    const x = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d
    const y = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d
    return [a, b, c, x, y, (ax - x) ** 2 + (ay - y) ** 2]
  }
  let tris = [tri(n, n + 1, n + 2)]
  for (let i = 0; i < n; i++) {
    const [x, y] = all[i]
    const rim = new Map<string, [number, number]>()
    tris = tris.filter((t) => {
      if ((x - t[3]) ** 2 + (y - t[4]) ** 2 >= t[5]) return true
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]] as const)
        if (!rim.delete(`${b},${a}`)) rim.set(`${a},${b}`, [a, b])
      return false
    })
    for (const [a, b] of rim.values()) tris.push(tri(a, b, i))
  }
  return tris.filter((t) => t[0] < n && t[1] < n && t[2] < n).map((t) => {
    const [a, b, c] = t
    const ccw = (all[b][0] - all[a][0]) * (all[c][1] - all[a][1]) - (all[b][1] - all[a][1]) * (all[c][0] - all[a][0]) > 0
    return ccw ? [a, b, c] : [a, c, b]
  })
}

function cut(p: Pattern) {
  const flat: P[] = [], side: number[] = [], tris: number[] = []
  const shared = new Map<string, number>()
  const add = (loop: { p: P; sewn: boolean }[], s: number, tag = '') => {
    const poly = loop.map((l) => l.p)
    const pts = [...poly]
    const xs = poly.map((q) => q[0]), ys = poly.map((q) => q[1])
    let row = 0
    for (let y = Math.min(...ys); y < Math.max(...ys); y += STEP * 0.866, row++)
      for (let x = Math.min(...xs) + (row % 2) * STEP * 0.5; x < Math.max(...xs); x += STEP) {
        const q: P = [x + (rnd() - 0.5) * STEP * 0.22, y + (rnd() - 0.5) * STEP * 0.22]
        if (inside(q, poly) && poly.every((b) => len(b, q) > STEP * 0.62)) pts.push(q)
      }
    const map = pts.map((q, i) => {
      const k = key(q)
      if (i < loop.length && loop[i].sewn) {
        const old = shared.get(k)
        if (old !== undefined) return (side[old] = 0, old)
        shared.set(k, flat.length)
      }
      flat.push(q)
      side.push(s)
      return flat.length - 1
    })
    for (const t of delaunay(pts)) {
      const c: P = [(pts[t[0]][0] + pts[t[1]][0] + pts[t[2]][0]) / 3, (pts[t[0]][1] + pts[t[1]][1] + pts[t[2]][1]) / 3]
      if (!inside(c, poly)) continue
      const [a, b, d] = t.map((i) => map[i])
      tris.push(...(s > 0 ? [a, b, d] : [a, d, b]))
    }
  }
  for (const loop of outline(p, false)) {
    add(loop, 1)
    if (p.openFront) add(loop.map((l) => ({ p: [-l.p[0], l.p[1]] as P, sewn: l.sewn })).reverse(), 1)
  }
  for (const loop of outline(p, true)) add(loop, -1)
  return { flat, side, tris }
}

/** The hanger as capsules. Keep in step with the mesh in components/rack.ts. */
const HANGER: [number, number, number][] = [[-57, -20.5, 0], [-30, -10, 0], [0, -4.5, 0], [30, -10, 0], [57, -20.5, 0]]
const HANGER_R = 5

function drape(name: string) {
  const p = PATTERNS[name]
  const { flat, side, tris } = cut(p)
  const n = flat.length
  const x = new Float64Array(n * 3), prev = new Float64Array(n * 3), v = new Float64Array(n * 3), w = new Float64Array(n).fill(1)
  for (let i = 0; i < n; i++) {
    x[i * 3] = flat[i][0]
    x[i * 3 + 1] = flat[i][1] + (p.clips ? 0 : 1.5)
    x[i * 3 + 2] = side[i] * (p.clips ? 3 : 5.5) + (rnd() - 0.5) * 1.6
    if (p.fuller && flat[i][1] < p.fuller[0] && side[i] && (flat[i][1] < -175 || Math.abs(flat[i][0]) < 90)) {
      const [from, , , pleat] = p.fuller
      x[i * 3 + 2] += side[i] * Math.min(1, (from - flat[i][1]) / 14) * Math.min(pleat, 24) * 0.22 * (1 + Math.sin((flat[i][0] / pleat) * 2 * Math.PI))
    }
    if (p.clips && flat[i][1] > -2 && Math.abs(Math.abs(flat[i][0]) - p.clips / 0.7) < STEP * 0.8) {
      w[i] = 0
      x[i * 3] = Math.sign(flat[i][0]) * (p.clips + (Math.abs(flat[i][0]) - p.clips / 0.7) * 0.6)
      x[i * 3 + 2] = side[i] * 1.4
    }
  }
  // stretch along every edge, bending across every pair of triangles
  const edges = new Map<string, number[]>()
  for (let t = 0; t < tris.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const a = tris[t + k], b = tris[t + ((k + 1) % 3)], c = tris[t + ((k + 2) % 3)]
      const id = a < b ? `${a},${b}` : `${b},${a}`
      edges.set(id, [...(edges.get(id) ?? [a, b]), c])
    }
  const A: number[] = [], B: number[] = [], L: number[] = [], C: number[] = []
  const near = Array.from({ length: n }, () => new Set<number>())
  const foot = Math.min(...flat.map((q) => q[1]))
  const span2 = (a: number, b: number) => {
    const y = (flat[a][1] + flat[b][1]) / 2, [from, top, hem] = p.fuller ?? [0, 1, 1]
    const sleeve = y > -175 && Math.abs(flat[a][0] + flat[b][0]) > 200
    const wide = y < from && !sleeve ? top + (hem - top) * ((from - y) / (from - foot)) : 1
    return Math.hypot((flat[a][0] - flat[b][0]) * wide, flat[a][1] - flat[b][1])
  }
  for (const [a, b, c, d] of edges.values()) {
    let rest = span2(a, b)
    const my = (flat[a][1] + flat[b][1]) / 2, mx = Math.abs(flat[a][0] + flat[b][0]) / 2
    for (const g of p.gathers ?? []) {
      const level = Math.abs(flat[a][0] - flat[b][0]) / (rest || 1)
      if (Math.abs(my - g.y) < g.band && mx >= (g.x?.[0] ?? 0) && mx <= (g.x?.[1] ?? 999)) rest *= 1 - (1 - g.by) * level
    }
    A.push(a); B.push(b); L.push(rest); C.push(2e-9)
    near[a].add(b); near[b].add(a)
    if (d !== undefined) { A.push(c); B.push(d); L.push(span2(c, d) || STEP); C.push(p.bend); near[c].add(d); near[d].add(c) }
  }
  const apart = near.map((s) => new Set([...s].flatMap((j) => [j, ...near[j]]))) // neighbours never push each other away
  // seam edges join two panels, so their opposite corners sit on top of each other when flat: let them fold freely
  for (let i = 0; i < A.length; i++) if (C[i] === p.bend && side[A[i]] * side[B[i]] < 0) C[i] = 1
  const order = A.map((_, i) => i).sort(() => rnd() - 0.5)

  const SUB = 14, dt = 1 / 60 / SUB, G = -1500, THICK = STEP * 0.5
  const frames = 420
  for (let f = 0; f < frames; f++) {
    const calm = f > frames * 0.72
    const pairs: number[] = []
    const grid = new Map<number, number[]>()
    const cell = STEP * 0.95
    const hash = (a: number, b: number, c: number) => (a + 200) * 1048576 + (b + 200) * 1024 + (c + 200)
    for (let i = 0; i < n; i++) {
      const h = hash(Math.floor(x[i * 3] / cell), Math.floor(x[i * 3 + 1] / cell), Math.floor(x[i * 3 + 2] / cell))
      const g = grid.get(h)
      g ? g.push(i) : grid.set(h, [i])
    }
    for (let i = 0; i < n; i++) {
      const [a, b, c] = [0, 1, 2].map((k) => Math.floor(x[i * 3 + k] / cell))
      for (let da = -1; da < 2; da++) for (let db = -1; db < 2; db++) for (let dc = -1; dc < 2; dc++)
        for (const j of grid.get(hash(a + da, b + db, c + dc)) ?? []) if (j > i && !apart[i].has(j)) pairs.push(i, j)
    }
    // air inside the piece, so front and back do not stick together
    const puff = new Float64Array(n * 3), air = (f < 120 ? 1 : f < 260 ? 0.8 : 0.5) * p.air
    for (let t = 0; t < tris.length; t += 3) {
      const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3]
      const u = [0, 1, 2].map((k) => x[b + k] - x[a + k]), q = [0, 1, 2].map((k) => x[c + k] - x[a + k])
      const m = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]]
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) puff[i + k] += (m[k] / (STEP * STEP * 5.2)) * air
    }
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        if (!w[i]) continue
        const o = i * 3
        v[o + 1] += G * dt
        // a breath of air keeps the first seconds from settling into a flat, symmetrical sheet
        if (f < 150) v[o + 2] += Math.sin(x[o] * 0.07 + f * 0.05) * Math.cos(x[o + 1] * 0.02 + f * 0.03) * 60 * dt + side[i] * 60 * dt
        for (let k = 0; k < 3; k++) v[o + k] += puff[o + k] * dt
        for (let k = 0; k < 3; k++) { prev[o + k] = x[o + k]; x[o + k] += v[o + k] * dt }
      }
      for (const e of order) {
        const a = A[e] * 3, b = B[e] * 3, wa = w[A[e]], wb = w[B[e]]
        if (!(wa + wb)) continue
        const dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const k = (L[e] - d) / (wa + wb + C[e] / (dt * dt)) / d
        x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa
        x[b] -= dx * k * wb; x[b + 1] -= dy * k * wb; x[b + 2] -= dz * k * wb
      }
      for (let q = 0; q < pairs.length; q += 2) {
        const a = pairs[q] * 3, b = pairs[q + 1] * 3, wa = w[pairs[q]], wb = w[pairs[q + 1]]
        const dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2]
        const d2 = dx * dx + dy * dy + dz * dz
        if (d2 >= THICK * THICK || !d2 || !(wa + wb)) continue
        const d = Math.sqrt(d2), k = ((THICK - d) / d / (wa + wb)) * 0.6
        x[a] += dx * k * wa; x[a + 1] += dy * k * wa; x[a + 2] += dz * k * wa
        x[b] -= dx * k * wb; x[b + 1] -= dy * k * wb; x[b + 2] -= dz * k * wb
      }
      if (!p.clips)
        for (let i = 0; i < n; i++) {
          const o = i * 3
          if (x[o + 1] < -40 || Math.abs(x[o]) > 70) continue
          for (let h = 0; h < HANGER.length - 1; h++) {
            const [ax, ay] = HANGER[h], [bx, by] = HANGER[h + 1]
            const t = Math.max(0, Math.min(1, ((x[o] - ax) * (bx - ax) + (x[o + 1] - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
            const cx = ax + (bx - ax) * t, cy = ay + (by - ay) * t
            const dx = x[o] - cx, dy = x[o + 1] - cy, dz = x[o + 2]
            const d = Math.hypot(dx, dy, dz) || 1e-6
            if (d >= HANGER_R + 0.8) continue
            const k = (HANGER_R + 0.8 - d) / d
            x[o] += dx * k; x[o + 1] += dy * k; x[o + 2] += dz * k
            for (let m = 0; m < 3; m++) prev[o + m] += (x[o + m] - prev[o + m]) * 0.8 // grip
          }
        }
      const drag = calm ? 0.975 : 0.9985
      for (let o = 0; o < n * 3; o++) v[o] = Math.max(-500, Math.min(500, ((x[o] - prev[o]) / dt) * drag))
    }
  }

  // light smoothing hides the particle spacing
  for (let pass = 0; pass < 8; pass++) {
    const c = x.slice()
    const f = pass % 2 ? -0.34 : 0.33
    for (let i = 0; i < n; i++) {
      const ring = [...near[i]]
      for (let k = 0; k < 3; k++) x[i * 3 + k] = c[i * 3 + k] + f * (ring.reduce((s, j) => s + c[j * 3 + k], 0) / ring.length - c[i * 3 + k])
    }
  }

  // seams pucker more than cloth this coarse can show, so relax them along their own line
  const line = side.map(() => [] as number[])
  for (const [a, b] of edges.values()) if (!side[a] && !side[b]) { line[a].push(b); line[b].push(a) }
  const moved = x.slice()
  for (let pass = 0; pass < 30; pass++) {
    const c = moved.slice()
    for (let i = 0; i < n; i++) if (line[i].length === 2) for (let k = 0; k < 3; k++) moved[i * 3 + k] = c[i * 3 + k] * 0.4 + 0.3 * (c[line[i][0] * 3 + k] + c[line[i][1] * 3 + k])
  }
  for (let o = 0; o < n * 3; o++) moved[o] -= x[o]
  for (let pass = 0; pass < 10; pass++) { // and let the cloth beside them follow
    const c = moved.slice()
    for (let i = 0; i < n; i++) if (line[i].length !== 2) for (let k = 0; k < 3; k++) moved[i * 3 + k] = ([...near[i]].reduce((s, j) => s + c[j * 3 + k], 0) / near[i].size) * 0.94
  }
  for (let o = 0; o < n * 3; o++) x[o] += moved[o]

  const nor = new Float64Array(n * 3), area = new Float64Array(n)
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3]
    const u = [0, 1, 2].map((k) => x[b + k] - x[a + k]), q = [0, 1, 2].map((k) => x[c + k] - x[a + k])
    const m = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]]
    for (const i of [a, b, c]) { for (let k = 0; k < 3; k++) nor[i + k] += m[k]; area[i / 3] += Math.hypot(m[0], m[1], m[2]) / 6 }
  }
  const ao = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const o = i * 3, l = Math.hypot(nor[o], nor[o + 1], nor[o + 2]) || 1
    let s = 0
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const dx = x[j * 3] - x[o], dy = x[j * 3 + 1] - x[o + 1], dz = x[j * 3 + 2] - x[o + 2]
      const d2 = dx * dx + dy * dy + dz * dz
      if (d2 > 2500) continue
      const c = (dx * nor[o] + dy * nor[o + 1] + dz * nor[o + 2]) / l / Math.sqrt(d2)
      if (c > 0.08) s += (c * area[j]) / (Math.PI * d2 + area[j])
    }
    ao[i] = Math.round(255 * Math.max(0.12, 1 / (1 + 1.5 * s)))
  }

  // how far each point is from an open edge (hem, cuff, neck) and from a seam, for the stitching
  const open: [...P, number][] = [], seam: [...P, number][] = []
  for (const [a, b, , d] of edges.values()) {
    const list = d === undefined ? open : side[a] === 0 && side[b] === 0 ? seam : null
    for (let t = 0; list && t < 1; t += 0.25) list.push([flat[a][0] + (flat[b][0] - flat[a][0]) * t, flat[a][1] + (flat[b][1] - flat[a][1]) * t, side[a] || side[b]])
  }
  const reach = (list: [...P, number][], q: P, s: number) =>
    Math.round(255 * Math.min(1, list.reduce((m, o) => (o[2] * s < 0 ? m : Math.min(m, Math.hypot(o[0] - q[0], o[1] - q[1]))), 99) / 24))

  // u32 vertices, u32 indices, then i16 xyz (1/64), i16 pattern xy (1/64), u16 indices, i8 side, u8 occlusion, u8 edge distance, u8 seam distance (255 is 24)
  const buf = Buffer.alloc(8 + n * 10 + tris.length * 2 + n * 4)
  buf.writeUInt32LE(n, 0)
  buf.writeUInt32LE(tris.length, 4)
  let at = 8
  for (let o = 0; o < n * 3; o++, at += 2) buf.writeInt16LE(Math.round(x[o] * 64), at)
  for (const q of flat) for (const c of q) { buf.writeInt16LE(Math.round(c * 64), at); at += 2 }
  for (const t of tris) { buf.writeUInt16LE(t, at); at += 2 }
  for (const s of side) buf.writeInt8(s, at++)
  for (const a of ao) buf.writeUInt8(a, at++)
  for (const list of [open, seam]) flat.forEach((q, i) => buf.writeUInt8(reach(list, q, side[i]), at++))
  if (x.some((c) => !Number.isFinite(c) || Math.abs(c) > 500)) throw new Error(`${name}: the cloth blew up`)
  mkdirSync('public/models', { recursive: true })
  writeFileSync(`public/models/${name}.bin`, buf)
  const ys = flat.map((_, i) => x[i * 3 + 1]), xs = flat.map((_, i) => x[i * 3]), zs = flat.map((_, i) => x[i * 3 + 2])
  const span = (a: number[]) => `${Math.min(...a).toFixed(0)}..${Math.max(...a).toFixed(0)}`
  console.log(name, n, 'vertices', tris.length / 3, 'triangles', (buf.length / 1024).toFixed(0) + ' KB', 'x', span(xs), 'y', span(ys), 'z', span(zs))
}

for (const name of process.argv[2] ? [process.argv[2]] : Object.keys(PATTERNS)) drape(name)
