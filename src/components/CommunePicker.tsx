import { region } from '../lib/regions'
import { useEffect, useId, useState } from 'react'
import { searchCommunes } from '../lib/communes'
import type { Commune } from '../lib/types'

interface Props {
  label: string
  text: string
  selected: Commune | null
  /** `commune` est null tant qu'aucune proposition officielle n'est choisie. */
  onChange: (text: string, commune: Commune | null) => void
  /** Prévient l'écran quand le service des communes ne répond pas. */
  onUnavailable?: (down: boolean) => void
}

/** Champ commune vérifié auprès du référentiel Insee. */
export default function CommunePicker({ label, text, selected, onChange, onUnavailable }: Props) {
  const id = useId()
  const [list, setList] = useState<Commune[]>([])
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'down'>('idle')

  useEffect(() => {
    if (selected || text.trim().length < 2) {
      setList([])
      setStatus('idle')
      onUnavailable?.(false)
      return
    }
    setStatus('loading')
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const found = await searchCommunes(text, ctrl.signal)
        if (ctrl.signal.aborted) return
        setList(found)
        setStatus('done')
        onUnavailable?.(false)
      } catch {
        if (ctrl.signal.aborted) return
        setList([])
        setStatus('down')
        onUnavailable?.(true)
      }
    }, 300)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [text, selected, onUnavailable])

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={text}
        onChange={(e) => onChange(e.target.value, null)}
        placeholder="Tapez les premières lettres…"
        autoComplete="off"
        aria-describedby={`${id}-status`}
        required
      />
      {list.length > 0 && (
        <ul className="suggestions">
          {list.map((c) => (
            <li key={c.code}>
              <button type="button" onClick={() => onChange(c.name, c)}>
                {c.name} <small className="muted">{c.postcode}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p id={`${id}-status`} className="hint" aria-live="polite">
        {selected
          ? `✅ Commune trouvée (Insee ${selected.code}) – ${selected.coords[1].toFixed(4)}, ${selected.coords[0].toFixed(4)}`
          : status === 'loading'
            ? 'Recherche…'
            : status === 'down'
              ? '⚠️ Le service des communes ne répond pas.'
              : status === 'done'
                ? list.length
                  ? 'Choisissez votre commune dans la liste.'
                  : `Aucune commune ${region().communes.label} ne porte ce nom.`
                : ''}
      </p>
    </div>
  )
}
