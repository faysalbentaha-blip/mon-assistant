# Mon Assistant — règles pour Claude

- Ce repo est **PUBLIC** (GitHub Pages). N'y mets JAMAIS de données personnelles : salaires, soldes, budgets, santé, noms de proches, clés.
- Les données personnelles vont dans le repo **privé** `faysalbentaha-blip/mes-donnees` :
  - `plan.json` : plan budget (lu par l'app via la clé GitHub)
  - `inbox/AAAA-MM-JJ_*.json` : mises à jour envoyées par Claude (repas, eau, séances, compléments, journal), importées automatiquement par l'app
  - `sante/` : données Apple Santé envoyées par le raccourci iPhone
  - `backup.json` : sauvegarde quotidienne de l'app (source de vérité des données)
- Format inbox : `{"date","meals":[{"n","p","k"}],"water","workouts":[{"type","min","note"}],"supps":[],"journal","postProt","myFoods":[{"n","q","k","p"}]}`
- Contenu générique (conseils, aliments, activités, vocabulaire, sourates) : `pack.json` ici.
