import { Simulateur } from "../../src/core/application/simulateur.ts";
import { LOI_EN_VIGUEUR, TEXTES_DE_LOI } from "../../src/infrastructure/loi/loi-en-vigueur.ts";

/** Le vrai calcul, à une date fixe. */
export const simulateurDeTest = new Simulateur(
  LOI_EN_VIGUEUR,
  TEXTES_DE_LOI,
  () => new Date("2026-12-15"),
);
