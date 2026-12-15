import { scenario } from "../dsl/scenario.ts";

const SEULEMENT_INTERFACE = {
  seulement: "e2e",
  parceQue: "la saisie et la reprise vivent encore dans l'interface",
} as const;

/** @spec reglages::survivent-a-la-visite */
scenario(
  "les réglages sont repris à la visite suivante",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ tjm: 450, scenario: "statut" });
    await simulateur.quandIlRevientPlusTard();
    await simulateur.alorsLeReglageVaut("tjm", 450);
    await simulateur.alorsLeClassementEst(["eurlHold", "eurlRem", "eurlCto", "sasuDiv", "sasuAll"]);
  },
  SEULEMENT_INTERFACE,
);

/** @spec reglages::survivent-a-la-visite */
scenario(
  "des réglages illisibles laissent place aux valeurs par défaut",
  async (simulateur) => {
    await simulateur.etantDonneDesReglagesIllisibles();
    await simulateur.etantDonneUnFreelance();
    await simulateur.alorsLeReglageVaut("tjm", 600);
    await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1675 });
  },
  SEULEMENT_INTERFACE,
);

/** @spec reglages::respectent-les-limites */
scenario(
  "une saisie hors limites est ramenée à la limite",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ tjm: 50, joursParAn: 300 });
    await simulateur.alorsLeReglageVaut("tjm", 100);
    await simulateur.alorsLeReglageVaut("joursParAn", 254);
  },
  SEULEMENT_INTERFACE,
);

/** @spec reglages::respectent-les-limites */
scenario(
  "un âge d'arrêt dépassé suit l'âge actuel, à l'écran comme à la visite suivante",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ ageDArret: 35 });
    await simulateur.quandIlChange({ age: 40 });
    await simulateur.alorsLeReglageVaut("ageDArret", 41);
    await simulateur.quandIlRevientPlusTard();
    await simulateur.alorsLeReglageVaut("ageDArret", 41);
  },
  SEULEMENT_INTERFACE,
);
