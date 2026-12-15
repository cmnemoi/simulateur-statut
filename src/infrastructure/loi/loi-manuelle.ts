// Règles que le paquet officiel modele-social (URSSAF) ne contient pas.
// Chaque valeur cite son texte. Quand la loi change, on met à jour ce fichier et sa date de vérification.
export const LAW_MANUAL = {
  verifiedOn: "2026-12-04",
  values: {
    // Cotisation subsidiaire maladie, dite taxe PUMa : 6,5 % des revenus du capital au-delà de 50 % du PASS,
    // due si les revenus d'activité sont sous 20 % du PASS (seuils calculés à partir du PASS du paquet officiel).
    csmRate: { value: 0.065, source: "Art. L380-2 et D380-1 du code de la sécurité sociale" },
    csmFloorPass: {
      value: 0.5,
      source: "Art. D380-1 du code de la sécurité sociale : seuil de 50 % du PASS",
    },
    csmActivityPass: {
      value: 0.2,
      source: "Art. D380-1 du code de la sécurité sociale : revenus d'activité sous 20 % du PASS",
    },
    // Contrat de capitalisation détenu par une société à l'IS : produit forfaitaire de 105 % du TME (art. 238 septies E CGI).
    // TME : dernière valeur mensuelle publiée par la Banque de France.
    tmeMultiplier: { value: 1.05, source: "Art. 238 septies E du CGI" },
    tme: {
      value: 0.04859,
      source: "Banque de France, TME de novembre 2026 (série FM.M.FR.EUR.FR2.MM.TME.HSTA)",
      url: "https://webstat.banque-france.fr/fr/catalogue/fm/FM.M.FR.EUR.FR2.MM.TME.HSTA",
    },
    // Régime mère-fille : quote-part de frais et charges de 5 % réintégrée au résultat de la holding.
    motherDaughterQuota: { value: 0.05, source: "Art. 216 du CGI" },
    // Dons : réduction d'impôt pour un particulier, et pour une entreprise (mécénat).
    donPersoRate: { value: 0.66, source: "Art. 200 du CGI : réduction de 66 % des dons" },
    donPersoCap: {
      value: 0.2,
      source: "Art. 200 du CGI : dons retenus dans la limite de 20 % du revenu imposable",
    },
    donCorpRate: { value: 0.6, source: "Art. 238 bis du CGI : réduction de 60 % des dons" },
    donCorpCapFixed: {
      value: 20000,
      source: "Art. 238 bis du CGI : limite de 20 000 € ou 5 ‰ du chiffre d'affaires",
    },
    donCorpCapCa: {
      value: 0.005,
      source: "Art. 238 bis du CGI : limite de 20 000 € ou 5 ‰ du chiffre d'affaires",
    },
    // Loyer d'un bureau sous-loué à ta société : revenus fonciers au micro-foncier.
    microFoncierAllowance: {
      value: 0.3,
      source: "Art. 32 du CGI : abattement de 30 % du micro-foncier",
    },
    landIncomeLevies: {
      value: 0.172,
      source:
        "LFSS 2026 : les revenus fonciers restent hors de la hausse de CSG, prélèvements sociaux à 17,2 %",
    },
    // PEA : plafond des versements.
    peaCap: { value: 150000, source: "Art. L221-30 du code monétaire et financier" },
    // Dividendes de gérant majoritaire d'EURL : part au-delà de 10 % du capital soumise aux cotisations TNS.
    // Taux effectif proche de celui du moteur URSSAF (41 à 45 % selon le niveau).
    eurlDividendContrib: {
      value: 0.45,
      source:
        "Art. L131-6 du code de la sécurité sociale ; taux effectif estimé avec le moteur URSSAF",
    },
  },
};
