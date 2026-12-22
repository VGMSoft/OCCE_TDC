/** Conversion des fichiers déposés en data URL (pas de serveur pour les héberger). */

const MAX_SIDE = 1000
const MAX_AUDIO = 1_000_000

const readAsDataUrl = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(new Error('Fichier illisible.'))
    r.readAsDataURL(file)
  })

/** Réduit une photo pour qu'elle tienne dans le stockage du navigateur. */
export async function imageToDataUrl(file: File): Promise<string> {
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
  return canvas.toDataURL('image/jpeg', 0.75)
}

export async function audioToDataUrl(file: File): Promise<string> {
  if (file.size > MAX_AUDIO)
    throw new Error("L'enregistrement dépasse 1 Mo : raccourcissez-le ou indiquez plutôt l'adresse du fichier en ligne.")
  return readAsDataUrl(file)
}
