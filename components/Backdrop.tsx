'use client'
import { useEffect, useRef } from 'react'

// One canvas for the whole site, mounted in the layout. Sections may carry data-art (motif) and data-pal (palette), and
// neighbours blend on scroll. Pages without them get the hero look.
// Heat steps away from [data-dodge] elements so text stays readable, and pools into a pale spotlight behind [data-glow] ones.
const PAL: Record<string, string[]> = {
  mawar: ['#1b1b1b', '#8a1746', '#ff5d7d', '#f0a04e', '#ffe6bf', '#7adcc4'],
  zamrud: ['#1b1b1b', '#0b5f4d', '#1fb489', '#f2cd5c', '#fff3cf', '#ff8d6a'],
  amber: ['#1b1b1b', '#7d3110', '#f27a26', '#ffd172', '#d4edff', '#3b8cd1'],
}
const SHAPE: Record<string, number> = { tirai: 0, sutra: 1, bintang: 2 }

const FRAG = `precision highp float;
uniform vec2 R, V; uniform float T, G, K, Y; uniform int S0, S1; uniform vec3 C[6], D[6]; uniform vec4 B[12], L[12];
uniform sampler2D N; // Seeded lookup: one texel holds all four cell corners. fract(sin()) noise breaks on some phone GPUs.
float noise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 v=texture2D(N,(i+.5)/256.);return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);}
float fbm(vec2 p){return .65*noise(p)+.35*noise(mat2(.8,.6,-.6,.8)*p*2.1+7.);}
vec3 ramp(float f,float k){f=clamp(f,0.,1.)*5.;vec3 a=C[0],b=D[0];
  for(int i=0;i<5;i++){float s=smoothstep(0.,1.,f-float(i));a=mix(a,C[i+1],s);b=mix(b,D[i+1],s);}
  vec3 c=mix(a,b,k);float l=dot(c,vec3(.3,.59,.11));return mix(vec3(l),c,1.+3.2*k*(1.-k));}
float heat(int S,vec2 p){
  if(S==0){ // hanging cloth: folds gather at the top and open toward the hem
    float y=.5-p.y, sway=.16*sin(p.y*2.6+T*.28+Y)+.34*(fbm(vec2(p.x*1.1,p.y*.9)+T*.05)-.5)*y;
    float x=(p.x+sway)/(.55+.6*y), w=.5+.5*sin(x*15.+fbm(vec2(x*2.,p.y*1.6-T*.06))*5.);
    return pow(w,1.5)*(.78+.3*fbm(p*2.+4.))*1.12;
  }
  if(S==1){ // silk laid flat: warped diagonal ridges
    vec2 q=mat2(.82,.57,-.57,.82)*p*vec2(1.2,2.1)+vec2(0.,-Y*.5);
    float n=fbm(q+1.7*vec2(fbm(q*.7+T*.05),fbm(q*.7+8.-T*.04)));
    return smoothstep(.28,.82,n)*(.74+.32*sin(n*24.-T*.4));
  }
  // eight-point rosette, as in tile work
  float r=length(p), a=atan(p.y,p.x)+T*.03+Y*.15, st=r*(1.+.17*cos(a*8.))+.05*fbm(p*3.+T*.06);
  return (.5+.5*cos(st*27.-T*.6))*smoothstep(.1,.36,r)*smoothstep(1.5,.5,r)*1.06;
}
void main(){
  vec2 uv=gl_FragCoord.xy/R, p=(uv-.5)*vec2(min(R.x/R.y,2.4),1.);
  float melt=4.*K*(1.-K); p+=melt*.3*(vec2(fbm(p*2.4+T*.1),fbm(p*2.4+5.-T*.1))-.5);
  float tide=K*2.1-.55-uv.y+.55*(fbm(p*1.7+vec2(T*.05,-T*.04))-.5);
  float k=K<.001?0.:K>.999?1.:smoothstep(-.34,.34,tide), f=0.;
  if(k<.999)f+=heat(S0,p)*(1.-k);
  if(k>.001)f+=heat(S1,p)*k;
  f*=(1.+1.6*k*(1.-k))*G;
  vec2 px=vec2(uv.x,1.-uv.y)*V; px+=20.*(vec2(noise(px*.012+T*.12),noise(px*.012+9.-T*.1))-.5); float F=clamp(V.x*.14,56.,150.);
  for(int i=0;i<12;i++){vec2 d=abs(px-B[i].xy)-B[i].zw+34.;f*=mix(.04,1.,smoothstep(44.,40.+F,length(max(d,0.))));}
  for(int i=0;i<12;i++){float r=min(L[i].z,L[i].w)*.82;vec2 d=abs(px-L[i].xy)-L[i].zw+r;
    float e=length(max(d,0.))-r;f=mix(f,.8*G,1.-smoothstep(-r*.42,r*.03,e));}
  gl_FragColor=vec4(ramp(f,smoothstep(-.2,.2,K<.001?-1.:K>.999?1.:tide))+(texture2D(N,gl_FragCoord.xy/256.+fract(T*vec2(7.3,3.1))).x-.5)*.03*step(.02,f),1.);
}`

const toRGB = (v: string[]) => v.flatMap((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255))

export function Backdrop() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const cv = document.createElement('canvas')
    host.current!.append(cv)
    const gl = cv.getContext('webgl', { alpha: false, antialias: false })
    const flat = (on: boolean) => document.documentElement.classList.toggle('flat', on) // CSS spotlights when WebGL is missing
    if (!gl) { flat(true); return cv.remove() }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const rgb = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, toRGB(v)]))
    const shape = (s?: HTMLElement) => SHAPE[s?.dataset.art ?? 'tirai']
    const colors = (s?: HTMLElement) => rgb[s?.dataset.pal ?? 'mawar']
    const boxes = new Float32Array(48)
    const collect = (attr: string, H: number) => {
      boxes.fill(0)
      let n = 0
      for (const el of document.querySelectorAll(`[${attr}]`)) {
        const r = el.getBoundingClientRect()
        if (n < 12 && r.width && r.bottom > -150 && r.top < H + 150) boxes.set([r.left + r.width / 2, r.top + r.height / 2, r.width / 2, r.height / 2], n++ * 4)
      }
      for (; n < 12; n++) boxes.set([-9999, -9999, 1, 1], n * 4)
      return boxes
    }
    let U: Record<string, WebGLUniformLocation | null> | null = null
    let raf = 0, clock = 0, last = 0, born = 0, pace = 16, quality = 1

    const draw = (now: number) => {
      // The canvas is 100lvh tall. innerHeight jumps when the phone address bar hides.
      // Looked up every frame, because the canvas outlives each page.
      const secs = [...document.querySelectorAll<HTMLElement>('[data-art]')]
      const W = cv.clientWidth, H = cv.clientHeight, mid = H / 2
      const tops = secs.map((s) => s.getBoundingClientRect().top)
      const i = Math.max(0, tops.findLastIndex((t) => t <= mid))
      const past = (mid - tops[i]) / H, left = i + 1 < secs.length ? (tops[i + 1] - mid) / H : 9
      let a = i, b = i, k = 0
      if (i && past < 0.5 && past <= left) { a = i - 1; k = past + 0.5 }
      else if (left < 0.5) { b = i + 1; k = 0.5 - left }
      born ||= now
      gl.viewport(0, 0, cv.width, cv.height)
      gl.uniform2f(U!.R, cv.width, cv.height)
      gl.uniform2f(U!.V, W, H)
      gl.uniform1f(U!.T, 10 + clock / 1000)
      gl.uniform1f(U!.K, k)
      gl.uniform1f(U!.Y, calm ? 0 : scrollY / H)
      gl.uniform1f(U!.G, calm ? 1 : 1 - (1 - Math.min(1, (now - born) / 1400)) ** 3)
      gl.uniform1i(U!.S0, shape(secs[a]))
      gl.uniform1i(U!.S1, shape(secs[b]))
      gl.uniform3fv(U!.C, colors(secs[a]))
      gl.uniform3fv(U!.D, colors(secs[b]))
      gl.uniform4fv(U!.B, collect('data-dodge', H))
      gl.uniform4fv(U!.L, collect('data-glow', H))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    const frame = (now: number) => {
      raf = 0
      if (!U || gl.isContextLost()) return
      const dt = Math.min(now - last, 60)
      last = now
      if (!calm) {
        clock += dt
        pace += (dt - pace) * 0.04
        if (pace > 26 && quality > 0.6 && now - born > 3000) { quality = Math.max(0.6, quality * 0.8); pace = 16; fit() } // slow GPU
      }
      draw(now)
      if (!calm) raf ||= requestAnimationFrame(frame)
    }
    const kick = () => { raf ||= requestAnimationFrame(frame) }
    const fit = () => {
      const s = Math.max(Math.min(0.5, 760 / cv.clientWidth), Math.min(1.25, 760 / cv.clientWidth) * quality)
      cv.width = cv.clientWidth * s
      cv.height = cv.clientHeight * s
      kick()
    }
    const init = () => {
      const prog = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, FRAG]] as const) {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        gl.attachShader(prog, s)
      }
      gl.bindAttribLocation(prog, 0, 'a')
      gl.linkProgram(prog)
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { flat(true); return console.error('backdrop shader', gl.getProgramInfoLog(prog)) }
      gl.useProgram(prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
      let seed = 71 // fixed, so every device draws the same motif
      const n = Uint8Array.from({ length: 65536 }, () => ((seed = (Math.imul(seed, 1103515245) + 12345) | 0) >>> 16) & 255)
      const at = (x: number, y: number) => n[(y & 255) * 256 + (x & 255)]
      const px = new Uint8Array(262144)
      for (let i = 0; i < 65536; i++) { const x = i & 255, y = i >> 8; px.set([at(x, y), at(x + 1, y), at(x, y + 1), at(x + 1, y + 1)], i * 4) }
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
      U = Object.fromEntries(['R', 'V', 'T', 'G', 'K', 'Y', 'S0', 'S1', 'C', 'D', 'B', 'L'].map((u) => [u, gl.getUniformLocation(prog, u)]))
      flat(false)
      kick()
    }
    const lost = (e: Event) => { e.preventDefault(); flat(true) }
    const sized = new ResizeObserver(fit)
    const page = new ResizeObserver(kick)
    sized.observe(cv)
    page.observe(document.body)
    const swapped = new MutationObserver(kick) // a page or tab change of equal height, when motion is reduced
    swapped.observe(document.body, { childList: true, subtree: true })
    addEventListener('scroll', kick, { passive: true })
    cv.addEventListener('webglcontextlost', lost)
    cv.addEventListener('webglcontextrestored', init)
    init()
    return () => {
      cancelAnimationFrame(raf)
      U = null
      sized.disconnect()
      page.disconnect()
      swapped.disconnect()
      removeEventListener('scroll', kick)
      cv.removeEventListener('webglcontextlost', lost)
      cv.removeEventListener('webglcontextrestored', init)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      cv.remove()
    }
  }, [])
  return <div ref={host} className="backdrop" aria-hidden="true" />
}
