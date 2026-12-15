import {
  type BilanAnnuel,
  type Charge,
  type Frais,
  type Impot,
  type Poste,
  totalDe,
} from "../domain/bilan-annuel.ts";
import type { Contexte } from "../domain/contexte.ts";
import type { ArgentEnSociete } from "../domain/strategies/strategie.ts";
import type { Trajectoire } from "../domain/trajectoire.ts";
import { Montant } from "../domain/valeurs/montant.ts";
import {
  type CleDeSousLigne,
  type CleDeTotal,
  LIBELLES,
  type LigneDeDetail,
  type PensionDuRapport,
} from "./rapport.ts";

const SOUS_LIGNES: {
  frais: Record<Frais, CleDeSousLigne>;
  cotisations: Record<Charge, CleDeSousLigne>;
  impots: Record<Impot, CleDeSousLigne>;
} = {
  frais: {
    comptable: "accounting",
    micro: "microFees",
    gestionDuPortage: "umbrellaFees",
  },
  cotisations: {
    chiffreDAffaires: "revenueContributions",
    remuneration: "payContributions",
    dividendes: "dividendContributions",
    taxePuma: "pumaTax",
  },
  impots: {
    revenu: "incomeTax",
    societe: "corporateTax",
    dividendes: "dividendTax",
    loyer: "rentTax",
  },
};
const SUPPORTS: Record<ArgentEnSociete["support"], string> = {
  ctoDeLaSociete: "CTO de la société",
  ctoDeLEurl: "CTO de l'EURL",
  ctoDeLaHolding: "CTO de la holding",
  contratDeCapitalisation: "Contrat de capitalisation de la société",
};
const PLUS_PETIT_MONTANT_AFFICHE = 0.5;

/** Tout ce que l'écran dit d'une stratégie, ligne à ligne. */
export function lignesDeDetail(
  trajectoire: Trajectoire,
  sansPrelevements: Montant,
  contexte: Contexte,
): LigneDeDetail[] {
  const bilan = trajectoire.bilanMoyen;
  return [
    ...chiffresCles(trajectoire, sansPrelevements, contexte),
    ligneDEntree("revenue", bilan.chiffreDAffaires),
    ...depenses(bilan, contexte),
    ...total("fees", bilan.frais, SOUS_LIGNES.frais),
    ...total("contributions", bilan.cotisations, SOUS_LIGNES.cotisations),
    ...total("taxes", bilan.impots, SOUS_LIGNES.impots),
    ligneDeSortie("donations", bilan.dons),
    ligneDeSortie("living", bilan.vie),
    ...passageParLaHolding(bilan),
    ...(aUnBureau(contexte) ? [ligneDEntree("rentReceived", bilan.loyerDuBureau)] : []),
    {
      key: "remainder",
      label: LIBELLES.remainder,
      group: "flow",
      kind: "eurResult",
      value: bilan.solde().enEuros(),
    },
  ];
}

export function pensionDuRapport(trajectoire: Trajectoire): PensionDuRapport | null {
  const { pension } = trajectoire;
  return (
    pension && {
      monthly: pension.mensuelle.enEuros(),
      claimAge: pension.ageDeDepart,
      quarters: pension.trimestres,
      capital: trajectoire.capitalDeLaPension().enEuros(),
    }
  );
}

function chiffresCles(
  trajectoire: Trajectoire,
  sansPrelevements: Montant,
  { pfu, reglages }: Contexte,
): LigneDeDetail[] {
  const { bilanMoyen: bilan, strategie } = trajectoire;
  const garde = trajectoire.patrimoineFinal();
  const pension = pensionDuRapport(trajectoire);
  const enSociete = strategie.argentEnSociete;
  return [
    {
      key: "monthlyNet",
      label: LIBELLES.monthlyNet,
      group: "key",
      kind: "eurMonth",
      value: bilan.netApresImpot.divisePar(12).enEuros(),
    },
    {
      key: "invested",
      label: LIBELLES.invested,
      group: "key",
      kind: "eur",
      value: Math.max(0, bilan.solde().enEuros()),
    },
    {
      key: "totalCost",
      label: LIBELLES.totalCost,
      group: "key",
      kind: "costShare",
      value: {
        cost: sansPrelevements.moins(garde).enEuros(),
        keep: garde.rapporteA(sansPrelevements),
      },
    },
    ...(reglages.pensionComptee ? [lignePension(pension)] : []),
    {
      key: "placement",
      label: LIBELLES.placement,
      group: "key",
      kind: "text",
      value: enSociete ? SUPPORTS[enSociete.support] : "PEA puis CTO perso",
    },
    enSociete
      ? {
          key: "exitTax",
          label: LIBELLES.exitTax,
          group: "key",
          kind: "exitAll",
          value: enSociete.impotDeSortie.tauxAvantLaPension,
        }
      : {
          key: "exitTax",
          label: LIBELLES.exitTax,
          group: "key",
          kind: "exitGains",
          value: {
            pea: pfu.tauxDesPrelevementsSociaux,
            cto: trajectoire.impotDesGainsPersonnels.tauxAvantLaPension,
          },
        },
  ];
}

function lignePension(pension: PensionDuRapport | null): LigneDeDetail {
  const commun = { key: "pension", label: LIBELLES.pension, group: "key" } as const;
  return pension
    ? { ...commun, kind: "pension", value: pension }
    : { ...commun, kind: "text", value: "Moteur de l'URSSAF requis" };
}

function depenses(bilan: BilanAnnuel, contexte: Contexte): LigneDeDetail[] {
  const totalDesDepenses = ligneDeSortie("expenses", bilan.depenses.plus(bilan.loyerDuBureau));
  if (!aUnBureau(contexte)) return [totalDesDepenses];
  return [
    totalDesDepenses,
    sousLigne("expenses", "proExpenses", bilan.depenses),
    ...(bilan.loyerDuBureau.depasse(Montant.ZERO)
      ? [sousLigne("expenses", "officeRent", bilan.loyerDuBureau)]
      : []),
  ];
}

function passageParLaHolding({ holding }: BilanAnnuel): LigneDeDetail[] {
  if (!holding) return [];
  const sortie = (
    key: "holdingFees" | "holdingContributions" | "holdingTax",
    montant: Montant,
  ): LigneDeDetail => ({
    key,
    label: LIBELLES[key],
    group: "hold",
    kind: "eurOut",
    value: montant.enEuros(),
  });
  return [
    {
      key: "holdingDividends",
      label: LIBELLES.holdingDividends,
      group: "hold",
      kind: "eur",
      value: holding.dividendes.enEuros(),
    },
    sortie("holdingFees", holding.frais),
    ...(holding.evitentDesCotisations ? [sortie("holdingContributions", Montant.ZERO)] : []),
    sortie("holdingTax", holding.impot),
  ];
}

function total<Nature extends string>(
  key: CleDeTotal,
  postes: readonly Poste<Nature>[],
  sousLignes: Record<Nature, CleDeSousLigne>,
): LigneDeDetail[] {
  return [
    ligneDeSortie(key, totalDe(postes)),
    ...postes
      .filter(({ montant }) => Math.abs(montant.enEuros()) >= PLUS_PETIT_MONTANT_AFFICHE)
      .map(({ nature, montant }) => sousLigne(key, sousLignes[nature], montant)),
  ];
}

function ligneDEntree(key: "revenue" | "rentReceived", montant: Montant): LigneDeDetail {
  return { key, label: LIBELLES[key], group: "flow", kind: "eur", value: montant.enEuros() };
}

function ligneDeSortie(key: CleDeTotal | "donations" | "living", montant: Montant): LigneDeDetail {
  return { key, label: LIBELLES[key], group: "flow", kind: "eurOut", value: montant.enEuros() };
}

function sousLigne(parentKey: CleDeTotal, key: CleDeSousLigne, montant: Montant): LigneDeDetail {
  return {
    key,
    label: LIBELLES[key],
    group: "sub",
    kind: "eurOut",
    value: montant.enEuros(),
    parentKey,
    parent: LIBELLES[parentKey],
  };
}

function aUnBureau({ bureau }: Contexte): boolean {
  return bureau.loyerAnnuel.depasse(Montant.ZERO);
}
