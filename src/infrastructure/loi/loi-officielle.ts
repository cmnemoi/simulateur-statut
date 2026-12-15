// Fichier généré par scripts/extract-law.ts depuis modele-social@11.1.0. Ne pas modifier à la main.
import type { LoiOfficielle } from "./format-de-la-loi.ts";

export const LAW_PKG: LoiOfficielle = {
  "date": "01/01/2026",
  "irBrackets": [
    [
      11600,
      0
    ],
    [
      29579,
      0.11
    ],
    [
      84577,
      0.3
    ],
    [
      181917,
      0.41
    ],
    [
      null,
      0.45
    ]
  ],
  "decoteSingle": 897,
  "decoteRate": 0.4525,
  "salaryAllowance": {
    "rate": 0.1,
    "max": 14555,
    "min": 509
  },
  "pass": 48060,
  "isReduced": 0.15,
  "isNormal": 0.25,
  "isReducedCeiling": 42500,
  "microCeiling": 83600,
  "pfuIr": 0.128,
  "socialLevies": 0.186,
  "csgDeductible": 0.068,
  "dividendAllowance": 0.4,
  "microTaxableShare": 0.66,
  "package": "modele-social@11.1.0",
  "sources": {
    "irBrackets": {
      "rule": "impôt . foyer fiscal . impôt sur le revenu . impôt brut . par part",
      "package": "modele-social@11.1.0"
    },
    "decoteSingle": {
      "rule": "impôt . foyer fiscal . impôt sur le revenu . décote",
      "package": "modele-social@11.1.0"
    },
    "decoteRate": {
      "rule": "impôt . foyer fiscal . impôt sur le revenu . décote",
      "package": "modele-social@11.1.0"
    },
    "salaryAllowance": {
      "rule": "impôt . foyer fiscal . revenu imposable . revenu d'activité abattu",
      "package": "modele-social@11.1.0"
    },
    "pass": {
      "rule": "plafond sécurité sociale",
      "package": "modele-social@11.1.0"
    },
    "isReduced": {
      "rule": "entreprise . imposition . IS . montant",
      "package": "modele-social@11.1.0"
    },
    "isNormal": {
      "rule": "entreprise . imposition . IS . montant",
      "package": "modele-social@11.1.0"
    },
    "isReducedCeiling": {
      "rule": "entreprise . imposition . IS . montant",
      "package": "modele-social@11.1.0"
    },
    "microCeiling": {
      "rule": "entreprise . chiffre d'affaires . seuil micro . libérale",
      "package": "modele-social@11.1.0"
    },
    "pfuIr": {
      "rule": "impôt . dividendes . PFU",
      "package": "modele-social@11.1.0"
    },
    "socialLevies": {
      "rule": "bénéficiaire . dividendes . cotisations et contributions",
      "package": "modele-social@11.1.0"
    },
    "csgDeductible": {
      "rule": "bénéficiaire . dividendes . cotisations et contributions . CSG déductible",
      "package": "modele-social@11.1.0"
    },
    "dividendAllowance": {
      "rule": "bénéficiaire . dividendes . imposables",
      "package": "modele-social@11.1.0"
    },
    "microTaxableShare": {
      "rule": "entreprise . imposition . régime . micro-entreprise . revenu abattu",
      "package": "modele-social@11.1.0"
    }
  }
};
