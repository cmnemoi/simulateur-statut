# Glossaire

Langage commun du simulateur. Le code, les tests et la spec emploient ces mots, avec ce sens.

## Règles de nommage

- Tout ce que nous nommons est en français : classes, méthodes, variables, fichiers, scénarios.
- Les mots de la plateforme et des outils restent en anglais : `Promise`, `map`, `Worker`, `package.json`.
- La structure technique garde ses noms usuels : `core/domain`, `core/application`, `infrastructure`.
- Les identifiants et les fichiers n'ont pas d'accent : `Decote`, `Remuneration`. Les textes et commentaires en ont.
- Un sigle connu s'écrit comme un mot : `Pfu`, `CtoDeSociete`, `TaxePuma`.
- On ne traduit jamais un terme fiscal : pas de `flatTax`, pas de `parentSubsidiaryRegime`.
- Les contrats déjà publiés ne changent pas : clés du JSON exporté, `fire-sim-pub-v3`, clés comme `eurlHold`.
  La traduction se fait à la frontière, dans un seul fichier.

## Termes

| Terme | Sens dans le simulateur | Dans le code |
|---|---|---|
| Activité | Ce que le freelance facture : TJM, jours, dépenses pro | `Activite` |
| Bilan annuel | Répartition de chaque euro facturé la première année | `BilanAnnuel` |
| Solde | Ce qu'une année laisse, ou ce qui manque. Il ne sait pas effacer une perte | `Solde` |
| Versement | Argent disponible à placer, jamais négatif | `Versement` |
| Patrimoine net | Ce que le freelance garde s'il sort tout à un âge donné, impôts payés | `Trajectoire.patrimoineNet` |
| Stratégie | Un statut, une façon de se payer et un placement | `Strategie` |
| Micro | Micro-entreprise, limitée par un plafond de chiffre d'affaires | `plafondMicro` |
| Portage salarial | Une société de portage facture et verse un salaire, contre des frais | `Portage` |
| Rémunération | Ce qu'une société verse à son dirigeant pour son travail | `Remuneration` |
| Cotisations | Prélèvements sociaux sur un revenu du travail | `Cotisations` |
| TNS | Travailleur non salarié : régime du gérant majoritaire d'EURL | `gerantPourVivre`, `gerantToutVerse` |
| IR | Impôt sur le revenu : abattement, barème, puis décote | `ImpotSurLeRevenu` |
| Décote | Réduction de l'IR pour les petits impôts | `decote` |
| IS | Impôt sur les sociétés, à taux réduit puis normal | `ImpotSurLesSocietes` |
| PFU | Prélèvement forfaitaire unique : IR à taux fixe et prélèvements sociaux | `Pfu` |
| Option barème | Imposition des revenus du capital au barème de l'IR au lieu du PFU | `OptionBareme` |
| Taxe PUMa | Cotisation subsidiaire maladie sur les revenus du capital, faute d'activité suffisante | `TaxePuma` |
| PASS | Plafond annuel de la sécurité sociale, base de plusieurs seuils | `pass` |
| PEA | Plan d'épargne en actions : versements plafonnés, gains exonérés d'IR après 5 ans | `PortefeuillePersonnel` |
| CTO | Compte-titres ordinaire, sans plafond ni avantage fiscal | `PortefeuillePersonnel`, `CtoDeSociete` |
| Contrat de capitalisation | Placement de société, taxé chaque année sur un gain forfaitaire | `ContratDeCapitalisation` |
| TME | Taux moyen d'emprunt de l'État, base de ce gain forfaitaire | `tme` |
| Holding | Société qui reçoit les dividendes d'une autre et les place | `Holding` |
| Quote-part mère-fille | Part de 5 % des dividendes reçus, réintégrée au résultat de la holding | `quotePartMereFille` |
| Don | Part des revenus nets donnée par la personne ou sa société | `Dons` |
| Bureau à domicile | Pièce louée ou remboursée par la société | `BureauADomicile` |
| Pension | Retraite de base, proratisée selon les trimestres, et complémentaire | `Pension` |
| Montage contestable | Stratégie que l'administration peut requalifier | `estContestable` |
| Rescrit | Réponse de l'administration qui l'engage, demandée avant de se lancer | `RESCRIT` |
| Taux de secours | Taux fixes utilisés sans le moteur de l'URSSAF | `TAUX_DE_SECOURS` |
