import { useId } from 'react'
import { colorHex } from '@/lib/format.ts'

type Shape = { body: string; folds: string[]; trim: string[]; lift?: number }
const SHAPES: Record<string, Shape> = {
  gamis: {
    body: 'M128 44Q150 60 172 44L202 58Q214 66 219 88L246 204Q236 214 222 214L193 132Q188 156 194 176Q214 268 244 366Q198 384 150 384Q102 384 56 366Q86 268 106 176Q112 156 107 132L78 214Q64 214 54 204L81 88Q86 66 98 58Z',
    folds: ['M122 180Q108 280 86 374', 'M138 184Q132 290 124 382', 'M162 184Q168 290 176 382', 'M178 180Q192 280 214 374', 'M107 132Q102 110 108 92', 'M193 132Q198 110 192 92'],
    trim: ['M106 174Q150 186 194 174', 'M56 200Q66 208 80 208', 'M244 200Q234 208 220 208', 'M150 57V120'],
  },
  abaya: {
    body: 'M130 42Q150 58 170 42L200 56Q212 64 220 86L264 222Q246 240 220 236L200 160Q224 270 256 366Q204 386 150 386Q96 386 44 366Q76 270 100 160L80 236Q54 240 36 222L80 86Q88 64 100 56Z',
    folds: ['M112 150Q98 270 74 374', 'M188 150Q202 270 226 374', 'M130 160Q124 280 112 382', 'M170 160Q176 280 188 382'],
    trim: ['M150 54V385', 'M141 54Q140 220 136 385', 'M40 218Q58 230 82 229', 'M260 218Q242 230 218 229'],
  },
  tunik: {
    body: 'M128 70Q150 88 172 70L204 86Q216 94 221 116L246 232Q236 242 222 242L194 164Q190 200 198 230L216 322Q184 336 150 336Q116 336 84 322L102 230Q110 200 106 164L78 242Q64 242 54 232L79 116Q84 94 96 86Z',
    folds: ['M120 190Q112 260 102 328', 'M180 190Q188 260 198 328', 'M140 210Q138 270 134 335', 'M162 210Q164 270 168 335'],
    trim: ['M150 84V168', 'M56 228Q66 236 80 236', 'M244 228Q234 236 220 236', 'M86 312Q150 338 214 312'],
    lift: 26,
  },
  bawahan: {
    body: 'M104 62Q150 72 196 62L202 92Q226 220 248 356Q206 372 164 362L150 172L136 362Q94 372 52 356Q74 220 98 92Z',
    folds: ['M118 94Q104 230 82 362', 'M182 94Q196 230 218 362', 'M134 96Q126 220 112 364', 'M166 96Q174 220 188 364'],
    trim: ['M99 90Q150 102 201 90', 'M150 98V172'],
    lift: 14,
  },
  outer: {
    body: 'M120 46L100 56Q88 64 82 86L52 208Q64 220 80 218L106 138Q110 240 82 360Q110 374 136 372Q146 220 134 60ZM180 46L200 56Q212 64 218 86L248 208Q236 220 220 218L194 138Q190 240 218 360Q190 374 164 372Q154 220 166 60Z',
    folds: ['M116 130Q122 250 104 366', 'M184 130Q178 250 196 366'],
    trim: ['M128 56Q140 220 130 372', 'M172 56Q160 220 170 372', 'M54 204Q66 213 82 211', 'M246 204Q234 213 218 211'],
  },
}

/** Stand-in artwork for products without a photo: the piece on a hanger, in the chosen colour. Noise lit from the side makes the folds. */
export function Garment({ category, color }: { category: string; color: string }) {
  const id = useId()
  const kind = category.toLowerCase()
  const s = SHAPES[kind] ?? SHAPES.gamis
  const place = `translate(24 ${38 - (s.lift ?? 0) * 0.84}) scale(.84)`
  return (
    <svg viewBox="0 0 300 400" className="garment" aria-hidden="true">
      <defs>
        <filter id={`${id}c`} x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".022 .0026" numOctaves={2} seed={color.length * 7 + kind.length} />
          <feDiffuseLighting surfaceScale={6} diffuseConstant={1.12} lightingColor="#fff"><feDistantLight azimuth={195} elevation={54} /></feDiffuseLighting>
          <feComposite in2="SourceAlpha" operator="in" result="light" />
          <feComposite in="SourceGraphic" in2="light" operator="arithmetic" k1={1.02} k2={0} k3={0.06} k4={0} />
        </filter>
        <filter id={`${id}b`} x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation={3} /></filter>
        <filter id={`${id}s`} x="-.2" y="-.2" width="1.4" height="1.4"><feGaussianBlur stdDeviation={9} /></filter>
        <clipPath id={`${id}p`}><path d={s.body} /></clipPath>
      </defs>
      <path d={s.body} transform={`translate(9 12) ${place}`} opacity=".3" filter={`url(#${id}s)`} />
      <path d={kind === 'bawahan' ? 'M150 62V50Q150 45 155 42A10 10 0 1 0 140 32M104 64H196M112 64V82M188 64V82' : 'M150 64V50Q150 45 155 42A10 10 0 1 0 140 32M150 64L96 96M150 64L204 96'} fill="none" stroke="#8f8b88" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <g transform={place}>
        <g filter={`url(#${id}c)`}><path d={s.body} fill={colorHex(color)} /></g>
        <g clipPath={`url(#${id}p)`} fill="none" stroke="#000">
          <path d={s.body} strokeOpacity=".3" strokeWidth="12" filter={`url(#${id}b)`} />
          <g filter={`url(#${id}b)`}>{s.folds.map((d) => <path key={d} d={d} strokeOpacity=".24" strokeWidth="7" />)}</g>
          {s.trim.map((d) => <path key={d} d={d} strokeOpacity=".38" strokeWidth="1.1" />)}
        </g>
      </g>
    </svg>
  )
}
