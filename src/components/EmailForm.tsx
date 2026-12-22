import { useState } from 'react'

interface Props {
  email: string
  disabled?: boolean
  onSave: (email: string) => void
  onCancel: () => void
}

/** Modification de l'e-mail d'un compte, dans sa carte. */
export default function EmailForm({ email, disabled, onSave, onCancel }: Props) {
  const [value, setValue] = useState(email)
  return (
    <form className="form email-form" onSubmit={(e) => { e.preventDefault(); onSave(value.trim()) }}>
      <label>Nouvel e-mail<input type="email" value={value} onChange={(e) => setValue(e.target.value)} autoFocus required /></label>
      <div>
        <button className="btn secondary" disabled={disabled}>Enregistrer</button>
        <button type="button" className="link" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  )
}
