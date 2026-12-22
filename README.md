# KyllBot Studio Officiel

Studio tout-en-un pour créer des bots Discord et des formations interactives.

Côté bot, deux façons de travailler dans la même interface : **sans code** (éditeur visuel de
flux, commandes slash, embeds, boutons, automatisations, tickets, niveaux, modération) ou **en
code** (scripts JavaScript pour les commandes, les messages, les événements et les tâches
planifiées). Les deux se mélangent librement dans un même bot, avec les assistants IA, l'API et
les webhooks.

Côté formation : cours, modules, leçons, quiz notés, certificats, suivi des apprenants,
statistiques et gestion d'équipe. Le tout dans une seule application web.

## Démarrage

```bash
npm install
npm start
```

L'application écoute sur <http://localhost:12000> (variable `PORT` pour changer).

Au premier lancement, `data/db.json` est créé et rempli avec un jeu de données de démonstration
(bots, formations, apprenants, équipe, factures).

## Connexion

Plusieurs méthodes, sans mot de passe obligatoire :

1. **Code par email** : on saisit son adresse, un code à 6 chiffres est envoyé, il est valable
   10 minutes et à usage unique.
2. **Google** : bouton « Continuer avec Google » (OAuth 2.0, scope `openid email profile`).
3. **Discord** : bouton « Continuer avec Discord » (OAuth 2.0, scope `identify email`).
4. **GitHub** : bouton « Continuer avec GitHub » (OAuth 2.0, scope `read:user user:email`).
5. **Mot de passe** : secours local, ou inscription quand l'envoi d'emails n'est pas configuré.

Les boutons sociaux n'apparaissent que si le fournisseur est configuré (voir plus bas). Un même
email crée un seul compte, quelle que soit la méthode utilisée.

**Code de sécurité oublié** : sur l'étape « Entre ton code de sécurité », le lien
« Code oublié ? Recevoir un code par email » envoie un code à 6 chiffres (valable 10 minutes) qui
permet de choisir un nouveau code. Un nouveau code de secours est alors généré et affiché une seule
fois. L'envoi réel nécessite `RESEND_API_KEY` ou SMTP ; sans configuration, le lien l'indique
explicitement (et le code s'affiche dans l'interface en mode démo).

Sans configuration d'email, le site tourne en **mode démo** : le code est affiché directement dans
l'interface (et dans les logs du serveur). Le bouton « Explorer la démo » du site public ouvre un
compte de démonstration partagé.

## Configuration

Toutes les variables sont optionnelles en local. Créez un fichier `.env` ou exportez-les dans le
shell avant `npm start` :

| Variable | Rôle |
| --- | --- |
| `PORT` | Port HTTP (défaut `12000`). |
| `PUBLIC_URL` | URL publique utilisée pour les redirections OAuth, ex. `https://studio.exemple.fr`. |
| `AUTH_SECRET` | Secret de hachage des codes et sessions. **À définir en production.** |
| `RESEND_API_KEY` | Clé [Resend](https://resend.com) pour envoyer réellement les codes par email. |
| `MAIL_FROM` | Expéditeur des emails, ex. `KyllBot Studio <no-reply@kyllbot.studio>`. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Identifiants OAuth Google. |
| `DISCORD_CLIENT_ID` / `DISCORD_CLIENT_SECRET` | Identifiants OAuth Discord (connexion utilisateur). |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | Identifiants OAuth GitHub (connexion utilisateur). |
| `COOKIE_SECURE=1` | Force le cookie de session en `Secure` (HTTPS). |
| `KEEPALIVE_URL` | URL pingée toutes les 10 min pour éviter la mise en veille (détectée via `RENDER_EXTERNAL_URL` sur Render). |
| `KEEPALIVE=0` | Désactive le keep-alive. |
| `KEEPALIVE_MS` | Intervalle du keep-alive (défaut `600000`). |
| `BOT_WATCHDOG=0` | Désactive la surveillance des connexions Discord. |
| `BOT_WATCHDOG_MS` | Intervalle de la surveillance (défaut `60000`). |

### Google OAuth

Dans la console Google Cloud, créez un identifiant « Application Web » et ajoutez l'URI de
redirection autorisée :

```
{PUBLIC_URL}/api/auth/google/callback
```

En local : `http://localhost:12000/api/auth/google/callback`.

### Discord OAuth

Sur <https://discord.com/developers/applications>, créez une application, puis dans **OAuth2** :

- ajoutez l'URI de redirection `{PUBLIC_URL}/api/auth/discord/callback`
  (local : `http://localhost:12000/api/auth/discord/callback`) ;
- copiez le **Client ID** et le **Client Secret** dans `DISCORD_CLIENT_ID` et
  `DISCORD_CLIENT_SECRET`.

Le scope demandé est `identify email` : Discord doit donc partager une adresse email vérifiée.

### GitHub OAuth

Sur <https://github.com/settings/developers>, créez une **OAuth App** :

- **Authorization callback URL** : `{PUBLIC_URL}/api/auth/github/callback`
  (local : `http://localhost:12000/api/auth/github/callback`) ;
- copiez le **Client ID** et générez un **Client Secret** dans `GITHUB_CLIENT_ID` et
  `GITHUB_CLIENT_SECRET`.

Scopes : `read:user user:email` (l'email principal vérifié est lu via `/user/emails`).

### Emails

Avec `RESEND_API_KEY`, les codes partent via l'API Resend. Sans clé, aucun email n'est envoyé et le
code est renvoyé dans la réponse `POST /api/auth/request-code` (champ `devCode`) pour permettre de
tester le parcours complet.

## Ce que contient le studio

- **Vue d'ensemble** : activité, graphiques, progression des formations, actions rapides.
- **Mes bots** : création, statut, commandes, automatisations, paramètres, test local.
- **Éditeur de commandes** : nom, description, réponse texte, embed (titre, description, couleur,
  footer), cooldown et aperçu Discord en direct.
- **Formations** : modules, leçons (vidéo, texte, quiz), quiz notés, publication, export.
- **Apprenants** : progression, scores, dernière activité, certificats.
- **Modèles** : bots et formations prêts à installer en un clic.
- **Statistiques** : commandes exécutées, automatisations, taux de complétion.
- **Équipe** : rôles (créateur, éditeur, analyste, lecteur), invitations.
- **API & webhooks** : clés API, exemple d'appel, URL de webhook entrant.
- **Facturation** : plan, utilisation, moyen de paiement, factures.
- **Paramètres** : profil, studio, notifications, apparence, sécurité et session.

## Architecture

```
server/
  index.js   API Express, routes, sécurité (CSP, rate limit)
  auth.js    codes email, sessions, Google OAuth
  db.js      persistance JSON (data/db.json)
  seed.js    données de démonstration
public/
  index.html landing, login.html connexion, app.html studio
  css/       site.css (public), app.css (studio)
  js/        auth, core (routeur/UI), vues bots, formations, etc.
```

L'API REST est sous `/api` : `auth`, `me`, `workspace`, `bots`, `commands`, `automations`,
`courses`, `learners`, `team`, `api-keys`, `billing`, `settings`, `stats`, `templates`.

## Sécurité

- Codes de connexion hachés (HMAC), expiration 10 minutes, usage unique, 5 tentatives maximum.
- Sessions opaques : jeton aléatoire stocké haché, cookie `HttpOnly` + `SameSite=Lax`.
- Rate limiting sur l'envoi de codes et la vérification.
- En-têtes CSP, `X-Frame-Options`, `Referrer-Policy`, `nosniff`, HSTS en production.
- Contrôle d'origine sur les requêtes sensibles et isolation des espaces par compte.
- Tokens Discord chiffrés au repos avec AES-256-GCM ; ils ne sont jamais réaffichés en clair.

## Garder le bot connecté 24/7

Trois mécanismes sont en place :

1. **Reconnexion automatique** : toutes les 60 s, le studio vérifie chaque bot censé être en ligne.
   S'il est déconnecté, il le relance avec un délai croissant (20 s → 10 min max). Un bot arrêté
   manuellement (`status: offline`) n'est jamais relancé.
2. **Keep-alive HTTP** : l'application se ping elle-même toutes les 10 min (`KEEPALIVE_URL` ou
   `RENDER_EXTERNAL_URL`), ce qui empêche la mise en veille de l'instance Render gratuite.
3. **Redémarrage** : au démarrage, `autostartBots()` reconnecte tous les bots enregistrés.

`GET /healthz` renvoie l'état : `{"ok":true,"bots":{"total":1,"online":1,"starting":0,"error":0}}`.

**Limite de l'offre gratuite Render** : le keep-alive ne peut rien faire si l'instance est déjà
endormie (le processus est arrêté, donc il ne ping plus). Ajoutez un moniteur externe gratuit
(UptimeRobot, cron-job.org) sur `https://<ton-service>.onrender.com/healthz` toutes les 5 min :
c'est lui qui réveille l'instance, le keep-alive interne la maintient ensuite éveillée.
Pour un vrai 24/7 sans astuce, utilisez une instance Render payante ou un hébergement dédié.

## Limites connues

- Stockage JSON mono-processus, adapté à la démo et aux petites instances (Supabase recommandé en production).
- Les bots tournent dans le processus web : si l'instance s'arrête (veille, quota, redéploiement), ils se déconnectent puis se reconnectent au redémarrage.
- L'envoi réel des emails et la connexion Google nécessitent les clés décrites ci-dessus.
- La facturation et les paiements sont simulés.
