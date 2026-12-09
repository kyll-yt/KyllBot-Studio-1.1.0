# Déploiement — héberger KyllBot Studio ailleurs que Render

Le projet n'a **aucune dépendance à Render** : c'est du Node.js pur (`npm start`).
Ce guide sert à déménager sur un hébergeur qui tourne 24 h/24 et qui laisse Google indexer.

## 1. Ce qu'il faut absolument garder

| Élément | Où | Si perdu |
|---|---|---|
| `TOKEN_ENCRYPTION_KEY` | variables d'environnement | les tokens Discord chiffrés deviennent illisibles → re-coller les tokens des bots |
| `AUTH_SECRET` | variables d'environnement | toutes les sessions sont déconnectées |
| `data/db.json` | disque de l'hébergeur | tous les flux, compteurs, membres enregistrés disparaissent |
| `data/.auth-secret` | disque (si `AUTH_SECRET` absent) | idem sessions |

**Règle d'or : recopier les mêmes valeurs, ne pas en générer de nouvelles.**

## 2. Variables d'environnement

Voir `.env.example`. Les 4 obligatoires en production :

```
PUBLIC_URL=https://ton-nouveau-domaine
AUTH_SECRET=...            (la même valeur qu'aujourd'hui)
TOKEN_ENCRYPTION_KEY=...   (la même valeur qu'aujourd'hui)
NODE_ENV=production
```

`PUBLIC_URL` sert désormais à construire automatiquement `robots.txt`, `sitemap.xml`
et les balises `canonical` : plus aucune URL d'hébergeur n'est écrite en dur.

## 3. Données : deux options

**Option A — volume persistant** (VPS, Fly.io, Railway, Koyeb, Render payant)
Monter un volume sur `/app/data` et y copier `db.json` + `.auth-secret`.

**Option B — Supabase** (aucun volume nécessaire, recommandé)
Exécuter `supabase/schema.sql` dans le SQL Editor, puis renseigner :

```
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...   (clé service_role, pas anon)
SUPABASE_STATE_TABLE=kyll_state
```

## 4. Déploiement avec Docker (marche partout)

```bash
docker build -t kyllbot-studio .
docker run -d --name kyllbot \
  -p 12000:12000 \
  -v kyllbot-data:/app/data \
  --env-file .env \
  kyllbot-studio
```

Vérification : `curl http://localhost:12000/healthz` doit répondre
`{"ok":true,"bots":{...},"gateway":"up"}`.

## 5. Plateformes qui conviennent

| Hébergeur | 24/24 | Indexation | Remarque |
|---|---|---|---|
| Render (plan Starter) | oui | oui | aucune migration : juste passer du gratuit au payant |
| Railway | oui | oui | déploiement depuis GitHub, volume pour `data/` |
| Fly.io | oui | oui | `fly launch`, volume `fly volumes create data` |
| Koyeb | oui | oui | image Docker, volume |
| VPS (Hetzner, OVH, Oracle Free) | oui | oui | le plus de contrôle, Docker + reverse proxy HTTPS |
| Vercel / Netlify | **non** | oui | serverless : pas de bot Discord ni de tâche longue |

À éviter : les hébergeurs qui mettent le service en veille (Render gratuit, Replit)
ou qui servent les pages derrière une page d'authentification.

## 6. HTTPS et OAuth

- `NODE_ENV=production` force les cookies `secure` → **HTTPS obligatoire**.
- Ajouter la nouvelle adresse de retour dans Google Cloud :
  `https://ton-nouveau-domaine/api/auth/google/callback`
- Si besoin, forcer : `GOOGLE_REDIRECT_URI=https://ton-nouveau-domaine/api/auth/google/callback`
- Connexion Discord : renseigner `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` et déclarer
  `https://ton-nouveau-domaine/api/auth/discord/callback` dans l'onglet OAuth2 de l'application.
- Connexion GitHub : renseigner `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` et déclarer
  `https://ton-nouveau-domaine/api/auth/github/callback` comme Authorization callback URL.
- Côté Discord Developer Portal : ajouter la même URL aux Redirects du bot si utilisée.

## 7. Après la bascule

1. `curl https://ton-nouveau-domaine/robots.txt` → doit contenir `Sitemap: https://ton-nouveau-domaine/sitemap.xml`
2. Search Console : ajouter la propriété, soumettre le sitemap, demander l'indexation de `/`.
3. Garder l'ancienne adresse avec une redirection 301 vers la nouvelle pendant quelques semaines.
4. Vérifier dans le studio : 1 bot en ligne, 1 flux exécuté, 1 connexion/déconnexion.
