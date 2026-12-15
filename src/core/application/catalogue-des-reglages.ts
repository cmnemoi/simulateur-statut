import type { Reglages } from "../domain/reglages.ts";
import { entreesDe } from "./entrees.ts";

/** La nature d'une valeur dit comment l'afficher. Ces mots font partie du JSON exporté. */
export type NatureDeReglage =
  | "eur"
  | "eurDay"
  | "eurMonth"
  | "eurYear"
  | "eurM2Month"
  | "ratio"
  | "ratioYear"
  | "days"
  | "age"
  | "quarters"
  | "m2";

export type ReglageNumerique = {
  [Nom in keyof Reglages]: Reglages[Nom] extends number ? Nom : never;
}[keyof Reglages];
export type ReglageOuiNon = {
  [Nom in keyof Reglages]: Reglages[Nom] extends boolean ? Nom : never;
}[keyof Reglages];

interface Limites {
  /** Nom publié : clé du JSON exporté, de la mémoire du navigateur et des champs de l'écran. */
  cle: string;
  min: number;
  max: number;
  defaut: number;
}

export interface Saisie extends Limites {
  libelle: string;
  nature: NatureDeReglage;
}

export interface ReglageAvance extends Saisie {
  pas: number;
  aide?: string;
}

export const SAISIES = {
  tjm: { cle: "tjm", libelle: "TJM", nature: "eurDay", min: 100, max: 3000, defaut: 600 },
  joursParAn: {
    cle: "jours",
    libelle: "Jours facturés par an",
    nature: "days",
    min: 20,
    max: 254,
    defaut: 214,
  },
  salaireMensuel: {
    cle: "salaire",
    libelle: "Salaire net pour vivre, après impôt",
    nature: "eurMonth",
    min: 500,
    max: 20_000,
    defaut: 3000,
  },
  partDonnee: {
    cle: "don",
    libelle: "Dons, pour toi et pour ta société",
    nature: "ratio",
    min: 0,
    max: 0.2,
    defaut: 0.1,
  },
  capitalDejaInvesti: {
    cle: "cap0",
    libelle: "Capital déjà investi",
    nature: "eur",
    min: 0,
    max: 5_000_000,
    defaut: 0,
  },
  depensesCourantesMensuelles: {
    cle: "dCour",
    libelle: "Dépenses pro courantes",
    nature: "eurMonth",
    min: 0,
    max: 5000,
    defaut: 348,
  },
  formationAnnuelle: {
    cle: "dSemi",
    libelle: "Formation",
    nature: "eurYear",
    min: 0,
    max: 50_000,
    defaut: 450,
  },
  equipementAnnuel: {
    cle: "dEquip",
    libelle: "Équipement",
    nature: "eurYear",
    min: 0,
    max: 50_000,
    defaut: 450,
  },
  assurancesAnnuelles: {
    cle: "assur",
    libelle: "Assurances",
    nature: "eurYear",
    min: 0,
    max: 20_000,
    defaut: 1350,
  },
} as const satisfies Partial<Record<ReglageNumerique, Saisie>>;

const AGES = {
  age: { cle: "age", min: 18, max: 74, defaut: 28 },
  ageDArret: { cle: "stop", min: 19, max: 75, defaut: 64 },
  ansApresLArret: { cle: "after", min: 0, max: 30, defaut: 0 },
} as const satisfies Partial<Record<ReglageNumerique, Limites>>;

export const REGLAGES_AVANCES = {
  rendement: {
    cle: "r",
    libelle: "Rendement nominal de l'ETF World",
    nature: "ratio",
    min: 0.02,
    max: 0.1,
    pas: 0.0025,
    defaut: 0.06,
    aide: "Médiane de 13 prévisions pour le MSCI World, frais déduits",
  },
  // plafond des versements : article L221-30 du code monétaire et financier, vérifié dans la loi du projet
  placeSurLePea: {
    cle: "peaRoom",
    libelle: "Place restante sur le PEA",
    nature: "eur",
    min: 0,
    max: 150_000,
    pas: 5000,
    defaut: 100_000,
  },
  inflation: {
    cle: "infl",
    libelle: "Inflation",
    nature: "ratioYear",
    min: 0,
    max: 0.04,
    pas: 0.0025,
    defaut: 0.02,
  },
  fraisDeComptable: {
    cle: "frais",
    libelle: "Expert-comptable en activité",
    nature: "eurYear",
    min: 0,
    max: 10_000,
    pas: 100,
    defaut: 1600,
    aide: "EURL ou SASU seule ; la holding ajoute son surcoût",
  },
  fraisDeMicro: {
    cle: "fraisMicro",
    libelle: "Autres frais en micro",
    nature: "eurYear",
    min: 0,
    max: 3000,
    pas: 100,
    defaut: 0,
  },
  fraisDeGestionDuPortage: {
    cle: "portFees",
    libelle: "Frais de gestion du portage",
    nature: "ratio",
    min: 0.03,
    max: 0.12,
    pas: 0.005,
    defaut: 0.07,
    aide: "De 5 à 10 % selon la société de portage",
  },
  fraisDeSocieteApresLArret: {
    cle: "sCost",
    libelle: "Frais de la société après l'arrêt",
    nature: "eurYear",
    min: 0,
    max: 4000,
    pas: 100,
    defaut: 1000,
  },
  surcoutDeLaHolding: {
    cle: "hCost",
    libelle: "Surcoût de la holding en activité",
    nature: "eurYear",
    min: 0,
    max: 5000,
    pas: 100,
    defaut: 1000,
  },
  tauxDeRetraitSur: {
    cle: "swr",
    libelle: "Taux de retrait sûr",
    nature: "ratio",
    min: 0.025,
    max: 0.05,
    pas: 0.001,
    defaut: 0.039,
    aide: "Morningstar 2026 : 3,9 % sur 30 ans de retraite. Baisse-le si ta retraite dure plus longtemps",
  },
  esperanceDeVie: {
    cle: "lifeEnd",
    libelle: "Espérance de vie",
    nature: "age",
    min: 78,
    max: 95,
    pas: 1,
    defaut: 88,
    aide: "Insee : à 65 ans, un homme vit encore 20 ans en moyenne en 2025, un peu plus pour ta génération. Sert à convertir la pension en capital",
  },
  trimestresDejaValides: {
    cle: "priorQ",
    libelle: "Trimestres de retraite déjà validés ailleurs",
    nature: "quarters",
    min: 0,
    max: 172,
    pas: 1,
    defaut: 19,
    aide: "CDI, alternance, jobs d'été : regarde ton relevé sur info-retraite.fr",
  },
  fraisDuContratDeCapitalisation: {
    cle: "ccFees",
    libelle: "Frais du contrat de capitalisation",
    nature: "ratioYear",
    min: 0,
    max: 0.015,
    pas: 0.0005,
    defaut: 0.005,
  },
  bureauEnM2: {
    cle: "officeM2",
    libelle: "Bureau à domicile loué à ta société",
    nature: "m2",
    min: 0,
    max: 30,
    pas: 1,
    defaut: 0,
    aide: "Pièce réservée au travail ; 0 pour ne pas en tenir compte. Stratégies en société seulement",
  },
  loyerMensuelAuM2: {
    cle: "officeRent",
    libelle: "Loyer du bureau au m²",
    nature: "eurM2Month",
    min: 8,
    max: 30,
    pas: 0.5,
    defaut: 16.5,
    aide: "Loyer moyen d'un appartement à Lille : 16,57 €/m² (SeLoger, septembre 2026)",
  },
} as const satisfies Partial<Record<ReglageNumerique, ReglageAvance>>;

export const OPTIONS = {
  pensionComptee: {
    cle: "countPension",
    libelle: "Compter la pension étatique dans le classement",
  },
  donsAvecRecu: { cle: "donRed", libelle: "Dons avec reçu fiscal français" },
  bureauRembourse: {
    cle: "officeRefund",
    libelle: "Bureau remboursé en frais, sans sous-location",
  },
} as const satisfies Record<ReglageOuiNon, { cle: string; libelle: string }>;

export const LIMITES: Record<ReglageNumerique, Limites> = {
  ...SAISIES,
  ...AGES,
  ...REGLAGES_AVANCES,
};

export const NOMS_NUMERIQUES = entreesDe(LIMITES).map(([nom]) => nom);
export const NOMS_DES_OPTIONS = entreesDe<ReglageOuiNon, { cle: string }>(OPTIONS).map(
  ([nom]) => nom,
);

export const REGLAGES_PAR_DEFAUT: Reglages = {
  ...valeursParDefaut(),
  pensionComptee: false,
  donsAvecRecu: false,
  bureauRembourse: false,
  sortie: "bareme",
  euros: "constants",
  scenario: "tout",
};

/** @spec reglages::respectent-les-limites */
export function dansLesLimites(reglages: Reglages): Reglages {
  const bornes = { ...reglages };
  for (const nom of NOMS_NUMERIQUES) {
    const { min, max } = LIMITES[nom];
    bornes[nom] = Math.min(max, Math.max(min, reglages[nom]));
  }
  bornes.ageDArret = Math.max(bornes.ageDArret, bornes.age + 1);
  return bornes;
}

function valeursParDefaut(): Record<ReglageNumerique, number> {
  const valeurs = entreesDe(LIMITES).map(([nom, { defaut }]) => [nom, defaut]);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- LIMITES contient tous les réglages numériques
  return Object.fromEntries(valeurs) as Record<ReglageNumerique, number>;
}
