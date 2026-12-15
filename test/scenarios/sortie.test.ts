import { scenario } from "../dsl/scenario.ts";

/** @spec sortie::garde-l-option-la-moins-chere */
scenario("la sortie étalée au barème fait gagner les stratégies en société", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ ansApresLArret: 10, sortie: "pfu" });
  await simulateur.alorsLePatrimoineNetEst("sasuCto", { milliersDEuros: 1355 });
  await simulateur.quandIlChange({ sortie: "bareme" });
  await simulateur.alorsLePatrimoineNetEst("sasuCto", { milliersDEuros: 1559 });
});

/** @spec sortie::arrete-la-taxe-puma-a-la-pension */
scenario("la SASU sans salaire paie la taxe PUMa dès les années de travail", async (simulateur) => {
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsLeBilanDetaille("sasuAll", "Taxe PUMa, faute de revenus d'activité", {
    euros: 3968,
  });
});
