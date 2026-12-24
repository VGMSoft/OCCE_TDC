import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import CommunePicker from '../components/CommunePicker'
import { registerSchool, type Credentials, type RegisterInput } from '../lib/api'
import { useGame } from '../lib/game'

export default function RegisterPage() {
  const nav = useNavigate()
  const { login } = useGame()
  const [f, setF] = useState<RegisterInput>({ name: '', commune: '', teacher: '', email: '', role: 'lectrice', place: null })
  const [down, setDown] = useState(false)
  const [err, setErr] = useState('')
  const [creds, setCreds] = useState<Credentials | null>(null)
  const set = (k: 'name' | 'teacher' | 'email' | 'role') => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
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
        {creds.confirmEmail && <p className="notice">📧 Avant de vous connecter, cliquez sur le lien envoyé à {creds.login}.</p>}
        <button
          className="btn big"
          onClick={async () => {
            const from = f.role === 'auteur' ? '/ma-fiche' : '/'
            // en cas d'échec, la page de connexion permet de réessayer
            const ok = !creds.confirmEmail && (await login(creds.login, creds.password).catch(() => false))
            if (ok) nav(from)
            else nav('/connexion', { state: { from, login: creds.login } })
          }}
        >
          {f.role === 'auteur' ? 'Remplir la fiche de notre village →' : 'Commencer le jeu →'}
        </button>
      </div>
    )

  return (
    <div className="page narrow">
      <h1>Inscrire mon école</h1>
      <p>Toutes les écoles, auteurs ou non, peuvent s'inscrire comme <b>école lectrice</b>. Un identifiant et un mot de passe vous seront attribués.</p>
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          setErr('')
          // si le service des communes est en panne, on n'empêche pas l'inscription
          if (!f.place && !down) return setErr('Choisissez votre commune dans la liste proposée.')
          try {
            setCreds(await registerSchool(f))
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <label>Nom de l'école<input value={f.name} onChange={set('name')} placeholder="École élémentaire …" required /></label>
        <CommunePicker
          label="Commune"
          text={f.commune}
          selected={f.place}
          onChange={(commune, place) => { setErr(''); setF((x) => ({ ...x, commune, place })) }}
          onUnavailable={setDown}
        />
        {down && <p className="hint">Vous pouvez quand même vous inscrire : la commune sera à confirmer dans « Ma fiche ».</p>}
        <label>Enseignant·e référent·e<input value={f.teacher} onChange={set('teacher')} required /></label>
        <label>E-mail de contact (pour l'entraide)<input type="email" value={f.email} onChange={set('email')} required /></label>
        <label>
          Rôle
          <select value={f.role} onChange={set('role')}>
            <option value="lectrice">École lectrice</option>
            <option value="auteur">École auteur (et lectrice)</option>
          </select>
        </label>
        {f.role === 'auteur' && <p className="hint">📍 Votre village sera ajouté à la carte. Seul le compte de votre école pourra modifier sa fiche.</p>}
        <p className="hint">
          Le nom du référent et l'e-mail seront visibles des écoles inscrites dans cet espace, pour l'entraide.{' '}
          <a href="#/mentions-legales">Données personnelles</a>
        </p>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn big">Obtenir mes codes d'accès</button>
      </form>
    </div>
  )
}
