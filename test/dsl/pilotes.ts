export type NomDePilote = 'unit' | 'e2e'

const TOUS: readonly NomDePilote[] = ['unit', 'e2e']

/** Le pilote en mémoire par défaut ; `DRIVERS=e2e` ou `DRIVERS=unit,e2e` en choisit d'autres. */
export function pilotesActifs(): NomDePilote[] {
  const choisis = (process.env.DRIVERS ?? 'unit').split(',').map(nom => nom.trim())
  const inconnus = choisis.filter(nom => !TOUS.includes(nom as NomDePilote))
  if (inconnus.length > 0) throw new Error(`Pilotes inconnus : ${inconnus.join(', ')}`)
  return choisis as NomDePilote[]
}
