# KyllBot Studio — repères agent

## Lancer / vérifier
- `npm start` : supervisor + app (gateway 12000 → app 12001).
- `curl http://localhost:12000/healthz` doit répondre `{"ok":true,...}`.
- Pas de framework de test : utiliser `node --check <fichier>` et de petits scripts `.mjs` jetables.

## Architecture serveur
- `server/index.js` : routes Express, auth, orchestration (preview/apply/delete du constructeur de serveur).
- `server/server-builder.js` : générateur local heuristique `buildServerPlan` + `filterServerPlan` (validation finale) + `recomputePlanStats`.
- `server/ai-plan.js` : génération du plan par LLM (`generateServerPlan`), cache 20 min (preview == apply), disjoncteur fournisseur, repli local.
- `server/ai.js` : fournisseurs (OpenAI compatible via `OPENAI_API_KEY`/`OPENAI_BASE_URL`/`OPENAI_MODEL`, puis fournisseurs gratuits) et `chatComplete`.
- `server/flows.js` : `sanitizeFlow`, validation des blocs de flux.
- `server/discord-runtime.js` : application réelle sur Discord (permissions, overwrites).

## Constructeur de serveur
- `AI_BUILDER=auto|off` (auto par défaut) et `AI_BUILDER_TIMEOUT_MS`.
- Deux appels LLM : structure (rôles, catégories, salons, commandes) puis flux.
- Le plan IA est normalisé, fusionné avec le plan local (automations/panneaux réalignés sur les salons IA), puis `filterServerPlan` valide le tout.

## Conventions
- Réponses API en français, JSON `{ ok: true }` ou `{ error }`.
- Ne pas toucher à `data/` (tokens Discord chiffrés, éphémère sur Render).
