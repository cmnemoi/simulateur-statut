import { scenario } from "../dsl/scenario.ts";

/** @spec export::reprend-l-ecran */
scenario("l'export JSON reprend le classement affiché", async (simulateur) => {
  await simulateur.etantDonneUnFreelance({ tjm: 500, scenario: "perso" });
  await simulateur.alorsLExportJsonReprendLeClassement();
});

/** @spec export::reprend-l-ecran */
scenario("l'export PDF produit un PDF", async (simulateur) => {
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsLExportPdfEstUnPdf();
});
