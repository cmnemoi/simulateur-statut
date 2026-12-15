import { scenario } from "../dsl/scenario.ts";

const SEULEMENT_INTERFACE = {
  seulement: "e2e",
  parceQue: "l'attente du moteur vit encore dans l'interface",
} as const;

/** @spec cotisations::preferent-le-moteur-officiel */
scenario("le moteur de l'URSSAF remplace les taux de secours", async (simulateur) => {
  await simulateur.etantDonneLeMoteur("reel");
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsLesCotisationsViennentDe("moteur officiel");
  await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1652 });
  await simulateur.alorsLeDernierEst("portage", { milliersDEuros: 649 });
});

/** @spec cotisations::preferent-le-moteur-officiel */
scenario("sans moteur, le classement utilise les taux de secours et le dit", async (simulateur) => {
  await simulateur.etantDonneLeMoteur("en panne");
  await simulateur.etantDonneUnFreelance();
  await simulateur.alorsLesCotisationsViennentDe("taux de secours");
  await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1675 });
});

/** @spec cotisations::preferent-le-moteur-officiel */
scenario(
  "le classement s'affiche sans attendre le moteur",
  async (simulateur) => {
    await simulateur.etantDonneLeMoteur("muet");
    await simulateur.etantDonneUnFreelance();
    await simulateur.alorsLesCotisationsViennentDe("chargement");
    await simulateur.alorsLePremierEst("eurlHold", { milliersDEuros: 1675 });
  },
  SEULEMENT_INTERFACE,
);

/** @spec cotisations::preferent-le-moteur-officiel */
scenario(
  "si le moteur échoue sur un calcul, le classement revient aux taux de secours et le dit",
  async (simulateur) => {
    await simulateur.etantDonneLeMoteur("reel");
    await simulateur.etantDonneUnFreelance({ tjm: 100, joursParAn: 20 });
    await simulateur.alorsLesCotisationsViennentDe("taux de secours");
  },
  SEULEMENT_INTERFACE,
);

/** @spec pension::depend-des-trimestres */
scenario("la pension démarre à 64 ans avec 172 trimestres, à 67 ans sinon", async (simulateur) => {
  await simulateur.etantDonneLeMoteur("reel");
  await simulateur.etantDonneUnFreelance({ pensionComptee: true, trimestresDejaValides: 28 });
  await simulateur.alorsLeDepartEnRetraiteEstA("eurlRem", { ans: 64 });
  await simulateur.quandIlChange({ trimestresDejaValides: 27 });
  await simulateur.alorsLeDepartEnRetraiteEstA("eurlRem", { ans: 67 });
});
