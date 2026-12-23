import Media from './Media'
import PdfLink from './PdfLink'
import { DOC_LABELS, type VillageDocument } from '../lib/types'
import { region } from '../lib/regions'

export default function DocumentView({ doc }: { doc: VillageDocument }) {
  const meta = DOC_LABELS[doc.kind] ?? DOC_LABELS.autre
  return (
    <article className="doc" lang={doc.lang}>
      <p className="doc-kind">{meta.icon} {meta.label}{doc.lang === region().language.code && doc.kind !== 'langue-corse' && ` · ${region().language.docLabel}`}</p>
      <h2>{doc.title}</h2>
      {doc.images?.length ? (
        <div className="doc-images">
          {doc.images.map((img, i) => (
            <figure key={i}>
              <Media kind="image" src={img.src} alt={img.caption} />
              {img.caption && <figcaption>{img.caption}</figcaption>}
            </figure>
          ))}
        </div>
      ) : (
        !doc.files?.length && <div className="img-placeholder">🖍️ Photos et dessins des élèves à venir</div>
      )}
      {doc.files?.map((f, i) => <PdfLink key={i} src={f.src} name={f.name} />)}
      {doc.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
      {doc.media && (
        <div className="media">
          {doc.media.src ? (
            <Media kind={doc.media.type} src={doc.media.src} />
          ) : (
            <div className="img-placeholder">🎙️ Enregistrement {doc.media.type === 'video' ? 'vidéo' : 'audio'} des élèves à venir</div>
          )}
          {doc.media.transcript && (
            <blockquote lang={region().language.code}>{doc.media.transcript}</blockquote>
          )}
          {doc.media.translation && (
            <details>
              <summary>Traduction en français</summary>
              <p lang="fr">{doc.media.translation}</p>
            </details>
          )}
        </div>
      )}
    </article>
  )
}
