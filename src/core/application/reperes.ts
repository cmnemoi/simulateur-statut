import type { CleDeLigne, LigneDeDetail } from "./rapport.ts";

/** Les lignes qu'on peut juger : pour chacune, le bon côté de la comparaison. */
const SENS: Partial<Record<CleDeLigne, "haut" | "bas">> = {
  invested: "haut",
  pension: "haut",
  remainder: "haut",
  totalCost: "bas",
  fees: "bas",
  contributions: "bas",
  taxes: "bas",
};
const ECART_VISIBLE = 1;

/** Signale, ligne par ligne, la stratégie la plus avantageuse et la moins avantageuse. */
export function avecReperes(detailsParStrategie: readonly LigneDeDetail[][]): LigneDeDetail[][] {
  return detailsParStrategie.map((lignes) =>
    lignes.map((ligne) => {
      const sens = SENS[ligne.key];
      const valeur = valeurComparable(ligne);
      if (!sens || valeur === null) return ligne;
      const valeurs = detailsParStrategie.flatMap((autres) => {
        const jumelle = autres.find((autre) => autre.key === ligne.key);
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
