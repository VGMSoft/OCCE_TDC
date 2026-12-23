/**
 * Logo de l'OCCE, redessiné en SVG d'après une capture fournie :
 * un cercle vert ouvert en haut à droite, un disque vert au centre,
 * et un arc orange qui prolonge le cercle vers le haut et la droite.
 */
export default function OcceLogo({ className, title }: { className?: string; title?: string }) {
  return (
    <svg className={className} viewBox="142 130 414 366" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <g fill="none" strokeWidth="35">
        <path d="M448.2 221.3 A156 156 0 1 0 478 313" stroke="#9FBE3C" />
        <path d="M478 313 A142 142 0 0 1 549 190" stroke="#E89A35" />
      </g>
      <circle cx="322" cy="313" r="59" fill="#9FBE3C" />
    </svg>
  )
}
