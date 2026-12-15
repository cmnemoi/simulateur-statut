# simulateur-statut

Micro, EURL ou SASU : combien il te reste à la fin. Un Web Component, `<simulateur-statut>`, utilisé sur [cmnemoi.com](https://cmnemoi.com).

## Utiliser

```html
<simulateur-statut></simulateur-statut>
<script type="module">import 'simulateur-statut'</script>
```

Le style est isolé dans un Shadow DOM. Le widget utilise la police Archivo si la page la charge. Le titre et l'introduction restent à la charge de la page.

Avec Vite ou Astro, exclure le paquet du pré-bundling, sinon le worker est introuvable en développement :

```js
vite: { optimizeDeps: { exclude: ['simulateur-statut'] } }
```

## Développer

```sh
npm ci
npm run dev     # construit puis sert la page autonome sur http://localhost:4330
npm test        # compare les règles au moteur officiel, puis teste la simulation
npm run build   # extrait les règles, les teste, puis écrit dist/
```

`dist/` contient aussi `index.html`, une page autonome.

## D'où viennent les règles

- **modele-social** (URSSAF, le moteur de mon-entreprise.urssaf.fr), version figée dans `package.json` :
  - dans le navigateur, le worker calcule les cotisations, le net imposable, les droits à la retraite et les cotisations TNS sur les dividendes d'EURL ;
  - au build, `scripts/extract-law.mjs` en tire le barème de l'IR, la décote, l'IS, le PFU, les prélèvements sociaux, le PASS et les seuils de la micro, dans `src/generated/law.js`.
- **`src/law-manual.js`** : les règles absentes du paquet (taxe PUMa, TME, quote-part mère-fille, plafond du PEA, réductions pour dons), chacune avec son texte et sa date de vérification.

`scripts/check-law.mjs` recalcule l'IR, l'IS, le PFU et les prélèvements sociaux avec le moteur officiel et fait échouer le build au moindre écart.

## Mettre à jour la loi

1. `npm install --save-dev --save-exact modele-social@<nouvelle version>`
2. Mettre à jour `src/law-manual.js` si un texte a changé, et sa date `verifiedOn`.
3. Changer `DATE` dans `scripts/extract-law.mjs` pour une nouvelle année.
4. Relire `src/widget/notes.html` : des montants y sont écrits en toutes lettres.
5. `npm run build`

## Publier une version

Les versions sont gérées par [release-please](https://github.com/googleapis/release-please) à partir des messages de commit : `fix:` et `feat:`, avec `!` pour une rupture de compatibilité. À chaque push sur `main`, il met à jour une PR de release. La fusionner crée le tag, le changelog et la release GitHub, avec le paquet `.tgz` attaché.
