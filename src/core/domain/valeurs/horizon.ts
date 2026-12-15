/** Les années de la simulation, numérotées à partir de 1 : d'abord le travail, puis l'arrêt. */
export class Horizon {
  readonly age: number;
  readonly ageDArret: number;
  readonly anneesDeTravail: number;
  readonly duree: number;

  constructor({
    age,
    ageDArret,
    ansApresLArret,
  }: {
    age: number;
    ageDArret: number;
    ansApresLArret: number;
  }) {
    if (ageDArret <= age) throw new Error("L'arrêt doit suivre l'âge actuel");
    this.age = age;
    this.ageDArret = ageDArret;
    this.anneesDeTravail = ageDArret - age;
    this.duree = this.anneesDeTravail + ansApresLArret;
  }

  annees(): number[] {
    return Array.from({ length: this.duree }, (_, index) => index + 1);
  }

  /** Il y a toujours au moins une année de travail : l'arrêt suit l'âge actuel. */
  anneesTravaillees<Resultat>(lit: (annee: number) => Resultat): [Resultat, ...Resultat[]] {
    const suivantes = Array.from({ length: this.anneesDeTravail - 1 }, (_, index) =>
      lit(index + 2),
    );
    return [lit(1), ...suivantes];
  }

  /** L'état de chaque année ne dépend que de celui de l'année d'avant. */
  parcours<Etat>(depart: Etat, suivant: (etat: Etat, annee: number) => Etat): Etat[] {
    let etat = depart;
    return this.annees().map((annee) => (etat = suivant(etat, annee)));
  }

  estTravaillee(annee: number): boolean {
    return annee <= this.anneesDeTravail;
  }

  ageEnFin(annee: number): number {
    return this.age + annee;
  }

  ageDuBilan(): number {
    return this.age + this.duree;
  }
}
