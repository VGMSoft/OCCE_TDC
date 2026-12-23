import { useEffect, useRef } from 'react'
import * as maplibregl from 'maplibre-gl'
// URL explicite du worker MapLibre (sinon Vite ne le trouve pas après pré-bundling)
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import { region } from '../lib/regions'
import type { Village } from '../lib/types'

export type PinState = 'locked' | 'open' | 'done' | 'draft'

interface Props {
  villages: Village[]
  stateOf: (v: Village) => PinState
  onOpen: (v: Village) => void
  /** Vrai pour le village de l'école connectée. */
  isMine: (v: Village) => boolean
  onEdit: () => void
}

maplibregl.setWorkerUrl(workerUrl)

const KEY = import.meta.env.VITE_MAPTILER_KEY as string | undefined
const STYLE = `https://api.maptiler.com/maps/outdoor-v2/style.json?key=${KEY}`

const LABEL: Record<PinState, string> = {
  locked: '🔒 Village verrouillé : réussis le QCM précédent pour le débloquer.',
  open: '🔓 Village accessible : consulte les documents puis réponds au QCM !',
  done: '✅ Village réussi !',
  draft: "🚧 Fiche en préparation par les élèves de l'école.",
}

/** Écarte légèrement les punaises des écoles d'une même commune, sinon superposées. */
function spread(villages: Village[]): Map<string, [number, number]> {
  const placed = new Map<string, [number, number]>()
  for (const v of villages) {
    let [lng, lat] = v.coords
    for (let i = 0; [...placed.values()].some(([x, y]) => Math.hypot(x - lng, y - lat) < 0.004); i++) {
      const r = 0.006 * (1 + Math.floor(i / 6))
      lng = v.coords[0] + r * Math.cos((i * Math.PI) / 3)
      lat = v.coords[1] + r * Math.sin((i * Math.PI) / 3)
    }
    placed.set(v.id, [lng, lat])
  }
  return placed
}

const textEl = (tag: string, text: string, className = '') => {
  const el = document.createElement(tag)
  el.className = className
  // textContent et non innerHTML : ces textes sont saisis par les écoles
  el.textContent = text
  return el
}

export default function RegionMap({ villages, stateOf, onOpen, isMine, onEdit }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<maplibregl.Map | null>(null)
  const markers = useRef<maplibregl.Marker[]>([])
  const onOpenRef = useRef(onOpen)
  onOpenRef.current = onOpen
  const onEditRef = useRef(onEdit)
  onEditRef.current = onEdit

  useEffect(() => {
    if (!box.current || !KEY) return
    const m = new maplibregl.Map({
      container: box.current,
      style: STYLE,
      // emprise et limites propres à l'espace (Corse, Pays basque, Bretagne)
      bounds: region().bounds,
      fitBoundsOptions: { padding: 30 },
      maxBounds: region().maxBounds,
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
    const positions = spread(villages)
    markers.current = villages.map((v) => {
      const state = stateOf(v)
      const el = document.createElement('button')
      el.className = `pin pin-${state}`
      el.setAttribute('aria-label', `${v.name} – ${LABEL[state]}`)
      el.innerHTML = `<span class="pin-head"><span class="pin-label">${state === 'done' ? '✓' : state === 'locked' ? '🔒' : state === 'draft' ? '🚧' : v.order}</span></span>`

      const pop = document.createElement('div')
      pop.className = 'pop'
      const nameCo = textEl('p', v.nameCo, 'co')
      nameCo.lang = region().language.code
      pop.append(textEl('h3', v.name), nameCo, textEl('p', LABEL[state]))
      if (isMine(v)) {
        const b = textEl('button', '✏️ Modifier notre fiche', 'btn')
        b.onclick = () => onEditRef.current()
        pop.appendChild(b)
      } else if (state !== 'locked' && state !== 'draft') {
        const b = document.createElement('button')
        b.className = 'btn'
        b.textContent = state === 'done' ? 'Revoir les documents' : 'Découvrir le village →'
        b.onclick = () => onOpenRef.current(v)
        pop.appendChild(b)
      }
      const popup = new maplibregl.Popup({ offset: 28, closeButton: true, maxWidth: '260px' }).setDOMContent(pop)
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(positions.get(v.id) ?? v.coords).setPopup(popup).addTo(m)
    })
  }, [villages, stateOf, isMine])

  if (!KEY)
    return (
      <div className="map-missing">
        Clé MapTiler manquante : créez un fichier <code>.env</code> avec <code>VITE_MAPTILER_KEY=…</code>
      </div>
    )
  return <div ref={box} className="map" />
}
