/** Trouve les éléments du gabarit ; un élément absent est une erreur de gabarit. */
export class Gabarit {
  readonly racine: ShadowRoot;

  constructor(racine: ShadowRoot) {
    this.racine = racine;
  }

  element(id: string): HTMLElement {
    return this.#trouve(id, HTMLElement);
  }

  champ(id: string): HTMLInputElement {
    return this.#trouve(id, HTMLInputElement);
  }

  liste(id: string): HTMLSelectElement {
    return this.#trouve(id, HTMLSelectElement);
  }

  boutons(selecteur: string): HTMLButtonElement[] {
    return [...this.racine.querySelectorAll<HTMLButtonElement>(selecteur)];
  }

  #trouve<Type extends HTMLElement>(id: string, type: new () => Type): Type {
    const element = this.racine.getElementById(id);
    if (!(element instanceof type)) throw new Error(`Élément absent du gabarit : ${id}`);
    return element;
  }
}

/** L'ancêtre cliqué qui correspond au sélecteur, s'il y en a un. */
export function ancetreClique(evenement: Event, selecteur: string): HTMLElement | null {
  return evenement.target instanceof Element
    ? evenement.target.closest<HTMLElement>(selecteur)
    : null;
}

export const prefereMoinsDeMouvement = (): boolean =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function faitDefilerVers(element: Element, options: ScrollIntoViewOptions = {}): void {
  element.scrollIntoView({
    behavior: prefereMoinsDeMouvement() ? "auto" : "smooth",
    ...options,
  });
}
