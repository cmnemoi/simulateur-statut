import type { NiveauxDeRevenu } from "../domain/simulation.ts";
import type { TauxDeCotisations } from "../domain/social/taux-de-cotisations.ts";

/** Le moteur de l'URSSAF, où qu'il tourne. */
export interface MoteurOfficiel {
  /** Échoue avec `MoteurIndisponible` si le moteur ne charge pas, avec une autre erreur s'il ne sait pas calculer. */
  tauxPour(niveaux: NiveauxDeRevenu): Promise<TauxDeCotisations>;
}

/** Le moteur n'a pas pu charger : inutile de lui redemander quoi que ce soit. */
export class MoteurIndisponible extends Error {}
