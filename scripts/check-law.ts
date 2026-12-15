// @spec loi::concorde-avec-le-moteur-officiel
// Vérifie que le domaine donne les mêmes montants que le moteur officiel modele-social.
// La construction échoue au moindre écart : si le paquet change de règle, on le voit avant de publier.
import rules from "modele-social";
import Engine from "publicodes";
import { ImpotSurLeRevenu } from "../src/core/domain/fiscalite/impot-sur-le-revenu.ts";
import { ImpotSurLesSocietes } from "../src/core/domain/fiscalite/impot-sur-les-societes.ts";
import { OptionBareme, Pfu } from "../src/core/domain/fiscalite/imposition-du-capital.ts";
import { Montant } from "../src/core/domain/valeurs/montant.ts";
import { LOI_EN_VIGUEUR, TEXTES_DE_LOI } from "../src/infrastructure/loi/loi-en-vigueur.ts";

type Situation = Record<string, string>;

const TOLERANCE = 0.5;
const moteur = new Engine(rules, { logger: { log() {}, warn() {}, error() {} } });
const impotSurLeRevenu = new ImpotSurLeRevenu(LOI_EN_VIGUEUR.impotSurLeRevenu);
const impotSurLesSocietes = new ImpotSurLesSocietes(LOI_EN_VIGUEUR.impotSurLesSocietes);
const pfu = new Pfu(LOI_EN_VIGUEUR.capital);
const optionBareme = new OptionBareme(LOI_EN_VIGUEUR.capital, impotSurLeRevenu);

const parAn = (euros: number) => `${euros} €/an`;
let ecarts = 0;

function compare(libelle: string, calcule: Montant, situation: Situation, regle: string): void {
  moteur.setSituation({ date: `'${TEXTES_DE_LOI.date}'`, ...situation });
  const officiel = moteur.evaluate({ valeur: regle, unité: "€/an" }).nodeValue;
  const montant = calcule.enEuros();
  const concorde = typeof officiel === "number" && Math.abs(montant - officiel) <= TOLERANCE;
  if (!concorde) ecarts++;
  console.log(
    `${concorde ? "ok   " : "ÉCART"} ${libelle} : simulateur ${montant.toFixed(2)}, moteur ${String(officiel)}`,
  );
}

// Personne seule : abattement de 10 % (plancher, plafond), barème, décote
for (const revenu of [8000, 15_000, 20_000, 30_000, 47_464, 90_000, 200_000])
  compare(
    `IR sur ${revenu} € de revenu d'activité`,
    impotSurLeRevenu.sur(impotSurLeRevenu.revenuApresAbattement(Montant.euros(revenu))),
    {
      "impôt . foyer fiscal . revenu imposable . revenu d'activité": parAn(revenu),
      "impôt . foyer fiscal . situation de famille": "'célibataire'",
    },
    "impôt . foyer fiscal . impôt sur le revenu",
  );

// Taux réduit, puis taux normal
for (const benefice of [10_000, 42_500, 60_000, 250_000])
  compare(
    `IS sur ${benefice} € de bénéfice`,
    impotSurLesSocietes.sur(Montant.euros(benefice)),
    {
      "entreprise . imposition": "'IS'",
      "entreprise . imposition . IS . résultat imposable": parAn(benefice),
    },
    "entreprise . imposition . IS . montant",
  );

const sasuDistribuant = (dividendes: number, methode: string): Situation => ({
  "entreprise . catégorie juridique": "'SAS'",
  "entreprise . associés": "'unique'",
  "entreprise . imposition": "'IS'",
  bénéficiaire: "oui",
  "impôt . méthode de calcul": `'${methode}'`,
  "bénéficiaire . dividendes . bruts": parAn(dividendes),
});

for (const dividendes of [10_000, 50_000]) {
  const situation = sasuDistribuant(dividendes, "PFU");
  compare(
    `Prélèvements sociaux sur ${dividendes} € de dividendes`,
    pfu.prelevementsSociaux(Montant.euros(dividendes)),
    situation,
    "bénéficiaire . dividendes . cotisations et contributions",
  );
  compare(
    `PFU (part impôt) sur ${dividendes} € de dividendes`,
    pfu.impotSeul(Montant.euros(dividendes)),
    situation,
    "impôt . dividendes . PFU",
  );
}

// Base après l'abattement de 40 % et la CSG déductible : le barème lui-même est vérifié plus haut
for (const dividendes of [20_000, 40_000, 80_000])
  compare(
    `Base imposable au barème de ${dividendes} € de dividendes`,
    optionBareme.dividendesImposables(Montant.euros(dividendes)),
    {
      ...sasuDistribuant(dividendes, "barème standard"),
      "impôt . foyer fiscal . situation de famille": "'célibataire'",
    },
    "bénéficiaire . dividendes . imposables",
  );

if (ecarts > 0) {
  console.error(`${ecarts} écart(s) avec le moteur officiel`);
  process.exit(1);
}
console.log(`Toutes les règles recalculées concordent avec ${TEXTES_DE_LOI.package}.`);
