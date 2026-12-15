/** `Object.entries` avec des clés typées, pour nos catalogues dont toutes les clés sont déclarées. */
export function entreesDe<Cle extends string, Valeur>(
  catalogue: Partial<Record<Cle, Valeur>>,
): [Cle, Valeur][] {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Object.entries oublie le type des clés
  return Object.entries(catalogue) as [Cle, Valeur][];
}
