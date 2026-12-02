'use client'
import { useEffect, useRef } from 'react'

/** Loads the 3D clothes after the page is up. Until then, or without WebGL, the SVG pieces stay. */
export function Rack() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let stop: (() => void) | undefined, gone = false
    const flat = () => document.documentElement.classList.add('no3d')
    if (document.documentElement.classList.contains('flat')) return flat() // the backdrop already found no WebGL
    import('./rack.ts').then(({ startRack }) => { if (!gone) stop = startRack(host.current!, flat) }).catch((e) => { console.error('rack', e); flat() })
    return () => { gone = true; stop?.() }
  }, [])
  return <div ref={host} className="rack" aria-hidden="true" />
}
