import { useEffect, useRef, useState } from 'react'

interface Props {
  /** Ex. « Actions pour Marie Dupont ». */
  label: string
  disabled?: boolean
  actions: { label: string; danger?: boolean; onSelect: () => void }[]
}

/** Bouton « … » qui ouvre un petit menu d'actions. */
export default function ActionMenu({ label, disabled, actions }: Props) {
  const [open, setOpen] = useState(false)
  /** Position du menu à l'écran : il s'affiche par-dessus tout, même dans un tableau qui défile. */
  const [pos, setPos] = useState<{ top?: number | 'auto'; bottom?: number; right: number } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]
    items()[0]?.focus({ preventScroll: true })
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      } else if (e.key === 'Tab') setOpen(false)
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault()
        const list = items()
        const at = list.indexOf(document.activeElement as HTMLElement)
        list[(at + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length]?.focus({ preventScroll: true })
      }
    }
    // le menu est placé à l'écran : on le ferme si la page défile ou change de taille
    const close = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  return (
    <div className="menu" ref={root}>
      <button ref={button} type="button" className="menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => {
          const r = button.current!.getBoundingClientRect()
          const right = Math.max(8, window.innerWidth - r.right)
          // environ 50 px par action ; un menu plus haut que l'écran défile à l'intérieur
          const height = Math.min(actions.length * 50 + 16, window.innerHeight - 16)
          if (window.innerHeight - r.bottom > height + 8) setPos({ top: r.bottom + 4, right })
          else if (r.top > height + 8) setPos({ top: 'auto', bottom: window.innerHeight - r.top + 4, right })
          // ni dessous ni dessus (téléphone à l'horizontale) : à gauche du bouton, sur toute la hauteur utile
          else setPos({ top: window.innerHeight - height - 8, right: right + r.width + 4 })
          setOpen(!open)
        }}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div className="menu-list" role="menu" aria-label={label} style={pos ? { position: 'fixed', ...pos } : undefined}>
          {actions.map((a) => (
            <button key={a.label} type="button" role="menuitem" className={a.danger ? 'danger' : ''} onClick={() => { setOpen(false); a.onSelect() }}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
