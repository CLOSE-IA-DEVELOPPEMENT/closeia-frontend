# SpacehubFrontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.1.6.

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.

## Langues

Le texte français écrit dans la page sert de clé. Il n'y a qu'un fichier par autre langue, dans `src/i18n/`.

- Dans un template : `{{ 'Réinitialiser' | transloco }}`, avec le pipe `TranslocoPipe` importé.
- Avec une valeur : `{{ 'Page {page} sur {total}' | transloco: { page: 2, total: 5 } }}`.
- Dans un fichier TypeScript : `t('Texte')` (de `core/i18n/t`), puis `| transloco` à l'affichage.
- Après avoir ajouté ou changé un texte : `npm run i18n`, puis compléter les valeurs vides de `en.json`.
- `npm run i18n:check` échoue si un texte n'est pas traduit. Un texte non traduit s'affiche en français.
- Message fixe envoyé par le backend : l'ajouter à `core/i18n/server-texts.ts`, puis lancer `npm run i18n`.

Pour ajouter une langue : créer `src/i18n/<code>.json` contenant `{}`, lancer `npm run i18n`, puis déclarer
le code dans `transloco-loader.ts`, `provide-i18n.ts` et `core/services/language.ts`.
