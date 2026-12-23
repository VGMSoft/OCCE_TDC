import { useState } from 'react'

interface Props {
  name: string
  teacher: string
  disabled?: boolean
  onSave: (info: { name: string; teacher: string }) => void
  onCancel: () => void
}

/** Correction du nom et du référent d'une école, dans sa carte. */
export default function SchoolInfoForm({ name, teacher, disabled, onSave, onCancel }: Props) {
  const [f, setF] = useState({ name, teacher })
  return (
    <form className="form email-form" onSubmit={(e) => { e.preventDefault(); onSave(f) }}>
      <label>Nom de l'école<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus required /></label>
      <label>Enseignant·e référent·e<input value={f.teacher} onChange={(e) => setF({ ...f, teacher: e.target.value })} /></label>
      <p className="hint">Deux écoles d'une même commune doivent porter des noms différents.</p>
      <div>
        <button className="btn secondary" disabled={disabled}>Enregistrer</button>
        <button type="button" className="link" onClick={onCancel}>Annuler</button>
      </div>
    </form>
  )
}
