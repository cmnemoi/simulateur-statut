const TYPES = { pdf: "application/pdf", json: "application/json" };
const DELAI_AVANT_LIBERATION = 10_000;

export type Extension = keyof typeof TYPES;

interface HoteClaude {
  use(
    capacite: "downloads",
  ): Promise<{ save(fichier: { filename: string; data: string | ArrayBuffer }): Promise<unknown> }>;
}

declare global {
  /** Présent seulement quand la page est un artifact Claude. */
  var claude: HoteClaude | undefined;
}

/** Enregistre un fichier : par l'hôte dans un artifact Claude, par un téléchargement classique ailleurs. */
export async function enregistre(
  nom: string,
  extension: Extension,
  contenu: string | ArrayBuffer,
): Promise<void> {
  const filename = `${nom}.${extension}`;
  const { claude } = globalThis;
  if (claude) {
    const telechargements = await claude.use("downloads");
    await telechargements.save({ filename, data: contenu });
    return;
  }
  const adresse = URL.createObjectURL(new Blob([contenu], { type: TYPES[extension] }));
  const lien = document.createElement("a");
  lien.href = adresse;
  lien.download = filename;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(adresse), DELAI_AVANT_LIBERATION);
}
