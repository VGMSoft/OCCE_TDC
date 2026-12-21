import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { registerSchool, type RegisterInput } from '../lib/api'
import { useGame } from '../lib/game'

export default function RegisterPage() {
  const nav = useNavigate()
  const { login } = useGame()
  const [f, setF] = useState<RegisterInput>({ name: '', commune: '', teacher: '', email: '', role: 'lectrice' })
  const [creds, setCreds] = useState<{ login: string; password: string } | null>(null)
  const set = (k: keyof RegisterInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value })

  if (creds)
    return (
      <div className="page narrow">
        <h1>Inscription réussie 🎉</h1>
        <div className="card highlight creds">
          <p>Voici les codes d'accès de votre école. <b>Notez-les bien</b>, ils ne seront plus affichés :</p>
          <p>Identifiant : <code>{creds.login}</code></p>
          <p>Mot de passe : <code>{creds.password}</code></p>
        </div>
        <button
          className="btn big"
          onClick={async () => { await login(creds.login, creds.password); nav('/') }}
        >
          Commencer le jeu →
        </button>
      </div>
    )

  return (
    <div className="page narrow">
      <h1>Inscrire mon école</h1>
      <p>Toutes les écoles, auteurs ou non, peuvent s'inscrire comme <b>école lectrice</b>. Un identifiant et un mot de passe vous seront attribués.</p>
      <form
        className="form card"
        onSubmit={async (e) => { e.preventDefault(); setCreds(await registerSchool(f)) }}
      >
        <label>Nom de l'école<input value={f.name} onChange={set('name')} placeholder="École élémentaire …" required /></label>
        <label>Commune / quartier<input value={f.commune} onChange={set('commune')} required /></label>
        <label>Enseignant·e référent·e<input value={f.teacher} onChange={set('teacher')} required /></label>
        <label>E-mail de contact (pour l'entraide)<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>
          Rôle
          <select value={f.role} onChange={set('role')}>
            <option value="lectrice">École lectrice</option>
            <option value="auteur">École auteur (et lectrice)</option>
          </select>
        </label>
        <button className="btn big">Obtenir mes codes d'accès</button>
      </form>
    </div>
  )
}
