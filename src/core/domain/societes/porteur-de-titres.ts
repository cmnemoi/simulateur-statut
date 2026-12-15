import type { Montant } from "../valeurs/montant.ts";

/** Une société à l'IS qui place son argent, vue par son placement. */
export interface PorteurDeTitres {
  /** Le résultat de l'année avant les gains du placement et les frais. */
  resultatAvantPlacement(annee: number): Montant;
  /** L'IS que ce résultat coûte déjà, sans le placement. */
  impotDejaPaye(annee: number): Montant;
  frais(annee: number): Montant;
  versement(annee: number): Montant;
}
