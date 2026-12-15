import type { NatureDeReglage } from "../core/application/catalogue-des-reglages.ts";
import type { LigneDeDetail } from "../core/application/rapport.ts";

// les polices du PDF n'ont pas les espaces fines que produit toLocaleString
export const espacesSimples = (texte: string): string => texte.replaceAll(/[  ]/g, " ");

const nombre = (valeur: number, options?: Intl.NumberFormatOptions): string =>
  espacesSimples(valeur.toLocaleString("fr-FR", options));

export const enEuros = (montant: number): string => `${nombre(Math.round(montant))} €`;

export const enMilliers = (montant: number): string => `${nombre(Math.round(montant / 1000))} k€`;

export const enPourcentage = (ratio: number): string =>
  `${nombre(ratio * 100, { maximumFractionDigits: 2 })} %`;

export function afficheReglage(nature: NatureDeReglage, valeur: number): string {
  switch (nature) {
    case "eur":
      return enEuros(valeur);
    case "eurDay":
      return `${enEuros(valeur)} HT/jour`;
    case "eurMonth":
      return `${enEuros(valeur)}/mois`;
    case "eurYear":
      return `${enEuros(valeur)}/an`;
    case "eurM2Month":
      return `${nombre(valeur, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €/m²/mois`;
    case "ratio":
      return enPourcentage(valeur);
    case "ratioYear":
      return `${enPourcentage(valeur)}/an`;
    case "days":
      return `${Math.round(valeur)} jours`;
    case "age":
      return `${Math.round(valeur)} ans`;
    case "quarters":
      return `${Math.round(valeur)} trimestres`;
    case "m2":
      return `${Math.round(valeur)} m²`;
  }
}

export function afficheLigne(ligne: LigneDeDetail): string {
  switch (ligne.kind) {
    case "eur":
      return enEuros(ligne.value);
    case "eurOut":
      return `– ${enEuros(ligne.value)}`;
    case "eurResult":
      return `= ${enEuros(ligne.value)}`;
    case "eurMonth":
      return `${enEuros(ligne.value)}/mois`;
    case "exitAll":
      return `${enPourcentage(ligne.value)} des retraits`;
    case "exitGains":
      return `${enPourcentage(ligne.value.pea)} des gains (PEA), ${enPourcentage(ligne.value.cto)} (CTO)`;
    case "costShare":
      return `${enMilliers(ligne.value.cost)}, tu gardes ${Math.round(ligne.value.keep * 100)} %`;
    case "pension":
      return `${enEuros(ligne.value.monthly)}/mois dès ${ligne.value.claimAge} ans`;
    case "text":
      return ligne.value;
  }
}
