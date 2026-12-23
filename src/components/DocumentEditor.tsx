import { useState } from 'react'
import { docFilled } from '../lib/api'
import { ATTACHMENTS, maxFileMb, storeAttachments, storeAudio } from '../lib/files'
import { STORED } from '../lib/supabase'
import FilePicker from './FilePicker'
import Media from './Media'
import PdfLink from './PdfLink'
import TrashButton from './TrashButton'
import { DOC_LABELS, type VillageDocument } from '../lib/types'
import { region } from '../lib/regions'

interface Props {
  doc: VillageDocument
  onChange: (update: (d: VillageDocument) => VillageDocument) => void
  onRemove?: () => void
  /** Affiche le document déplié à son arrivée. */
  isNew?: boolean
}

export default function DocumentEditor({ doc, onChange, onRemove, isNew }: Props) {
  // valeur de départ seulement : l'enregistrement ne doit pas replier le bloc
  const [startOpen] = useState(isNew)
  const meta = DOC_LABELS[doc.kind]
  const media = doc.media ?? { type: 'audio' as const }
  const patch = (p: Partial<VillageDocument>) => onChange((d) => ({ ...d, ...p }))
  const patchMedia = (p: Partial<typeof media>) => onChange((d) => ({ ...d, media: { type: 'audio', ...d.media, ...p } }))

  const remove = () => {
    const empty = !doc.title.trim() && !doc.paragraphs.length && !doc.images?.length && !doc.files?.length
    if (empty || window.confirm(`Supprimer ${doc.title.trim() ? `« ${doc.title.trim()} »` : 'ce document'} et ses fichiers ?`)) onRemove?.()
  }

  return (
    <div className={`editor-doc-wrap ${onRemove ? 'removable' : ''}`}>
      <details className="card editor-doc" open={startOpen}>
        <summary>{docFilled(doc) ? '✅' : '⬜'} {meta.icon} {meta.label}{doc.title && ` – ${doc.title}`}</summary>
        <div className="form">
          <label>Titre<input value={doc.title} onChange={(e) => patch({ title: e.target.value })} /></label>
          <label>
            Langue du texte
            <select value={doc.lang} onChange={(e) => patch({ lang: e.target.value })}>
              <option value="fr">Français</option>
              <option value={region().language.code}>{region().language.name[0].toUpperCase() + region().language.name.slice(1)}</option>
            </select>
          </label>
          <label>
            Texte (une ligne par paragraphe)
            <textarea rows={6} value={doc.paragraphs.join('\n')} onChange={(e) => patch({ paragraphs: e.target.value ? e.target.value.split('\n') : [] })} />
          </label>

          <div>
            <FilePicker
              label="📎 Ajouter des photos ou un PDF"
              accept={ATTACHMENTS}
              multiple
              onPick={async (picked) => {
                const { images, files } = await storeAttachments(picked)
                onChange((d) => ({ ...d, images: [...(d.images ?? []), ...images], files: [...(d.files ?? []), ...files] }))
              }}
            />
            <p className="hint">Photos ou dessins, PDF de {maxFileMb()} Mo maximum.</p>
          </div>
          {doc.files?.map((f, i) => (
            <div className="editor-file" key={i}>
              <PdfLink src={f.src} name={f.name} />
              <button type="button" className="link" onClick={() => patch({ files: doc.files!.filter((_, j) => j !== i) })}>Retirer</button>
            </div>
          ))}
          {doc.images?.map((img, i) => (
            <div className="editor-img" key={i}>
              <Media kind="image" src={img.src} />
              <input
                aria-label={`Légende de l'image ${i + 1}`}
                placeholder="Légende (ex. Dessin de Lisa, CM1)"
                value={img.caption ?? ''}
                onChange={(e) => patch({ images: doc.images!.map((m, j) => (j === i ? { ...m, caption: e.target.value } : m)) })}
              />
              <button type="button" className="link" onClick={() => patch({ images: doc.images!.filter((_, j) => j !== i) })}>Retirer</button>
            </div>
          ))}

          {doc.kind === 'langue-corse' && (
            <>
              <label>
                Type d'enregistrement
                <select value={media.type} onChange={(e) => patchMedia({ type: e.target.value as 'audio' | 'video', src: undefined })}>
                  <option value="audio">Audio</option>
                  <option value="video">Vidéo</option>
                </select>
              </label>
              {media.src && (media.src.startsWith('data:') || media.src.startsWith(STORED)) ? (
                <div>
                  <Media kind="audio" src={media.src} />
                  <button type="button" className="link" onClick={() => patchMedia({ src: undefined })}>Retirer l'enregistrement</button>
                </div>
              ) : (
                <>
                  {media.type === 'audio' && (
                    <div>
                      <FilePicker label="🎙️ Choisir un enregistrement" onPick={async ([f]) => patchMedia({ src: await storeAudio(f) })} />
                      <p className="hint">Fichier audio (.m4a, .mp3, .wav…), {maxFileMb()} Mo maximum.</p>
                    </div>
                  )}
                  <label>
                    Adresse du fichier {media.type === 'video' ? 'vidéo (.mp4)' : 'audio (.mp3)'} en ligne
                    <input
                      type="url"
                      pattern="https?://.*"
                      placeholder="https://…"
                      value={media.src ?? ''}
                      onChange={(e) => patchMedia({ src: e.target.value || undefined })}
                      // déplie le bloc, sinon l'erreur de saisie resterait invisible
                      onInvalid={(e) => { e.currentTarget.closest('details')!.open = true }}
                    />
                  </label>
                </>
              )}
              <label>Texte de l'enregistrement {region().language.inLanguage}<textarea rows={3} lang={region().language.code} value={media.transcript ?? ''} onChange={(e) => patchMedia({ transcript: e.target.value })} /></label>
              <label>Traduction en français<textarea rows={3} value={media.translation ?? ''} onChange={(e) => patchMedia({ translation: e.target.value })} /></label>
            </>
          )}
          {onRemove && <button type="button" className="link" onClick={remove}>Supprimer ce document</button>}
        </div>
      </details>
      {/* visible bloc replié (voir le CSS) ; hors du <summary>, où un bouton serait mal géré au clavier */}
      {onRemove && <TrashButton label={`Supprimer le document ${doc.title}`} onClick={remove} />}
    </div>
  )
}
