import type { ReglagesPublies } from "./reglages-publies.ts";

/** Garde les réglages d'une visite à l'autre. */
export interface MemoireDesReglages {
  retrouve(): ReglagesPublies;
  retient(reglages: ReglagesPublies): void;
}
