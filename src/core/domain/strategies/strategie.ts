import type { BilanAnnuel } from "../bilan-annuel.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Placement } from "../placements/placement.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";
import type { Montant } from "../valeurs/montant.ts";

export type CleDeStrategie =
  | "micro"
  | "microPortage"
  | "portage"
  | "eurlRem"
  | "eurlCto"
  | "eurlHold"
  | "sasuDiv"
  | "sasuAll"
  | "sasuCto"
  | "sasuCapi"
  | "sasuHold";

/** L'argent qui reste dans une société : en sortir coûte un impôt sur tout le retrait. */
export interface ArgentEnSociete {
  support: "ctoDeLaSociete" | "ctoDeLEurl" | "ctoDeLaHolding" | "contratDeCapitalisation";
  placement: Placement;
  impotDeSortie: ImpotDeSortie;
}

/** Un statut, une façon de se payer et un placement. */
export interface Strategie {
  readonly cle: CleDeStrategie;
  /** L'administration peut requalifier ce montage. @spec classement::signale-les-montages-contestables */
  readonly estContestable: boolean;
  readonly argentEnSociete: ArgentEnSociete | null;
  premiereAnnee(): BilanAnnuel;
  /** Ce que le freelance place à son nom, en euros de la première année. */
  epargnePersonnelle(annee: number): Montant;
  /** Les revenus cotisés de chaque année, répétés en cycle. */
  droitsAPension(): readonly (readonly RevenuCotise[])[];
}
