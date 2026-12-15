import { type Contexte, litEnEurosConstants } from "../domain/contexte.ts";
import type { Loi } from "../domain/fiscalite/loi.ts";
import type { Reglages } from "../domain/reglages.ts";
import { type NiveauxDeRevenu, Simulation } from "../domain/simulation.ts";
import { TAUX_DE_SECOURS, type TauxDeCotisations } from "../domain/social/taux-de-cotisations.ts";
import {
  capitalPourVivreSansPension,
  patrimoineSansPrelevements,
  type Trajectoire,
} from "../domain/trajectoire.ts";
import { Montant } from "../domain/valeurs/montant.ts";
import {
  NOMS_DES_OPTIONS,
  OPTIONS,
  REGLAGES_AVANCES,
  type ReglageNumerique,
  SAISIES,
  type Saisie,
} from "./catalogue-des-reglages.ts";
import { entreesDe } from "./entrees.ts";
import { lignesDeDetail, pensionDuRapport } from "./lignes-de-detail.ts";
import {
  descriptionDe,
  NOMS_DES_STRATEGIES,
  SCENARIOS,
  type Scenario,
} from "./presentation-des-strategies.ts";
import type {
  LigneDeDetail,
  Rapport,
  StrategieClassee,
  TextesDeLoi,
  ValeurDeReglage,
} from "./rapport.ts";
import { avecReperes } from "./reperes.ts";

/** Compare les stratégies selon la loi en vigueur et en rend compte. */
export class Simulateur {
  readonly #loi: Loi;
  readonly #textes: TextesDeLoi;
  readonly #horloge: () => Date;

  constructor(loi: Loi, textes: TextesDeLoi, horloge: () => Date = () => new Date()) {
    this.#loi = loi;
    this.#textes = textes;
    this.#horloge = horloge;
  }

  niveauxDeRevenu(reglages: Reglages, taux: TauxDeCotisations | null): NiveauxDeRevenu {
    return new Simulation(reglages, this.#loi, taux ?? TAUX_DE_SECOURS).niveauxDeRevenu();
  }

  /** Sans taux officiels, le calcul utilise les taux de secours. @spec cotisations::preferent-le-moteur-officiel */
  simule(reglages: Reglages, tauxOfficiels: TauxDeCotisations | null): Rapport {
    const simulation = new Simulation(reglages, this.#loi, tauxOfficiels ?? TAUX_DE_SECOURS);
    const { contexte } = simulation;
    const { horizon } = contexte;
    const scenario = scenarioDe(reglages);
    const classement = simulation.classement(scenario.strategies);
    return {
      format: "fire-freelance-simulation",
      version: 1,
      generatedAt: this.#horloge().toISOString(),
      scenario: {
        id: scenario.cle,
        title: scenario.titre,
        question: questionDe(scenario, contexte),
      },
      money: {
        currency: "EUR",
        basis: litEnEurosConstants(reglages) ? "constant-2026" : "nominal",
        inflation: reglages.inflation,
      },
      horizon: {
        startAge: horizon.age,
        stopAge: horizon.ageDArret,
        endAge: horizon.ageDuBilan(),
        yearsWorked: horizon.anneesDeTravail,
        yearsAfterStop: reglages.ansApresLArret,
      },
      exit: {
        mode: reglages.sortie,
        label: reglages.sortie === "pfu" ? "Sortie au PFU" : "Sortie étalée au barème",
      },
      inputs: valeursDe(SAISIES, reglages),
      settings: valeursDe(REGLAGES_AVANCES, reglages),
      socialCharges: this.#cotisations(tauxOfficiels),
      law: this.#textes,
      options: NOMS_DES_OPTIONS.map((nom) => ({
        key: OPTIONS[nom].cle,
        label: OPTIONS[nom].libelle,
        enabled: reglages[nom],
      })),
      summary: resumeDe(contexte),
      ranking: strategiesClassees(classement, contexte),
      series: {
        ages: horizon.annees().map((annee) => horizon.ageEnFin(annee)),
        net: Object.fromEntries(
          classement.map(({ strategie, patrimoineNet }) => [
            strategie.cle,
            patrimoineNet.map((montant) => montant.enEuros()),
          ]),
        ),
      },
    };
  }

  #cotisations(tauxOfficiels: TauxDeCotisations | null): Rapport["socialCharges"] {
    const taux = tauxOfficiels ?? TAUX_DE_SECOURS;
    return {
      source: tauxOfficiels ? `moteur URSSAF (${this.#textes.package})` : "taux de secours",
      eurlLivingRate: taux.gerantPourVivre,
      eurlFullRate: taux.gerantToutVerse,
      sasuSalaryRate: taux.salarie,
      microRate: taux.micro,
      portageRate: taux.portage,
    };
  }
}

function scenarioDe(reglages: Reglages): Scenario {
  const scenario = SCENARIOS.find(({ cle }) => cle === reglages.scenario);
  if (!scenario) throw new Error(`Scénario inconnu : ${reglages.scenario}`);
  return scenario;
}

/** La micro en alternance travaille moins : la question le rappelle. */
function questionDe({ question, strategies }: Scenario, { activite }: Contexte): string {
  return strategies.includes("micro") && activite.depasseLePlafondMicro()
    ? `${question} En micro, tu factures ${activite.joursAuDelaDuPlafond()} jours de moins une année sur deux pour rester sous le plafond.`
    : question;
}

function valeursDe(
  catalogue: Partial<Record<ReglageNumerique, Saisie>>,
  reglages: Reglages,
): ValeurDeReglage[] {
  return entreesDe(catalogue).map(([nom, { cle, libelle, nature }]) => ({
    key: cle,
    label: libelle,
    kind: nature,
    value: reglages[nom],
  }));
}

function resumeDe(contexte: Contexte): Rapport["summary"] {
  const { activite, freelance, reglages } = contexte;
  return {
    revenue: activite.chiffreDAffaires.enEuros(),
    living: freelance.besoinAnnuel.enEuros(),
    proExpenses: activite.depenses().enEuros(),
    microCap: activite.plafondMicro.enEuros(),
    reducedDays: activite.depasseLePlafondMicro() ? activite.joursSousLePlafond : null,
    retirementTarget: capitalPourVivreSansPension(contexte).enEuros(),
    pensionCounted: reglages.pensionComptee,
    withdrawalRate: reglages.tauxDeRetraitSur,
  };
}

function strategiesClassees(
  classement: readonly Trajectoire[],
  contexte: Contexte,
): StrategieClassee[] {
  const sansPrelevements = patrimoineSansPrelevements(contexte);
  const details = avecReperes(
    classement.map((trajectoire) => lignesDeDetail(trajectoire, sansPrelevements, contexte)),
  );
  const premier = classement[0]?.patrimoineFinal() ?? Montant.ZERO;
  return classement.map((trajectoire, index) =>
    strategieClassee(trajectoire, {
      rang: index + 1,
      premier,
      details: details[index] ?? [],
      contexte,
    }),
  );
}

function strategieClassee(
  trajectoire: Trajectoire,
  place: { rang: number; premier: Montant; details: LigneDeDetail[]; contexte: Contexte },
): StrategieClassee {
  const { premiereAnnee: bilan, strategie } = trajectoire;
  const { activite, reglages } = place.contexte;
  const patrimoineFinal = trajectoire.patrimoineFinal();
  return {
    rank: place.rang,
    key: strategie.cle,
    name: NOMS_DES_STRATEGIES[strategie.cle],
    description: descriptionDe(strategie.cle, activite, reglages),
    deficit: bilan.estEnDeficit(),
    risk: strategie.estContestable ? "Contestable par l'administration" : "",
    investedPerYear: bilan.resteAInvestir().auMoins(Montant.ZERO).enEuros(),
    pension: reglages.pensionComptee ? pensionDuRapport(trajectoire) : null,
    retirementNeed: trajectoire.capitalPourArreter().enEuros(),
    investedIsAverage: strategie.cle === "micro",
    netAtStop: trajectoire.patrimoineALArret().enEuros(),
    coversRetirement: trajectoire.couvreLaRetraite(),
    finalNet: patrimoineFinal.enEuros(),
    gapToLeader: patrimoineFinal.moins(place.premier).enEuros(),
    details: place.details,
  };
}
