import type { MemoireDesReglages } from "../core/application/memoire-des-reglages.ts";
import type { ReglagesPublies } from "../core/application/reglages-publies.ts";

const CLE = "fire-sim-pub-v3";

/** Un navigateur peut refuser le stockage : le simulateur marche alors sans mémoire. */
export class MemoireDuNavigateur implements MemoireDesReglages {
  retrouve(): ReglagesPublies {
    try {
      const reglages: unknown = JSON.parse(localStorage.getItem(CLE) ?? "{}");
      return typeof reglages === "object" && reglages !== null ? { ...reglages } : {};
    } catch {
      return {};
    }
  }

  retient(reglages: ReglagesPublies): void {
    try {
      localStorage.setItem(CLE, JSON.stringify(reglages));
    } catch {
      // rien à faire : seule la prochaine visite y perd
    }
  }
}
