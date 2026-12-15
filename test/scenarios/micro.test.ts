import { scenario } from "../dsl/scenario.ts";

/** @spec micro::reste-sous-le-plafond */
scenario("un chiffre d'affaires égal au plafond reste une année pleine", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ tjm: 400, joursParAn: 209 });
  await simulateur.alorsLePatrimoineNetEst("micro", { milliersDEuros: 340 });
  await simulateur.alorsLePatrimoineNetEst("microPortage", { milliersDEuros: 340 });
});

/** @spec micro::reste-sous-le-plafond */
scenario(
  "un jour de plus oblige la micro à facturer moins une année sur deux",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ tjm: 400, joursParAn: 210 });
    await simulateur.alorsLePatrimoineNetEst("micro", { milliersDEuros: 346 });
    await simulateur.alorsLePatrimoineNetEst("microPortage", { milliersDEuros: 352 });
  },
);

/** @spec micro::met-de-cote-pour-l-annee-basse */
scenario(
  "quand l'année basse ne suffit pas pour vivre, l'année pleine paie la différence",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ salaireMensuel: 4000 });
    await simulateur.alorsChaqueEuroEstReparti("micro");
  },
);

/** @spec micro::met-de-cote-pour-l-annee-basse */
scenario(
  "avec un nombre impair d'années, le bilan compte une année pleine de plus",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ age: 60, ageDArret: 61 });
    await simulateur.alorsChaqueEuroEstReparti("micro");
  },
);

/** @spec micro::met-de-cote-pour-l-annee-basse @spec classement::signale-le-deficit */
scenario(
  "la micro est en déficit quand ses deux années ensemble ne suffisent pas",
  async (simulateur) => {
    await simulateur.etantDonneUnFreelance({ salaireMensuel: 5000 });
    await simulateur.alorsSontEnDeficit([
      "micro",
      "microPortage",
      "portage",
      "eurlRem",
      "eurlCto",
      "eurlHold",
      "sasuDiv",
      "sasuAll",
      "sasuCto",
      "sasuCapi",
      "sasuHold",
    ]);
  },
);
