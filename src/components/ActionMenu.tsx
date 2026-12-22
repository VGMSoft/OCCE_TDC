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
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const items = () => [...(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? [])]
    items()[0]?.focus()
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
        list[(at + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length]?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="menu" ref={root}>
      <button ref={button} type="button" className="menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" />
        </svg>
      </button>
      {open && (
        <div className="menu-list" role="menu" aria-label={label}>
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
