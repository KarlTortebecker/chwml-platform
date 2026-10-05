# APK de test — CHWML Android

Builds de débogage (non signés pour un store), un sous-dossier par date de
génération : `releases/android/AAAA-MM-JJ/chwml-debug-<date>-<commit court>.apk`.

- **Usage** : installation manuelle sur un appareil ou un émulateur, « sources
  inconnues » autorisées. Jamais à publier sur un store tel quel.
- **Serveur visé** : adresse embarquée au moment du build, voir
  `frontend/.env.mobile` (`VITE_API_URL`). Change si l'adresse du serveur change —
  régénérer un APK après toute mise à jour de ce fichier.
- **Génération** : `cd frontend && npm run apk` (nécessite le SDK Android, un
  JDK 21 dans `JAVA_HOME`, et `frontend/android/` déjà créé via `npx cap add
  android` — ce dossier n'est pas versionné, voir `frontend/capacitor.config.ts`
  pour la configuration du projet natif).
- **Icônes** : celles de `frontend/public/icons/` (identité réelle MINSANTE),
  pas le script `scripts/generer-icones.mjs` qui ne produit qu'un
  placeholder — ne pas le relancer sur ce dossier, il écraserait les icônes
  réelles.
