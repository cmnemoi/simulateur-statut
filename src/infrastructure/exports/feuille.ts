import type { jsPDF } from "jspdf";
import { espacesSimples } from "../formats.ts";

export type Couleur = readonly [rouge: number, vert: number, bleu: number];

export const ENCRE: Couleur = [18, 26, 28];
export const DISCRET: Couleur = [95, 107, 105];
export const FILET: Couleur = [220, 226, 224];
export const BLEU: Couleur = [29, 59, 191];
export const ALERTE: Couleur = [17, 19, 24];
export const LIEN: Couleur = [30, 90, 160];

const LARGEUR_DE_PAGE = 210;
export const MARGE = 16;
export const LARGEUR = LARGEUR_DE_PAGE - 2 * MARGE;
export const BORD_DROIT = LARGEUR_DE_PAGE - MARGE;
const BAS_DE_PAGE = 280;
const TITRE_ET_DEUX_LIGNES = 14;

interface Police {
  taille: number;
  gras?: boolean;
  couleur?: Couleur;
}

/** Une page A4 qu'on remplit de haut en bas, en millimètres. */
export class Feuille {
  readonly pdf: jsPDF;
  /** Où écrire la prochaine ligne. */
  y = MARGE;

  constructor(pdf: jsPDF) {
    this.pdf = pdf;
  }

  ecrit(
    texte: string,
    x: number,
    y = this.y,
    alignement: "left" | "right" | "center" = "left",
  ): void {
    this.pdf.text(imprimable(texte), x, y, { align: alignement });
  }

  ecritUnLien(texte: string, adresse: string, x: number, y = this.y): void {
    this.pdf.textWithLink(imprimable(texte), x, y, { url: adresse });
  }

  police({ taille, gras = false, couleur = ENCRE }: Police): void {
    this.pdf.setFont("helvetica", gras ? "bold" : "normal");
    this.pdf.setFontSize(taille);
    this.pdf.setTextColor(...couleur);
  }

  descend(hauteur: number): void {
    this.y += hauteur;
  }

  /** Change de page si la suite ne tient pas. */
  reserve(hauteur: number): void {
    if (this.y + hauteur > BAS_DE_PAGE) this.nouvellePage();
  }

  nouvellePage(): void {
    this.pdf.addPage();
    this.y = MARGE;
  }

  filet(epaisseur = 0.2, y = this.y): void {
    this.pdf.setDrawColor(...FILET);
    this.pdf.setLineWidth(epaisseur);
    this.pdf.line(MARGE, y, BORD_DROIT, y);
  }

  enLignes(texte: string, largeur: number): string[] {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- jsPDF ne type pas cette méthode
    return this.pdf.splitTextToSize(imprimable(texte), largeur) as string[];
  }

  titre(texte: string, hauteurSolidaire = TITRE_ET_DEUX_LIGNES): void {
    this.reserve(hauteurSolidaire);
    this.descend(3);
    this.police({ taille: 13, gras: true });
    this.ecrit(texte, MARGE);
    this.descend(6);
  }
}

/** Les polices standard d'un PDF ne connaissent ni les symboles mathématiques ni les émojis. */
function imprimable(texte: string): string {
  return espacesSimples(texte)
    .replaceAll(/≈\s?/g, "~")
    .replaceAll("≤", "<=")
    .replaceAll("≥", ">=")
    .replaceAll("→", "->")
    .replaceAll("−", "-")
    .replaceAll(/[\u{1F000}-\u{1FFFF}]|️/gu, "")
    .trim();
}
