import { ancetreClique, faitDefilerVers, type Gabarit } from "./dom.ts";

/** Un lien interne ouvre la note repliée : le navigateur ne cherche pas seul dans un shadow DOM. */
export function brancheLesLiensVersLesNotes({ racine }: Gabarit): void {
  racine.addEventListener("click", (evenement) => {
    const ancre = ancetreClique(evenement, "a.jump")?.getAttribute("href");
    const note = ancre ? racine.getElementById(ancre.slice(1)) : null;
    if (!note) return;
    evenement.preventDefault();
    const bloc = note.closest("details");
    if (bloc) bloc.open = true;
    faitDefilerVers(note, { block: "start" });
  });
}
