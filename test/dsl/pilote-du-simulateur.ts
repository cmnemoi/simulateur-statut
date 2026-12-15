export type Strategie =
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

/** Les réglages, dans les mots de l'utilisateur. Un réglage absent garde sa valeur par défaut. */
export type Reglages = Partial<{
  tjm: number;
  joursParAn: number;
  salaireMensuel: number;
  capitalDeDepart: number;
  don: number;
  age: number;
  ageDArret: number;
  ansApresLArret: 0 | 10 | 20 | 30;
  inflation: number;
  rendement: number;
  placeSurLePea: number;
  trimestresDejaValides: number;
  bureauEnM2: number;
  pensionComptee: boolean;
  sortie: "pfu" | "bareme";
  euros: "constants" | "courants";
  scenario: "tout" | "micro" | "perso" | "statut";
}>;

export type NomDeReglageLisible = "tjm" | "joursParAn" | "ageDArret";

/** En panne : le moteur ne charge pas. Muet : il charge, mais ne répond pas encore. */
export type EtatDuMoteur = "reel" | "en panne" | "muet";

export type LigneDuClassement = {
  strategie: Strategie;
  /** Patrimoine net final, arrondi au millier d'euros comme à l'écran. */
  milliersDEuros: number;
  deficit: boolean;
  contestable: boolean;
};

export type LigneDuBilan = { libelle: string; euros: number };

export type VueDuBilan = {
  chiffreDAffaires: number;
  sorties: LigneDuBilan[];
  detail: LigneDuBilan[];
  reste: number;
};

export type VueDeLExport = {
  classement: { strategie: Strategie; milliersDEuros: number; departEnRetraite: number | null }[];
};

/** Ce qu'un pilote offre à la DSL : des réglages métier en entrée, des faits métier en sortie. */
export interface PiloteDuSimulateur {
  branche(moteur: EtatDuMoteur): Promise<void>;
  regle(reglages: Reglages): Promise<void>;
  revient(): Promise<void>;
  trouveDesReglagesIllisibles(): Promise<void>;
  reglage(nom: NomDeReglageLisible): Promise<number>;
  classement(): Promise<LigneDuClassement[]>;
  bilanDe(strategie: Strategie): Promise<VueDuBilan>;
  sourceDesCotisations(): Promise<"moteur officiel" | "taux de secours" | "chargement">;
  exporteEnJson(): Promise<VueDeLExport>;
  exporteEnPdf(): Promise<Uint8Array>;
  ferme(): Promise<void>;
}
