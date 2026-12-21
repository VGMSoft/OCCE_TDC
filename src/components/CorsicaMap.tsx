import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
// URL explicite du worker MapLibre (sinon Vite ne le trouve pas après pré-bundling)
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { Village } from '../lib/types'

export type PinState = 'locked' | 'open' | 'done'

interface Props {
  villages: Village[]
  stateOf: (v: Village) => PinState
  onOpen: (v: Village) => void
}

maplibregl.setWorkerUrl(workerUrl)

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined
const STYLE = `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${KEY}`
/** Emprise de la Corse [ouest, sud] / [est, nord] */
const CORSICA: [[number, number], [number, number]] = [[8.45, 41.3], [9.65, 43.05]]

const LABEL: Record<PinState, string> = {
  locked: '🔒 Village verrouillé : réussis le QCM précédent pour le débloquer.',
  open: '🔓 Village accessible : consulte les documents puis réponds au QCM !',
  done: '✅ Village réussi !',
}

export default function CorsicaMap({ villages, stateOf, onOpen }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen

  useEffect(() => {
    if (!box.current || !KEY) return
    const m = new maplibregl.Map({
      container: box.current,
      style: STYLE,
      bounds: CORSICA,
      fitBoundsOptions: { padding: 30 },
      maxBounds: [[6.5, 40.5], [11.5, 43.9]],
      attributionControl: { compact: true },
    })
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    map.current = m
    return () => m.remove()
  }, [])

  // (re)dessine les punaises quand la progression change
  useEffect(() => {
    const m = map.current
    if (!m) return
    markers.current.forEach((mk) => mk.remove())
    markers.current = villages.map((v) => {
      const state = stateOf(v)
      const el = document.createElement('button')
      el.className = `pin pin-${state}`
      el.setAttribute('aria-label', `${v.name} – ${LABEL[state]}`)
      el.innerHTML = `<span class="pin-head"><span class="pin-label">${state === 'done' ? '✓' : state === 'locked' ? '🔒' : v.order}</span></span>`

      const pop = document.createElement('div')
      pop.className = 'pop'
      pop.innerHTML = `<h3>${v.name}</h3><p class="co">${v.nameCo}</p><p>${LABEL[state]}</p>`
      if (state !== 'locked') {
        const b = document.createElement('button')
        b.className = 'btn'
        b.textContent = state === 'done' ? 'Revoir les documents' : 'Découvrir le village →'
        b.onclick = () => onOpenRef.current(v)
        pop.appendChild(b)
      }
      const popup = new maplibregl.Popup({ offset: 28, closeButton: true, maxWidth: '260px' }).setDOMContent(pop)
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(v.coords).setPopup(popup).addTo(m)
    })
  }, [villages, stateOf])

  if (!KEY)
    return (
      <div className="map-missing">
        Clé MapTiler manquante : créez un fichier <code>.env</code> avec <code>VITE_MAPTILER_KEY=…</code>
      </div>
    )
  return <div ref={box} className="map" />
}
