import { LIBELLES, type LigneDeDetail } from "./rapport.ts";

/** Les lignes qu'on peut juger : pour chacune, le bon côté de la comparaison. */
const SENS: Partial<Record<string, "haut" | "bas">> = {
  [LIBELLES.investi]: "haut",
  [LIBELLES.pension]: "haut",
  [LIBELLES.reste]: "haut",
  [LIBELLES.coutTotal]: "bas",
  [LIBELLES.frais]: "bas",
  [LIBELLES.cotisations]: "bas",
  [LIBELLES.impots]: "bas",
};
const ECART_VISIBLE = 1;

/** Signale, ligne par ligne, la stratégie la plus avantageuse et la moins avantageuse. */
export function avecReperes(detailsParStrategie: readonly LigneDeDetail[][]): LigneDeDetail[][] {
  return detailsParStrategie.map((lignes) =>
    lignes.map((ligne) => {
      const sens = SENS[ligne.label];
      const valeur = valeurComparable(ligne);
      if (!sens || valeur === null) return ligne;
      const valeurs = detailsParStrategie.flatMap((autres) => {
        const jumelle = autres.find((autre) => autre.label === ligne.label);
        return jumelle ? [valeurComparable(jumelle) ?? valeur] : [];
      });
      const plusBas = Math.min(...valeurs);
      const plusHaut = Math.max(...valeurs);
      if (plusHaut - plusBas < ECART_VISIBLE) return ligne;
      const [meilleure, pire] = sens === "haut" ? [plusHaut, plusBas] : [plusBas, plusHaut];
      return { ...ligne, tone: tonDe(valeur, meilleure, pire) };
    }),
  );
}

function tonDe(valeur: number, meilleure: number, pire: number): "best" | "worst" | null {
  if (valeur === meilleure) return "best";
  return valeur === pire ? "worst" : null;
}

function valeurComparable(ligne: LigneDeDetail): number | null {
  switch (ligne.kind) {
    case "costShare":
      return ligne.value.cost;
    case "pension":
      return ligne.value.monthly;
    case "text":
    case "exitGains":
      return null;
    default:
      return ligne.value;
  }
}
