import { type BilanAnnuel, type Poste, totalDe } from "../domain/bilan-annuel.ts";
import type { Contexte } from "../domain/contexte.ts";
import type { ArgentEnSociete } from "../domain/strategies/strategie.ts";
import type { Trajectoire } from "../domain/trajectoire.ts";
import { Montant } from "../domain/valeurs/montant.ts";
import { LIBELLES, type LigneDeDetail, type PensionDuRapport } from "./rapport.ts";

const SOUS_LIGNES = {
  comptable: "Comptable de la société",
  micro: "Frais de la micro",
  gestionDuPortage: "Frais de gestion du portage",
  chiffreDAffaires: "Sur ton chiffre d'affaires",
  remuneration: "Sur ta rémunération",
  dividendes: "Sur tes dividendes",
  taxePuma: "Taxe PUMa, faute de revenus d'activité",
} as const;
const SOUS_LIGNES_DES_IMPOTS = {
  revenu: "Impôt sur le revenu",
  societe: "IS de la société",
  dividendes: "Impôt sur tes dividendes",
  loyer: "Impôt et prélèvements sur le loyer",
} as const;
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
  const bilan = trajectoire.premiereAnnee;
  return [
    ...chiffresCles(trajectoire, sansPrelevements, contexte),
    ligneDEntree(LIBELLES.chiffreDAffaires, bilan.chiffreDAffaires),
    ...depenses(bilan, contexte),
    ...total(LIBELLES.frais, bilan.frais, SOUS_LIGNES),
    ...total(LIBELLES.cotisations, bilan.cotisations, SOUS_LIGNES),
    ...total(LIBELLES.impots, bilan.impots, SOUS_LIGNES_DES_IMPOTS),
    ligneDeSortie(LIBELLES.dons, bilan.dons),
    ligneDeSortie(LIBELLES.vie, bilan.vie),
    ...passageParLaHolding(bilan),
    ...(aUnBureau(contexte) ? [ligneDEntree(LIBELLES.loyer, bilan.loyerDuBureau)] : []),
    {
      label: LIBELLES.reste,
      group: "flow",
      kind: "eurResult",
      value: bilan.resteAInvestir().enEuros(),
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
  const { premiereAnnee: bilan, strategie } = trajectoire;
  const garde = trajectoire.patrimoineFinal();
  const pension = pensionDuRapport(trajectoire);
  const enSociete = strategie.argentEnSociete;
  return [
    {
      label: LIBELLES.netMensuel,
      group: "key",
      kind: "eurMonth",
      value: bilan.netApresImpot.divisePar(12).enEuros(),
    },
    {
      label: LIBELLES.investi,
      group: "key",
      kind: "eur",
      value: bilan.resteAInvestir().auMoins(Montant.ZERO).enEuros(),
    },
    {
      label: LIBELLES.coutTotal,
      group: "key",
      kind: "costShare",
      value: {
        cost: sansPrelevements.moins(garde).enEuros(),
        keep: garde.rapporteA(sansPrelevements),
      },
    },
    ...(reglages.pensionComptee ? [lignePension(pension)] : []),
    {
      label: LIBELLES.support,
      group: "key",
      kind: "text",
      value: enSociete ? SUPPORTS[enSociete.support] : "PEA puis CTO perso",
    },
    enSociete
      ? {
          label: LIBELLES.impotDeSortie,
          group: "key",
          kind: "exitAll",
          value: enSociete.impotDeSortie.tauxAvantLaPension,
        }
      : {
          label: LIBELLES.impotDeSortie,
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
  const commun = { label: LIBELLES.pension, group: "key" } as const;
  return pension
    ? { ...commun, kind: "pension", value: pension }
    : { ...commun, kind: "text", value: "Moteur de l'URSSAF requis" };
}

function depenses(bilan: BilanAnnuel, contexte: Contexte): LigneDeDetail[] {
  const totalDesDepenses = ligneDeSortie(
    LIBELLES.depenses,
    bilan.depenses.plus(bilan.loyerDuBureau),
  );
  if (!aUnBureau(contexte)) return [totalDesDepenses];
  return [
    totalDesDepenses,
    sousLigne(LIBELLES.depenses, "Dépenses pro et assurances", bilan.depenses),
    ...(bilan.loyerDuBureau.depasse(Montant.ZERO)
      ? [sousLigne(LIBELLES.depenses, "Loyer de ton bureau", bilan.loyerDuBureau)]
      : []),
  ];
}

function passageParLaHolding({ holding }: BilanAnnuel): LigneDeDetail[] {
  if (!holding) return [];
  const sortie = (label: string, montant: Montant): LigneDeDetail => ({
    label,
    group: "hold",
    kind: "eurOut",
    value: montant.enEuros(),
  });
  return [
    {
      label: LIBELLES.dividendesALaHolding,
      group: "hold",
      kind: "eur",
      value: holding.dividendes.enEuros(),
    },
    sortie("Frais de la holding", holding.frais),
    ...(holding.evitentDesCotisations
      ? [sortie("Cotisations sur ces dividendes (contestable)", Montant.ZERO)]
      : []),
    sortie("IS de la holding, sur 5 % de ces dividendes", holding.impot),
  ];
}

function total<Nature extends string>(
  label: string,
  postes: readonly Poste<Nature>[],
  libelles: Record<Nature, string>,
): LigneDeDetail[] {
  return [
    ligneDeSortie(label, totalDe(postes)),
    ...postes
      .filter(({ montant }) => Math.abs(montant.enEuros()) >= PLUS_PETIT_MONTANT_AFFICHE)
      .map(({ nature, montant }) => sousLigne(label, libelles[nature], montant)),
  ];
}

function ligneDEntree(label: string, montant: Montant): LigneDeDetail {
  return { label, group: "flow", kind: "eur", value: montant.enEuros() };
}

function ligneDeSortie(label: string, montant: Montant): LigneDeDetail {
  return { label, group: "flow", kind: "eurOut", value: montant.enEuros() };
}

function sousLigne(parent: string, label: string, montant: Montant): LigneDeDetail {
  return { label, group: "sub", kind: "eurOut", value: montant.enEuros(), parent };
}

function aUnBureau({ bureau }: Contexte): boolean {
  return bureau.loyerAnnuel.depasse(Montant.ZERO);
}
