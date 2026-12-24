// Moteur commun aux deux kits et à tous les systèmes (Windows, Mac, Linux).
// Appelé par les lanceurs : node kit.mjs demo | node kit.mjs supabase
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const mode = process.argv[2]
const kit = dirname(fileURLToPath(import.meta.url))
const site = join(kit, 'site')
const dans = (...p) => join(site, ...p)

class Arret extends Error {}
const stop = (message) => { throw new Arret(message) }

/** Lance une commande dans le dossier du site et rend son code de sortie. */
const lancer = (commande, args, options = {}) =>
  new Promise((ok, ko) => spawn(commande, args, { cwd: site, stdio: 'inherit', ...options }).on('error', ko).on('close', (code) => ok(code ?? 1)))
// npm est un fichier .cmd sous Windows : il ne se lance que par l'interpréteur de commandes
const npm = (commande) => lancer(`npm ${commande}`, [], { shell: true })

let clavier, lignes
/** Pose une question ; rend une réponse vide si la saisie est fermée. */
async function demander(question) {
  clavier ??= createInterface({ input: process.stdin })
  lignes ??= clavier[Symbol.asyncIterator]()
  process.stdout.write(question)
  return ((await lignes.next()).value ?? '').trim()
}

async function cleMapTiler(question) {
  const cle = await demander(question)
  if (/[^A-Za-z0-9_-]/.test(cle)) stop('la clé MapTiler contient un caractère inattendu. Relancez et recollez-la.')
  return cle
}

const reglages = (carte, url = '', cle = '') =>
  writeFileSync(dans('.env'), `VITE_MAPTILER_KEY=${carte}\nVITE_SUPABASE_URL=${url}\nVITE_SUPABASE_PUBLISHABLE_KEY=${cle}\n`)

/** Installe les composants, propres à chaque système : un dossier copié d'un autre ordinateur est réinstallé. */
async function installer() {
  const temoin = dans('node_modules', '.installe')
  const attendu = `${process.platform}-${process.arch}\n${readFileSync(dans('package-lock.json'), 'utf8')}`
  if (existsSync(temoin) && readFileSync(temoin, 'utf8') === attendu) return
  console.log('Installation des composants (internet nécessaire)…')
  if (await npm('ci --no-audit --no-fund')) stop("l'installation a échoué. Vérifiez la connexion internet et relancez.")
  writeFileSync(temoin, attendu)
}

async function preparer() {
  console.log('Préparation du site…')
  if (await npm('run build')) stop('la préparation du site a échoué. Le message ci-dessus indique la cause.')
}

/** Date du fichier le plus récent d'un fichier ou d'un dossier. */
const date = (chemin) => {
  const s = statSync(chemin)
  return s.isDirectory() ? Math.max(s.mtimeMs, ...readdirSync(chemin).map((f) => date(join(chemin, f)))) : s.mtimeMs
}

async function demo() {
  if (!existsSync(dans('.env')))
    reglages(await cleMapTiler("Clé MapTiler pour le fond de carte (Entrée pour s'en passer : la liste des villages suffit pour jouer) : "))
  clavier?.close()
  await installer()
  const page = dans('dist', 'index.html')
  if (!existsSync(page) || ['src', 'public', '.env', 'index.html', 'package-lock.json'].some((f) => date(dans(f)) > statSync(page).mtimeMs)) await preparer()

  console.log("\nDémo ouverte sur http://localhost:4173 – laissez cette fenêtre ouverte. Ctrl+C pour arrêter.")
  let arretVoulu = false
  process.on('SIGINT', () => { arretVoulu = true })
  // Port fixe : les comptes de démo sont enregistrés par le navigateur pour cette adresse précise.
  const code = await lancer(process.execPath, [dans('node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', 'localhost', '--port', '4173', '--strictPort', '--open'])
  if (code && !arretVoulu) stop("le site n'a pas pu démarrer. Il est peut-être déjà ouvert dans une autre fenêtre.")
}

async function supabase() {
  if (existsSync(dans('.env'))) console.log('Réglages déjà enregistrés dans site/.env (supprimez ce fichier pour les changer).')
  else {
    const url = (await demander('URL du projet Supabase (https://….supabase.co) : ')).replace(/\/$/, '')
    if (!/^https:\/\/[A-Za-z0-9.-]+$/.test(url)) stop("cette URL n'a pas la forme https://xxxx.supabase.co")
    const cle = await demander('Clé publishable (sb_publishable_…) : ')
    // Le site est public : une clé secrète y donnerait accès à toute la base.
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(cle)) stop('il faut la clé qui commence par sb_publishable_, jamais la clé secrète.')
    reglages(await cleMapTiler("Clé MapTiler (Entrée pour s'en passer) : "), url, cle)
  }
  clavier?.close()
  await installer()
  await preparer()
  const sortie = join(kit, 'site-a-publier')
  // pas de cpSync ni rmSync : sous Windows, ils peuvent arrêter Node sans message si le chemin contient un accent
  await rm(sortie, { recursive: true, force: true })
  await cp(dans('dist'), sortie, { recursive: true })
  console.log('\nTerminé. Déposez tout le contenu du dossier « site-a-publier » sur votre hébergement.')
}

try {
  const [a, b] = process.versions.node.split('.').map(Number)
  if (!((a === 20 && b >= 19) || (a === 22 && b >= 12) || a > 22))
    stop(`Node.js ${process.version} est trop ancien. Installez la version LTS depuis https://nodejs.org puis relancez.`)
  if (!existsSync(dans('package.json')))
    stop('le dossier « site » est introuvable à côté de ce fichier. Décompressez tout le kit (Windows : clic droit > Extraire tout) puis relancez.')
  // Une variable déjà définie sur l'ordinateur ne doit pas remplacer les réglages du kit.
  for (const v of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'VITE_MAPTILER_KEY']) delete process.env[v]
  if (mode === 'demo') await demo()
  else if (mode === 'supabase') await supabase()
  else stop('usage : node kit.mjs demo | supabase')
} catch (e) {
  console.error(`\nARRÊT : ${e instanceof Arret ? e.message : e.stack}`)
  process.exitCode = 1
}
clavier?.close()
