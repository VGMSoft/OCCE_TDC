/** Préparation des fichiers déposés : envoyés au serveur, ou en data URL s'il n'y en a pas. */
import { region } from './regions'
import { REMOTE, upload } from './supabase'
import type { VillageDocument } from './types'

const MAX_SIDE = 1000
/** Taille maximale d'un fichier, selon que l'espace utilise le serveur ou le navigateur. */
export const maxFileMb = () => (REMOTE ? 10 : 1)

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Fichier illisible.'))
    r.readAsDataURL(file)
  })

const store = (file: Blob) => (REMOTE ? upload(file) : readAsDataUrl(file))

/** Réduit une photo et renvoie son adresse. */
export async function storeImage(file: File): Promise<string> {
  const img = new Image()
  img.src = await readAsDataUrl(file)
  await img.decode().catch(() => {
    throw new Error("Cette image n'est pas lisible : utilisez un fichier JPEG ou PNG.")
  })
  const ratio = Math.min(1, MAX_SIDE / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(img.width * ratio)
  canvas.height = Math.round(img.height * ratio)
  const ctx = canvas.getContext('2d')!
  // fond blanc : le JPEG ne gère pas la transparence
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.75))
  if (!blob) throw new Error("Cette image n'a pas pu être préparée.")
  return store(blob)
}

async function storePdf(file: File) {
  const name = file.name.replace(/\.pdf$/i, '')
  if (file.size > maxFileMb() * 1_000_000) throw new Error(`« ${name} » dépasse ${maxFileMb()} Mo : réduisez le PDF ou découpez-le.`)
  if (!(await file.slice(0, 1024).text()).includes('%PDF')) throw new Error(`« ${name} » n'est pas un PDF lisible.`)
  return { src: await store(new Blob([file], { type: 'application/pdf' })), name }
}

/** Types proposés par le sélecteur pour les pièces jointes d'un document. */
export const ATTACHMENTS = 'image/*,application/pdf,.pdf'

/** Prépare des photos et des PDF. Si l'un d'eux ne convient pas, aucun n'est ajouté. */
export async function storeAttachments(files: File[]): Promise<Required<Pick<VillageDocument, 'images' | 'files'>>> {
  const added: Required<Pick<VillageDocument, 'images' | 'files'>> = { images: [], files: [] }
  for (const f of files) {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
    if (f.type === 'application/pdf' || ext === 'pdf') added.files.push(await storePdf(f))
    else if (f.type.startsWith('image/') || ['heic', 'heif'].includes(ext)) added.images.push({ src: await storeImage(f), caption: '' })
    else if (f.type.startsWith('audio/') || ext in AUDIO_TYPES) throw new Error(`Les enregistrements se déposent dans le document « ${region().language.docLabel} ».`)
    else throw new Error(`« ${f.name} » n'est ni une photo ni un PDF. Pour un fichier Word ou Pages, exportez-le d'abord en PDF.`)
  }
  return added
}

const AUDIO_TYPES: Record<string, string> = {
  m4a: 'audio/mp4', mp4: 'audio/mp4', aac: 'audio/aac', mp3: 'audio/mpeg', wav: 'audio/wav',
  ogg: 'audio/ogg', oga: 'audio/ogg', opus: 'audio/ogg', webm: 'audio/webm', flac: 'audio/flac',
}

/**
 * Le type est vérifié ici et non par le sélecteur : avec accept="audio/*", Safari
 * sur iPhone propose des vidéos et grise les fichiers audio
 * (https://bugs.webkit.org/show_bug.cgi?id=242110).
 */
export async function storeAudio(file: File): Promise<string> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
  const isVideo = file.type.startsWith('video/') && ext !== 'm4a'
  const type = isVideo ? '' : (AUDIO_TYPES[ext] ?? (file.type.startsWith('audio/') ? file.type : ''))
  if (!type) throw new Error("Ce fichier n'est pas un enregistrement audio : choisissez un fichier .m4a, .mp3 ou .wav.")
  if (file.size > maxFileMb() * 1_000_000)
    throw new Error(`L'enregistrement dépasse ${maxFileMb()} Mo : raccourcissez-le ou indiquez plutôt l'adresse du fichier en ligne.`)
  // selon l'appareil, le type annoncé est absent ou inhabituel : on fixe le bon
  return store(new Blob([file], { type }))
}
