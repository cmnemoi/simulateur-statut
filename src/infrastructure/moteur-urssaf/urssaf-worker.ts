// Le moteur pèse lourd et calcule lentement : il tourne à part pour ne pas bloquer la page.
import { tauxPour } from "./calcul-des-taux.ts";
import type { DemandeDeTaux, ReponseDuMoteur } from "./messages.ts";

globalThis.onmessage = ({ data }: MessageEvent<DemandeDeTaux>) => {
  const { id, niveaux } = data;
  let reponse: ReponseDuMoteur;
  try {
    reponse = { id, taux: tauxPour(niveaux) };
  } catch (erreur) {
    reponse = { id, erreur: String(erreur) };
  }
  globalThis.postMessage(reponse);
};
