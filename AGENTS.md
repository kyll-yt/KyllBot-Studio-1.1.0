# KyllBot Studio — repères agent

## Lancer / vérifier
- `npm start` : supervisor + app (gateway 12000 → app 12001).
- `curl http://localhost:12000/healthz` doit répondre `{"ok":true,...}`.
- Pas de framework de test : utiliser `node --check <fichier>` et de petits scripts `.mjs` jetables.

## Version affichée (règle)
- La version affichée est **1.1.8** (demandée explicitement le 2026-12-02) : `package.json`, `package-lock.json`, `APP_VERSION` (core.js), badges `index.html`/`login.html`/`app.html`, `sw.js` et `checklists.js` (`server/index.js` lit la version depuis `package.json` via `APP_VERSION`).
- Ne jamais incrémenter le numéro sans demande explicite de l'utilisateur. Pour forcer un rafraîchissement du navigateur, changer seulement le suffixe du cache (`-live-AAAAMMJJ-N`) et garder `1.1.8`.
- `APP_CHANGELOG` : ajouter les nouveautés à l'entrée de la version courante, sans créer de version suivante.

## Optimisation bande passante (1.1.8, cache live-20261223-162)
- `server/assets.js` : au démarrage, lit `public/js/*.js` et `public/css/*.css`, calcule l'empreinte **SHA-1** de chaque fichier et la garde en mémoire (`body`, `hash`, `etag`, `gzip`). Aucune dépendance supplémentaire.
- `rewriteAssetUrls(html)` remplace `/js/vNN/fichier.js` et `/css/vNN/fichier.css` par `/js/<sha1>/fichier.js` et `/css/<sha1>/fichier.css`. Une URL déjà hachée est recalculée, donc un fichier modifié change d'URL automatiquement.
- `sendHtml()` réécrit puis envoie `app.html` (`sendStudio`), `index.html`, `login.html` et `legal.html` (`PUBLIC_PAGES`) avec gzip (`Content-Encoding: gzip`, `Vary: Accept-Encoding`) quand le client l'accepte. `/sw.js` est aussi réécrit pour précacher les CSS hachés.
- Routes : `GET /js/:hash/:file` et `GET /css/:hash/:file` → `Cache-Control: public, max-age=31536000, immutable` + `ETag` (304 possible). Les anciennes routes `/js/v:version/:file` et `/css/v:version/:file` restent servies en `no-store` pour ne pas casser les liens existants.
- `public/js/core.js` : `STATS_POLL_MS = 60000` (sondage `/api/stats` toutes les 60 s). `public/js/pwa.js` : `checkForUpdates` toutes les `30 * 60 * 1000` (30 min).
- `public/sw.js` : suffixe de cache `kyllbot-studio-1.1.8-live-20261223-162`. Pour forcer un rafraîchissement, incrémenter seulement ce suffixe et garder `1.1.8`.
- Vérifier : `node --check server/assets.js`, puis `curl -sD - -H 'Accept-Encoding: gzip' http://localhost:12000/js/<sha1>/core.js` doit montrer `content-encoding: gzip` et `cache-control: ... immutable`.

## Fiabilité des modèles, manifeste IA et vraies statistiques (1.1.8, cache live-20261223-161)
- `server/template-trust.js` : `analyzeTemplate({ kind, snapshot, name, description, price })` et `trustFromSnapshot(template)` → `{ score 0–100, level: safe|caution|danger, label, flags[{ id, label, detail, severity, weight }], canPublish, checkedAt, contentSize }`. Détecte token/mot de passe/2FA, Nitro gratuit, paiement réel, raid, contenu caché, attribution d'admin.
- Trust stocké sur `template.trust`, recalculé au PATCH et renvoyé par `/api/workspace` (`workspace.templates`), `/api/market/templates` et `POST /api/templates/scan`. Publication et achat bloqués si `canPublish === false` (403).
- Front modèles (`public/js/views-more.js`) : `templateTrustBadge()`, `templateTrustPanel()`, action `tpl-scan` (bouton « Vérifier ce modèle » dans l'éditeur), confirmation avant installation d'un modèle douteux, badge dans `templateAIPreview`.
- `server/capabilities.js` : `buildCapabilities({ version })`, `capabilitiesText()`, `capabilitiesPrompt()`, `capabilitiesAnswer()`. Source unique des capacités (sections, commandes, flux via `flows.js`, automatisations via `flow-ai.js`, plans via `plans.js`, limites).
- Routes IA : `GET/POST/DELETE /api/ai/token` (jeton `kyll_ai_*`, seule l'empreinte SHA-256 est stockée dans `ws.settings.aiToken`), `GET /api/ai/manifest` (JSON) et `GET /api/ai/manifest.txt` — accessibles par session ou par `Authorization: Bearer <jeton>`, sinon 401.
- Le manifeste est injecté dans les prompts de `ai.js`, `studio-ai.js` et `flow-ai.js` : l'IA ne propose plus de blocs inexistants. `local-ai.js` répond aux questions « que sais-tu faire / liste des blocs » avec `capabilitiesAnswer()`.
- Génération plus complète : `studio-ai.js` (`packCommands` + `UNIVERSAL_COMMANDS` → 10–14 commandes, formations 4–6 modules avec leçon d'exercice `practiceLesson` et quiz `METHOD_QUIZ`), `ai-plan.js` (10–14 commandes, 4–7 flux de 4–7 blocs, nouveaux blocs `embed|button|image|reply|delete|cooldown|setvar`).
- Statistiques : `eventUsage(ws)` agrège `ws.events` par commande et par flux avec `{ runs, studio, discord, lastRunAt }`; `/api/stats` renvoie `runs { total, studio, discord, commands, flows }`, `flowRuns`, `topCommands`, `topFlows`. Chaque run enregistre sa source (`studio` pour les tests, `discord` depuis le runtime).
- Page cachée `#/ai` (`viewAI` dans `views-more.js`, route `ai` dans core.js) : jeton + manifeste + commande curl. Volontairement absente de la navigation.

## Modèles personnels, favoris et marché en crédits (1.1.7, cache live-20261222-157)
- `server/templates.js` : `ensureTemplates(ws)` (migration de `ws.templates`, `ws.templateFavorites`, `ws.templateSales`), `snapshotBot` / `flowSnapshot` / `snapshotCourse` (copies figées, ids retirés), `installTemplate(ws, user, template, { botId })` → `{ kind, hash, label }`.
- Routes : `POST /api/templates` (`kind: bot|flow|course`, `sourceId`, `botId` pour un flux), `PATCH/DELETE /api/templates/:id` (nom, description, `price` 0–5000 crédits, `public`), `POST /api/templates/favorite` (clés `own:<id>`, `market:<ownerId>:<id>`, `site:<clé>`), `POST /api/templates/:id/install`, `GET /api/market/templates`, `POST /api/market/templates/:ownerId/:id/buy`.
- Un modèle `public` est visible de tous. L'achat débite les crédits de l'acheteur, crédite le vendeur (`templateSales`) puis installe une copie ; un modèle déjà acheté se réinstalle gratuitement (achat impossible sur son propre modèle). Le `snapshot` n'est jamais renvoyé par `/api/market/templates`.
- Front : `public/js/views-more.js` — `templateTab` (`mine` / `favorites` / `site`), `templateCard()`, actions `create-template`, `template-edit`, `template-delete`, `template-favorite`, `template-install`, `template-buy`, cache `marketTemplates` (forcer un rechargement avec `marketTemplates.loaded = false`).
- CSS : `.tpl-top`, `.tpl-price`, `.tpl-meta`, `.tpl-badge`, `.tpl-actions`, `.tpl-empty`, `.tpl-section-head` (public/css/app.css). Icône `star` ajoutée dans `ICONS` (core.js).
- La page « Modèles du site » garde les gabarits `TEMPLATES` ; les modèles publiés par les autres membres vivent dans l'onglet « Communauté » (`templateTab = 'community'`).
- Assistant de création (cache live-20261223-160) : `templateWizardStart()` (type) → `templateWizardDetails()` (nom, description, prix, statut) → `templateWizardEditor()` (éditeur du type). Les types sont `commands`, `flow`, `course`, `bot` (`TEMPLATE_TYPE_CARDS`) ; le brouillon vit dans `templateDraft`, l'édition d'un contenu existant passe par `templateEditingId` (PATCH `snapshot`).
- Statuts : `TEMPLATE_STATUSES = ['test', 'beta', 'public']` (`En test` privé, `En bêta` publié + pastille Bêta, `Public`). `template.public === status !== 'test'` ; passer en bêta ou en public exige une description de 10 caractères minimum. `/api/market/templates` ne renvoie que `public` (bêta inclus).
- `POST /api/templates` accepte soit `sourceId` (import d'un bot/flux/formation, copie figée), soit `snapshot` (contenu écrit dans l'assistant, normalisé par `sanitizeSnapshot(kind, raw)`). `PATCH` accepte `snapshot` et `status`. Un modèle `commands` s'installe dans le bot choisi (`installTemplate` → `#/bots/:id/commands`).

## Langues de l'interface (1.1.7, cache live-20261219-147)
- `public/js/i18n.js` : dictionnaires `fr` / `en` / `es` (`I18N`), aplatis dans `I18N_FLAT`. API : `i18nT(clé, vars)`, `i18nList(clé)`, `i18nApply(racine)`, `i18nSetLang(code)`, `i18nSelectHtml(attrs)`.
- Langue active : `localStorage['kyllbot.lang']`, sinon `navigator.language`, sinon `fr`. La valeur du compte (`ws.settings.language`) est prioritaire : `refresh()` (core.js) et `bootstrap()` (views-settings.js) appellent `i18nSetLang(...)`.
- Marqueurs HTML : `data-i18n` (textContent), `data-i18n-html`, `data-i18n-placeholder`, `data-i18n-title`, `data-i18n-aria`, `data-i18n-select` (la valeur du `<select>` suit la langue). Les clés de listes acceptent l'index (`landing.pricing.free.3` → tableau `landing.pricing.free`).
- `render()` (core.js) appelle `i18nApply(view)` : toute vue peut donc utiliser `data-i18n`, ou `i18nT()` directement (settings).
- Sélecteur : `.lang-picker` dans l'en-tête de `index.html` + `.mm-lang` dans le menu mobile ; carte « Langue » (`#settingsLanguage`, `select[data-lang-select]`) dans Paramètres. Changer la langue envoie `PATCH /api/settings { language }` (serveur : `fr`, `en`, `es`).
- Couverture actuelle : tout le site d'accueil, le menu du studio, l'en-tête et les cartes Profil / Studio / Langue des paramètres. Le reste du studio reste en français et se traduit clé par clé (`settings.*`, `nav.*`).

## Onglet « Codage » (scripts par bot)
- `server/coding.js` : `SCRIPT_MODES` (`slash`, `message`, `event`, `schedule`), `checkScript(code, mode)` (syntaxe via `new vm.Script`, `require()` refusé, `execute()` et `data.name` attendus), `codingAssist`, `localCodingReply` (repli sans clé IA), `codingMessages`, `ensureBotScripts` (migration `bot.scripts = []`), `sanitizeScript`.
- Routes : `GET /api/coding/modes`, `GET/POST /api/bots/:id/scripts`, `PATCH/DELETE /api/bots/:id/scripts/:scriptId`, `POST /api/bots/:id/coding/chat`.
- Vue `public/js/views-code.js` (`viewBotCode`) branchée sur l'onglet `code` de `views-bots.js` ; état dans `state.code` (`draft`, `chat`, `busy`, `scriptId`).
- Le studio ne fait que vérifier la syntaxe : le script tourne sur le bot de l'utilisateur, jamais sur le site.
- Sans clé IA, `localCodingReply` compose quand même le script : `parseCodingRequest` extrait le nom de commande, le salon, le rôle, la durée, l'intervalle, l'événement, le texte cité et l'emoji, puis `composeLocalScript` assemble les actions reconnues (ping, avatar, info, bienvenue, départ, sondage, règles, embed, annonce, ticket, concours, compteur, rappel, ban, kick, mute, mp, purge, rôle, réaction, say, help, uptime, warn). Le mode local ne pose une question que s'il manque vraiment un nom de rôle.
- Tout script produit doit passer `checkScript` : les tests de prompts sont dans `/tmp/ct*.mjs` (jetables) et vérifient `checkScript(...).ok` pour chaque façon.

## Salons dans les listes de choix (règle)
- Les sélecteurs (flux, automatisations, messages, datalists) ne listent **que** les salons réels de Discord (ID neige via `discordChannelBuckets`). Les salons internes du studio (presets, modèle, construction automatique) n'apparaissent jamais comme choix.
- Sans salon réel : liste vide + message « Aucun salon Discord synchronisé » et bouton `data-action="flow-sync"` → `/api/bots/:id/discord/sync`.
- Une valeur enregistrée absente de la liste reste isolée dans « ⚠️ Plus sur le serveur » (jamais mélangée).
- Le constructeur automatique ne stocke rien côté client : `saveBuilderStored`/`loadBuilderStored` sont neutralisés (`views-bots.js`), et `builderHistory` est retiré de `publicBot` (serveur uniquement).

## Bloc Hiérarchie (pages + retrait)
- Modèle : `block.pages = [{ title, roles: ['Admin', 'Modérateur'] }]`. Plusieurs rôles par page, un rôle ne peut apparaître que sur une page (dédupliqué côté serveur). `block.roles` reste la liste plate reconstruite pour la compatibilité.
- `sanitizeFlow` (server/flows.js) convertit l'ancien format `roles: [...]` en pages d'un rôle.
- Les pages sans rôle sont conservées telles quelles (50 pages max) pour ne pas perdre le travail de l'éditeur ; elles sont ignorées à l'envoi (`runFlow` filtre, `hierarchyPageDefs` filtre).
- Un même rôle peut figurer sur plusieurs pages (dédoublonnage uniquement à l'intérieur d'une page) ; `block.roles` reste une liste plate sans doublon (première occurrence gardée).
- L'ordre des rôles dans une page se règle dans l'éditeur (un rôle par ligne, rang numéroté, flèches haut/bas, `flow-move-hierarchy-page-role`) ; cet ordre est celui des sections du message Discord.
- `buildHierarchyPages` accepte les deux formes : liste plate (une page par rôle) ou pages groupées (`{ title, roles: [{ role, roleId, members }] }`). Une section trop longue continue sur la page suivante (`continued: true`, en-tête « (suite) »).
- Retrait Discord : menu `UserSelectMenu` (`kfhierdel:<board>:<page>`) → choix des rôles de la page (`StringSelectMenu` `kfhierrole:`) → confirmation (`kfhierok:`/`kfhierko:`). Le retrait se fait membre par membre et rôle par rôle ; permission « Gérer les rôles » requise.

## Inscription : 25 options + résumé des sorties
`SIGNUP_MAX_OPTIONS = 25` (serveur `signups.js` + `parseSignupOptions(..., 25)` dans `flows.js` + `SIGNUP_LISTS.options.max` côté éditeur). Le panneau Inscription affiche « Vers : continuer → … · fin → … · réponse → … · post créé → … » et un ⚠️ si deux sorties pointent le même bloc. `🧪 Tester le post` renvoie aussi `signupReport()` (inscriptions en mémoire, posts créés, dernière erreur).
## Variables d'inscription
`{{reponses}}` **et** `{{reponse}}` renvoient le récapitulatif complet, une option par ligne (`Samedi : Oui\nDimanche : Non`). `{{premiere_reponse}}` donne seulement la première. Dans un champ mono-ligne (titre de post, libellé de bouton) les retours à la ligne deviennent ` · ` (`signupPostTitle`).

## Variables d'inscription (multi-options)
`{{variante}}` et `{{option}}` renvoient **une ligne par option répondue** quand il y en a plusieurs (sinon la valeur simple). `{{derniere_variante}}` / `{{derniere_option}}` gardent l'ancien comportement (dernier choix). `{{reponse}}` = récapitulatif `Option : Variante`.

## Variables du choix (MP)
Au clic d'un bouton MP ou au choix d'une option de menu, `{{choix}}`, `{{variante}}`, `{{option}}`, `{{reponse}}`, `{{reponses}}` contiennent la valeur choisie (libellé / `button.value`). `{{selection}}` et `{{select}}` existent aussi pour les menus.

## Sortie du menu déroulant (MP)
Le bloc `dm` a `selectNext` (champ « Sortie du menu déroulant ») affiché seulement si `selectOptions` est rempli. `kfsel` reprend le flux sur `pending.next` = `selectNext` (repli `block.next`) et expose `{{choix}}` / `{{selection}}` = libellé choisi (les valeurs du menu sont les libellés, dédupliqués).

## Menu déroulant du bloc « message privé »
- Veille serveur : `startKeepAlive()` (server/index.js) ping `${RENDER_EXTERNAL_URL}/healthz` toutes les 5 min (env `KEEPALIVE=0` pour couper, `KEEPALIVE_MS` pour l'intervalle). Statut exposé dans `/api/build` et `workspace.server.keepAlive`. Sans ping, Render endort l'instance après 15 min → le bot se déconnecte.
- Suivi du temps de connexion : `bot.uptime = { since, days: { 'YYYY-MM-DD': ms } }`, résumé via `botUptimeSummary()` exposé dans `publicBot().uptime` (aujourd'hui / ce mois).
- Formulaires > 5 champs : pages de 5, enchaînées automatiquement (`advanceModalPage` → `showModal`, puis repli REST type 9, puis bouton « Continuer »).
- En MP, les champs rôle/salon/audience deviennent des saisies texte (Discord refuse ces sélecteurs en DM).
- Choix multiple **par défaut** : `selectSingle` (absent = plusieurs), `selectMin` 1, `selectMax` 25 ramené au nombre d'options.
- `selectSingle: true` = une seule case (comportement ancien).
- Chaque valeur cochée arrive sur sa propre ligne dans `{{choix}}`, `{{variante}}`, `{{option}}`, `{{reponse}}`.
- La sortie « après le choix » utilise la 1ʳᵉ option cochée pour choisir le bloc suivant.

## Modération : désexclure + cible + déclenchement
- Action `untimeout` (« Désexclure ») : `member.timeout(null)`.
- Bloc modération : sélecteur de membre (`GET /api/bots/:id/discord/members`, cache `flowEditor.members`) + champ texte libre.
- Bouton « ▶ Déclencher maintenant » : `POST /api/bots/:id/flows/:flowId/blocks/:blockId/run` → `runFlowBlockNow` (save silencieux puis `executeFlow({ startBlock, onlyBlock: true })`).

## Changement de serveur actif
`POST /api/bots/:id/discord/server` répond tout de suite : `syncDiscordMetadata` tourne en arrière-plan (sinon le proxy Render renvoie 502 et le front affiche « site déconnecté »). Le front refait un `refresh()` silencieux 3 s plus tard.

## Flux en message privé
Bloc `dm` : champ `keepPrivate` (défaut `true`) = « La suite en message privé ». Activé, les blocs suivants (bouton, menu, message) répondent en privé (`pendingButtons`/`pendingSelects` mémorisent `dmOnly`, `privateTarget` dans le run). Désactivé, `resolveRunContext` retrouve le serveur et chaque bloc utilise son salon.

`dmContext = dmOnly || !guild` : sans serveur, `channelOf()` renvoie la conversation privée, donc les blocs suivants restent en MP au lieu de poster dans le salon.

## Messages privés interactifs
Le bloc `dm` accepte `buttons` (même éditeur que le bloc Boutons, `kf:`/`flowButtonRow`) et `selectOptions` + `selectPlaceholder` (`kfsel:`/`flowSelectRow`). Chaque destinataire reçoit son propre MP avec les composants ; un contexte est mémorisé par membre (`pendingButtons`/`pendingSelects`) pour reprendre le flux au clic. `waitsForClick` renvoie true si le MP a un bouton avec sortie ou un menu, sinon le flux continue.

## Pages et formulaires
`findSignup` reconnaît aussi les messages des pages 2+ (`entry.messages.includes(messageId)`) et retombe sur l'inscription **la plus récente**.
La création du post est différée en fin de run (`pendingPostSyncs`) et **sautée** si un formulaire a été affiché (`formShown`) : le post arrive après le formulaire, ou à la première réponse.

## Un seul post par membre
`syncSignupPostUnsafe` réutilise le post d'un **autre envoi** de la même inscription (`entry.flowId === signup.flowId && entry.posts[userId]`) : renvoyer le bloc Inscription ne crée plus un post par envoi. Garde anti-doublon `postCreateCooldowns` (15 s par bot/flux/membre).

## Anti-boucle
`signupRunGuards` bloque un run d'inscription déjà en cours (`bot:flow:bloc:membre:post|answer`) et `executeFlow({ depth })` coupe au-delà de `MAX_FLOW_DEPTH = 6` appels imbriqués. `runFlow` garde déjà sa limite de 12 passages par bloc.

## Supprimer un post
`delete` avec `post: true` → `thread.delete()` (post entier). Sans `post`, un thread n'ayant pas `bulkDelete`, les N messages sont supprimés **un par un** (starter toujours exclu).

## Boutons et compacité de l'inscription
Un bouton n'exécute **que** `button.next` ou son flux `button.target` : le repli sur `block.next` (qui relançait toute la suite du message, posts compris) est supprimé.
`compact: true` sur le bloc Inscription → 5 menus sur le premier message et **pas** de rangée de boutons (limite Discord de 5 rangées) ; ✍️/📋/🔒 restent sur le post (`signupPostPayload`).

## Supprimer
`sentMessageRefs` (Map module `botId:flowId:blockId:userId`) garde le dernier message envoyé par bloc : « Supprimer → bloc X » fonctionne même dans un autre run (bouton, formulaire). Le message d'ouverture d'un post (`id === channelId` / `isThread()`) n'est **jamais** supprimé, ni par `targetBlock` ni par un `bulkDelete`.

## Salon d'envoi de l'inscription
`block.channel` = où le message d'inscription (les menus) est publié : un salon texte, ou `@post` (« 🧵 Post du membre »). Avec `@post`, `syncSignupPost` crée le post d'abord, puis les menus y sont publiés (`signup.channelId` = thread) et `runSignupPostCreatedFlow` lance `postNext`. Sans `@post`, le post est créé juste après l'envoi et les menus restent dans le salon.

## Sémantique finale du bloc Inscription
| Sortie | Destination |
|---|---|
| `continuer` (`next`) | salon d'envoi / salon du déclencheur — **jamais** le post |
| `quand le post est créé` (`postNext`) | le post du membre |
| `quand un membre répond` (`answerNext`) | le post du membre |
| `fin des résultats` (`closeNext`, clic 🔒) | le même post |

Le post est créé **à l'envoi de l'inscription** quand un membre est connu (bouton/formulaire) : `syncSignupPostAndRun` juste après l'envoi, puis `postChannel` est mis à jour dans `executeFlow`. Les runs d'inscription (`runSignupAnswerFlow`, `runSignupPostCreatedFlow`, clic 🔒) passent `postChannel: thread` : `channelOf()` y redirige toute cible vide ou non-forum (un forum visé reste respecté) ; le flux principal n'est **pas** redirigé. `@post` ne concerne que le bloc qui le demande. `syncSignupPostUnsafe` protège `thread.fetchStarterMessage` (absent sur un salon non-thread → TypeError qui annulait la création du post).
## Cible `@post` (post du membre)
`POST_CHANNEL = '@post'` : les blocs `message`/`embed`/... peuvent viser `@post` (option « 🧵 Post créé par l'inscription (ce membre) » en tête des sélecteurs de salon, sauf Salon d'envoi de l'inscription). `executeFlow` résout `@post` via `ensureMemberPost()` : post existant, sinon créé avec `syncSignupPost`. `runSignupAnswerFlow` tente aussi `ensureMemberPost()` avant de retomber sur le salon du déclencheur.
## Post forum de l'inscription (diagnostic)
L'inscription envoyée mémorise `forumChannel`, `forumTitle`, `postNext`, `answerNext` : le post fonctionne même si le bloc a changé de flux. `syncSignupPostUnsafe` préfère le bloc courant puis l'inscription, et écrit la raison de chaque échec dans `signup.lastPostError` ; `syncSignupPostAndRun` l'envoie en message éphémère à la personne qui répond. Journal : « Post forum : … ».

## Sortie « quand le post est créé » (inscription)
Champ `postNext` du bloc inscription (`sanitizeFlow`, `runFlow`, éditeur, résumé). `syncSignupPostAndRun` mémorise si `signup.posts[userId]` existait avant l'appel : si le post vient d'être créé, `runSignupPostCreatedFlow` démarre `postNext` avec `channel` = post du membre et `vars` = `signupVars`. Ne se rejoue jamais aux réponses suivantes.

## Sémantique d'exécution des flux
`runFlow` fait **une seule passe**, bloc par bloc. Les blocs interactifs **rendent la main** : `waitsForClick()` arrête la passe (`⏸️ en attente d'un clic`) pour `button`, `select`, `modal`, `await`, `giveaway`, et pour `message`/`embed`/`reply`/`edit`/`dm` dès qu'un bouton a une cible (`next`/`target`) — un bouton lien seul ne compte pas. Le clic relance `executeFlow` sur la cible du bouton (ou `block.next` si le bouton n'en a pas). Le bloc `signup` garde ses sorties explicites (`next` continuer, `closeNext` fin, `answerNext` réponse, `postNext` post créé).

## Architecture serveur
- `server/index.js` : routes Express, auth, orchestration (preview/apply/delete du constructeur de serveur).
- `server/server-builder.js` : générateur local heuristique `buildServerPlan` + `filterServerPlan` (validation finale) + `recomputePlanStats`.
- `server/ai-plan.js` : génération du plan par LLM (`generateServerPlan`), cache 20 min (preview == apply), disjoncteur fournisseur, repli local.
- `server/ai.js` : fournisseurs (OpenAI compatible via `OPENAI_API_KEY`/`OPENAI_BASE_URL`/`OPENAI_MODEL`, puis fournisseurs gratuits) et `chatComplete`.
- `server/flows.js` : `sanitizeFlow`, validation des blocs de flux.
- `server/discord-runtime.js` : application réelle sur Discord (permissions, overwrites).

## Constructeur de serveur
- `AI_BUILDER=auto|off` (auto par défaut) et `AI_BUILDER_TIMEOUT_MS`.
- Un seul appel LLM (structure + flux + commandes) : le fournisseur gratuit limite à 1 requête / 45 s.
- Le plan IA est normalisé, fusionné avec le plan local (automations/panneaux réalignés sur les salons IA), puis `filterServerPlan` valide le tout.
- `mergePlan` + `organiseChannels` dans `ai-plan.js` : ne jamais les supprimer, le plan IA échoue silencieusement sans eux.

## Conversation du constructeur (`server/builder-chat.js`)
- `POST /api/bots/:id/server-builder/chat` : `composeChatPrompt(prompt, historique + message)` place **la dernière consigne en tête** du prompt effectif, donc elle prime sur le prompt initial (counts, thème).
- `detectThemeChange(message)` (« thème anime », « ambiance chill ») force le thème via l'option `theme` de `buildServerPlan` ; sans ça, les mots-clés du prompt initial gagnent.
- `buildChatIntro(plan)` = carte « état actuel » ; le client la rafraîchit à chaque nouveau plan (premier message marqué `intro: true`).
- `buildChatReply({ message, plan, previous })` répond en phrases naturelles : `plural`/`countPhrase`/`listNames` gèrent les accords et les listes « a, b et c ». Les totaux ne s'affichent que s'ils sont demandés (`asksForTotals`).
- `stateFragment` ajoute `thème <label>` : sans ça, un message suivant (« combien de salons ? ») revenait au thème du prompt initial. Le thème réel est aussi transmis via `previous.themeKey` (`builderPlanSummary`) : le libellé seul ne suffit pas (« Opérations » n'est pas un mot-clé).
- `chatContribution` ne gonfle plus les compteurs quand la demande nomme déjà la cible : « ajoute des salons pour les matchs » n'ajoute pas 5 salons, « ajoute un rôle pour les coachs » fait grandir le plan d'un rôle (`previous.explicitRoles` renvoyé par le client, option `keepRoles`) au lieu d'en remplacer un.
- `keepRoles` (option de `buildServerPlan`) réinjecte les rôles explicitement demandés dans les messages précédents : sans ça, « plus de rôles » effaçait « Coach ».
- `keywordText` (option de `buildServerPlan`) = prompt d'origine pour les salons facultatifs (`trimCategoriesForRequest`) : les messages du chat ne doivent pas changer la structure du plan.
- Côté client (`views-bots.js`) : `builderDraft().chat`, handlers `builder-chat-*`, formulaire `data-form="builder-chat"` ; le fil est rendu **au-dessus** du détail du plan.

## Nombres demandés (règle)
- `detectRequestedCounts` lit rôles / salons / vocaux / catégories (caps 40 / 200 / 40 / 20) sur 1 à 3 chiffres (« 120 salons »).
- Exclusions : « sans vocaux », « sans commandes », « sans rôles », « sans permissions », « sans panneaux », « sans automatisations », « sans flux » → `filterServerPlan` coupe la section (rôles sans permissions, `access` vidé, etc.).
- `THEME_FILLER` (salons de complément par thème, placés dans la catégorie du thème) puis `EXTRA_CHANNEL_NAMES` : au-delà de deux tours de liste, `topUpChannels` s'arrête (pas de `memes-4`) et la qualité explique l'écart.
- `THEME_PAD_ROLES` : rôles utiles quand on demande « plus de rôles » (Arbitre, Caster, Tuteur…), avec un emoji distinct par rôle.
- `shapeChannels` = `topUpChannels` → `trimToRequest` → `topUpChannels` : le total ne dépasse jamais la demande et les vocaux **comptent dans le total** (un vocal ajouté libère un salon texte, `freeTextSlot`).
- `trimRoles` supprime les rôles en trop en gardant admin/mod/support/bot/membre/fondateur.
- `pickTheme` et `findThemeByText` comparent des mots entiers (`keywordIndex`) : « ia » ne matche pas « ambiance ». À score égal, le thème nommé le plus tôt gagne.
- `chooseAutoStyles` ne tire plus de formats décoratifs : quatre variantes lisibles (`STYLE_VARIANTS` : classique, point médian, barre, sobre) avec « classique » volontairement rare (1 chance sur 6). Rôles/catégories = `emoji-name` ou `name`, salons = `slug` (minuscules + tirets) ou `prefix`. Toute nouvelle décoration doit rester lisible et le séparateur d'un salon doit passer `safeChannelStyled` (pas d'espace).
- Un nom de salon détecté dans le prompt fait 3 mots maximum et ne contient jamais « salon »/« rôle » (`explicitChannelNames`). Les salons de remplissage ont un vrai `topic` (`EXTRA_CHANNEL_TOPICS`), les vocaux des noms clairs (`VOICE_CHANNEL_NAMES`).

## Catalogue de jeux et cohérence
- `GAME_PRESETS` (server-builder.js) : 14 jeux avec `roles`, `features`, `categories` (catégories + salons propres au jeu).
- Un jeu reconnu remplace la catégorie gaming générique et gagne les doublons de salons.
- `ROLE_NEEDS` + `NEED_TESTS` : un rôle qui exige un environnement absent du jeu est écarté (Pilote sans aviation, Plongeur sans mer, Démineur sans explosif, Maître-chien sans chien), sauf si la demande cite « tous les rôles » ou le domaine.
- `WANTS_ALL_ROLES` désactive ce filtre.

## Salons
- Un seul salon par besoin : support/bugs/idées et logs/signalements/notes-staff sont les jeux requis (`CATEGORY_REQUIRED_CHANNELS`).
- Pas de doublon sémantique : signaler/signalements, support/tickets, entraînement/exercices, rapports/débriefing.
- `QUALITY_WORDS` évite de créer un salon à partir d'un adjectif (« des salons utiles » → pas de `#utiles`).

## Comptes et appareils
- Espaces strictement par utilisateur : toute route bot passe par `getWorkspace(req.user.id)` (aucun partage inter-comptes).
- Compte démo = identité liée à un cookie `kyll_demo` (30 j) → un nouvel appareil crée un **nouveau** compte démo. D'où `demoCode` exposé dans `/api/me` + `/api/workspace` et repris par `POST /api/auth/demo { code }`.
- `bootstrap()` (views-settings.js) affiche un overlay de chargement, réessaie `/api/me` (0/2,5/5/9 s) en mode `api(..., { quiet: true })` pour ne pas déclencher l'écran « serveur déconnecté » pendant un cold start Render.

## Bloc « Menu déroulant » (select)
- Options stockées en champs parallèles alignés sur `options` (une par ligne, max 25) : `optionTargets`, `optionDisabled`, `optionDescriptions`, `optionEmojis`.
- `activeSelectOptions(block)` (server/flows.js) filtre les options désactivées et garde l'alignement cible/emoji/description ; utilisé à l'exécution et dans le repli de `kfsel:` (discord-runtime).
- Aucune option active → bloc ignoré, le flux continue sur `next`.
- Éditeur : lignes éditables (emoji, libellé, description, interrupteur, sortie, supprimer) + « Ajouter une option ».
- Variables après interaction : `{{select}}`, `{{selection}}`, et le namespace `pers.*` (`{{pers.declancher}}` = mention de la personne qui a cliqué, `pers.name`, `pers.pseudo`, `pers.id`, `pers.roles`) — alias de `user.*` via `PERSON_VAR_FIELDS` dans `resolvePath`.

## Bloc « Pages » (pages)
- Pages stockées en tableau `pages[]` : `{ id, title (120), description (1800), image }`, 20 max (`MAX_PAGES` dans server/flows.js).
- Sortie `kind: 'pages'` : le flux **continue** après l'envoi (contrairement à `select` qui attend le choix).
- Rendu Discord : `pagesPayload(flowId, blockId, config, pages, index)` (discord-runtime.js) construit l'embed + une ligne de boutons `kfpage:<flow>:<bloc>:<index>` + un menu `kfpagesel:` si `useSelect`.
- État de navigation dans `pendingPages` (clé `flowId:blockId`, partagée entre membres, TTL = `timeout`), lu avec `peekPending` ; `interaction.update()` remplace embed + composants ; un `setTimeout` retire les boutons à l'expiration.
- Variables interpolées une seule fois à l'envoi : les pages stockées dans `pendingPages` gardent le texte résolu.

## Bloc « Hiérarchie » (hierarchy)
- `roles[]` = noms de rôles (liste plate dédoublonnée, ordre des pages), 200 max (`MAX_HIERARCHY_ROLES`), normalisés (sans `@`, sans doublon dans une page, vides retirés) dans `normalizeBlock` ; `pages[]` = 50 max (`MAX_HIERARCHY_PAGES`).
- Autres champs : `channel`, `title` (100), `color`, `footer`, `showCount`, `allowRemove`, `refreshMinutes` (5–1440, défaut 30).
- Sortie `kind: 'hierarchy'` : le flux **continue** après l'envoi, comme `pages`.
- `buildHierarchyPages(entries, { maxChars })` (server/flows.js, exporté, pur) : trie les membres par nom, découpe en pages ≤ 3800 caractères — **aucune limite de membres**, un rôle très rempli continue sur `Rôle (2/3)`.
- Rendu Discord : `hierarchyPayload(board, pages, index)` (discord-runtime.js) → embed (titre = rôle, description = mentions) + boutons `kfhier:<board>:<index>` / `kfhierupd:<board>` + menu `kfhierdel:<board>:<index>` si `allowRemove`.
- Les tableaux sont persistés dans `bot.hierarchyBoards[]` (`{ id, guildId, channelId, messageId, flowId, blockId, roles, …, lastRefreshAt }`, 20 max par bot) : un nouvel envoi du même bloc dans le même salon remplace l'ancien.
- `startHierarchyRefresher()` (index.js) : toutes les 60 s, `runHierarchyRefresh()` réédite les tableaux dont `lastRefreshAt` dépasse `refreshMinutes` (variable d'env `HIERARCHY_REFRESH=0` pour couper).
- Retrait d'un membre : menu → confirmation éphémère `kfhierok:` / `kfhierko:`, état dans `pendingHierarchy` (clé `boardId:userId`, TTL 120 s). Exige `Gérer les rôles` côté membre **et** un rôle de bot au-dessus du rôle visé.

## Bloc « Sondage » (poll)
- Champs : `channel`, `question` (200), `options` (une par ligne, 10 max, 80 car. par option), `duration` (1–168 h), `multiple`.
- Rendu Discord : message texte + **boutons** `kfpoll:<flow>:<bloc>:<index>` (5 par rangée), pourcentages recalculés à chaque clic — pas de sondage natif ni de réactions.
- État persisté dans `bot.polls[messageId]` (`{ flowId, blockId, question, options, multiple, votes: { userId: [index] }, createdAt, endsAt }`) ; `publicBot` retire `polls` de la charge client.
- Logique pure dans `server/polls.js` : `pollPayload` (contenu + boutons), `castPollVote` (bascule le vote, choix unique ou multiple), `pollTallies` (comptes + votants), `pollExpired`, `prunePolls` (30 jours / 200 sondages max).
- Fin de sondage : à l'expiration (`endsAt`), le premier clic suivant réédite le message sans boutons (« Sondage terminé ») ; aucune tâche planifiée.
- `interaction.update()` rafraîchit le message pour tout le monde, puis un `followUp` éphémère confirme « Vote enregistré / Vote retiré ».

## Bloc « Nombre aléatoire » (randomNumber)
- Six modes via `mode` : `number`, `decimal`, `letter`, `list`, `dice`, `coin`.
- Champs communs : `variable` (résultat), `count` (1–20 tirages), `historyVariable` (cumul des tirages), `announce` + `announceText` + `channel` (message de résultat).
- Spécifiques : `min`/`max`/`decimals` ; `charset` (`letters`, `digits`, `alnum`, `hex`, `symbols`, `custom`) + `customChars` + `letters` + `letterCase` ; `items` (une entrée par ligne, 100 max) + `unique` (sans doublon, l'historique est exclu) ; `dice` + `faces` ; `coinA`/`coinB`.
- Tirage pur dans `drawRandomValues(block, { history })` (server/flows.js), testable sans Discord.
- Message d'annonce : `{value}`, `{values}`, `{count}`, `{variable}`, `{history}` remplacés avant l'interpolation `{{…}}`.
- `historyVariable` garde les 50 derniers tirages séparés par ` · ` (900 caractères max) et sert d'exclusion quand `unique` est actif.

## Bloc « Événement » (event)
- Variantes `variant` : `tirage`, `annonce`, `rendez-vous`.
- `tirage` réutilise la sortie `kind: 'giveaway'` (message + réaction + tirage planifié) avec `title` comme lot, `duration`, `winners`, `emoji`.
- `annonce` et `rendez-vous` produisent `kind: 'event'` : embed (`title`, `description`, `image`, `color`, `footer`) + champ « Quand » (`<t:…:F> · <t:…:R>`) si `date` est fournie.
- `date` accepte `AAAA-MM-JJ` ou `AAAA-MM-JJ HH:mm` (heure du serveur) ; `pingRole` mentionne le rôle configuré dans le message d'accompagnement.
- Runtime : `case 'event'` dans `server/discord-runtime.js`, à côté de `giveaway`.

## Bloc « Base de données » (database) et clés par membre
- `action` : `set` (stocker), `get` (lire dans `variable`) ou `delete` (effacer), `key`, `value` (interpolée avec les `{{…}}` avant écriture).
- La clé accepte des variables : `normalizeDatabaseKey` (server/flows.js) garde les `{{…}}` et nettoie le reste (`score-{{user.id}}` reste intact).
- `runFlow` interpole la clé à l'exécution : `score-{{user.id}}` → `score-1234…`, donc **une case par membre**. Sans variable, la clé est fixe et partagée par tout le bot.
- Persistance : `bot.flowDatabase` (écrit par `setFlowDatabaseValue` dans discord-runtime.js, sauvegardé par `persist()`), relu au démarrage de chaque flux via `vars['db:<clé>']`.
- `delete` : `deleteFlowDatabaseKeys` efface la clé exacte ; si la clé contient `*`, elle sert de joker (`score-*` efface toutes les cases commençant par `score-`) → reset par membre ou global.
- Limites : 1000 clés par bot (éviction de la plus ancienne), 1000 caractères par valeur, clé tronquée à 80.
- `publicBot` retire `flowDatabase` de la charge client (données par membre, pas besoin dans le navigateur).
- Astuce historique durable : `get` `hist-{{user.id}}` → variable `historique`, bloc Nombre aléatoire avec `historyVariable: historique` + `unique`, puis `set` `hist-{{user.id}}` = `{{historique}}`.

## Bloc « Page de validation » (checklist)
- Deux panneaux partagent une **liste** nommée (`list`, défaut `principale`, clé `guildId:slug`) :
  - `panel: 'register'` → ajoute automatiquement le membre qui déclenche le bloc (`addChecklistEntry`) et poste le lien de **sa** page d'inscription (`/c/<tokenPerso>`, avec bouton « Me désinscrire »).
  - `panel: 'check'` → poste le lien de la page de **cochage** (`/c/<checkToken>`) qui liste les inscrits avec un bouton par personne. Les boutons sont libres (`buttons` : `label`, `emoji`, `style`, `text`, `linkUrl`, `next`) : **1 bouton = 1 sortie**. Un clic enregistre l'état, envoie le MP du bouton puis reprend le flux à `button.next` (`runChecklistBranch` → `executeFlow({ startBlock })`). Le bloc arrête le flux (`next = null`) : la suite passe par les sorties des boutons.
  - Ancien format `acceptText`/`denyText`/`acceptLinkUrl`/`denyLinkUrl` migré automatiquement en 2 boutons (✅ Valider / ❌ Refuser).
  - `group` (1–99, défaut 1) = **numéro de série** : la liste est découpée par série (`tournoi`, `tournoi serie 2`, …). Le bloc d'inscription de série 1 inscrit les gens dans la série 1, celui de série 2 dans la série 2 ; la page de cochage d'une série n'affiche que ses inscrits (tokens différents).
  - Un clic met `entry.checked = true` : la personne **quitte la liste des résultats** (`pendingEntries`), le flux est enregistré et la page se met à jour sans rechargement. Une réinscription remet `checked = false`.
  - Tout ce que déclenche un bouton part **en message privé** : `resolveChecklistTarget` ouvre `member.createDM()` (aucun repli sur le salon ; MP fermés → `MP impossible`) et `runChecklistBranch` exécute la suite avec `dmOnly: true`, donc même un bloc « message » qui vise un salon écrit dans le MP.
  - Lignes et cartes restent **neutres (gris)** : plus de vert/rouge sur les pages publiques.
  - Chaque entrée garde le pseudo Discord (`username`) affiché en `@pseudo` ; la page de cochage a une **barre de recherche** (filtre client sur `data-search`).
  - Message Discord : embed stylé (emoji dans le titre, accroche, champs Liste / À traiter-Inscrits / Lien privé, auteur = bot, vignette = serveur, horodatage, couleur violette pour l'inscription et turquoise pour le cochage).
- Champs : `channel`, `panel`, `list`, `title`, `intro`, `message` (texte Discord), `buttonLabel`, `buttons` (panneau cocher, 6 max), `group` (numéro de série).
- Le bloc expose `{{url}}` (lien de la page), `{{lien}}` et `{{inscrits}}` dans `result.variables` → réutilisables dans les blocs suivants.
- Éditeur : seuls les champs du panneau choisi s'affichent (`panel` est dans la liste de `refreshBlockEditor`).
- Stockage : `bot.checklistLists[clé] = { entries[], panels: { register, check }, checkToken }` (TTL 30 j, max 60 listes/bot, 200 entrées/liste). L'ancien `bot.checklists` est supprimé au passage.
- Routes (`server/index.js`) : `GET /c/:token` (page selon le type de jeton), `POST /c/:token/join` (`{ action: 'in'|'out' }`), `POST /c/:token/mark` (`{ row, action: 'ok'|'no' }`), 40 req/min/IP.
- Page : `server/checklists.js` (`renderRegisterPage`, `renderCheckPage`) + `public/js/checklist.js` (CSP `script-src 'self'` : pas de script inline).
- MP : jetons `{{name}}`, `{{member}}`, `{{title}}` (remplacés à l'envoi, pas par `interpolate`) ; `sendBotDirectMessage` renvoie `{ ok, reason }` (bot hors ligne → état gardé, pas de MP). Chaque bouton peut ajouter un bouton-lien dans le MP (`linkLabel` + `linkUrl`).
- `publicBot()` exclut `checklistLists` : les jetons ne doivent jamais partir vers le client.

## Bloc « Service : retirer une personne » (serviceRemove)
- Champs : `target` (ID, mention, pseudo ou variable ; défaut `{{user.mention}}`), `mode` (`stop` = arrêter le chrono en gardant le temps, `clear` = supprimer la personne du service), `channel`, `text`, `emptyText`, `notFoundText`, `ephemeral`, `dm`, `silent`.
- Runtime : `resolveMember(guild, target)` puis repli sur `state.members` (ID ou nom) pour les membres partis ; `stop` ajoute le temps écoulé à `serviceMs`, `clear` supprime l'entrée ; puis `persist()` + `refreshServicePanels`.
- Messages : jetons du service (`{{member}}`, `{{duration}}`, `{{service}}`, `{{penalty}}`, `{{total}}`, `{{chrono}}`, `{{cible}}` pour l'introuvable).
- `resolvePath` accepte aussi `{{mention}}` / `{{member}}` comme raccourcis de `{{user.mention}}`.

## Bloc « Classement » (leaderboard)
- Champs : `variant` (`number` = plus grand d'abord, `text` = A → Z), `key` (préfixe des cases, ex. `score-`), `limit` (1–25 personnes), `title`, `color`, `channel`, `emptyText`.
- Lecture : toutes les clés `db:<préfixe>…` de `vars` (donc `bot.flowDatabase`), suffixe = identifiant de membre, valeur = score.
- Tri numérique (`Number(value.replace(',', '.'))`, non numériques en dernier) ou alphabétique (`localeCompare('fr')`) ; `total` = nombre de participants avant la coupe.
- Sortie `kind: 'leaderboard'` (entries `{ rank, id, value }`) ; le runtime résout les noms via `guild.members.cache` puis `members.fetch`, avec repli « Membre inconnu (…1234) ».
- Rendu : embed avec médailles 🥇🥈🥉 pour le top 3, `**n.**` ensuite, pied de page « N participant(s) ».

## Sélecteurs de salons (vrais salons vs studio)
- `discordChannelBuckets(discord)` (public/js/core.js) sépare les salons **réels** (ID neige Discord) des salons seulement connus du studio (modèle ou construction automatique, ID `ch-*`).
- Les listes utilisent `.live` en priorité, rangent `.stored` dans le groupe « ⚠️ Enregistrés, pas sur le serveur » et isolent une valeur enregistrée introuvable dans « ⚠️ Plus sur le serveur » (`flowSelectGroups`).
- Ne jamais concaténer `bot.discord.channels` brut dans un `<select>` : passer par `discordChannelBuckets` ou `flowChannelSelect`.

## 24/7 des bots
- `startBotWatchdog()` (discord-runtime.js) : toutes les 60 s, relance les bots `tokenEnc` + `status !== 'offline'` qui ne sont pas `client.isReady()`, backoff 20 s → 10 min.
- `startKeepAlive()` (index.js) : ping `KEEPALIVE_URL` ou `RENDER_EXTERNAL_URL` toutes les 10 min (empêche la veille Render).
- `/healthz` renvoie `bots: {total, online, starting, error}`.
- Un bot arrêté par l'utilisateur (`status: offline`) ne doit jamais être relancé par le watchdog.

## Déploiement
- GitHub `kyll-yt/KyllBot-Studio-1.1.0` branche `main` → Render (auto-deploy), live : `https://kyllbot-studio-1-1-0.onrender.com`.
- Vérifier après push : `curl https://kyllbot-studio-1-1-0.onrender.com/healthz` puis un `POST /api/bots/:id/server-builder/preview`.

## Conventions
- Réponses API en français, JSON `{ ok: true }` ou `{ error }`.
- Ne pas toucher à `data/` (tokens Discord chiffrés, éphémère sur Render).
- Ne pas commiter `server.log` ni les scripts de test temporaires (`/tmp/*.mjs`).
- Zones de saisie de l'éditeur de blocs : les `textarea` de `.block-editor .be-fields` font au moins 132 px de haut (160 px sous 760 px de large), police 14 px (16 px sur mobile), `.fld.shrink` 148 px — ne pas rapetisser ces champs, l'utilisateur écrit beaucoup de texte.

## Bloc « Formulaire » : champ « Choisir un groupe » (`audience`)
- Troisième type de sélection à côté de `user` (une personne) et `role` (un rôle imposé) : `audience` propose **« 🌍 Tout le monde »** puis **tous les rôles du serveur**, triés du plus haut au plus bas (25 choix max, rôles gérés et `@everyone` exclus).
- Éditeur : `renderModalField` affiche une carte `.audience-toggle` (switch `includeEveryone`, vrai par défaut) ; la normalisation client et serveur (`normalizeModalFields`) doit conserver `includeEveryone`.
- Runtime : `buildModal(flow, block, page, guild)` a besoin de la guilde pour lister les rôles (repli sur « Tout le monde » sans guilde) ; valeurs `everyone` / `role:<id>`.
- Jetons produits : `{{form.<clé>}}` et `{{form.<clé>_mention}}` = `@everyone` ou `<@&id>` (à mettre dans un bloc message pour prévenir le groupe), plus `_id` et `_name`.

## Bloc « Message privé » : destinataire (personne, tout le monde, rôle)
- `target` accepte : vide = déclencheur ; `everyone`/`@everyone`/`all`/`tous`/`tout le monde`/`tlm` = tous les humains du serveur ; `role:<id|nom>` ou `<@&id>` = les membres du rôle ; sinon un membre (nom, ID, mention).
- `dmMode` (`trigger|everyone|role|member`) ne sert qu'à l'éditeur : les chips `.dm-target-chip` écrivent `dmMode` + `target` (le runtime n'utilise que `target`, donc les anciens blocs restent valides).
- Envoi : `resolveDmRecipients` renvoie la liste (bots exclus, plafond `DM_BLAST_LIMIT` = 400), puis boucle séquentielle avec pause de 700 ms toutes les 5 personnes pour respecter les limites de Discord ; un log résume `envoyé à n/N`.
- Le sélecteur de rôle liste **tous** les rôles synchronisés (`flowDiscord().roles`), pas seulement quelques-uns.

## Formulaire : plus de 5 champs (limite Discord)
- Un modal Discord accepte **5 composants maximum** : `modalPage` découpe les champs par pages de 5 (`MODAL_PAGE_SIZE`) et le titre affiche `(1/2)`.
- À la validation d'une page, `showModal` ouvre **directement la page suivante** (les valeurs sont conservées dans `pendingModals`) ; le bouton « Continuer » ne sert que de repli si `showModal` échoue.
- Ne jamais augmenter `MODAL_PAGE_SIZE` : Discord rejette le modal au-delà de 5 champs.

## IA de construction = ChatGPT (clé du studio)
- `server/ai.js` : `setAIConfig({ key, model, provider })` + `aiConfigStatus()`; `chatComplete({ ..., provider, apiKey })` — `provider: 'openai'` n'utilise **que** `api.openai.com` (aucun repli vers les proxys gratuits), `'local'` renvoie `null`, `'auto'`/`'free'` gardent le repli.
- `server/ai-plan.js` : `generateServerPlan(prompt, { ai: { key, model, provider } })`; en mode `openai`, `preferAI` accepte le plan dès 1 rôle / 1 catégorie / 1 commande / 1 flux (sinon seuils 4/3/5/3) et `mergePlan` remplace les sections par celles de ChatGPT. `ensureRequestedItems` n'ajoute que les rôles essentiels manquants (support/staff).
- `server/index.js` : `ws.settings.ai = { provider, model, keyEnc, keyHint }` (clé chiffrée via `encryptSecret`), `workspaceAIConfig()` pour le builder, `publicAISettings()` dans `/api/workspace` (jamais `keyEnc`), `aiCacheTag()` dans la clé de cache du plan.
- `public/js/views-settings.js` : panneau « Intelligence artificielle » (formulaire `data-form="ai"` + action `clear-ai-key`).

### Modèles GPT-6 (meilleur ChatGPT)
- `server/ai.js` : `DEFAULT_OPENAI_MODEL = 'gpt-6.2-astra'` (le plus puissant). Chaîne de repli `OPENAI_MODEL_FALLBACKS = ['gpt-6.2-sol','gpt-6.1-terra','gpt-4o-mini']`, utilisée seulement si l'API répond 404 ou 400 « model ».
- Les modèles `gpt-6*`, `gpt-5*`, `o1…o4` sont des modèles de raisonnement : `openAIBody()` envoie `max_completion_tokens` (plafond 32 000) et **jamais** `temperature`/`top_p` (l'API les refuse). `OPENAI_REASONING_EFFORT` (low/medium/high/xhigh/max) est optionnel.
- `server/ai-plan.js` : budget de sortie du plan `min(24000, 6000 + roleBudget*140)`, `DEFAULT_TIMEOUT` 32 s ; le prompt exige couleur/hoist/mentionable/permissions par rôle, fondateur en premier, ≥2 salons utiles par catégorie.

### Aucune limite de salons
- `server/server-builder.js` : `MAX_CATEGORIES = 50`, `MAX_CHANNELS = 200` ; `SCALE_LIMITS` n'a plus de plafond par catégorie (`channelsPerCategory: 99`) et les totaux passent à mini 40 / standard 120 / full 200.
- `server/ai-plan.js` : `MAX_PLAN_CHANNELS = 200`, aucune coupe de rôles (hors `MAX_PLAN_ROLES = 40`) ni de catégories (50) ; le prompt demande « au moins 3 salons par catégorie, pas de maximum ».
- `channelGroupExact()` : la déduplication garde « support »/« tickets » comme doublons, mais plus « staff-general »/« staff-logs ».

### Bloc « Calcul » : cibler une personne
- `server/flows.js` : le bloc `counter` accepte `target` (mention, ID ou pseudo, interpolable : `{{user.mention}}`). Renseigné → compteur persistant par membre dans `bot.flowDatabase` sous la clé `<variable>:<memberId>` (écrit via un output `{kind:'var', databaseKey, databaseAction:'set'}`), et `{{<variable>_membre}}` / `{{<variable>_id}}` exposent la personne. Vide → variable de flux (comportement d'origine).
- `runFlow()` accepte `input.resolveMember(ref)` (fourni par `executeFlow` dans `discord-runtime.js`) ; sans serveur (aperçu studio) la cible `{{user.mention}}` reste locale et n'est pas persistée. Cible introuvable → `entry.status = 'error'`.
- `public/js/views-flows.js` : champ « Personne ciblée (optionnel) » + ligne « Personne » dans le résumé du bloc.

### Salons créés : visibles tout de suite dans les sélecteurs
- `public/js/views-flows.js` : `flowDiscord()` expose `declaredChannels` (blocs « Salon » du flux ouvert) et `channels` = vrais salons Discord + salons créés par le flux + salons du studio. `flowChannelSelect()` affiche trois groupes : « Sur Discord », « Créés par ce flux », « Plan du studio (pas encore sur Discord) ». Le déclencheur et l'assistant simple utilisent aussi `channels`.
- `server/discord-runtime.js` : `rememberCreatedChannel()` ajoute un salon créé par un flux dans `bot.discord.channels` (puis `persist()`), donc il apparaît sans attendre une synchronisation.
- `flow-sync` envoie le `serverId` du flux ouvert à `/api/bots/:id/discord/sync`.

### Deux salons de même nom dans deux catégories
- Les listes dédoublonnent sur `nom + catégorie` (jamais le nom seul) : `discordChannelBuckets()` dans `core.js`, `flowDiscord()` dans `views-flows.js`.
- Quand un nom existe dans plusieurs catégories, la valeur du sélecteur devient `#Catégorie/salon` (sinon `#salon`), via `flowChannelEntry(channel, qualified)` et `flowChannelSuggestions()`.
- `server/discord-runtime.js` : `resolveChannel()` comprend `#Catégorie/salon` (filtre sur le salon parent) ; `channelRefName()` nettoie la référence pour les envois REST (`sendTestMessage`, `resolveTargetChannel`).

### Bloc « Calcul » (counter) : addition cumulée
- Le bloc repart toujours du total enregistré (`vars['db:<var>:<membre>']`) : 1 puis +1 → 2, puis 3…
- Opérations : `add`, `sub`, `mul`, `set`, et `read` (lire le total sans rien modifier, aucune écriture en base).
- Variables exposées : `{{<var>}}` = nouveau total, `{{<var>_membre}}` = nom, `{{<var>_id}}` = identifiant. Sans `target`, le total reste dans le flux (non persistant).
- `parseNumber()` accepte « -2 », « −2 » (moins unicode), les espaces et la virgule décimale ; une valeur non numérique met le bloc en erreur au lieu de valoir 0.
- `{{<var>_avant}}` = total avant l'opération (utile pour vérifier un calcul).

### Salons Discord : synchro automatique
- `flowAutoSync()` (views-flows.js) lance `POST /api/bots/:id/discord/sync` à l'ouverture de l'éditeur si `discord.syncedAt` a plus de 60 s ; `flowSyncNow()` fait la synchro + `refresh()`. Garde-fou `flowSyncGuard` (60 s, un seul appel à la fois) pour éviter les boucles de rendu.
- Le sélecteur de salon affiche « Salons mis à jour il y a X » + un bouton Synchroniser.

### Rôle choisi par variable (formulaire, menu, bouton)
- Les blocs `role`, `moderation` (roleAdd/roleRemove) et `captcha` interpolent leur champ `role` : `{{form.<champ>}}` (mention `<@&id>`), `{{form.<champ>_id}}`, `{{form.<champ>_name}}`, `{{select}}`.
- `resolveRoleList()` côté runtime accepte plusieurs rôles séparés par une virgule.
- L'éditeur utilise `flowRoleInput()` (champ libre + datalist) au lieu d'un `<select>` fermé ; une variable vide met le bloc en erreur explicite.

### Deux formulaires aux mêmes questions = deux variables
- Chaque champ écrit 3 clés : `<champ>`, `form.<champ>` (raccourci historique) et `form.<slug_du_titre>.<champ>` (`modalVariableKeys()` dans discord-runtime.js). Les variantes `_id`, `_name`, `_mention` suivent la même règle.
- `formVarSlug()` (serveur + client) = titre du formulaire en minuscules, sans accents ; vide → `formulaire`.
- `runFlow` accepte des clés de variable jusqu'à 80 caractères (les noms `form.<slug>.<champ>_id` dépassent 40).
- L'éditeur affiche « Variable : {{...}} » sous chaque champ du formulaire et liste une série par formulaire dans le panneau des variables.

### Portabilité d'hébergement (pas de dépendance Render)
- `publicBase(req)` (server/index.js) = `PUBLIC_URL` → `RENDER_EXTERNAL_URL` → proto/host de la requête.
- `/robots.txt`, `/sitemap.xml` et les balises `canonical` des pages publiques sont générés à la volée : changer de domaine = changer `PUBLIC_URL`, rien à éditer dans `public/`.
- `Dockerfile` + `.dockerignore` + `DEPLOIEMENT.md` : image unique (Node 20, tini, healthcheck `/healthz`), volume `/app/data`.
- Les données restent dans `data/db.json` ou dans Supabase (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`).

### Champ « Choisir un salon » dans les formulaires
- Nouveau type de champ `channel` : menu de salons natif Discord (`ChannelSelectMenuBuilder`) dans la modale.
- Types proposés configurables (texte, annonces, forum, vocal, catégorie, conférence) stockés dans `field.options` ; défaut = texte + annonces + forum.
- Valeur enregistrée : `<#id>` + variables `<champ>_id`, `_name`, `_mention` (comme rôle et membre).
- Fichiers : `server/flows.js` (types autorisés), `server/discord-runtime.js` (menu + lecture de la réponse), `public/js/views-flows.js` (chips `flow-form-channel-type`), `public/css/app.css`.

### Bloc « Déplacer en vocal » : salon variable + membre ciblé
- `channel` et `member` sont des champs libres : nom, `#nom`, ID, `<#id>`/`<@id>` ou variable `{{...}}`.
- Les deux valeurs sont interpolées à l'exécution (`server/flows.js`, case `move`).
- `resolveChannel()` accepte désormais les mentions `<#id>` ; `resolveMember()` acceptait déjà les IDs et mentions.
- Membre vide = membre qui a déclenché. Le salon doit être vocal ou conférence, sinon le déplacement est ignoré.

### Accès créateur + sondages dans Avis & idées
- « Accès propriétaire » est renommé « Accès créateur » dans toute l’interface (login, Équipe, plan, erreurs API). Les identifiants internes (`isAppOwner`, `OWNER_LIMITS`, `server/owner.js`) ne changent pas.
- Avis & idées accepte un 3e type de contribution `poll`, **réservé au créateur** (contrôle serveur + bouton radio affiché seulement si `state.ws.owner`).
- Un sondage = 2 à 10 options ; chaque membre vote pour une seule option, un second clic annule, changer d’option déplace le vote (`POST /api/feedback/:id/poll-vote`).
- Résumé API : `summary.polls` ; carte : `.feedback-poll` / `.poll-option` / `.poll-fill`.
- **Anti-spam** : un seul message toutes les 15 minutes et par personne (`server/feedback.js` → `FEEDBACK_COOLDOWN_MS`, `feedbackCooldown(items, userId)`) ; `POST /api/feedback` répond `429` avec le temps restant, `GET /api/feedback` expose `summary.cooldown = { minutes, nextAt, remainingMs }` et le formulaire désactive « Publier » en affichant « Attends N min ».
- **Anti-n'importe-quoi** : `nonsenseWord({ title, message, options })` (`server/feedback.js` + `server/text-quality.js`) refuse un mot tapé au hasard (« hevdudbpzbsndk », « azertyuiop », « sdfgsdfg ») : pas de voyelle, < 25 % de voyelles sur 8 lettres, 6 consonnes d'affilée, 3 fois la même lettre, ou suite de touches voisines du clavier. Erreur `400` qui cite le mot fautif. Le test du message d'erreur doit rester compréhensible pour un enfant de 13 ans.

### Connexions multiples (Google · Discord · GitHub)
- Google : `server/auth.js` + `GOOGLE_CLIENT_ID/SECRET` (déjà existant).
- Discord et GitHub : `server/social-login.js` + routes `/api/auth/discord[/callback]` et `/api/auth/github[/callback]`.
- Variables : `DISCORD_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET`, `*_REDIRECT_URI` optionnels.
- Le cookie d’état est `kyll_oauth_<provider>` (HttpOnly, SameSite=Lax, 10 min) et comparé strictement.
- `/api/auth/config` expose `discord` et `github` ; `public/js/auth.js` affiche les boutons uniquement si le fournisseur est configuré (`[hidden]` sur `.btn-google` / `.btn-social`).
- Un email déjà connu relie automatiquement le compte (pas de doublon) ; `findOrCreateUser` stocke `discordId` / `githubId`.
- Erreurs renvoyées au login : `unconfigured`, `cancelled`, `error`, `noemail` (email non vérifié / non partagé).

### Code de sécurité oublié (réinitialisation par email)
- Écran `#stepForgot` (login) : lien « Code oublié ? Recevoir un code par email » depuis l'étape sécurité (mode `verify` uniquement).
- API : `POST /api/auth/reset-code/request` `{ email }` → envoie un code à 6 chiffres (10 min) ; réponse neutre (`transport: 'unknown'`) si le compte n'existe pas (anti-énumération).
- API : `POST /api/auth/reset-code` `{ email, emailCode, code, confirm }` → vérifie le code, enregistre le nouveau code de sécurité, régénère le code de secours, ouvre la session.
- Stockage dédié `db.resetCodes` (hash + expiration + tentatives + usage unique) ; limites 4 demandes / 15 min par email, 20 / h par IP, 5 essais par code.
- Nécessite `RESEND_API_KEY` ou SMTP pour un envoi réel ; `resetCode` dans `/api/auth/config` indique si le parcours peut aboutir.

### Bloc « Inscription » (flux Discord)
- Message : contenu = ping + **titre** + description + `-# ⏱️ Ouvert <t:…:R> · N réponse(s)` (durée auto-actualisée par Discord), embed « une case par personne », **un menu déroulant par option** (`kfans:<flowId>:<blockId>:<optionIndex>`, choix = variantes), puis une rangée de boutons `📋 Info` / `✍️ Écrire` / `🔒 Fin des résultats`.
- `server/signups.js` : `parseSignupOptions(text, max)` (lignes nettes, doublons retirés), `signupPayload(signup, page)` (10 options max ; **4 menus par message** car Discord limite à 5 rangées : `signupPages()` calcule le nombre de messages, la page 0 garde ping/résultats/boutons, les pages suivantes n'ont que des menus), `findSignup({messageId, flowId, blockId})` (retrouve l'inscription depuis n'importe quel message), `setSignupAnswer` (réponse immédiate, `signup.answers[userId].picks[optionIndex] = variantIndex`), `setSignupNote` (texte libre via modal), `closeSignup` (`closed`/`closedAt` : plus de menus, statut « Résultats terminés »), `signupInfoPayload` (lecture seule : options, variantes, durée, réponses du membre), `pruneSignups` (30 jours, 200 messages).
- Champs du bloc (`sanitizeFlow`) : `channel`, `title`, `description`, `ping`, `options`, `variants`, `info` (texte affiché par le bouton 📋) (défaut `✅ Oui\n❌ Non\n❔ Peut-être`), `next` (sortie « continuer ») et `closeNext` (sortie « fin des résultats »). Variables `{{…}}` interpolées au lancement (`runFlow`, `case 'signup'`).
- Envoi : `server/discord-runtime.js`, `case 'signup'` ; le ping est résolu par `resolveSignupPing` (IDs, `@everyone`, noms de rôles puis de membres) avec `allowedMentions` explicites.
- Variantes par défaut (9) : `✅ Oui`, `❌ Non`, `❔ Peut-être`, `🙋 Je participe`, `👀 Je regarde`, `⏰ En retard`, `🚫 Absent`, `🔁 Je confirme plus tard`, `✍️ Autre (texte libre)`.
- **3 sorties** : `next` (après envoi), `closeNext` (fin des résultats) et `answerNext` (« quand un membre répond », ex-`noteNext` conservé en alias) — `answerNext` démarre les blocs suivants **à chaque réponse** (menu ou texte libre) avec `signupVars(signup, userId, userName, { option, variant })` : `{{variante}}`, `{{option}}`, `{{texte_libre}}`, `{{note}}`, `{{membre}}`, `{{reponses}}`, `{{reponse}}`. Un bloc Condition « `{{variante}}` contient oui » permet de déclencher n'importe quelle action ; le sélecteur de variables expose un groupe « Réponse d'inscription ». Les variables de flux sont tronquées à 1000 caractères.
- **Pagination inscription** : `signupSlices()` → page 0 = 4 menus + boutons, pages suivantes = 5 menus (limite Discord 5 rangées). Les pages suivantes partent **en réponse** au premier message ; `signupPageOf(signup, index)` remplace l'ancien `Math.floor(index / 4)`.
- **Routage des blocs reliés à l'inscription** : `runSignupAnswerFlow` choisit le salon d'exécution → `fetchSignupThread()` (post forum du membre) puis `block.channel` (« Salon d'envoi ») puis le salon d'origine. Le bloc inscription a **deux sélecteurs distincts** : `channel` (salons texte/annonce seulement) et `forumChannel` (forums seulement, **stocké par identifiant** pour éviter un homonyme texte). `syncSignupPost` est enveloppé dans un try/catch et journalise chaque échec. `resolveChannel(guild, ref, kind)` accepte un type attendu (`'text'` / `'forum'`) et `channelKindOf()` normalise les types numériques : un forum (`type: 15` / `'15'`) n'est plus pris pour un salon, ni côté serveur (`normalizeChannelType`) ni côté client (`channelKind`). En plus, `GET /api/bots/:id/discord/live-channels` (`liveGuildChannels`) renvoie les types **réels** lus dans le cache du bot connecté : l'éditeur de flux les charge à l'ouverture (`flowLoadLiveChannels`) et `flowLiveType()` corrige un type enregistré faux. Diagnostic : bouton **🧪 Tester le post** (`POST /api/bots/:id/discord/test-forum-post` → `createForumTestPost`) qui crée un post d'essai, le supprime et renvoie l'erreur Discord exacte + la liste des forums vus par le bot. Dans `executeFlow`, `runChannel` bascule sur le salon du bloc inscription dès qu'il est envoyé : **toutes** les sorties (continuer, fin, réponse) en héritent. Les outputs de `runFlow` portent `channel: block.channel || ''` (plus jamais `ctx.channel`) : le salon du déclencheur n'est plus imposé, il reste seulement le repli du runtime et l'affichage de `entry.detail`. Les blocs reliés (message, bouton, embed…) écrivent donc dans le post créé.
- **Bloc Supprimer — message d'un bloc** : champ `targetBlock` (select des blocs du flux, hors lui-même) ; `executeFlow` mémorise `sentByBlock` (blockId → dernier message envoyé pendant le run) et le bloc `delete` supprime ce message précis. Vide = ancien comportement (dernier message / N messages du salon).
- **Bloc Rôle — membre ciblé** : champ `target` (mention `<@id>`, identifiant, pseudo/username/globalName, ou variable `{{membre_id}}` / `{{mention}}`) ; vide = membre du flux. Résolution par `resolveTargetMember(guild, ref, fallback)` (cache puis `members.fetch({ query })`), avertissement si introuvable.
- **Titre du post forum** : champ `forumTitle` (100 car.) interpolé par `signupPostTitle(signup, userName, template, vars)` avec `{{membre}}`, `{{titre}}`, `{{option}}`, `{{variante}}`, `{{texte_libre}}` ; vide = `{{membre}} · {{titre}}`. Le thread est **renommé** (`thread.setName`) quand le titre change.
- **Post forum par membre** : champ `forumChannel` du bloc inscription (nom/identifiant d'un salon forum). `syncSignupPost()` (discord-runtime) crée un post `{pseudo} · {titre}` à la première réponse, puis **édite** le même post ensuite ; le message contient le récap (`signupRecap`) + les boutons ✍️ Écrire / 📋 Info (`signupPostPayload`). Les ids sont mémorisés dans `signup.posts[userId] = { threadId, messageId }` et `findSignup` les reconnaît (sinon les boutons du post seraient « plus disponibles »).
- **Convention ✍️** : toute variante qui commence par ✍️ (`isFreeTextVariant`) déclenche `publishSignupNote` : le texte libre du membre est publié dans le salon (`✍️ **membre · option · variante**` + citation, `allowedMentions: none`). Sélection sans texte → le modal de saisie s'ouvre (`signupNoteModal`) et le texte est publié à l'enregistrement (`signupFreeTextPick`).
- Interactions : menu `kfans:<flowId>:<blockId>:<optionIndex>` (met à jour la page concernée, puis le message principal si la page > 0, + confirmation éphémère), bouton `kfnote` (modal `kfnotemodal:` → `setSignupNote`), bouton `kfclose` (staff uniquement : `Administrator`/`ManageGuild`/`ManageMessages`, ferme puis lance `closeNext` via `executeFlow`), bouton `kfinfo`. Les anciens boutons `kfsign:` répondent qu'il faut renvoyer le bloc.
- Piège : `normalizeGraph` (`server/flows.js`) parcourt `block.variants` — pour le bloc signup c'est une **chaîne** (liste de variantes), d'où les gardes `Array.isArray` + `typeof variant === 'object'`.
- Sorties : `flowOutputPairs` renvoie 2 branches pour `signup` (`next` « après envoi », `closeNext` « fin des résultats ») et `setFlowLink` écrit `block.closeNext`.
- Front : `renderSignupList` générique (options et variantes) : une case par entrée, case vide du bas = ajout, ✕ pour supprimer. `block.options`/`block.variants` gardent les lignes **brutes** (vides comprises) pour que l'indice des cases corresponde aux lignes ; les vides ne sont filtrées qu'à l'envoi (`parseSignupOptions`) et dans les compteurs (`signupFilledLines`). Attributs `data-signup-options` / `data-signup-variants` (attention : `dataset.signupOptions` au pluriel) gérés par les écouteurs `input` **et** `change`. La case vide du bas est **créée immédiatement** dès qu'on tape une entrée (`growSignupRow`) : sinon « Ajouter » renvoyait vers la case déjà remplie et la nouvelle option écrasait la précédente. Les boutons de la liste portent `type="button"` (dans `#modalForm`, un bouton sans type soumet et ferme l'éditeur).
- Délai des formulaires (`pendingModals`) : 30 min.

### Formulaire multi-pages (piège discord.js)
- `ModalSubmitInteraction` n'a **pas** de `showModal()` : impossible d'enchaîner deux modals depuis une soumission. `advanceModalPage()` (exporté par `server/discord-runtime.js`) répond avec un bouton éphémère `kfmodalnext:<flowId>:<blockId>:<page>` qui ouvre la page suivante.
- Tester ce chemin : `node` + `typeof ModalSubmitInteraction.prototype.showModal === 'undefined'` ; le helper doit retourner `false` et envoyer le bouton.

### Catégories dans les sélecteurs
- `flowDiscord().categories` (views-flows.js) part de la liste synchronisée `bot.discord.categories` puis ajoute celles des salons : les catégories **vides** restent donc proposées. Même règle dans `automationFieldControl` (views-bots.js).
- Limites réelles : plan de serveur mini 6 / standard 12 / full 50 catégories (`server/server-builder.js`, `MAX_CATEGORIES = 50`), menus Discord 25 options. Aucune limite de 5.

## Statistiques en direct (1.1.7)
- `GET /api/stats` renvoie `{ stats, credits, dailyReward, bots[] }` (payload léger, `no-store`).
- `startStatsPoll()` dans `core.js` (appelé à la fin de `bootstrap()`) interroge `/api/stats` toutes les 30 s et au retour d'onglet ; re-render seulement sur `dashboard`, `stats`, `bots` et jamais si une modale est ouverte.

## Onglet Serveurs (1.1.7)
- Le panneau « Serveur des commandes » vit dans l'onglet `servers` (`viewBotServers` / `botServersPanel`).
- L'onglet Commandes n'affiche plus qu'un bandeau compact `botServerSummary` (serveur actif + bouton vers Serveurs).

## Listes prêtes à l'emploi repliées
- `commandPresetGrid` et `automationPresetGrid` sont des `<details>` fermés par défaut : les blocs déjà installés restent visibles sans défilement.
- `AUTOMATION_PRESETS` contient 35 modèles répartis sur les 12 types de `AUTOMATION_TYPES`.

## Runtime bot et JSON
- `getBotRuntime()` construit une **liste blanche** de champs : ne jamais y remettre un spread de `runtime` (contient `client` et `uptimeTimer`, circulaires → `JSON.stringify` casse `/api/me`).

## Scripts du Codage exécutés par le bot
- `server/scripts-runtime.js` charge le module du script dans un contexte `node:vm` limité (`module.exports`, `console` muet, `setTimeout`/`clearTimeout` plafonnés à 24 h) puis appelle `execute({ client, guild, channel, config, log, ... })`. Pas de `require`, `process`, ni fichiers. `scriptMeta()` lit `data.name`/`data.description`/`options`, `match`, `event`, `every` avec un cache par `updatedAt`.
- Branchements dans `server/discord-runtime.js` : `commandList()` ajoute les commandes slash des scripts, `handleInteraction` appelle `runSlashScript`, `handleMessage` appelle `runMessageScripts` (mot entier, insensible à la casse), `attachHandlers` écoute `guildMemberAdd/Remove/Update`, `messageDelete/Update`, `voiceStateUpdate`, et `startScriptTasks` relance les tâches `every` à la connexion (`stopScriptTasks` les coupe dans `stopBot`).
- `refreshScripts(botId)` (appelé par les routes `/api/bots/:id/scripts` POST/PATCH/DELETE) republie les commandes et relance les tâches sans redémarrer le bot ; il ne fait rien si le bot est hors ligne.
- Un script « message surveillé » exige l'intent privilégié **Message Content** (`fullIntents()`), sinon `message.content` est vide : l'éditeur et les logs du runtime le signalent.
- Le générateur local (`server/coding.js`) extrait la réponse avec `pickReplyText` (coupe aux mots de liaison) et les mots-clés avec `(?:^|[\s,;:])` : `\b` ne fonctionne pas devant une lettre accentuée (« écrit »).

## Éditeur de code plein écran (1.1.7)
- `codeEditorPanel()` (views-code.js) rend `.code-fs` (plein écran, `position: fixed`, z-index 110) avec `data-code-editor="<botId>"` : en-tête (nom du script + Vérifier/Enregistrer/fermer), colonne code, colonne assistant.
- Piège CSS : l'animation `fadeUp` de `.view` crée un repère pour `position: fixed`. `body:has(.code-fs) #view { animation: none; transform: none; }` est indispensable, sinon l'overlay reste dans la zone de contenu.
- `.code-fs-body` a besoin de `grid-auto-rows: minmax(0, 1fr)` : sans ça la ligne implicite s'étire et l'assistant (champ + Envoyer) sort de l'écran.
- `Échap` ferme l'éditeur via `ACTIONS['code-back']` (listener `keydown` dans views-code.js), sauf si une modale est ouverte.

## Page Documents (1.1.7)
- `public/js/views-docs.js` : `DOCS_SECTIONS` (18 sections, HTML statique) → `viewDocs()` rend un sommaire collant `.docs-toc` + les panneaux `.docs-sec`.
- Route `docs` déclarée dans `LABELS` et `routes` de core.js ; lien dans `public/app.html` (groupe « Aide », `data-nav="docs"`).
- Recherche : listener `input` sur `[data-docs-search]` qui masque via l'attribut `hidden`. `.docs-toc-link` étant `display: flex`, il faut `.docs-toc-link[hidden] { display: none; }` sinon les entrées filtrées restent visibles.
- Navigation interne par `data-action="docs-jump"` (scrollIntoView) et non par ancre `#` : le hash porte la route SPA.

## Assistants IA (1.1.7)
- `server/studio-ai.js` : `templateAssist()` (modèle de bot ou formation) et `courseAssist()` (formation complète). Les deux appellent `chatComplete()` en JSON strict, puis passent le résultat dans un nettoyeur (`sanitizeBotTemplate` / `sanitizeCourse`) ; si l'IA est absente ou répond mal, un générateur local prend le relais (`source: 'local'`).
- `AI_BUILDER=local` (ou provider `local`) force le mode local : pratique pour tester sans clé ni réseau.
- Choix du thème local : `bestTheme()` note chaque thème (`hits × weight`, égalité → thème le plus précis, puis première mention). Le thème générique « Communauté & accueil » a `weight: 0.5` pour ne pas voler la vedette à Minecraft/boutique/etc.
- Piège regex : `d[ée]` sans frontière matchait « de » dans toute phrase (thème jeux déclenché partout) — ne pas réintroduire d'alternative courte sans `\p{L}` autour.
- Routes : `POST /api/ai/template` `{ prompt, kind: 'bot'|'course' }` → `{ template }` ; `POST /api/ai/course` `{ prompt, level }` → `{ course }`. Les deux sont protégées par `requireAuth` et utilisent `workspaceAIConfig(ws)`.
- Rien n'est enregistré tant que l'utilisateur ne clique pas sur « Installer ce modèle » / « Créer la formation » : les écrans réutilisent les routes existantes (`/api/bots`, `/api/bots/:id/commands`, `/api/courses`, `/modules`, `/lessons`, `/quiz`).
- `POST /api/courses` crée toujours un module « Module 1 — Introduction » vide : après une création assistée, le front le supprime (`DELETE /api/courses/:id/modules/:moduleId`) sinon il reste un module fantôme dans le programme.
- Éditeur de code : bouton `Assistant IA` (`data-action="code-toggle-ai"`, `.code-fs.no-ai`) — préférence dans `localStorage['kyllbot.code.assistant']` (`on`/`off`), lue via `codeAssistantEnabled()` ; la colonne `<aside>` n'est pas rendue quand c'est désactivé.

## Assistants IA flux et automatisations (1.1.7, cache live-20261219-144)
- `server/flow-ai.js` : `flowAssist({ prompt, history, flow, ai })` → `{ reply, questions, plan, source }` et `automationAssist({ prompt, history, automations, ai })` → `{ reply, questions, automation, targetId, source }`.
- Le plan de flux est **linéaire** (`{ name, trigger, steps[] }`) : le serveur valide le déclencheur et les types de blocs (`FLOW_BLOCK_TYPES`), le **client** construit les blocs (`flowAiBlockFromStep`) et les relie dans l'ordre (`next`, `thenId` pour `condition`, `buttons[].next`). Ne pas renvoyer de blocs complets depuis le serveur : ids, positions et champs par défaut sont gérés côté client.
- Sans clé IA (`AI_BUILDER=local` ou réponse invalide), `localFlowPlan` / `localAutomationPlan` prennent le relais : détection du déclencheur, du salon (`#salon`), du rôle et de l'intention. S'il manque le « quand » ou le « quoi », la réponse contient `questions` et `plan: null`.
- Routes protégées : `POST /api/ai/flow` `{ botId, flowId, prompt, history }` et `POST /api/ai/automation` `{ botId, prompt, history }`.
- Éditeur de flux : bouton `data-action="flow-ai-toggle"` + tiroir `.flow-ai-drawer` (`flowAiPanel()`), état dans `flowEditor.ai` (remis à `null` par `flowEnsureLoaded`). « Appliquer au flux » enregistre via `flowSave({ silent: true })` après avoir mémorisé `ai.undo` ; « Annuler la dernière application » restaure nom, déclencheur, blocs et `start`.
- Automatisations : bouton `data-action="automation-ai"` dans l'en-tête du panneau → `openAutomationAssistant(bot)` (modale `hideFooter`, chat local). Le brouillon s'applique par `POST /api/bots/:id/automations` ou `PATCH …/:automationId` ; un panneau `reactionRoles`/`ticketPanel` est envoyé aussitôt via `/run`. Ces automatisations ne créent **jamais** de flux.

## Fidélité des assistants aux mots de l'utilisateur (1.1.7, cache live-20261219-145)
- Citations : `pickQuoted()` dans `server/coding.js` et `server/flow-ai.js` ne traite que les guillemets appariés (`«»`, `""`, `“”`) — l'apostrophe de « quelqu'un » n'est jamais un délimiteur.
- Assistant codage : `localCodingReply()` renvoie `mode`, `name` et `trigger` ; `name`/`trigger` dépendent de la **façon retenue** (en tâche répétée, `trigger` = `every` en minutes, jamais un mot-clé cité). `public/js/views-code.js` applique `result.mode` au brouillon, prévient par un toast « Façon passée à … » et ne remplit `trigger` que s'il est vide ou égal au placeholder.
- Assistant flux : `localFlowPlan()` lit le déclencheur dans le dernier message puis dans toute la conversation, mais les blocs viennent du **dernier** message dès qu'il en contient (sinon une ancienne demande reste collée à la nouvelle).
- Assistant automatisations : `autoResponderPair()` + `tidyWord()` retirent les guillemets autour du mot-clé et de la réponse ; `sanitizeAutomation()` normalise chaque paire `mot=reponse` de `triggers`.

## Déclencheur ping et assistants plus bavards (1.1.7, cache live-20261219-146)
- Déclencheur `ping` : `TRIGGERS.ping` et `PING_TARGETS` (`role`, `all`, `everyone`, `here`) dans `server/flows.js`. `normalizeTrigger()` garde `pingTarget` (défaut `role`) et `role`, et `command` vaut `ping` par défaut pour ce type. `describeTrigger()` produit « Déclenché par /ping · mentionne … ».
- Publication Discord : `commandList()` (server/discord-runtime.js) publie les flux `ping` comme les flux `slash` mais avec `PING_COMMAND_OPTIONS` (`role` de type 8, `tous` de type 5). Toute nouvelle commande de flux passe par cette fonction : ne pas oublier d'y autoriser le type.
- Exécution : `handleInteraction` traite `slashFlows + pingFlows` (`commandFlows`). `pingMentionFor(trigger, interaction, guild)` choisit la mention (option `tous` → tous les rôles, option `role` → ce rôle, sinon `pingTarget`) et `withPingMention(flow, mention)` préfixe le premier message si le flux n'utilise pas `{{ping}}`. La mention est aussi passée en variable `vars.ping` pour `{{ping}}` (`resolvePath` lit `vars`).
- Simulation « Déclencher » : `POST /api/bots/:id/flows/:flowId/run` injecte un `vars.ping` lisible (`@Membre`, `@everyone`, `@tous-les-rôles`) quand le flux est un ping.
- Éditeur : `FLOW_TRIGGERS.ping` et `flowAiTriggerText()` (views-flows.js) ; `renderTriggerCard()` affiche commande + « Qui mentionner » (un rôle avec `datalist` des rôles du serveur, tous les rôles, @everyone, @here). Le changement de `pingTarget` re-rend la carte (`change` sur `[data-trigger="pingTarget"]`).
- Assistant de flux : `FLOW_TRIGGER_TYPES` accepte `ping`, `sanitizeSteps` garde jusqu'à 12 blocs, `localPingTrigger()` reconnaît « ping / mentionne / tous les rôles / @here », `ensurePingStep()` garantit un `{{ping}}`, `allQuoted()` transforme plusieurs textes cités en plusieurs blocs `message` (en déroulé).
- Questions des assistants : plus d'encarts jaunes. `richText()` (public/js/core.js) rend `**gras**`, `__souligné__` et `` `code` `` dans `.fai-msg` / `.code-msg`. Les questions sont écrites dans la réponse (`withQuestions()` côté `flow-ai.js` et `coding.js` évite les doublons) ; `.code-questions` reste un formulaire neutre pour envoyer les réponses au serveur.

## Grands éditeurs et grandes zones IA (1.1.7, cache live-20261219-144)
- Éditeur de code plein écran : `.code-fs-main` défile (`overflow-y: auto`) et `.code-fs-main .code-editor` garde `min-height: 380px` (260px sous 980px) avec `font-size: 13.5px`. La colonne assistant est `minmax(280px, 360px)`.
- Zones de saisie IA : toutes des `textarea` — assistant codage (`data-code-ai-input`), tiroir de flux (`#flowAiInput`), assistant automatisations (`#autoAiInput`), chat du constructeur (`data-builder-chat-input`), modèles et formations (`name="prompt"`).
- Envoi clavier : Entrée envoie, Maj+Entrée revient à la ligne (écouteurs `keydown` + `form.requestSubmit()`), sauf pour `#flowAiInput` qui appelle `flowAiSend()`.
- Tiroir de l'assistant de flux : `.flow-body.has-ai` ajoute `padding-right: 462px` au-delà de 1280px pour que le canvas ne soit plus recouvert ; en dessous, le tiroir reste superposé.
- Bandeaux du bas (`#demoBanner`, `.toast-root`) masqués/décalés quand `.code-fs` est ouvert (`body:has(.code-fs)`).

## Nouvelles automatisations exécutées par le bot
- `autoResponder` : `handleMessage` lit `config.triggers` (`mot-clé=réponse` par ligne, 40 max), respecte `channel` et `cooldownSeconds`, répond puis déclenche les flux `automation`/`autoResponder`.
- `joinDm` : `handleMemberAdd` envoie le MP (`{user}`, `{server}`) avant les flux `join` ; type sans champ salon (voir `AUTOMATION_WITHOUT_CHANNEL` dans views-bots.js).
- `tempVoice` : `handleTempVoice` sur `Events.VoiceStateUpdate` crée un vocal sous le `hubChannel` (nom `nameTemplate`, `userLimit`) et supprime le salon quand il se vide (`deleteWhenEmpty`). Les salons créés sont suivis dans `tempVoiceChannels`.
- `reactionRoles` : `sendRolePanel` poste un embed + un bouton par rôle (`kfrole:<automationId>:<index>`), `handleRoleButton` ajoute/retire le rôle en respectant `maxRoles`.
- `levels` : `trackLevelXp` stocke `bot.levelState[userId] = { xp, level, at }` (palier `5l² + 50l + 100`), délai `cooldownSeconds`, annonce dans `channel` si `announce`, puis flux `automation`/`levels` avec `{ level, xp }`.
- `reminders` : `processAutomationReminders()` tourne dans le même `setInterval` de 20 s que `processScheduledMessages` ; `reminderDue()` accepte « tous les jours 18:00 », « vendredi 17:00 » ou « 18:00 » et renvoie une clé `AAAAMMJJTHH:MM` stockée dans `automation.lastReminderKey`.
- Côté serveur, tout nouveau type doit être déclaré dans `AUTOMATION_TYPE_LABELS` (index.js) **et** ses clés de config dans `AUTOMATION_CONFIG_KEYS`, sinon le POST les rejette silencieusement.

## Prompt des assistants toujours visible + plans réellement complets (1.1.7, cache live-20261219-151)
- Visibilité : `.flow-ai-drawer` est en `overflow: hidden` et la colonne est un flex vertical ; `.fai-plan` plafonne à 32vh (26vh sous 980px) avec `overflow-y: auto`, `.fai-composer` / `.fai-undo` / `.fai-extra` sont `flex: 0 0 auto`. Le champ de saisie ne sort donc plus de l'écran quand le plan est long. Même règle pour `.code-fs-side .code-chat-form` (et `.code-questions` plafonné à 32%).
- Boutons demandés : `splitButtons()` / `BUTTON_ASK` (`server/flow-ai.js`) ne voient une demande de boutons que dans « avec un/des bouton(s) », « ajoute un bouton » ou « bouton : » — « clique sur le bouton support » reste un déclencheur. Les libellés cités deviennent les `buttons` du bloc.
- Condition : `localBranch()` transforme « si le membre a le rôle X, réponds A sinon B » en bloc `condition` (`target` = rôle, `then`/`else` = index des blocs). Le rôle testé n'est jamais attribué, et aucun message générique n'est ajouté.
- `flowAiApplyPlan()` (views-flows.js) relie `thenId`/`elseId` via ces index ; un bloc visé par un `else` n'est pas chaîné au bloc précédent. `sanitizeSteps()` accepte désormais `buttons` (oubli historique : le modèle ne pouvait pas en produire) et `then`/`else`.
- Mot-clé limité à un salon : `localTrigger()` garde `channel`, et `triggerChannelAllows()` (discord-runtime.js) empêche le flux de répondre ailleurs.
- Assistant codage : `dailyReminder` (mode tâche + « tous les jours / chaque jour / 18h ») envoie le message à chaque passage au lieu de générer un `setTimeout` de rappel différé.

## Photo du membre dans les automatisations d'arrivée (1.1.7, cache live-20261219-152)
- Clé de config `avatar` (`none` | `thumb` | `image`) autorisée dans `AUTOMATION_CONFIG_KEYS` (server/index.js) et proposée par `AUTOMATION_FIELDS.welcome` / `.joinDm` (views-bots.js) via un `select`.
- `memberCard()` + `CARD_MODES` (discord-runtime.js) envoient le texte dans un embed (`thumbnail` ou `image` = `displayAvatarURL({ size: 256 })`) pour `handleMemberAdd` (salon d'accueil) et le MP `joinDm`. Sans option, l'envoi reste un message classique (`sendInChunks`).
- `renderTemplate()` gère `{avatar}`, `{user.avatar}` et `{user.photo}`.
- Flux : `runFlow` reçoit `user.avatar` et `resolvePath` répond à `user.avatar` / `user.photo` / `avatar` / `photo`. Les champs `image`, `thumbnail`, `authorIcon` et `footerIcon` d'un bloc `embed` sont maintenant interpolés (ils ne l'étaient pas).
- Assistants : `wantsMemberPhoto()` (flow-ai.js) fait produire un embed avec `thumbnail: '{{user.avatar}}'` (flux) ou `avatar: 'image'` / `'thumb'` (automatisations) dès que la demande parle d'avatar, photo de profil ou pdp.

## Connexion des bots : ne plus se déconnecter « sans raison » (1.1.7, cache live-20261219-153)
- Cause principale des déconnexions à répétition : le gateway redémarrait l'application dès **une** vérification `/healthz` ratée (timeout 1,5 s toutes les 15 s). Un simple pic de charge ou un GC coupait donc tous les bots. Il faut maintenant **3 échecs consécutifs** (timeout 8 s, `HEALTH_MISSES_BEFORE_RESTART`).
- `connectBot()` (server/index.js) ne persiste plus `bot.status = 'offline'` sur une erreur passagère ou un démarrage lent : seulement quand `runtime.fatal` est vrai (token refusé, intents refusés). Un statut « offline » collant empêchait le watchdog et l'autostart de reprendre le bot.
- Nouveau champ `bot.desiredStatus` (`'online'` | `'offline'`) : écrit par `applyBotToken` (online), `PATCH /api/bots/:id` (selon `status`), suppression du token (offline) et `connectBot` (online). `wantsBotOnline()` (discord-runtime.js) s'en sert pour l'autostart et le watchdog : arrêt volontaire respecté, coupure réseau réparée automatiquement.
- `ShardDisconnect` distingue les coupures passagères (statut `starting` + « reconnexion automatique ») des codes définitifs `4004/4010/4011/4012/4013/4014` (`FATAL_DISCONNECT_CODES`, message clair dans `lastError`). `ShardResume` et `ClientReady` remettent `bot.status = 'online'` et réinitialisent le compteur de reconnexions.
- Le watchdog (`runBotWatchdog`) accorde un délai de 3 min à une connexion en cours (`BOT_RECONNECT_GRACE_MS`), exige 2 vérifications ratées, met en pause les bots `fatal` (message « Reconnexion en pause ») et n'efface plus `runtime.logs` à chaque tentative (diagnostic conservé).
- Robustesse du processus : handlers `unhandledRejection` / `uncaughtException` dans index.js (une promesse rejetée ne doit plus tuer le serveur et déconnecter tous les bots) ; cache Discord borné (`PresenceManager: 0`, sweepers présences/messages) pour éviter l'OOM sur petite instance.
- Diagnostic exposé : `runtime.fatal` et `runtime.lastDisconnect { code, at }`.

## Bloc « Réponse IA » : ne plus répondre à tout ni aux insultes (1.1.7, cache live-20261219-154)
- Nouveaux champs du bloc `ai` (normalisés dans `server/flows.js`) : `replyWhen` (`auto`|`mention`|`keyword`|`always`), `keywords` (liste séparée par virgules) et `insultRule` (`ignore`|`calm`|`answer`, défaut **ignore**). Anciens blocs : `replyWhen: 'auto'`, `insultRule: 'ignore'` → ils n'insultent plus personne en retour.
- `aiBlockReplies()` (flows.js) décide si le bloc répond : `mention` exige `ctx.mentionsBot` ou `ctx.isDM` ; `keyword` exige un des `keywords` dans `ctx.message`. `runFlow` recevait ces drapeaux via `input.mentionsBot` / `input.isDM` (calculés dans `executeFlow`, discord-runtime.js).
- `looksInsulting()` (flows.js) : détection d'insultes françaises (accents normalisés) ; `ignore` → bloc sauté (trace `skipped`), `calm` → consigne anti-défense ajoutée au prompt, `answer` → réponse normale. `AI_SYSTEM_PROMPT` (ai.js) dit aussi de ne jamais se défendre.
- Nouveau déclencheur `mention` (« Mention ou réponse au bot ») : `TRIGGERS` (flows.js), `FLOW_TRIGGERS` (views-flows.js), `FLOW_TRIGGER_TYPES` + `localTrigger` (flow-ai.js) et dispatch dans `handleMessage` (discord-runtime.js) sur `message.mentions.users.has(botUserId)` ou `repliedUser.id === botUserId`.
- `matchKeyword()` (discord-runtime.js) : un mot-clé de 3 caractères ou moins (alphanumérique) doit être un **mot entier** (sinon « ia » déclenchait sur « spécial »).
- Une seule réponse IA par message : `aiAnsweredAt` (Map id → date, 2 min) dans `executeFlow`, même si plusieurs flux se déclenchent.
- Brotli : `server/assets.js` négocie `br` avant `gzip` (qualité 6, résultat mis en cache par fichier) ; `compressResponses()` compresse aussi les réponses API (`res.send`/`res.json` ≥ 512 o). Sans ça, `/api/workspace` partait à 44 Ko bruts.
