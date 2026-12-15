import rules from "modele-social";
import Engine from "publicodes";
import type { NiveauxDeRevenu } from "../../core/domain/simulation.ts";
import type {
  DroitsDUneAnnee,
  PointDeLaCourbe,
  TauxDeCotisations,
} from "../../core/domain/social/taux-de-cotisations.ts";

type Situation = Record<string, string>;

const SILENCE = { log() {}, warn() {}, error() {} };
const SOCIETE_A_L_IS: Situation = {
  "entreprise . associés": "'unique'",
  "entreprise . imposition": "'IS'",
};
const EURL: Situation = { ...SOCIETE_A_L_IS, "entreprise . catégorie juridique": "'SARL'" };
const SASU: Situation = { ...SOCIETE_A_L_IS, "entreprise . catégorie juridique": "'SAS'" };
const MICRO: Situation = {
  "entreprise . catégorie juridique": "'EI'",
  "entreprise . imposition": "'IR'",
  "entreprise . imposition . IR . régime micro-fiscal": "oui",
  "entreprise . activité . nature": "'libérale'",
  "dirigeant . auto-entrepreneur": "oui",
};
const NET_AVANT_IMPOT = "salarié . rémunération . net . à payer avant impôt";
const COUT_EMPLOYEUR = "salarié . coût total employeur";
const REMUNERATION_DU_GERANT = "dirigeant . rémunération . totale";
const RETRAITE = "protection sociale . retraite";
const COTISATIONS_TNS = "dirigeant . indépendant . cotisations et contributions";

// après l'arrêt, les retraits d'une EURL tournent autour du besoin annuel
const MULTIPLES_DU_BESOIN = [0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.3, 2.6, 3, 3.5];
const PLUS_PETIT_RETRAIT = 1000;
const REVENU_AU_PLAFOND_DE_LA_BASE = 1_000_000;
const AUCUN_DROIT: DroitsDUneAnnee = {
  baseMensuelle: 0,
  complementaireAnnuelle: 0,
  trimestres: 0,
};

const moteur = new Engine(rules, { logger: SILENCE });

const parAn = (euros: number) => `${Math.round(euros)} €/an`;

function valeurOuNull(situation: Situation, regle: string, unite?: string): number | null {
  moteur.setSituation(situation);
  const { nodeValue } = moteur.evaluate(unite ? { valeur: regle, unité: unite } : regle);
  return typeof nodeValue === "number" && Number.isFinite(nodeValue) ? nodeValue : null;
}

function eurosParAn(situation: Situation, regle: string): number {
  const valeur = valeurOuNull(situation, regle, "€/an");
  if (valeur === null) throw new Error(`Le moteur ne donne pas : ${regle}`);
  return valeur;
}

function droitsDeBase(situation: Situation) {
  return {
    baseMensuelle: valeurOuNull(situation, `${RETRAITE} . base`, "€/mois") ?? 0,
    trimestres: valeurOuNull(situation, `${RETRAITE} . trimestres`) ?? 0,
  };
}

function droitsDIndependant(situation: Situation): DroitsDUneAnnee {
  return {
    ...droitsDeBase(situation),
    complementaireAnnuelle:
      valeurOuNull(situation, `${RETRAITE} . complémentaire . RCI`, "€/an") ?? 0,
  };
}

function droitsDeSalarie(situation: Situation): DroitsDUneAnnee {
  const points =
    valeurOuNull(situation, `${RETRAITE} . complémentaire . points acquis`, "point/an") ?? 0;
  const valeurDuPoint =
    valeurOuNull(situation, `${RETRAITE} . complémentaire . valeur du point`) ?? 0;
  return { ...droitsDeBase(situation), complementaireAnnuelle: points * valeurDuPoint };
}

const gerantPayeEnTout = (budget: number): Situation => ({
  ...EURL,
  [REMUNERATION_DU_GERANT]: parAn(budget),
});
const microFacturant = (chiffreDAffaires: number): Situation => ({
  ...MICRO,
  "entreprise . chiffre d'affaires": parAn(chiffreDAffaires),
});
const cadreCoutant = (budget: number): Situation => ({
  [COUT_EMPLOYEUR]: parAn(Math.max(1, budget)),
  "salarié . contrat . statut cadre": "oui",
});
const cadreEnPortage = (budget: number): Situation => ({
  ...cadreCoutant(budget),
  "entreprise . catégorie juridique": "'SAS'",
});

/** Interroge le moteur de mon-entreprise (publicodes et modele-social). Échoue s'il manque une valeur. */
export function tauxPour(niveaux: NiveauxDeRevenu): TauxDeCotisations {
  const { gerantPourVivre, salariePourVivre, budgetDuGerant, budgetDuPortage, chiffreDAffaires } =
    niveaux;
  const gerant: Situation = {
    ...EURL,
    "dirigeant . rémunération . net": parAn(gerantPourVivre),
  };
  const salarie: Situation = { ...SASU, [NET_AVANT_IMPOT]: parAn(salariePourVivre) };
  const porte = cadreCoutant(budgetDuPortage);
  const netDuPorte = eurosParAn(porte, NET_AVANT_IMPOT);
  const micro = microFacturant(chiffreDAffaires);
  return {
    gerantPourVivre: eurosParAn(gerant, REMUNERATION_DU_GERANT) / gerantPourVivre - 1,
    imposableDuGerant:
      eurosParAn(gerant, "dirigeant . rémunération . net . imposable") / gerantPourVivre,
    gerantToutVerse:
      budgetDuGerant /
        eurosParAn(gerantPayeEnTout(budgetDuGerant), "dirigeant . rémunération . net") -
      1,
    salarie: eurosParAn(salarie, COUT_EMPLOYEUR) / salariePourVivre - 1,
    imposableDuSalarie:
      eurosParAn(salarie, "salarié . rémunération . net . imposable") / salariePourVivre,
    portage: budgetDuPortage / netDuPorte - 1,
    imposableDuPortage: eurosParAn(porte, "salarié . rémunération . net . imposable") / netDuPorte,
    micro:
      eurosParAn(micro, "dirigeant . auto-entrepreneur . cotisations et contributions") /
      chiffreDAffaires,
    retraite: retraitePour(niveaux, gerant, salarie),
    dividendesDEurl: MULTIPLES_DU_BESOIN.map((multiple) =>
      cotisationsSur(Math.max(PLUS_PETIT_RETRAIT, niveaux.besoinAnnuel * multiple)),
    ),
  };
}

function retraitePour(
  niveaux: NiveauxDeRevenu,
  gerant: Situation,
  salarie: Situation,
): TauxDeCotisations["retraite"] {
  const { budgetDuSurplusEnPortage: surplus } = niveaux;
  return {
    baseMensuelleMaximale: droitsDeBase(gerantPayeEnTout(REVENU_AU_PLAFOND_DE_LA_BASE))
      .baseMensuelle,
    droits: {
      gerantToutVerse: droitsDIndependant(gerantPayeEnTout(niveaux.budgetDuGerant)),
      gerantPourVivre: droitsDIndependant(gerant),
      salariePourVivre: droitsDeSalarie(salarie),
      microPleine: droitsDIndependant(microFacturant(niveaux.chiffreDAffaires)),
      microReduite: droitsDIndependant(microFacturant(niveaux.chiffreDAffairesSousLePlafond)),
      portage: droitsDeSalarie(cadreEnPortage(niveaux.budgetDuPortage)),
      portageDuSurplus: surplus > 0 ? droitsDeSalarie(cadreEnPortage(surplus)) : AUCUN_DROIT,
    },
  };
}

/** Les dividendes d'un gérant d'EURL sans rémunération paient des cotisations. */
function cotisationsSur(dividendes: number): PointDeLaCourbe {
  const gerant: Situation = {
    ...EURL,
    "dirigeant . indépendant . revenu professionnel": parAn(dividendes),
  };
  const csg = eurosParAn(gerant, `${COTISATIONS_TNS} . CSG-CRDS`);
  const csgNonDeductible = eurosParAn(gerant, `${COTISATIONS_TNS} . non déductibles`);
  return {
    dividendes,
    cotisations: eurosParAn(gerant, COTISATIONS_TNS),
    csgDeductible: Math.max(0, csg - csgNonDeductible),
  };
}
