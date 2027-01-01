'use client'

import { useEffect, useRef } from 'react'
import { Plus } from 'lucide-react'
import type { SceneProps } from '../lib/scene'
import { mount } from './scene/engine'

export default function Scene(props: SceneProps) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  const engine = useRef<ReturnType<typeof mount> | undefined>(undefined)
  useEffect(() => {
    latest.current = props
    engine.current?.request()
  }, [props])
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      try {
        if (host.current) engine.current = mount(host.current, () => latest.current)
      } catch (err) {
        console.warn('Using static vehicle preview', err)
        latest.current.onError()
      }
    })
    return () => {
      cancelAnimationFrame(id)
      engine.current?.dispose()
      engine.current = undefined
    }
  }, [])
  return (
    <div ref={host} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
      <canvas
        aria-label={
          props.config
            ? 'SUV configurator. Drag to orbit, pinch to zoom or use arrow keys, plus and minus.'
            : 'Interactive SUV exterior and cockpit'
        }
        tabIndex={props.config ? 0 : -1}
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          pointerEvents: props.config ? 'auto' : 'none',
          touchAction: props.config ? 'none' : 'auto',
          cursor: props.config ? 'grab' : 'default',
        }}
      />
      <svg aria-hidden width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
        {[0, 1, 2].map((i) => (
          <polyline key={i} fill="none" stroke="#d4ecff" strokeWidth={1.3} />
        ))}
      </svg>
      {['LED headlamps', 'Front doors', 'Alloy wheels'].map((label, i) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          onClick={() => props.onHotspot(i)}
          hidden
          style={{
            display: 'none', transition:'none',
            position: 'absolute',
            left: 0,
            top: 0,
            pointerEvents: 'auto',
            cursor: 'pointer',
            border: '1px solid #ffffffcd',
            borderRadius: '50%',
            width: 38,
            height: 38,
            padding: 0,
            background: '#101316d9',
            color: 'white',
            boxShadow: '0 0 0 6px #ffffff32',
          }}
        >
          <Plus size={18} style={{ display: 'block', margin: 'auto' }} />
        </button>
      ))}
    </div>
  )
}

