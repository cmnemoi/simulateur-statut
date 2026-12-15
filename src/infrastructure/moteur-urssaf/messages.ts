import type { NiveauxDeRevenu } from "../../core/domain/simulation.ts";
import type { TauxDeCotisations } from "../../core/domain/social/taux-de-cotisations.ts";

export interface DemandeDeTaux {
  id: number;
  niveaux: NiveauxDeRevenu;
}

export type ReponseDuMoteur =
  | { id: number; taux: TauxDeCotisations }
  | { id: number; erreur: string };
