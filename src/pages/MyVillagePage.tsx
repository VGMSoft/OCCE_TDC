import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import CommunePicker from '../components/CommunePicker'
import DocumentEditor from '../components/DocumentEditor'
import FilePicker from '../components/FilePicker'
import QuizEditor from '../components/QuizEditor'
import { canEdit, createMyVillage, missingParts, saveVillage } from '../lib/api'
import { advice } from '../lib/content'
import { ATTACHMENTS, storeAttachments } from '../lib/files'
import { useGame } from '../lib/game'
import type { Commune, QuizQuestion, Village, VillageContent, VillageDocument } from '../lib/types'
import { region } from '../lib/regions'

export default function MyVillagePage() {
  const { villages, school } = useGame()
  if (school?.demo)
    return <div className="page narrow"><h1>Ma fiche</h1><p>Le compte de démonstration ne peut pas créer de fiche. <Link to="/inscription">Inscrivez votre école</Link>.</p></div>
  if (school?.admin) return <Navigate to="/admin" replace />
  if (school?.role === 'lectrice' && school.roleLocked)
    return <div className="page narrow"><h1>Ma fiche</h1><p>L'OCCE a passé votre école en <b>école lectrice</b> : vous ne pouvez pas créer ni modifier de fiche. Contactez l'OCCE pour en discuter.</p></div>
  const mine = villages.find((v) => canEdit(v, school))
  return mine ? <VillageEditor key={mine.id} village={mine} /> : <CreateVillage />
}

/** École lectrice, ou inscrite sans commune vérifiée : choix de la commune à placer sur la carte. */
function CreateVillage() {
  const { school, refresh } = useGame()
  const [text, setText] = useState(school?.commune ?? '')
  const [commune, setCommune] = useState<Commune | null>(null)
  const [err, setErr] = useState('')
  return (
    <div className="page narrow">
      <h1>Créer la fiche de notre village</h1>
      <p>Devenez <b>école auteur</b> : votre village sera ajouté à la carte et vous pourrez y déposer vos documents.</p>
      <form
        className="form card"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!commune) return setErr('Choisissez votre commune dans la liste.')
          try {
            await createMyVillage(commune)
            await refresh()
          } catch (x) {
            setErr((x as Error).message)
          }
        }}
      >
        <CommunePicker label="Commune" text={text} selected={commune} onChange={(t, c) => { setText(t); setCommune(c); setErr('') }} />
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn big">Ajouter notre village à la carte</button>
      </form>
    </div>
  )
}

/** Complète les questions à 4 choix pour la saisie. */
const toForm = (q: QuizQuestion): QuizQuestion => ({ ...q, choices: [...q.choices, '', '', '', ''].slice(0, Math.max(4, q.choices.length)) })

/** Retire les lignes et les choix vides, en conservant la bonne réponse. */
function clean(f: VillageContent): VillageContent {
  return {
    ...f,
    name: f.name.trim(),
    nameCo: f.nameCo.trim(),
    documents: f.documents.map((d) => ({ ...d, paragraphs: d.paragraphs.map((p) => p.trim()).filter(Boolean) })),
    quiz: f.quiz
      .filter((q) => q.question.trim() || q.choices.some((c) => c.trim()))
      .map((q) => {
        const kept = q.choices.map((text, i) => ({ text: text.trim(), i })).filter((c) => c.text)
        return { question: q.question.trim(), choices: kept.map((c) => c.text), answer: kept.findIndex((c) => c.i === q.answer) }
      }),
  }
}

function VillageEditor({ village }: { village: Village }) {
  const { refresh } = useGame()
  const [f, setF] = useState<VillageContent>(() => ({
    name: village.name,
    nameCo: village.nameCo,
    coords: village.coords,
    documents: village.documents,
    quiz: village.quiz.map(toForm),
  }))
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [dirty, setDirty] = useState(false)
  const update = (fn: (f: VillageContent) => VillageContent) => { setMsg(null); setDirty(true); setF(fn) }
  const setCoord = (i: 0 | 1) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const n = e.target.valueAsNumber
    if (!Number.isNaN(n)) update((x) => ({ ...x, coords: i ? [x.coords[0], n] : [n, x.coords[1]] }))
  }
  const setDoc = (id: string) => (fn: (d: VillageDocument) => VillageDocument) =>
    update((x) => ({ ...x, documents: x.documents.map((d) => (d.id === id ? fn(d) : d)) }))
  const addDocument = (content: Partial<VillageDocument>) =>
    update((x) => ({
      ...x,
      documents: [...x.documents, { id: `autre-${Date.now()}`, kind: 'autre', title: '', lang: 'fr', paragraphs: [], ...content }],
    }))
  const missing = missingParts(clean(f))
  const tips = advice(f.documents, region().language.code)

  return (
    <div className="page editor">
      <Link to="/" className="back">← {region().mapTitle}</Link>
      <h1>Notre fiche : {village.name}</h1>
      <p className="muted">Seul le compte de {village.authorSchool} peut modifier cette fiche.</p>
      {missing.length ? (
        <div className="notice">
          Fiche en préparation : elle entrera dans le jeu une fois complète. Il manque :
          <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      ) : village.approved === false ? (
        <p className="notice">✅ Tout est rempli. Une fois enregistrée, la fiche sera visible des autres écoles dès que l'OCCE l'aura validée.</p>
      ) : village.approved ? (
        <p className="notice">✅ Fiche validée. Si vous la modifiez, elle sera masquée aux autres écoles jusqu'à une nouvelle validation par l'OCCE.</p>
      ) : (
        <p className="card success">✅ Tout est rempli : une fois enregistrée, la fiche est jouable.</p>
      )}
      {tips.length > 0 && (
        <div className="hint">
          Pour enrichir la fiche, le jeu propose aussi :
          <ul>{tips.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}

      <form
        onSubmit={async (e) => {
          e.preventDefault()
          try {
            await saveVillage(village.id, clean(f))
            await refresh()
            setDirty(false)
            setMsg({ ok: true, text: 'Fiche enregistrée.' })
          } catch (x) {
            setMsg({ ok: false, text: (x as Error).message })
          }
        }}
      >
        <h2>📍 Le village</h2>
        <div className="form card">
          <label>Nom du village ou du quartier<input value={f.name} onChange={(e) => update((x) => ({ ...x, name: e.target.value }))} required /></label>
          <label>Nom {region().language.inLanguage}<input lang={region().language.code} value={f.nameCo} onChange={(e) => update((x) => ({ ...x, nameCo: e.target.value }))} /></label>
          <div className="coords">
            <label>Latitude<input type="number" step="any" min={region().maxBounds[0][1]} max={region().maxBounds[1][1]} defaultValue={f.coords[1]} onChange={setCoord(1)} required /></label>
            <label>Longitude<input type="number" step="any" min={region().maxBounds[0][0]} max={region().maxBounds[1][0]} defaultValue={f.coords[0]} onChange={setCoord(0)} required /></label>
          </div>
          <p className="hint">Position de la mairie par défaut. À ajuster pour un hameau ou un quartier.</p>
        </div>

        <h2>📚 Les documents</h2>
        {f.documents.map((d) => (
          <DocumentEditor
            key={d.id}
            doc={d}
            isNew={!village.documents.some((o) => o.id === d.id)}
            onChange={setDoc(d.id)}
            onRemove={d.kind === 'autre' ? () => update((x) => ({ ...x, documents: x.documents.filter((o) => o.id !== d.id) })) : undefined}
          />
        ))}
        <div className="form">
          <FilePicker
            label="+ Ajouter un document"
            accept={ATTACHMENTS}
            multiple
            onPick={async (picked) => {
              const added = await storeAttachments(picked)
              addDocument({ ...added, title: added.files[0]?.name ?? '' })
            }}
          />
          <p className="hint">
            Choisissez des photos ou un PDF, ou bien{' '}
            <button type="button" className="link inline" onClick={() => addDocument({})}>écrivez un texte sans fichier</button>.
          </p>
        </div>

        <h2>📝 Le QCM</h2>
        <QuizEditor questions={f.quiz} onChange={(quiz) => update((x) => ({ ...x, quiz }))} />

        <div className="save-bar">
          <button className="btn big">Enregistrer la fiche</button>
          <Link to={`/village/${village.id}`}>Aperçu de la version enregistrée</Link>
          {dirty && !msg && <span className="hint">⚠️ Modifications non enregistrées</span>}
          {msg && <span role="status" className={msg.ok ? 'saved' : 'error'}>{msg.text}</span>}
        </div>
      </form>
    </div>
  )
}
