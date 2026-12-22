import { useState } from 'react'

interface Props {
  label: string
  /** Filtre du sélecteur. À omettre pour l'audio : voir storeAudio. */
  accept?: string
  multiple?: boolean
  onPick: (files: File[]) => Promise<void>
}

/**
 * Bouton de choix de fichier. Le champ natif reste dans le label : c'est le
 * navigateur qui ouvre le sélecteur, sans script, sur téléphone comme sur PC.
 */
export default function FilePicker({ label, accept, multiple, onPick }: Props) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const files = [...(input.files ?? [])]
    if (!files.length) return
    setErr('')
    setBusy(true)
    try {
      await onPick(files)
    } catch (x) {
      setErr((x as Error).message)
    }
    setBusy(false)
    // vide le champ, pour pouvoir choisir de nouveau le même fichier
    input.value = ''
  }

  return (
    <div>
      <label className={`btn secondary file-btn ${busy ? 'busy' : ''}`}>
        {busy ? 'Préparation…' : label}
        <input type="file" accept={accept} multiple={multiple} disabled={busy} onChange={onChange} />
      </label>
      {err && <p className="error" role="alert">{err}</p>}
    </div>
  )
}
