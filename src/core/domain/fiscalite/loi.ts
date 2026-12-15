import type { Montant } from "../valeurs/montant.ts";

/** Les paramètres légaux du calcul. Le domaine n'en écrit aucun : il les reçoit. */
export interface Loi {
  impotSurLeRevenu: {
    /** Tranches dans l'ordre ; la dernière n'a pas de plafond. */
    tranches: readonly { plafond: Montant | null; taux: number }[];
    decote: { forfait: Montant; taux: number };
    abattementDesSalaires: { taux: number; plancher: Montant; plafond: Montant };
  };
  impotSurLesSocietes: { tauxReduit: number; tauxNormal: number; plafondDuTauxReduit: Montant };
  capital: {
    tauxForfaitaire: number;
    prelevementsSociaux: number;
    csgDeductible: number;
    abattementDesDividendes: number;
  };
  micro: { plafond: Montant; partImposable: number };
  taxePuma: { taux: number; seuil: Montant };
  contratDeCapitalisation: { tauxDuGainForfaitaire: number };
  holding: { quotePartMereFille: number };
  dons: {
    personnels: { reduction: number; plafondEnPartDuRevenu: number };
    mecenat: { reduction: number; plafond: Montant; plafondEnPartDuChiffreDAffaires: number };
  };
  microFoncier: { abattement: number; prelevementsSociaux: number };
  dividendesDEurl: { tauxDeSecours: number };
}
