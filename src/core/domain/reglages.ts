/** Ce que le freelance choisit. Montants en euros, taux en fractions de 1. */
export interface Reglages {
  tjm: number;
  joursParAn: number;
  salaireMensuel: number;
  partDonnee: number;
  capitalDejaInvesti: number;
  depensesCourantesMensuelles: number;
  formationAnnuelle: number;
  equipementAnnuel: number;
  assurancesAnnuelles: number;
  age: number;
  ageDArret: number;
  ansApresLArret: number;
  rendement: number;
  placeSurLePea: number;
  inflation: number;
  fraisDeComptable: number;
  fraisDeMicro: number;
  fraisDeGestionDuPortage: number;
  fraisDeSocieteApresLArret: number;
  surcoutDeLaHolding: number;
  tauxDeRetraitSur: number;
  esperanceDeVie: number;
  trimestresDejaValides: number;
  fraisDuContratDeCapitalisation: number;
  bureauEnM2: number;
  loyerMensuelAuM2: number;
  pensionComptee: boolean;
  donsAvecRecu: boolean;
  bureauRembourse: boolean;
  sortie: "pfu" | "bareme";
  euros: "constants" | "courants";
  scenario: "tout" | "micro" | "perso" | "statut";
}
