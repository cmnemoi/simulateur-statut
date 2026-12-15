import type { TextesDeLoi } from "../../core/application/rapport.ts";
import type { Loi } from "../../core/domain/fiscalite/loi.ts";
import { Montant } from "../../core/domain/valeurs/montant.ts";
import { LAW_MANUAL } from "./loi-manuelle.ts";
import { LAW_PKG } from "./loi-officielle.ts";

const { values: manuelle } = LAW_MANUAL;

/** Traduit les paramètres officiels et les règles sourcées à la main dans les mots du domaine. */
export const LOI_EN_VIGUEUR: Loi = {
  impotSurLeRevenu: {
    tranches: LAW_PKG.irBrackets.map(([plafond, taux]) => ({
      plafond: plafond === null ? null : Montant.euros(plafond),
      taux,
    })),
    decote: { forfait: Montant.euros(LAW_PKG.decoteSingle), taux: LAW_PKG.decoteRate },
    abattementDesSalaires: {
      taux: LAW_PKG.salaryAllowance.rate,
      plancher: Montant.euros(LAW_PKG.salaryAllowance.min),
      plafond: Montant.euros(LAW_PKG.salaryAllowance.max),
    },
  },
  impotSurLesSocietes: {
    tauxReduit: LAW_PKG.isReduced,
    tauxNormal: LAW_PKG.isNormal,
    plafondDuTauxReduit: Montant.euros(LAW_PKG.isReducedCeiling),
  },
  capital: {
    tauxForfaitaire: LAW_PKG.pfuIr,
    prelevementsSociaux: LAW_PKG.socialLevies,
    csgDeductible: LAW_PKG.csgDeductible,
    abattementDesDividendes: LAW_PKG.dividendAllowance,
  },
  micro: {
    plafond: Montant.euros(LAW_PKG.microCeiling),
    partImposable: LAW_PKG.microTaxableShare,
  },
  taxePuma: {
    taux: manuelle.csmRate.value,
    seuil: Montant.euros(LAW_PKG.pass).fois(manuelle.csmFloorPass.value),
  },
  contratDeCapitalisation: {
    tauxDuGainForfaitaire: manuelle.tmeMultiplier.value * manuelle.tme.value,
  },
  holding: { quotePartMereFille: manuelle.motherDaughterQuota.value },
  dons: {
    personnels: {
      reduction: manuelle.donPersoRate.value,
      plafondEnPartDuRevenu: manuelle.donPersoCap.value,
    },
    mecenat: {
      reduction: manuelle.donCorpRate.value,
      plafond: Montant.euros(manuelle.donCorpCapFixed.value),
      plafondEnPartDuChiffreDAffaires: manuelle.donCorpCapCa.value,
    },
  },
  microFoncier: {
    abattement: manuelle.microFoncierAllowance.value,
    prelevementsSociaux: manuelle.landIncomeLevies.value,
  },
  dividendesDEurl: { tauxDeSecours: manuelle.eurlDividendContrib.value },
};

const { package: paquet, date, sources, ...parametres } = LAW_PKG;

/** Les mêmes règles avec leurs sources, pour que chacun puisse les vérifier. */
export const TEXTES_DE_LOI: TextesDeLoi = {
  package: paquet,
  date,
  parameters: parametres,
  sources,
  manual: LAW_MANUAL,
};
