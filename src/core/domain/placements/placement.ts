import type { Montant } from "../valeurs/montant.ts";

/** De l'argent investi, vu de la poche du freelance. */
export interface Placement {
  /** Ce qu'il garderait en sortant tout à la fin de chaque année, impôts payés, en euros courants. */
  valeursNettes(): Montant[];
}
