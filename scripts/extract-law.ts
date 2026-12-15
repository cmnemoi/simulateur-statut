// Extrait du paquet officiel modele-social (URSSAF, version épinglée dans package.json) les paramètres
// fiscaux et sociaux que le simulateur calcule lui-même, et les écrit dans loi-officielle.ts.
// Les valeurs sont évaluées par le moteur publicodes à la date choisie : rien n'est recopié à la main.
import { writeFileSync } from "node:fs";
import rules from "modele-social";
import paquet from "modele-social/package.json" with { type: "json" };
import Engine from "publicodes";
import type { LoiOfficielle } from "../src/infrastructure/loi/format-de-la-loi.ts";

const DATE = "01/01/2026";
const NOM_DU_PAQUET = `modele-social@${paquet.version}`;
const DESTINATION = new URL("../src/infrastructure/loi/loi-officielle.ts", import.meta.url);

const IR = "impôt . foyer fiscal . impôt sur le revenu";
const TRANCHES = `${IR} . impôt brut . par part`;
const DECOTE = `${IR} . décote`;
const ABATTEMENT = "impôt . foyer fiscal . revenu imposable . revenu d'activité abattu";
const IS = "entreprise . imposition . IS . montant";
const PLAFOND_MICRO = "entreprise . chiffre d'affaires . seuil micro . libérale";
const PFU = "impôt . dividendes . PFU";
const COTISATIONS_DES_DIVIDENDES = "bénéficiaire . dividendes . cotisations et contributions";
const DIVIDENDES_IMPOSABLES = "bénéficiaire . dividendes . imposables";
const MICRO_IMPOSABLE = "entreprise . imposition . régime . micro-entreprise . revenu abattu";

const CHIFFRE_D_AFFAIRES_TEMOIN = 50_000;
const MICRO_LIBERALE = {
  "entreprise . catégorie juridique": "'EI'",
  "entreprise . imposition": "'IR'",
  "entreprise . imposition . IR . régime micro-fiscal": "oui",
  "entreprise . activité . nature": "'libérale'",
  "dirigeant . auto-entrepreneur": "oui",
  "entreprise . chiffre d'affaires": `${CHIFFRE_D_AFFAIRES_TEMOIN} €/an`,
};

type Expression = Parameters<typeof moteur.evaluate>[0];

const moteur = new Engine(rules, { logger: { log() {}, warn() {}, error() {} } });

/** Descend dans la définition brute d'une règle : ces paramètres n'ont pas de nom dans le paquet. */
function definition(regle: string, ...chemin: (string | number)[]): Expression {
  let noeud: unknown = Reflect.get(rules, regle);
  for (const cle of chemin) {
    if (typeof noeud !== "object" || noeud === null)
      throw new Error(`Définition introuvable : ${regle}, ${chemin.join(" > ")}`);
    noeud = Reflect.get(noeud, cle);
  }
  if (typeof noeud !== "string" && typeof noeud !== "number" && typeof noeud !== "object")
    throw new Error(`Définition introuvable : ${regle}, ${chemin.join(" > ")}`);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- vérifié par l'évaluation qui suit
  return noeud as Expression;
}

function nombre(expression: Expression, situation: Record<string, string> = {}): number {
  moteur.setSituation({ date: `'${DATE}'`, ...situation });
  const { nodeValue } = moteur.evaluate(expression);
  if (typeof nodeValue !== "number" || !Number.isFinite(nodeValue))
    throw new Error(`Pas de valeur numérique pour ${JSON.stringify(expression)}`);
  return nodeValue;
}

const taux = (expression: Expression, situation?: Record<string, string>): number =>
  nombre({ valeur: expression }, situation) / 100;

/** Un taux écrit en toutes lettres dans la règle : « 40% ». */
function tauxEcrit(expression: Expression): number {
  if (typeof expression !== "string") throw new Error("Ce taux n'est plus écrit en clair");
  return Number.parseFloat(expression) / 100;
}

const sansBruit = (valeur: number): number => Number(valeur.toFixed(4));

function tranches(): LoiOfficielle["irBrackets"] {
  const bareme = definition(TRANCHES, "barème", "tranches");
  if (!Array.isArray(bareme)) throw new Error("Le barème de l'impôt a changé de forme");
  return bareme.map((_, index): LoiOfficielle["irBrackets"][number] => {
    const cheminDeLaTranche = ["barème", "tranches", index] as const;
    const tauxDeLaTranche = taux(definition(TRANCHES, ...cheminDeLaTranche, "taux"));
    if (index === bareme.length - 1) return [null, tauxDeLaTranche];
    const plafond = definition(TRANCHES, ...cheminDeLaTranche, "plafond");
    return [
      nombre(typeof plafond === "string" ? `${TRANCHES} . ${plafond}` : plafond),
      tauxDeLaTranche,
    ];
  });
}

function prelevementsSociaux(): number {
  return ["CSG non déductible", "CSG déductible", "CRDS", "prélèvement de solidarité"]
    .map((prelevement) =>
      taux(definition(COTISATIONS_DES_DIVIDENDES, "avec", prelevement, "produit", 1), {
        "impôt . méthode de calcul": "'PFU'",
      }),
    )
    .reduce((total, tauxDuPrelevement) => total + tauxDuPrelevement, 0);
}

const REGLES: Record<keyof Omit<LoiOfficielle, "date" | "package" | "sources">, string> = {
  irBrackets: TRANCHES,
  decoteSingle: DECOTE,
  decoteRate: DECOTE,
  salaryAllowance: ABATTEMENT,
  pass: "plafond sécurité sociale",
  isReduced: IS,
  isNormal: IS,
  isReducedCeiling: IS,
  microCeiling: PLAFOND_MICRO,
  pfuIr: PFU,
  socialLevies: COTISATIONS_DES_DIVIDENDES,
  csgDeductible: `${COTISATIONS_DES_DIVIDENDES} . CSG déductible`,
  dividendAllowance: DIVIDENDES_IMPOSABLES,
  microTaxableShare: MICRO_IMPOSABLE,
};

const loi: LoiOfficielle = {
  date: DATE,
  irBrackets: tranches(),
  decoteSingle: nombre(definition(DECOTE, "variations", 1, "sinon")),
  decoteRate: tauxEcrit(definition(DECOTE, "abattement")),
  salaryAllowance: {
    rate: 0.1,
    max: nombre(definition(ABATTEMENT, "abattement", "plafond")),
    min: nombre(definition(ABATTEMENT, "abattement", "plancher")),
  },
  pass: nombre("plafond sécurité sociale") * 12,
  isReduced: nombre(`${IS} . taux réduit`) / 100,
  isNormal: nombre(`${IS} . taux normal`) / 100,
  isReducedCeiling: nombre(
    definition(IS, "variations", 0, "alors", "barème", "tranches", 0, "plafond"),
  ),
  microCeiling: nombre(PLAFOND_MICRO),
  pfuIr: taux(definition(PFU, "produit", 1), { "impôt . méthode de calcul": "'PFU'" }),
  socialLevies: sansBruit(prelevementsSociaux()),
  csgDeductible: taux(
    definition(COTISATIONS_DES_DIVIDENDES, "avec", "CSG déductible", "produit", 1),
    { "impôt . méthode de calcul": "'barème standard'" },
  ),
  dividendAllowance: tauxEcrit(definition(DIVIDENDES_IMPOSABLES, "somme", 0, "abattement")),
  microTaxableShare: sansBruit(
    nombre({ valeur: MICRO_IMPOSABLE, unité: "€/an" }, MICRO_LIBERALE) / CHIFFRE_D_AFFAIRES_TEMOIN,
  ),
  package: NOM_DU_PAQUET,
  sources: Object.fromEntries(
    Object.entries(REGLES).map(([parametre, rule]) => [
      parametre,
      { rule, package: NOM_DU_PAQUET },
    ]),
  ),
};

writeFileSync(
  DESTINATION,
  `// Fichier généré par scripts/extract-law.ts depuis ${NOM_DU_PAQUET}. Ne pas modifier à la main.
import type { LoiOfficielle } from "./format-de-la-loi.ts";

export const LAW_PKG: LoiOfficielle = ${JSON.stringify(loi, null, 2)};
`,
);
console.log(`${NOM_DU_PAQUET}, date ${DATE}`);
