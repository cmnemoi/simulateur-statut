export interface Lien {
  texte: string;
  adresse: string;
}

/** Les notes de la page, en blocs que le PDF sait mettre en page. */
export type BlocDAnnexe =
  | { type: "titre"; texte: string }
  | { type: "paragraphe"; texte: string }
  | { type: "tableau"; lignes: string[][] }
  | { type: "liens"; liens: Lien[] };

export function litLAnnexe(notes: Element | null): BlocDAnnexe[] {
  return notes ? [...notes.children].flatMap(blocDe) : [];
}

function blocDe(element: Element): BlocDAnnexe[] {
  const liens = [...element.querySelectorAll("a")].map((lien) => ({
    texte: texteDe(lien),
    adresse: lien.href,
  }));
  switch (element.tagName.toLowerCase()) {
    case "h3":
      return [{ type: "titre", texte: texteDe(element) }];
    case "ul":
      return liens.length > 0 ? [{ type: "liens", liens }] : [];
    case "table":
      return [
        {
          type: "tableau",
          lignes: [...element.querySelectorAll("tr")].map((ligne) =>
            [...ligne.children].map(texteDe),
          ),
        },
      ];
    case "p":
      return neContientQueDesLiens(element, liens)
        ? [{ type: "liens", liens }]
        : [{ type: "paragraphe", texte: texteDe(element) }];
    default:
      return [];
  }
}

function neContientQueDesLiens(element: Element, liens: readonly Lien[]): boolean {
  const sansSeparateurs = (texte: string) => texte.replaceAll(/[·\s]/g, "");
  const texteDesLiens = liens.map(({ texte }) => texte).join("");
  return liens.length > 0 && sansSeparateurs(texteDe(element)) === sansSeparateurs(texteDesLiens);
}

function texteDe(noeud: Element): string {
  return noeud.textContent.replaceAll(/\s+/g, " ").trim();
}
