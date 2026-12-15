import { scenario } from "../dsl/scenario.ts";

const TOUTES = [
  "eurlCto",
  "eurlHold",
  "eurlRem",
  "micro",
  "microPortage",
  "portage",
  "sasuAll",
  "sasuCapi",
  "sasuCto",
  "sasuDiv",
  "sasuHold",
] as const;

/** @spec classement::suit-le-patrimoine-net */
scenario(
  "les onze stratégies vont du plus grand au plus petit patrimoine net",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance();
    await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1675 });
    await simulateur.alorsLeDernierEst("portage", { milliersDEuros: 659 });
    await simulateur.alorsLeClassementEstDecroissant();
  },
);

/** @spec classement::suit-le-patrimoine-net */
scenario("un scénario ne classe que ses stratégies", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ scenario: "statut" });
  await simulateur.alorsLeClassementEst(["eurlHold", "eurlRem", "sasuDiv", "eurlCto", "sasuAll"]);
});

/** @spec classement::suit-le-patrimoine-net */
scenario("un capital de départ ne change pas l'ordre", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ capitalDeDepart: 100000 });
  await simulateur.alorsLeClassementEst([
    "eurlHold",
    "eurlRem",
    "microPortage",
    "sasuHold",
    "sasuCto",
    "sasuCapi",
    "sasuDiv",
    "eurlCto",
    "micro",
    "sasuAll",
    "portage",
  ]);
  await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1951 });
});

/** @spec classement::suit-le-patrimoine-net */
scenario("en euros courants, les montants comptent l'inflation", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ euros: "courants" });
  await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 3416 });
});

/** @spec classement::suit-le-patrimoine-net */
scenario("des réglages extrêmes donnent encore des montants lisibles", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({
    tjm: 3000,
    joursParAn: 254,
    capitalDeDepart: 5000000,
    rendement: 0.1,
    inflation: 0.04,
    age: 18,
    ageDArret: 75,
    ansApresLArret: 30,
  });
  await simulateur.alorsLePremierEst("sasuDiv", { milliersDEuros: 860169 });
  await simulateur.alorsLeClassementEstDecroissant();
});

/** @spec classement::signale-le-deficit */
scenario(
  "un salaire trop haut met les onze stratégies en déficit, sans les retirer du classement",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ salaireMensuel: 20000 });
    await simulateur.alorsSontEnDeficit([...TOUTES]);
  },
);

/** @spec classement::signale-les-montages-contestables */
scenario("les trois montages contestables sont signalés", async (simulateur) => {
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsSontContestables(["eurlHold", "microPortage", "sasuAll"]);
});
