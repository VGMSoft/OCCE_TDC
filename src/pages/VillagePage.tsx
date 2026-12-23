import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DocumentView from '../components/DocumentView'
import Quiz from '../components/Quiz'
import { allConsulted, canEdit, docFilled, isPlayable, markConsulted, recordAttempt, unlockedIds } from '../lib/api'
import { useGame } from '../lib/game'
import { DOC_LABELS, type Progress } from '../lib/types'
import { region } from '../lib/regions'

export default function VillagePage() {
  const { id } = useParams()
  const { villages, progress, school, setProgress } = useGame()
  const found = villages.find((v) => v.id === id)
  // une fiche en préparation n'affiche que les documents déjà remplis
  const village = found?.ownerLogin ? { ...found, documents: found.documents.filter(docFilled) } : found
  const unlocked = useMemo(() => unlockedIds(villages, progress), [villages, progress])
  const [err, setErr] = useState('')
  const [openDoc, setOpenDoc] = useState<string | null>(null)

  if (!village) return <div className="page"><p>Village introuvable.</p><Link to="/">← Retour à la carte</Link></div>
  const mine = canEdit(village, school)
  // l'OCCE relit les fiches avant de les valider
  const preview = mine || !!school?.admin
  const playable = isPlayable(village)
  if (!playable && !preview)
    return (
      <div className="page center">
        <h1>🚧 {village.name}</h1>
        <p>La fiche de ce village est en cours de préparation par {village.authorSchool}.</p>
        <Link className="btn" to="/">← Retour à la carte</Link>
      </div>
    )
  if (!unlocked.has(village.id) && !preview)
    return (
      <div className="page center">
        <h1>🔒 {village.name}</h1>
        <p>Ce village est encore verrouillé. Réussissez le QCM du village précédent pour le débloquer !</p>
        <Link className="btn" to="/">← Retour à la carte</Link>
      </div>
    )

  const seen = new Set(progress.consulted[village.id] ?? [])
  const ready = allConsulted(village, progress)
  const done = !!progress.completed[village.id]
  const attempts = progress.attempts[village.id] ?? []
  const next = villages.find((v) => unlocked.has(v.id) && !progress.completed[v.id])
  const doc = village.documents.find((d) => d.id === openDoc)

  /** La lecture continue même si l'enregistrement de la progression échoue. */
  const save = async (p: Promise<Progress>) => {
    try {
      setProgress(await p)
      setErr('')
    } catch (e) {
      setErr(`Votre progression n'a pas été enregistrée. ${(e as Error).message}`)
    }
  }

  const open = async (docId: string) => {
    setOpenDoc(docId)
    if (school && !seen.has(docId)) await save(markConsulted(school.login, village.id, docId))
    requestAnimationFrame(() => document.getElementById('reader')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }

  return (
    <div className="page village">
      <Link to="/" className="back">← {region().mapTitle}</Link>
      <header className="village-head">
        <h1>{village.name} <span className="co" lang={region().language.code}>{village.nameCo}</span></h1>
        <p className="muted">Documents réalisés par : {village.authorSchool}</p>
        {mine && (
          <p className="notice">
            {playable ? 'Votre fiche est complète : les autres écoles peuvent la découvrir.' : village.approved === false ? "Aperçu : votre fiche sera visible des autres écoles une fois complète et validée par l'OCCE." : 'Aperçu : votre fiche est encore en préparation.'}{' '}
            <Link to="/ma-fiche">✏️ Modifier la fiche</Link>
          </p>
        )}
        {village.sample && (
          <p className="notice">Contenu d'exemple : il sera remplacé par les documents créés par les élèves de l'école auteur.</p>
        )}
      </header>

      <section>
        <h2>📚 Espace documentaire <small>({seen.size}/{village.documents.length} consultés)</small></h2>
        <div className="doc-grid">
          {village.documents.map((d) => {
            const meta = DOC_LABELS[d.kind] ?? DOC_LABELS.autre
            return (
              <button
                key={d.id}
                className={`doc-card ${seen.has(d.id) ? 'seen' : ''} ${openDoc === d.id ? 'active' : ''}`}
                onClick={() => open(d.id)}
              >
                <span className="doc-icon">{meta.icon}</span>
                <span className="doc-label">{meta.label}</span>
                <span className="doc-title">{d.title}</span>
                <span className="doc-status">{seen.has(d.id) ? '✓ consulté' : 'à lire'}</span>
              </button>
            )
          })}
        </div>
        <div id="reader">{doc && <DocumentView doc={doc} />}</div>
      </section>

      {err && <p className="error" role="alert">{err}</p>}

      <section className="quiz-section">
        <h2>📝 QCM {done && <span className="badge">✅ réussi</span>}</h2>
        {!playable ? (
          <p className="locked-quiz">🚧 Le QCM s'activera quand la fiche sera complète.</p>
        ) : !ready ? (
          <p className="locked-quiz">🔒 Consultez les {village.documents.length} documents pour activer le QCM ({village.documents.length - seen.size} restant{village.documents.length - seen.size > 1 ? 's' : ''}).</p>
        ) : (
          <>
            {attempts.length > 0 && (
              <p className="muted">Tentatives : {attempts.length} · meilleur score : {Math.max(...attempts.map((a) => a.score))}/{village.quiz.length}</p>
            )}
            <Quiz
              key={village.id}
              questions={village.quiz}
              onSubmit={async (score, total) => {
                if (school) await save(recordAttempt(school.login, village.id, { date: new Date().toISOString(), score, total }))
              }}
            />
            {done && next && (
              <p className="center"><Link className="btn" to={`/village/${next.id}`}>Village suivant : {next.name} →</Link></p>
            )}
          </>
        )}
      </section>
    </div>
  )
}
