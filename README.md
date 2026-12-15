# simulateur-statut

[![Continuous Integration](https://github.com/cmnemoi/simulateur-statut/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/cmnemoi/simulateur-statut/actions/workflows/ci.yml)
[![Continuous Delivery](https://github.com/cmnemoi/simulateur-statut/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/cmnemoi/simulateur-statut/actions/workflows/release.yml)
[![Code coverage](https://codecov.io/gh/cmnemoi/simulateur-statut/graph/badge.svg)](https://codecov.io/gh/cmnemoi/simulateur-statut)
[![Mutation score](https://img.shields.io/endpoint?style=flat&url=https%3A%2F%2Fbadge-api.stryker-mutator.io%2Fgithub.com%2Fcmnemoi%2Fsimulateur-statut%2Fmain)](https://dashboard.stryker-mutator.io/reports/github.com/cmnemoi/simulateur-statut/main)

> **Non officiel.** Un projet personnel, sans lien avec l'URSSAF ni les impôts. Ce n'est pas un conseil juridique, comptable ou en investissement.

Micro, EURL, SASU, portage, holding : calcule ce qu'il reste à la fin en freelance, une fois l'argent investi et les impôts de sortie payés. À essayer sur [cmnemoi.com/simulateur](https://cmnemoi.com/simulateur/).

![Le classement des stratégies, de la plus rentable à la moins rentable](docs/images/classement.png)

## Installation

Le simulateur est un [Web Component](https://developer.mozilla.org/fr/docs/Web/API/Web_components) : il s'intègre dans n'importe quelle page.

```sh
npm install simulateur-statut
```

```html
<simulateur-statut></simulateur-statut>
<script type="module">
  import "simulateur-statut";
</script>
```

Avec Vite ou Astro, exclure le paquet du pré-bundling, sinon le worker est introuvable en développement :

```js
vite: { optimizeDeps: { exclude: ["simulateur-statut"] } }
```

Le style est isolé dans un Shadow DOM. Pour avoir le même rendu que sur cmnemoi.com, la page doit charger la police Archivo.

## D'où viennent les chiffres

Les cotisations sont calculées dans le navigateur par [modele-social](https://www.npmjs.com/package/modele-social), le moteur de [mon-entreprise.urssaf.fr](https://mon-entreprise.urssaf.fr). L'impôt sur le revenu, l'IS et le PFU sont tirés du même paquet, et le build échoue si mes calculs s'en écartent.

Le moteur ne couvre pas tout, par exemple la taxe PUMa ou le plafond du PEA. Ces règles-là sont écrites à la main dans [`loi-manuelle.ts`](src/infrastructure/loi/loi-manuelle.ts), avec le texte de loi et la date de vérification.

Un chiffre paraît faux ? Les [issues](https://github.com/cmnemoi/simulateur-statut/issues) sont ouvertes, de préférence avec l'export JSON de la simulation.

## Développement

Prérequis : [mise](https://mise.jdx.dev), qui installe Node et Python (`mise install`), et Chrome pour les tests de navigateur.

```sh
npm ci
npm run dev        # construit tout, puis sert le simulateur sur http://localhost:4330
npm test           # les règles face au moteur officiel, puis les tests unitaires
npm run check      # types, lint, format et code mort
npm run build      # extrait la loi, lance check et test, puis écrit dist/
npm run test:e2e   # les mêmes scénarios dans Chrome, sur dist/ : lancer build avant
```

[CONTRIBUTING.md](CONTRIBUTING.md) explique comment ajouter une stratégie, mettre à jour la loi et publier une version.

- [Spec](docs/specs/comparaison-des-statuts.md) : ce que le simulateur garantit. Chaque comportement a un identifiant, comme `{#bilan::repartit-chaque-euro}`, repris dans les tests et le code avec `@spec`.
- [Glossaire](docs/glossaire.md) : le [langage ubiquitaire](https://martinfowler.com/bliki/UbiquitousLanguage.html) du code.

## Licence

[Apache-2.0](LICENSE).
