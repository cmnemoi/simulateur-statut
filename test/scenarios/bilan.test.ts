import { scenario } from "../dsl/scenario.ts";

/** @spec bilan::repartit-chaque-euro */
scenario("chaque euro facturé est réparti", async (simulateur) => {
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsChaqueEuroEstReparti("micro");
  await simulateur.alorsChaqueEuroEstReparti("portage");
  await simulateur.alorsChaqueEuroEstReparti("eurlRem");
  await simulateur.alorsChaqueEuroEstReparti("sasuDiv");
  await simulateur.alorsChaqueEuroEstReparti("sasuHold");
});

/** @spec bilan::repartit-chaque-euro */
scenario("le loyer du bureau s'ajoute à ce que reçoit le freelance", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ bureauEnM2: 10 });
  await simulateur.alorsChaqueEuroEstReparti("sasuCto");
  await simulateur.alorsChaqueEuroEstReparti("micro");
  await simulateur.alorsLeBilanDetaille("sasuCto", "Loyer de ton bureau", { euros: 1980 });
});
