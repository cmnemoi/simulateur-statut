import type { BilanAnnuel } from "../bilan-annuel.ts";
import type { ImpotDeSortie } from "../fiscalite/sortie.ts";
import type { Placement } from "../placements/placement.ts";
import type { RevenuCotise } from "../social/taux-de-cotisations.ts";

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
  /** Ce que devient l'argent d'une année de travail, en euros de la première. L'épargne s'en déduit. */
  bilan(annee: number): BilanAnnuel;
  /** Les revenus cotisés de chaque année, répétés en cycle. */
  droitsAPension(): readonly (readonly RevenuCotise[])[];
}
