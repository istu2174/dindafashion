// Draws the tile pattern and the arch used as static backgrounds. Rerun after a change: node scripts/motif.ts
import { writeFileSync } from 'node:fs'

const P = 168, A = P / 2, TH = (67.5 * Math.PI) / 180 // tile size, octagon apothem, angle of a line against the tile edge
const f = (n: number) => +n.toFixed(2)

/** Star lines inside a regular polygon: from every edge midpoint two rays run to the corner bisectors. */
function star(cx: number, cy: number, sides: number, apothem: number, turn: number) {
  const half = Math.PI / sides, T = Math.tan(half), t = (apothem * T) / (Math.cos(TH) + T * Math.sin(TH))
  const r = Math.hypot(apothem - t * Math.sin(TH), t * Math.cos(TH))
  return 'M' + Array.from({ length: sides * 2 }, (_, i) => {
    const a = turn + i * half, d = i % 2 ? r : apothem
    return `${f(cx + Math.cos(a) * d)} ${f(cy + Math.sin(a) * d)}`
  }).join('L') + 'Z'
}
/** The khatam: two squares, one turned by 45 degrees. */
const khatam = (cx: number, cy: number, r: number) => [0, Math.PI / 4].map((o) =>
  'M' + [0, 1, 2, 3].map((i) => `${f(cx + Math.cos(o + (i * Math.PI) / 2) * r)} ${f(cy + Math.sin(o + (i * Math.PI) / 2) * r)}`).join('L') + 'Z').join('')

const side = P / (1 + Math.SQRT2)
const big = star(A, A, 8, A, 0)
const small = [[0, 0], [P, 0], [0, P], [P, P]].map(([x, y]) => star(x, y, 4, side / 2, Math.PI / 4)).join('')
const heart = khatam(A, A, 25)
for (const [name, color, opacity] of [['hijau', '#0e4a3a', 0.3], ['emas', '#d9b871', 0.5]] as const)
  writeFileSync(`public/motif-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${P}" height="${P}" viewBox="0 0 ${P} ${P}"><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${P}" height="${P}"><g fill="none" stroke-linecap="square" stroke-linejoin="miter"><path d="${big}${small}${heart}" stroke="#fff" stroke-width="5"/><path d="${big}${small}${heart}" stroke="#000" stroke-width="2.4"/></g></mask><g fill="${color}" opacity="${opacity}"><path d="${small}" opacity=".3"/><path d="${khatam(A, A, 14)}" opacity=".6"/><rect width="${P}" height="${P}" mask="url(#m)"/></g></svg>\n`)

// The sides run on for a long way, so the same file fits short and tall openings: CSS scales it to the width and cuts the bottom.
const arch = (i: number) => {
  const x = (v: number) => f(200 + ((v - 200) * (200 - i)) / 200), y = (v: number) => f(v + i * 1.25)
  return `M${x(0)} 4000V${y(225)}C${x(0)} ${y(120)} ${x(82)} ${y(82)} ${x(146)} ${y(48)}C${x(176)} ${y(32)} ${x(194)} ${y(18)} ${x(200)} ${y(0)}C${x(206)} ${y(18)} ${x(224)} ${y(32)} ${x(254)} ${y(48)}C${x(318)} ${y(82)} ${x(400)} ${y(120)} ${x(400)} ${y(225)}V4000`
}
writeFileSync('public/arch.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 3600"><path d="${arch(1)}" fill="#fafbf7" stroke="#a8843f" stroke-width="2"/><path d="${arch(10)}" fill="none" stroke="#a8843f" stroke-opacity=".55"/></svg>\n`)
writeFileSync('app/icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${khatam(32, 32, 31)}" fill="#0e4a3a"/><path d="${khatam(32, 32, 19)}" fill="#d9b871"/><path d="${khatam(32, 32, 10)}" fill="#0e4a3a"/></svg>\n`)
writeFileSync('public/icon-star.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="${khatam(32, 32, 31)}" fill="#0e4a3a"/><path d="${khatam(32, 32, 27)}" fill="none" stroke="#d9b871" stroke-width=".8"/></svg>\n`)
