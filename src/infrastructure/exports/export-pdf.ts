import { RESCRIT } from "../../core/application/presentation-des-strategies.ts";
import type { LigneDeDetail, Rapport, StrategieClassee } from "../../core/application/rapport.ts";
import { afficheLigne, afficheReglage, enEuros, enMilliers, enPourcentage } from "../formats.ts";
import type { BlocDAnnexe, Lien } from "./annexe.ts";
import {
  ALERTE,
  BLEU,
  BORD_DROIT,
  type Couleur,
  DISCRET,
  ENCRE,
  Feuille,
  LARGEUR,
  LIEN,
  MARGE,
} from "./feuille.ts";
import { COULEURS, dessineLeGraphique } from "./graphique-du-pdf.ts";

/** Le générateur pèse lourd : il n'est chargé qu'au premier export. */
export class GenerateurDePdfIndisponible extends Error {}

/** @spec export::reprend-l-ecran */
export async function exporteEnPdf(
  rapport: Rapport,
  annexe: readonly BlocDAnnexe[],
): Promise<ArrayBuffer> {
  const { jsPDF } = await import("jspdf").catch(() => {
    throw new GenerateurDePdfIndisponible();
  });
  const feuille = new Feuille(new jsPDF({ unit: "mm", format: "a4" }));
  ecritLEntete(feuille, rapport);
  dessineLeGraphique(feuille, rapport);
  ecritLeClassement(feuille, rapport);
  ecritLeDetail(feuille, rapport);
  ecritLesParametres(feuille, rapport);
  if (annexe.length > 0) ecritLAnnexe(feuille, annexe);
  numeroteLesPages(feuille);
  return feuille.pdf.output("arraybuffer");
}

function ecritLEntete(feuille: Feuille, rapport: Rapport): void {
  const { exit, horizon, money, scenario, summary } = rapport;
  const date = new Date(rapport.generatedAt).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const unite = money.basis === "constant-2026" ? "euros de 2026" : "euros courants";
  feuille.police({ taille: 19, gras: true });
  feuille.ecrit("Micro, EURL ou SASU : simulation FIRE", MARGE, feuille.y + 4);
  feuille.descend(11);
  feuille.police({ taille: 10, couleur: DISCRET });
  const sousTitre = `${date} · ${scenario.title} · ${exit.label} · Net à ${horizon.endAge} ans en ${unite}, inflation ${enPourcentage(money.inflation)} par an`;
  for (const ligne of feuille.enLignes(sousTitre, LARGEUR)) {
    feuille.ecrit(ligne, MARGE);
    feuille.descend(4.6);
  }
  feuille.descend(3);
  const reperes = [
    ["Chiffre d'affaires", `${enEuros(summary.revenue)} par an`],
    ["Pour vivre", `${enEuros(summary.living)} par an`],
    ["Dépenses pro et assurances", `${enEuros(summary.proExpenses)} par an`],
    [
      "Pour couvrir ta retraite",
      `${enMilliers(summary.retirementTarget)} à ${horizon.stopAge} ans`,
    ],
  ] as const;
  for (const [index, [nom, valeur]] of reperes.entries()) {
    const x = MARGE + (index * LARGEUR) / reperes.length;
    feuille.police({ taille: 8.5, couleur: DISCRET });
    feuille.ecrit(nom, x);
    feuille.police({ taille: 11, gras: true });
    feuille.ecrit(valeur, x, feuille.y + 5);
  }
  feuille.descend(11);
}

const COLONNES = {
  nom: MARGE + 10,
  finDuNom: MARGE + LARGEUR - 70,
  investi: MARGE + LARGEUR - 40,
  net: MARGE + LARGEUR - 22,
  ecart: MARGE + LARGEUR,
};
const INTERLIGNE_DES_REMARQUES = 3.4;

function ecritLeClassement(feuille: Feuille, { horizon, ranking }: Rapport): void {
  feuille.titre(`Classement à ${horizon.endAge} ans`);
  feuille.police({ taille: 8.5, couleur: DISCRET });
  feuille.ecrit("#", MARGE);
  feuille.ecrit("Stratégie", COLONNES.nom);
  feuille.ecrit("Investi par an", COLONNES.investi, feuille.y, "right");
  feuille.ecrit("Net final", COLONNES.net, feuille.y, "right");
  feuille.ecrit("Écart", COLONNES.ecart, feuille.y, "right");
  feuille.descend(2);
  feuille.filet();
  feuille.descend(5);
  for (const strategie of ranking) ecritUnRang(feuille, strategie);
}

function ecritUnRang(feuille: Feuille, strategie: StrategieClassee): void {
  const { pdf } = feuille;
  const remarques = remarquesSur(feuille, strategie);
  feuille.reserve(7 + remarques.length * INTERLIGNE_DES_REMARQUES);
  pdf.setFillColor(COULEURS[strategie.key]);
  pdf.circle(MARGE + 1.5, feuille.y - 1.2, 1.4, "F");
  feuille.police({ taille: 10, gras: true });
  feuille.ecrit(String(strategie.rank), MARGE + 7.2, feuille.y, "right");
  feuille.ecrit(strategie.name, COLONNES.nom);
  feuille.police({ taille: 10 });
  feuille.ecrit(enEuros(strategie.investedPerYear), COLONNES.investi, feuille.y, "right");
  feuille.police({ taille: 10, gras: true });
  feuille.ecrit(enMilliers(strategie.finalNet), COLONNES.net, feuille.y, "right");
  feuille.police({ taille: 9, couleur: DISCRET });
  const ecart = strategie.rank === 1 ? "en tête" : enMilliers(strategie.gapToLeader);
  feuille.ecrit(ecart, COLONNES.ecart, feuille.y, "right");
  feuille.descend(3.6);
  for (const [index, remarque] of remarques.entries()) {
    const y = feuille.y + index * INTERLIGNE_DES_REMARQUES;
    feuille.police({ taille: 8.5, gras: remarque.gras, couleur: remarque.couleur });
    if (remarque.adresse) feuille.ecritUnLien(remarque.texte, remarque.adresse, COLONNES.nom, y);
    else feuille.ecrit(remarque.texte, COLONNES.nom, y);
  }
  feuille.descend((remarques.length - 1) * INTERLIGNE_DES_REMARQUES + 1.6);
  feuille.filet();
  feuille.descend(4);
}

interface Remarque {
  texte: string;
  couleur: Couleur;
  gras: boolean;
  adresse?: string;
}

function remarquesSur(feuille: Feuille, strategie: StrategieClassee): Remarque[] {
  const largeur = COLONNES.finDuNom - COLONNES.nom + 4;
  const enLignes = (texte: string, couleur: Couleur, gras: boolean): Remarque[] =>
    feuille.enLignes(texte, largeur).map((ligne) => ({ texte: ligne, couleur, gras }));
  const lien = (texte: string, adresse: string): Remarque => ({
    texte,
    adresse,
    couleur: LIEN,
    gras: true,
  });
  return [
    ...(strategie.deficit
      ? enLignes("Ton salaire dépasse ce que ce statut rapporte", ALERTE, false)
      : enLignes(strategie.description, DISCRET, false)),
    ...(strategie.risk
      ? [
          ...enLignes(`${strategie.risk} : demande avant de te lancer`, ENCRE, true),
          lien("Rescrit social (URSSAF)", RESCRIT.urssaf),
          lien("Rescrit fiscal (impôts)", RESCRIT.dgfip),
        ]
      : []),
    ...(strategie.coversRetirement
      ? [{ texte: "Couvre ta retraite", couleur: BLEU, gras: true }]
      : []),
  ];
}

function ecritLeDetail(feuille: Feuille, { ranking }: Rapport): void {
  feuille.nouvellePage();
  feuille.titre("Détail par stratégie, première année");
  for (const strategie of ranking) {
    const repartition = strategie.details.filter((ligne) => ligne.group !== "key");
    feuille.reserve(16 + repartition.length * 4.3);
    feuille.police({ taille: 10.5, gras: true });
    feuille.ecrit(`${strategie.rank}. ${strategie.name}`, MARGE);
    feuille.descend(5.5);
    ecritLesChiffresCles(
      feuille,
      strategie.details.filter((ligne) => ligne.group === "key"),
    );
    feuille.police({ taille: 7.5, couleur: DISCRET });
    feuille.ecrit("Où va ton chiffre d'affaires", MARGE + 3);
    feuille.descend(4);
    for (const ligne of repartition) ecritUneLigneDeDetail(feuille, ligne);
    feuille.descend(2);
    feuille.filet();
    feuille.descend(5);
  }
}

function ecritLesChiffresCles(feuille: Feuille, chiffres: readonly LigneDeDetail[]): void {
  const largeur = (LARGEUR - 3) / chiffres.length;
  let lignesAuPlus = 0;
  for (const [index, chiffre] of chiffres.entries()) {
    const x = MARGE + 3 + index * largeur;
    feuille.police({ taille: 7.5, couleur: DISCRET });
    feuille.ecrit(chiffre.label, x);
    feuille.police({ taille: 9, gras: true, couleur: couleurDe(chiffre) });
    const lignes = feuille.enLignes(afficheLigne(chiffre), largeur - 3);
    for (const [rang, ligne] of lignes.entries())
      feuille.ecrit(ligne, x, feuille.y + 4.2 + rang * 3.8);
    lignesAuPlus = Math.max(lignesAuPlus, lignes.length);
  }
  feuille.descend(5.7 + lignesAuPlus * 3.8);
}

function ecritUneLigneDeDetail(feuille: Feuille, ligne: LigneDeDetail): void {
  const estLeReste = ligne.kind === "eurResult";
  const estUneSousLigne = ligne.group === "sub";
  feuille.police({
    taille: estUneSousLigne ? 7.8 : 8.5,
    gras: estLeReste,
    couleur: estLeReste ? ENCRE : DISCRET,
  });
  feuille.ecrit(ligne.label, MARGE + (estUneSousLigne ? 8 : 3));
  feuille.police({
    taille: 8.5,
    gras: estLeReste || Boolean(ligne.tone),
    couleur: couleurDe(ligne),
  });
  feuille.ecrit(afficheLigne(ligne), MARGE + LARGEUR / 2 + 20, feuille.y, "right");
  feuille.descend(4.3);
}

function couleurDe({ tone }: LigneDeDetail): Couleur {
  if (tone === "best") return BLEU;
  return tone === "worst" ? ALERTE : ENCRE;
}

function ecritLesParametres(feuille: Feuille, rapport: Rapport): void {
  const { exit, horizon, inputs, options, settings } = rapport;
  const bilan =
    horizon.yearsAfterStop > 0 ? `${horizon.yearsAfterStop} ans après l'arrêt` : "à l'arrêt";
  ecritUnTableau(feuille, "Tes paramètres", [
    ...inputs.map(({ kind, label, value }) => [label, afficheReglage(kind, value)] as const),
    ["Travail", `de ${horizon.startAge} à ${horizon.stopAge} ans`],
    ["Âge", `${horizon.startAge} ans`],
    ["Arrêt", `${horizon.stopAge} ans`],
    ["Bilan", bilan],
    ["Sortie en FIRE", exit.label],
  ]);
  ecritUnTableau(feuille, "Réglages avancés", [
    ...settings.map(({ kind, label, value }) => [label, afficheReglage(kind, value)] as const),
    ...options.map(({ enabled, label }) => [label, enabled ? "oui" : "non"] as const),
  ]);
}

function ecritUnTableau(
  feuille: Feuille,
  titre: string,
  lignes: readonly (readonly [nom: string, valeur: string])[],
): void {
  feuille.titre(titre, 30);
  for (const [nom, valeur] of lignes) {
    feuille.reserve(5);
    feuille.police({ taille: 9, couleur: DISCRET });
    feuille.ecrit(nom, MARGE);
    feuille.police({ taille: 9 });
    feuille.ecrit(valeur, BORD_DROIT, feuille.y, "right");
    feuille.descend(4.6);
  }
}

function ecritLAnnexe(feuille: Feuille, annexe: readonly BlocDAnnexe[]): void {
  feuille.nouvellePage();
  feuille.police({ taille: 15, gras: true });
  feuille.ecrit("Annexe : hypothèses, limites et sources", MARGE, feuille.y + 3);
  feuille.descend(11);
  for (const bloc of annexe) ecritUnBloc(feuille, bloc);
}

function ecritUnBloc(feuille: Feuille, bloc: BlocDAnnexe): void {
  switch (bloc.type) {
    case "titre":
      feuille.reserve(16);
      feuille.descend(2);
      feuille.police({ taille: 11, gras: true });
      feuille.ecrit(bloc.texte, MARGE);
      feuille.descend(5.5);
      break;
    case "paragraphe":
      ecritUnParagraphe(feuille, bloc.texte);
      break;
    case "tableau":
      ecritUnTableauDeNotes(feuille, bloc.lignes);
      break;
    case "liens":
      for (const lien of bloc.liens) ecritUneSource(feuille, lien);
      feuille.descend(2);
      break;
  }
}

function ecritUnParagraphe(feuille: Feuille, texte: string): void {
  feuille.police({ taille: 9 });
  for (const ligne of feuille.enLignes(texte, LARGEUR)) {
    feuille.reserve(4.5);
    feuille.police({ taille: 9 });
    feuille.ecrit(ligne, MARGE);
    feuille.descend(4.2);
  }
  feuille.descend(2.5);
}

function ecritUnTableauDeNotes(feuille: Feuille, lignes: readonly string[][]): void {
  const colonnes = lignes[0]?.length ?? 1;
  const largeurDuNom = LARGEUR * (colonnes > 2 ? 0.4 : 0.6);
  const largeurDesAutres = (LARGEUR - largeurDuNom) / (colonnes - 1);
  for (const [rang, ligne] of lignes.entries()) {
    const cellules = ligne.map((cellule, colonne) =>
      feuille.enLignes(cellule, (colonne > 0 ? largeurDesAutres : largeurDuNom) - 3),
    );
    const hauteur = Math.max(...cellules.map((cellule) => cellule.length)) * 3.8 + 1.5;
    feuille.reserve(hauteur + 2);
    const estLEntete = rang === 0;
    for (const [colonne, cellule] of cellules.entries()) {
      const x = colonne > 0 ? MARGE + largeurDuNom + (colonne - 1) * largeurDesAutres : MARGE;
      feuille.police({ taille: 8.5, gras: estLEntete, couleur: estLEntete ? DISCRET : ENCRE });
      for (const [index, texte] of cellule.entries())
        feuille.ecrit(texte, x, feuille.y + index * 3.8);
    }
    feuille.descend(hauteur);
    feuille.filet(0.15, feuille.y - 2.2);
    feuille.descend(1.2);
  }
  feuille.descend(3);
}

function ecritUneSource(feuille: Feuille, { adresse, texte }: Lien): void {
  feuille.reserve(8.5);
  feuille.police({ taille: 9, couleur: LIEN });
  feuille.ecritUnLien(texte, adresse, MARGE);
  feuille.descend(3.6);
  feuille.police({ taille: 7.5, couleur: DISCRET });
  for (const ligne of feuille.enLignes(adresse, LARGEUR)) {
    feuille.ecrit(ligne, MARGE);
    feuille.descend(3.3);
  }
  feuille.descend(1.4);
}

const HAUTEUR_DU_PIED = 290;

function numeroteLesPages(feuille: Feuille): void {
  const pages = feuille.pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    feuille.pdf.setPage(page);
    feuille.police({ taille: 7.5, couleur: DISCRET });
    feuille.ecrit(
      "Pas un conseil juridique, comptable ou en investissement. Refais les calculs et fais-toi accompagner par un expert-comptable.",
      MARGE,
      HAUTEUR_DU_PIED,
    );
    feuille.ecrit(`${page} / ${pages}`, BORD_DROIT, HAUTEUR_DU_PIED, "right");
  }
}
