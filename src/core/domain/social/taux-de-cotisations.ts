/** Les droits à la retraite qu'apporte une année de travail. */
export interface DroitsDUneAnnee {
  /** Pension de base mensuelle après une carrière complète à ce revenu. */
  baseMensuelle: number;
  /** Pension complémentaire annuelle acquise dans l'année. */
  complementaireAnnuelle: number;
  trimestres: number;
}

/** Les revenus dont le moteur officiel calcule les droits à la retraite. */
export type RevenuCotise =
  | "microPleine"
  | "microReduite"
  | "gerantToutVerse"
  | "gerantPourVivre"
  | "salariePourVivre"
  | "portage"
  | "portageDuSurplus";

/** Les taux des revenus du freelance, calculés par le moteur officiel ou fixés en secours. */
export interface TauxDeCotisations {
  /** Cotisations rapportées au net avant impôt. */
  gerantPourVivre: number;
  gerantToutVerse: number;
  salarie: number;
  portage: number;
  /** Cotisations rapportées au chiffre d'affaires. */
  micro: number;
  /** Net imposable rapporté au net : la CSG et la CRDS non déductibles s'y ajoutent. */
  imposableDuGerant: number;
  imposableDuSalarie: number;
  imposableDuPortage: number;
  dividendesDEurl: readonly PointDeLaCourbe[] | null;
  retraite: { baseMensuelleMaximale: number; droits: Record<RevenuCotise, DroitsDUneAnnee> } | null;
}

export interface PointDeLaCourbe {
  dividendes: number;
  cotisations: number;
  csgDeductible: number;
}

/** Proches de ceux du moteur, pour classer sans l'attendre. @spec cotisations::preferent-le-moteur-officiel */
export const TAUX_DE_SECOURS: TauxDeCotisations = {
  gerantPourVivre: 0.455,
  gerantToutVerse: 0.455,
  salarie: 0.8,
  portage: 0.81,
  micro: 0.258,
  imposableDuGerant: 1.039,
  imposableDuSalarie: 1.064,
  imposableDuPortage: 1.064,
  dividendesDEurl: null,
  retraite: null,
};
