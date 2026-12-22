/** Préparation des fichiers déposés : envoyés au serveur, ou en data URL s'il n'y en a pas. */
import { REMOTE, upload } from './supabase'

const MAX_SIDE = 1000
export const MAX_AUDIO_MB = REMOTE ? 10 : 1

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Fichier illisible.'))
    r.readAsDataURL(file)
  })

/** Réduit une photo et renvoie son adresse. */
const store = (file: Blob) => (REMOTE ? upload(file) : readAsDataUrl(file))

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

export async function storeAudio(file: File): Promise<string> {
  if (file.size > MAX_AUDIO_MB * 1_000_000)
    throw new Error(`L'enregistrement dépasse ${MAX_AUDIO_MB} Mo : raccourcissez-le ou indiquez plutôt l'adresse du fichier en ligne.`)
  return store(file)
}
