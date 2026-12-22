'use strict';

/* ------------------------------------------------------------------ */
/* langues disponibles                                                 */
/* ------------------------------------------------------------------ */

const I18N_LANGUAGES = [
  { code: 'fr', label: 'Français', flag: '🇫🇷' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'es', label: 'Español', flag: '🇪🇸' },
];

const I18N_KEY = 'kyllbot.lang';
const I18N_DEFAULT = 'fr';

const I18N = {
  fr: {
    doc: {
      landingTitle: `KyllBot Studio Officiel — Bots Discord sans code ou en code & formations interactives`,
      appTitle: `Studio — KyllBot Studio Officiel`,
    },
    nav: {
      studio: `Studio`,
      organisation: `Organisation`,
      help: `Aide`,
      dashboard: `Vue d'ensemble`,
      bots: `Mes bots`,
      news: `Nouveautés`,
      courses: `Formations`,
      learners: `Apprenants`,
      templates: `Modèles`,
      stats: `Statistiques`,
      team: `Équipe`,
      feedback: `Avis & idées`,
      api: `API & webhooks`,
      billing: `Facturation`,
      settings: `Paramètres`,
      docs: `Documents`,
    },
    shell: {
      search: `Rechercher…`,
      install: `Installer l’application`,
      installSub: `Accès rapide · mises à jour auto`,
      plan: `Plan`,
      manage: `Gérer l'abonnement`,
      logout: `Se déconnecter`,
      account: `Mon compte`,
      activity: `Activité récente`,
      notifications: `Notifications`,
      menu: `Ouvrir le menu`,
      demoAccount: `Compte démo`,
      demoSignup: `Créer un compte`,
    },
    settings: {
      title: `Paramètres`,
      sub: `Votre profil, votre studio et vos préférences.`,
      languageTitle: `Langue`,
      languageSub: `La langue de l’interface`,
      languageLabel: `Langue de l’interface`,
      languageHint: `Le studio et les pages publiques s’affichent dans cette langue. Le contenu que tu écris n’est pas traduit.`,
      languageSaved: `Langue enregistrée.`,
      profile: `Profil`,
      studio: `Studio`,
      studioName: `Nom du studio`,
      timezone: `Fuseau horaire`,
      displayName: `Nom affiché`,
      email: `Adresse email`,
      emailHint: `L’email de connexion ne peut pas être modifié ici.`,
      googleAccount: `Compte Google`,
      demoAccount: `Compte démo`,
      emailVerified: `Vérifié par email`,
      save: `Enregistrer`,
      workspaceSaved: `Paramètres du studio enregistrés.`,
    },
    landing: {
      nav: {
        duo: `Tout le studio`,
        features: `Fonctionnalités`,
        templates: `Modèles`,
        pricing: `Tarifs`,
        security: `Sécurité`,
        login: `Se connecter`,
        signup: `Créer un compte`,
        open: `Ouvrir le studio`,
        menu: `Ouvrir le menu`,
        lang: `Langue du site`,
      },
      hero: {
        badge: `KyllBot Studio Officiel · v1.1.7`,
        title: `Créez vos bots Discord et vos <span class="gradient-text">formations interactives</span>. Sans code, ou avec du code.`,
        lead: `Un seul studio pour tout faire : composer un bot au glisser-déposer (flux, commandes, embeds, automatisations, tickets, niveaux, modération) ou écrire vos propres scripts JavaScript, avec les assistants IA, l'API et les webhooks. Et côté formation : cours, quiz notés, certificats et suivi des apprenants.`,
        start: `Commencer gratuitement`,
        demo: `Explorer la démo`,
        install: `Installer l’application`,
        note1: `Google ou code par email`,
        note2: `Sans carte bancaire`,
        note3: `Sécurité renforcée`,
        note4: `Prêt en 2 minutes`,
        card1: `Commande /bienvenue publiée`,
        card1sub: `KyllBot Communauté · à l'instant`,
        card2: `Certificat généré`,
        card2sub: `Parcours terminé · certificat prêt`,
        previewTitle: `Aperçu du studio`,
        previewSub: `Aperçu de l’interface`,
        statBots: `Bots actifs`,
        statCommands: `Commandes`,
        statLearners: `Apprenants`,
        statReal: `tes vrais chiffres`,
        embedTitle: `Bienvenue chez nous`,
        embedText: `Passe lire les règles, puis présente-toi dans #présentations !`,
        embedMeta: `KyllBot Studio · aujourd'hui à 14:02`,
      },
      metrics: {
        m1b: `2 min`,
        m1s: `pour créer votre premier bot`,
        m2b: `4 plans`,
        m2s: `dont un plan gratuit`,
        m3b: `CSV / JSON`,
        m3s: `exports de vos données`,
        m4b: `RGPD`,
        m4s: `données contrôlées par vous`,
      },
      duo: {
        eyebrow: `Du no-code au code, une seule plateforme`,
        title: `Bots Discord sans code, bots en code, formations : tout au même endroit.`,
        lead: `Commencez au glisser-déposer, passez au JavaScript quand vous en avez besoin, et formez votre communauté. Même compte, même interface, mêmes données.`,
        botTag: `Bot Studio · no-code + code`,
        botTitle: `Vos bots Discord, sans code ou en JavaScript`,
        botText: `Composez vos flux, commandes et automatisations à la souris, puis écrivez du JS pour les cas particuliers : événements, tâches planifiées, API.`,
        botList: [`Éditeur visuel no-code`, `Éditeur de code JS`, `Commandes & embeds`, `Automatisations & modération`, `Bloc Réponse IA`, `API & webhooks`],
        learnTag: `Learning Studio`,
        learnTitle: `Des formations qui se suivent et se mesurent`,
        learnText: `Modules, leçons, quiz notés, certificats et suivi individuel. Vos apprenants progressent, vous le voyez.`,
        learnList: [`Modules & leçons`, `Quiz notés`, `Progression live`, `Certificats`, `Export SCORM / xAPI`, `Classes live`],
        learnModule1: `Module 1 · Fondamentaux`,
        learnModule2: `Module 2 · Commandes`,
        learnQuiz: `Quiz final`,
        learnCert: `Certificat`,
        learnCertReady: `prêt à délivrer`,
      },
      features: {
        eyebrow: `Fonctionnalités`,
        title: `Tout ce qu'il faut pour lancer, animer, coder et former.`,
        lead: `Une interface pensée pour aller vite : du premier bot sans code à vos scripts les plus pointus.`,
        f1t: `Éditeur visuel (no-code)`,
        f1p: `Composez commandes, embeds, flux et parcours à la souris, avec un aperçu Discord fidèle en direct.`,
        f2t: `Automatisations`,
        f2p: `Accueil, autorôle, niveaux, anti-spam, anti-raid, tickets : activez un scénario en un clic, sans code.`,
        f3t: `Quiz & évaluations`,
        f3p: `Questions à choix multiples, points, seuils de réussite et certificats délivrés automatiquement.`,
        f4t: `Suivi des apprenants`,
        f4p: `Progression, scores et dernière activité : chaque apprenant est mesuré, exportable en un clic.`,
        f5t: `Analytics unifiées`,
        f5p: `Commandes exécutées, taux de complétion, activité par bot : des décisions, pas des devinettes.`,
        f6t: `Équipe & API`,
        f6p: `Invitez vos collaborateurs, attribuez les rôles et branchez l'API et les webhooks à vos propres outils.`,
        f7t: `Éditeur de code (JavaScript)`,
        f7p: `Écrivez vos scripts comme dans un vrai studio : commandes, messages, événements et tâches planifiées, avec journaux et test en direct.`,
        f8t: `Assistants IA`,
        f8p: `Décrivez en français ce que vous voulez : l'IA prépare le flux, le réglage ou le code, vous vérifiez et vous ajustez.`,
        f9t: `Docs & dépannage`,
        f9p: `Une documentation intégrée qui explique chaque bloc, chaque automatisation et chaque erreur, avec des mots simples.`,
      },
      security: {
        eyebrow: `Confiance & sécurité`,
        title: `Un studio clair, sans mauvaise surprise.`,
        lead: `Pas de carte bancaire, pas de débit caché, pas de revente de données. Tu gardes la main sur ton compte, tes crédits et tes créations.`,
        badge: `Niveau de sécurité : renforcé`,
        panelTitle: `Des protections concrètes, pas des promesses.`,
        panelText: `Le studio applique les bonnes pratiques de sécurité web : chiffrement des tokens Discord, sessions protégées, isolation des comptes, contrôle des origines et limitation des requêtes.`,
        note: `Ce niveau décrit les mesures techniques actuellement en place. Aucune certification externe n’est revendiquée.`,
        p1b: `Tokens Discord`,
        p1s: `Chiffrés avec AES-256-GCM et jamais réaffichés en clair.`,
        p2b: `Sessions`,
        p2s: `Cookies HttpOnly, SameSite et Secure en HTTPS, avec expiration.`,
        p3b: `Comptes isolés`,
        p3s: `Chaque utilisateur ne voit que ses bots, formations et données.`,
        p4b: `Protection des requêtes`,
        p4s: `Contrôle d’origine, CSP, HSTS et limitation de débit.`,
        c1t: `Aucune carte bancaire`,
        c1p: `Tu commences gratuitement. Les plans s’activent avec des crédits, sans prélèvement automatique.`,
        c2t: `Tes crédits restent à toi`,
        c2p: `Ton solde ne disparaît pas tout seul. Tu vois chaque gain et chaque achat dans Facturation.`,
        c3t: `Tes données sont isolées`,
        c3p: `Chaque compte a son propre espace. Tes créations ne sont jamais mélangées avec celles d’un autre utilisateur.`,
        c4t: `Connexion protégée`,
        c4p: `Pas de mot de passe à retenir : code email ou Google, avec limitation des tentatives.`,
        c5t: `Export et transparence`,
        c5p: `Tu peux exporter tes données en JSON et consulter l’utilisation de ton plan à tout moment.`,
        c6t: `Pas de faux chiffres`,
        c6p: `Les statistiques affichées dans ton studio viennent de ton activité réelle, pas de données inventées.`,
      },
      templates: {
        eyebrow: `Modèles prêts à l'emploi`,
        title: `Démarrez avec un modèle, personnalisez tout.`,
        lead: `Bots complets — no-code ou scriptés — et formations clés en main : dupliquez, adaptez votre marque, publiez.`,
        kickerBot: `Bot Discord`,
        kickerCourse: `Formation`,
        t1: `Communauté & accueil`,
        t1p: `Accueil personnalisé, autorôle, niveaux et panneau de tickets.`,
        t1m1: `12 commandes`,
        t1m2: `5 automatisations`,
        t2: `Onboarding produit`,
        t2p: `3 modules, 9 leçons, quiz final et certificat automatique.`,
        t2m1: `3 modules`,
        t2m2: `Quiz noté`,
        t3: `Modération avancée`,
        t3p: `Anti-spam, anti-raid, sanctions graduées et journal des actions.`,
        t3m1: `9 commandes`,
        t3m2: `4 automatisations`,
      },
      steps: {
        eyebrow: `Comment ça marche`,
        title: `Trois étapes, zéro friction.`,
        s1t: `Créez votre compte`,
        s1p: `Connectez-vous avec Google ou recevez un code à 6 chiffres par email. Pas de mot de passe à retenir.`,
        s2t: `Choisissez un modèle`,
        s2p: `Bot communautaire, modération, onboarding, ou un script prêt à modifier : partez d'une base solide et adaptez-la à votre univers.`,
        s3t: `Publiez et suivez`,
        s3p: `Activez vos automatisations, publiez vos formations et suivez la progression en temps réel.`,
      },
      pricing: {
        eyebrow: `Tarifs en crédits`,
        title: `Un prix simple. Toute la plateforme.`,
        lead: `Commencez gratuitement. Tous les plans s’activent avec des crédits, sans carte bancaire et sans engagement.`,
        perMonth: `crédits / mois`,
        perMonthOne: `crédit / mois`,
        freeName: `Gratuit`,
        freeDesc: `Pour découvrir le studio et lancer un premier bot.`,
        freeCta: `Commencer`,
        essentialName: `Essentiel`,
        essentialDesc: `Pour animer une communauté active.`,
        essentialCta: `Choisir Essentiel`,
        proName: `Pro`,
        proDesc: `Pour les communautés actives et les formateurs indépendants.`,
        proCta: `Choisir Pro`,
        studioName: `Studio`,
        studioDesc: `Pour les équipes et les organismes de formation.`,
        studioCta: `Choisir Studio`,
        free: [`5 bots Discord`, `5 formations`, `250 apprenants`, `100 commandes par bot`, `AutoMod & bouclier anti-bots`, `30 crédits offerts + récompense quotidienne`, `Certificats & export JSON`],
        essential: [`20 bots Discord`, `40 formations`, `3 000 apprenants`, `200 commandes par bot`, `AutoMod avancé & anti-bots`, `Certificats & exports`, `Webhooks simples`, `Récompense quotidienne +15`],
        pro: [`60 bots Discord`, `200 formations`, `15 000 apprenants`, `400 commandes par bot`, `Webhooks illimités & API`, `Marque blanche`, `Récompense quotidienne +30`, `Support sous 24 h`],
        studio: [`Bots et formations illimités`, `Apprenants illimités`, `600 commandes par bot`, `Marque blanche`, `API avancée & exports planifiés`, `Audit de sécurité & onboarding`, `Récompense quotidienne +60`, `SLA 4 h & support dédié`],
      },
      cta: {
        badge: `Nouveau compte : 14 jours de Pro offerts`,
        title: `Votre studio vous attend.`,
        lead: `Créez votre premier bot — sans code ou en JavaScript — et votre première formation en moins de deux minutes.`,
        open: `Ouvrir KyllBot Studio`,
        back: `Revoir les fonctionnalités`,
      },
      footer: {
        about: `Le studio tout-en-un pour vos bots Discord (sans code ou en JavaScript) et vos formations interactives.`,
        product: `Produit`,
        resources: `Ressources`,
        company: `Entreprise`,
        documentation: `Documentation`,
        help: `Centre d'aide`,
        status: `Statut du service`,
        whatsNew: `Nouveautés`,
        aboutLink: `À propos`,
        privacy: `Confidentialité`,
        terms: `Conditions`,
        contact: `Contact`,
        rights: `KyllBot Studio Officiel. Tous droits réservés.`,
        tagline: `Conçu pour les créateurs et les formateurs.`,
      },
    },
  },

  en: {
    doc: {
      landingTitle: `KyllBot Studio — Discord bots with or without code & interactive courses`,
      appTitle: `Studio — KyllBot Studio`,
    },
    nav: {
      studio: `Studio`,
      organisation: `Organisation`,
      help: `Help`,
      dashboard: `Overview`,
      bots: `My bots`,
      news: `What's new`,
      courses: `Courses`,
      learners: `Learners`,
      templates: `Templates`,
      stats: `Statistics`,
      team: `Team`,
      feedback: `Feedback`,
      api: `API & webhooks`,
      billing: `Billing`,
      settings: `Settings`,
      docs: `Docs`,
    },
    shell: {
      search: `Search…`,
      install: `Install the app`,
      installSub: `Quick access · auto updates`,
      plan: `Plan`,
      manage: `Manage subscription`,
      logout: `Sign out`,
      account: `My account`,
      activity: `Recent activity`,
      notifications: `Notifications`,
      menu: `Open the menu`,
      demoAccount: `Demo account`,
      demoSignup: `Create an account`,
    },
    settings: {
      title: `Settings`,
      sub: `Your profile, your studio and your preferences.`,
      languageTitle: `Language`,
      languageSub: `The interface language`,
      languageLabel: `Interface language`,
      languageHint: `The studio and the public pages are shown in this language. What you write is not translated.`,
      languageSaved: `Language saved.`,
      profile: `Profile`,
      studio: `Studio`,
      studioName: `Studio name`,
      timezone: `Time zone`,
      displayName: `Display name`,
      email: `Email address`,
      emailHint: `The sign-in email cannot be changed here.`,
      googleAccount: `Google account`,
      demoAccount: `Demo account`,
      emailVerified: `Email verified`,
      save: `Save`,
      workspaceSaved: `Studio settings saved.`,
    },
    landing: {
      nav: {
        duo: `The whole studio`,
        features: `Features`,
        templates: `Templates`,
        pricing: `Pricing`,
        security: `Security`,
        login: `Sign in`,
        signup: `Create an account`,
        open: `Open the studio`,
        menu: `Open the menu`,
        lang: `Site language`,
      },
      hero: {
        badge: `KyllBot Studio · v1.1.7`,
        title: `Build your Discord bots and your <span class="gradient-text">interactive courses</span>. No-code, or code if you want.`,
        lead: `One studio for everything: drag and drop your bot (flows, commands, embeds, automations, tickets, levels, moderation) or write your own JavaScript scripts, with AI assistants, API and webhooks. On the course side: lessons, graded quizzes, certificates and learner tracking.`,
        start: `Start for free`,
        demo: `Explore the demo`,
        install: `Install the app`,
        note1: `Google or email code`,
        note2: `No credit card`,
        note3: `Strong security`,
        note4: `Ready in 2 minutes`,
        card1: `/welcome command published`,
        card1sub: `KyllBot Community · just now`,
        card2: `Certificate generated`,
        card2sub: `Course completed · certificate ready`,
        previewTitle: `Studio preview`,
        previewSub: `Interface preview`,
        statBots: `Active bots`,
        statCommands: `Commands`,
        statLearners: `Learners`,
        statReal: `your real numbers`,
        embedTitle: `Welcome aboard`,
        embedText: `Read the rules, then introduce yourself in #introductions!`,
        embedMeta: `KyllBot Studio · today at 2:02 PM`,
      },
      metrics: {
        m1b: `2 min`,
        m1s: `to create your first bot`,
        m2b: `4 plans`,
        m2s: `including a free one`,
        m3b: `CSV / JSON`,
        m3s: `exports of your data`,
        m4b: `GDPR`,
        m4s: `data you control`,
      },
      duo: {
        eyebrow: `From no-code to code, one platform`,
        title: `Discord bots without code, Discord bots with code, courses: all in one place.`,
        lead: `Start with drag and drop, switch to JavaScript when you need it, and train your community. Same account, same interface, same data.`,
        botTag: `Bot Studio · no-code + code`,
        botTitle: `Your Discord bots, no-code or JavaScript`,
        botText: `Build your flows, commands and automations with the mouse, then write JS for the tricky parts: events, scheduled tasks, API.`,
        botList: [`No-code visual editor`, `JavaScript code editor`, `Commands & embeds`, `Automations & moderation`, `AI reply block`, `API & webhooks`],
        learnTag: `Learning Studio`,
        learnTitle: `Courses that follow through and measure up`,
        learnText: `Modules, lessons, graded quizzes, certificates and individual tracking. Your learners progress, you see it.`,
        learnList: [`Modules & lessons`, `Graded quizzes`, `Live progress`, `Certificates`, `SCORM / xAPI export`, `Live classes`],
        learnModule1: `Module 1 · Basics`,
        learnModule2: `Module 2 · Commands`,
        learnQuiz: `Final quiz`,
        learnCert: `Certificate`,
        learnCertReady: `ready to issue`,
      },
      features: {
        eyebrow: `Features`,
        title: `Everything you need to launch, animate, code and train.`,
        lead: `An interface built for speed: from your first no-code bot to your sharpest scripts.`,
        f1t: `Visual editor (no-code)`,
        f1p: `Build commands, embeds, flows and journeys with your mouse, with a faithful live Discord preview.`,
        f2t: `Automations`,
        f2p: `Welcome, auto-role, levels, anti-spam, anti-raid, tickets: turn on a scenario in one click, no code.`,
        f3t: `Quizzes & assessments`,
        f3p: `Multiple-choice questions, points, pass marks and certificates issued automatically.`,
        f4t: `Learner tracking`,
        f4p: `Progress, scores and last activity: every learner is measured and exportable in one click.`,
        f5t: `Unified analytics`,
        f5p: `Commands run, completion rates, activity per bot: decisions, not guesswork.`,
        f6t: `Team & API`,
        f6p: `Invite your teammates, assign roles and plug the API and webhooks into your own tools.`,
        f7t: `Code editor (JavaScript)`,
        f7p: `Write your scripts like in a real IDE: commands, messages, events and scheduled tasks, with logs and live testing.`,
        f8t: `AI assistants`,
        f8p: `Describe in plain words what you want: the AI drafts the flow, the setting or the code, and you check and adjust.`,
        f9t: `Docs & troubleshooting`,
        f9p: `Built-in documentation that explains every block, every automation and every error, in plain words.`,
      },
      security: {
        eyebrow: `Trust & security`,
        title: `A clear studio, no nasty surprises.`,
        lead: `No credit card, no hidden charges, no data resale. You stay in control of your account, your credits and your creations.`,
        badge: `Security level: strong`,
        panelTitle: `Real protections, not promises.`,
        panelText: `The studio follows web security best practices: Discord token encryption, protected sessions, account isolation, origin checks and rate limiting.`,
        note: `This level describes the technical measures currently in place. No external certification is claimed.`,
        p1b: `Discord tokens`,
        p1s: `Encrypted with AES-256-GCM and never shown again in plain text.`,
        p2b: `Sessions`,
        p2s: `HttpOnly, SameSite and Secure cookies over HTTPS, with expiry.`,
        p3b: `Isolated accounts`,
        p3s: `Each user only sees their own bots, courses and data.`,
        p4b: `Request protection`,
        p4s: `Origin checks, CSP, HSTS and rate limiting.`,
        c1t: `No credit card`,
        c1p: `You start for free. Plans unlock with credits, with no automatic charges.`,
        c2t: `Your credits stay yours`,
        c2p: `Your balance never disappears on its own. You see every gain and every purchase in Billing.`,
        c3t: `Your data is isolated`,
        c3p: `Every account has its own space. Your creations are never mixed with another user's.`,
        c4t: `Protected sign-in`,
        c4p: `No password to remember: email code or Google, with attempt limits.`,
        c5t: `Export and transparency`,
        c5p: `You can export your data as JSON and check your plan usage at any time.`,
        c6t: `No fake numbers`,
        c6p: `The statistics in your studio come from your real activity, not invented data.`,
      },
      templates: {
        eyebrow: `Ready-made templates`,
        title: `Start from a template, customise everything.`,
        lead: `Complete bots — no-code or scripted — and turnkey courses: duplicate, brand them, publish.`,
        kickerBot: `Discord bot`,
        kickerCourse: `Course`,
        t1: `Community & welcome`,
        t1p: `Custom welcome, auto-role, levels and a ticket panel.`,
        t1m1: `12 commands`,
        t1m2: `5 automations`,
        t2: `Product onboarding`,
        t2p: `3 modules, 9 lessons, a final quiz and an automatic certificate.`,
        t2m1: `3 modules`,
        t2m2: `Graded quiz`,
        t3: `Advanced moderation`,
        t3p: `Anti-spam, anti-raid, gradual sanctions and an action log.`,
        t3m1: `9 commands`,
        t3m2: `4 automations`,
      },
      steps: {
        eyebrow: `How it works`,
        title: `Three steps, zero friction.`,
        s1t: `Create your account`,
        s1p: `Sign in with Google or get a 6-digit code by email. No password to remember.`,
        s2t: `Pick a template`,
        s2p: `Community bot, moderation, onboarding, or a ready-to-edit script: start from a solid base and make it yours.`,
        s3t: `Publish and track`,
        s3p: `Turn on your automations, publish your courses and follow progress in real time.`,
      },
      pricing: {
        eyebrow: `Credit pricing`,
        title: `One simple price. The whole platform.`,
        lead: `Start for free. Every plan unlocks with credits, no credit card and no commitment.`,
        perMonth: `credits / month`,
        perMonthOne: `credit / month`,
        freeName: `Free`,
        freeDesc: `To discover the studio and launch a first bot.`,
        freeCta: `Start`,
        essentialName: `Essential`,
        essentialDesc: `To run an active community.`,
        essentialCta: `Choose Essential`,
        proName: `Pro`,
        proDesc: `For active communities and independent trainers.`,
        proCta: `Choose Pro`,
        studioName: `Studio`,
        studioDesc: `For teams and training organisations.`,
        studioCta: `Choose Studio`,
        free: [`5 Discord bots`, `5 courses`, `250 learners`, `100 commands per bot`, `AutoMod & anti-bot shield`, `30 free credits + daily reward`, `Certificates & JSON export`],
        essential: [`20 Discord bots`, `40 courses`, `3,000 learners`, `200 commands per bot`, `Advanced AutoMod & anti-bot`, `Certificates & exports`, `Simple webhooks`, `Daily reward +15`],
        pro: [`60 Discord bots`, `200 courses`, `15,000 learners`, `400 commands per bot`, `Unlimited webhooks & API`, `White label`, `Daily reward +30`, `Support within 24 h`],
        studio: [`Unlimited bots and courses`, `Unlimited learners`, `600 commands per bot`, `White label`, `Advanced API & scheduled exports`, `Security audit & onboarding`, `Daily reward +60`, `4 h SLA & dedicated support`],
      },
      cta: {
        badge: `New account: 14 days of Pro free`,
        title: `Your studio is waiting.`,
        lead: `Create your first bot — no-code or JavaScript — and your first course in under two minutes.`,
        open: `Open KyllBot Studio`,
        back: `See the features again`,
      },
      footer: {
        about: `The all-in-one studio for your Discord bots (no-code or JavaScript) and interactive courses.`,
        product: `Product`,
        resources: `Resources`,
        company: `Company`,
        documentation: `Documentation`,
        help: `Help centre`,
        status: `Service status`,
        whatsNew: `What's new`,
        aboutLink: `About`,
        privacy: `Privacy`,
        terms: `Terms`,
        contact: `Contact`,
        rights: `KyllBot Studio. All rights reserved.`,
        tagline: `Built for creators and trainers.`,
      },
    },
  },

  es: {
    doc: {
      landingTitle: `KyllBot Studio — Bots de Discord con o sin código y cursos interactivos`,
      appTitle: `Estudio — KyllBot Studio`,
    },
    nav: {
      studio: `Estudio`,
      organisation: `Organización`,
      help: `Ayuda`,
      dashboard: `Resumen`,
      bots: `Mis bots`,
      news: `Novedades`,
      courses: `Cursos`,
      learners: `Alumnos`,
      templates: `Plantillas`,
      stats: `Estadísticas`,
      team: `Equipo`,
      feedback: `Opiniones`,
      api: `API y webhooks`,
      billing: `Facturación`,
      settings: `Ajustes`,
      docs: `Documentos`,
    },
    shell: {
      search: `Buscar…`,
      install: `Instalar la aplicación`,
      installSub: `Acceso rápido · actualizaciones auto`,
      plan: `Plan`,
      manage: `Gestionar la suscripción`,
      logout: `Cerrar sesión`,
      account: `Mi cuenta`,
      activity: `Actividad reciente`,
      notifications: `Notificaciones`,
      menu: `Abrir el menú`,
      demoAccount: `Cuenta de demostración`,
      demoSignup: `Crear una cuenta`,
    },
    settings: {
      title: `Ajustes`,
      sub: `Tu perfil, tu estudio y tus preferencias.`,
      languageTitle: `Idioma`,
      languageSub: `El idioma de la interfaz`,
      languageLabel: `Idioma de la interfaz`,
      languageHint: `El estudio y las páginas públicas se muestran en este idioma. Lo que tú escribes no se traduce.`,
      languageSaved: `Idioma guardado.`,
      profile: `Perfil`,
      studio: `Estudio`,
      studioName: `Nombre del estudio`,
      timezone: `Zona horaria`,
      displayName: `Nombre visible`,
      email: `Dirección de email`,
      emailHint: `El email de acceso no se puede cambiar aquí.`,
      googleAccount: `Cuenta de Google`,
      demoAccount: `Cuenta de demostración`,
      emailVerified: `Verificado por email`,
      save: `Guardar`,
      workspaceSaved: `Ajustes del estudio guardados.`,
    },
    landing: {
      nav: {
        duo: `Todo el estudio`,
        features: `Funciones`,
        templates: `Plantillas`,
        pricing: `Precios`,
        security: `Seguridad`,
        login: `Iniciar sesión`,
        signup: `Crear una cuenta`,
        open: `Abrir el estudio`,
        menu: `Abrir el menú`,
        lang: `Idioma del sitio`,
      },
      hero: {
        badge: `KyllBot Studio · v1.1.7`,
        title: `Crea tus bots de Discord y tus <span class="gradient-text">cursos interactivos</span>. Sin código, o con código.`,
        lead: `Un solo estudio para todo: monta tu bot arrastrando bloques (flujos, comandos, embeds, automatizaciones, tickets, niveles, moderación) o escribe tus propios scripts JavaScript, con asistentes de IA, API y webhooks. Y en formación: lecciones, cuestionarios corregidos, certificados y seguimiento de alumnos.`,
        start: `Empezar gratis`,
        demo: `Explorar la demo`,
        install: `Instalar la aplicación`,
        note1: `Google o código por email`,
        note2: `Sin tarjeta bancaria`,
        note3: `Seguridad reforzada`,
        note4: `Listo en 2 minutos`,
        card1: `Comando /bienvenida publicado`,
        card1sub: `KyllBot Comunidad · ahora mismo`,
        card2: `Certificado generado`,
        card2sub: `Curso terminado · certificado listo`,
        previewTitle: `Vista del estudio`,
        previewSub: `Vista de la interfaz`,
        statBots: `Bots activos`,
        statCommands: `Comandos`,
        statLearners: `Alumnos`,
        statReal: `tus cifras reales`,
        embedTitle: `Bienvenido a casa`,
        embedText: `¡Lee las reglas y preséntate en #presentaciones!`,
        embedMeta: `KyllBot Studio · hoy a las 14:02`,
      },
      metrics: {
        m1b: `2 min`,
        m1s: `para crear tu primer bot`,
        m2b: `4 planes`,
        m2s: `incluido uno gratis`,
        m3b: `CSV / JSON`,
        m3s: `exportación de tus datos`,
        m4b: `RGPD`,
        m4s: `datos que tú controlas`,
      },
      duo: {
        eyebrow: `Del no-code al código, una sola plataforma`,
        title: `Bots de Discord sin código, bots con código, cursos: todo en un mismo lugar.`,
        lead: `Empieza arrastrando bloques, pasa a JavaScript cuando lo necesites y forma a tu comunidad. Misma cuenta, misma interfaz, mismos datos.`,
        botTag: `Bot Studio · no-code + código`,
        botTitle: `Tus bots de Discord, sin código o en JavaScript`,
        botText: `Compón tus flujos, comandos y automatizaciones con el ratón y escribe JS para los casos especiales: eventos, tareas programadas, API.`,
        botList: [`Editor visual no-code`, `Editor de código JS`, `Comandos y embeds`, `Automatizaciones y moderación`, `Bloque Respuesta IA`, `API y webhooks`],
        learnTag: `Learning Studio`,
        learnTitle: `Cursos que se siguen y se miden`,
        learnText: `Módulos, lecciones, cuestionarios corregidos, certificados y seguimiento individual. Tus alumnos avanzan y tú lo ves.`,
        learnList: [`Módulos y lecciones`, `Cuestionarios corregidos`, `Progreso en vivo`, `Certificados`, `Exportación SCORM / xAPI`, `Clases en vivo`],
        learnModule1: `Módulo 1 · Fundamentos`,
        learnModule2: `Módulo 2 · Comandos`,
        learnQuiz: `Cuestionario final`,
        learnCert: `Certificado`,
        learnCertReady: `listo para emitir`,
      },
      features: {
        eyebrow: `Funciones`,
        title: `Todo lo necesario para lanzar, animar, programar y formar.`,
        lead: `Una interfaz pensada para ir rápido: del primer bot sin código a tus scripts más avanzados.`,
        f1t: `Editor visual (no-code)`,
        f1p: `Compón comandos, embeds, flujos y recorridos con el ratón, con una vista previa fiel de Discord en directo.`,
        f2t: `Automatizaciones`,
        f2p: `Bienvenida, autorrol, niveles, antispam, anti-raid, tickets: activa un escenario con un clic, sin código.`,
        f3t: `Cuestionarios y evaluaciones`,
        f3p: `Preguntas de opción múltiple, puntos, notas de corte y certificados emitidos automáticamente.`,
        f4t: `Seguimiento de alumnos`,
        f4p: `Progreso, puntuaciones y última actividad: cada alumno se mide y se exporta con un clic.`,
        f5t: `Analítica unificada`,
        f5p: `Comandos ejecutados, tasas de finalización, actividad por bot: decisiones, no adivinanzas.`,
        f6t: `Equipo y API`,
        f6p: `Invita a tus colaboradores, asigna roles y conecta la API y los webhooks a tus propias herramientas.`,
        f7t: `Editor de código (JavaScript)`,
        f7p: `Escribe tus scripts como en un estudio real: comandos, mensajes, eventos y tareas programadas, con registros y prueba en directo.`,
        f8t: `Asistentes de IA`,
        f8p: `Describe con tus palabras lo que quieres: la IA prepara el flujo, el ajuste o el código, y tú lo revisas.`,
        f9t: `Documentación y ayuda`,
        f9p: `Documentación integrada que explica cada bloque, cada automatización y cada error con palabras sencillas.`,
      },
      security: {
        eyebrow: `Confianza y seguridad`,
        title: `Un estudio claro, sin sorpresas desagradables.`,
        lead: `Sin tarjeta bancaria, sin cargos ocultos y sin reventa de datos. Tú mantienes el control de tu cuenta, tus créditos y tus creaciones.`,
        badge: `Nivel de seguridad: reforzado`,
        panelTitle: `Protecciones reales, no promesas.`,
        panelText: `El estudio aplica las buenas prácticas de seguridad web: cifrado de los tokens de Discord, sesiones protegidas, aislamiento de cuentas, control de origen y limitación de peticiones.`,
        note: `Este nivel describe las medidas técnicas actualmente en marcha. No se reclama ninguna certificación externa.`,
        p1b: `Tokens de Discord`,
        p1s: `Cifrados con AES-256-GCM y nunca se muestran de nuevo en claro.`,
        p2b: `Sesiones`,
        p2s: `Cookies HttpOnly, SameSite y Secure en HTTPS, con caducidad.`,
        p3b: `Cuentas aisladas`,
        p3s: `Cada usuario solo ve sus bots, cursos y datos.`,
        p4b: `Protección de peticiones`,
        p4s: `Control de origen, CSP, HSTS y limitación de peticiones.`,
        c1t: `Sin tarjeta bancaria`,
        c1p: `Empiezas gratis. Los planes se activan con créditos, sin cargos automáticos.`,
        c2t: `Tus créditos siguen siendo tuyos`,
        c2p: `Tu saldo no desaparece solo. Ves cada ganancia y cada compra en Facturación.`,
        c3t: `Tus datos están aislados`,
        c3p: `Cada cuenta tiene su propio espacio. Tus creaciones nunca se mezclan con las de otro usuario.`,
        c4t: `Inicio de sesión protegido`,
        c4p: `Sin contraseña que recordar: código por email o Google, con límite de intentos.`,
        c5t: `Exportación y transparencia`,
        c5p: `Puedes exportar tus datos en JSON y consultar el uso de tu plan en cualquier momento.`,
        c6t: `Sin cifras falsas`,
        c6p: `Las estadísticas de tu estudio vienen de tu actividad real, no de datos inventados.`,
      },
      templates: {
        eyebrow: `Plantillas listas`,
        title: `Empieza con una plantilla y personalízalo todo.`,
        lead: `Bots completos — no-code o con scripts — y cursos listos para usar: duplica, adapta tu marca y publica.`,
        kickerBot: `Bot de Discord`,
        kickerCourse: `Curso`,
        t1: `Comunidad y bienvenida`,
        t1p: `Bienvenida personalizada, autorrol, niveles y panel de tickets.`,
        t1m1: `12 comandos`,
        t1m2: `5 automatizaciones`,
        t2: `Onboarding de producto`,
        t2p: `3 módulos, 9 lecciones, cuestionario final y certificado automático.`,
        t2m1: `3 módulos`,
        t2m2: `Cuestionario corregido`,
        t3: `Moderación avanzada`,
        t3p: `Antispam, antirraid, sanciones progresivas y registro de acciones.`,
        t3m1: `9 comandos`,
        t3m2: `4 automatizaciones`,
      },
      steps: {
        eyebrow: `Cómo funciona`,
        title: `Tres pasos, cero fricción.`,
        s1t: `Crea tu cuenta`,
        s1p: `Entra con Google o recibe un código de 6 cifras por email. Sin contraseña que recordar.`,
        s2t: `Elige una plantilla`,
        s2p: `Bot comunitario, moderación, onboarding o un script listo para editar: parte de una base sólida y adáptala a tu mundo.`,
        s3t: `Publica y sigue`,
        s3p: `Activa tus automatizaciones, publica tus cursos y sigue el progreso en tiempo real.`,
      },
      pricing: {
        eyebrow: `Precios en créditos`,
        title: `Un precio simple. Toda la plataforma.`,
        lead: `Empieza gratis. Todos los planes se activan con créditos, sin tarjeta y sin compromiso.`,
        perMonth: `créditos / mes`,
        perMonthOne: `crédito / mes`,
        freeName: `Gratis`,
        freeDesc: `Para descubrir el estudio y lanzar un primer bot.`,
        freeCta: `Empezar`,
        essentialName: `Esencial`,
        essentialDesc: `Para animar una comunidad activa.`,
        essentialCta: `Elegir Esencial`,
        proName: `Pro`,
        proDesc: `Para comunidades activas y formadores independientes.`,
        proCta: `Elegir Pro`,
        studioName: `Studio`,
        studioDesc: `Para equipos y centros de formación.`,
        studioCta: `Elegir Studio`,
        free: [`5 bots de Discord`, `5 cursos`, `250 alumnos`, `100 comandos por bot`, `AutoMod y escudo antibots`, `30 créditos de regalo + recompensa diaria`, `Certificados y exportación JSON`],
        essential: [`20 bots de Discord`, `40 cursos`, `3 000 alumnos`, `200 comandos por bot`, `AutoMod avanzado y antibots`, `Certificados y exportaciones`, `Webhooks simples`, `Recompensa diaria +15`],
        pro: [`60 bots de Discord`, `200 cursos`, `15 000 alumnos`, `400 comandos por bot`, `Webhooks ilimitados y API`, `Marca blanca`, `Recompensa diaria +30`, `Soporte en 24 h`],
        studio: [`Bots y cursos ilimitados`, `Alumnos ilimitados`, `600 comandos por bot`, `Marca blanca`, `API avanzada y exportaciones programadas`, `Auditoría de seguridad y onboarding`, `Recompensa diaria +60`, `SLA de 4 h y soporte dedicado`],
      },
      cta: {
        badge: `Cuenta nueva: 14 días de Pro gratis`,
        title: `Tu estudio te espera.`,
        lead: `Crea tu primer bot —sin código o en JavaScript— y tu primer curso en menos de dos minutos.`,
        open: `Abrir KyllBot Studio`,
        back: `Ver las funciones otra vez`,
      },
      footer: {
        about: `El estudio todo en uno para tus bots de Discord (sin código o en JavaScript) y tus cursos interactivos.`,
        product: `Producto`,
        resources: `Recursos`,
        company: `Empresa`,
        documentation: `Documentación`,
        help: `Centro de ayuda`,
        status: `Estado del servicio`,
        whatsNew: `Novedades`,
        aboutLink: `Sobre nosotros`,
        privacy: `Privacidad`,
        terms: `Condiciones`,
        contact: `Contacto`,
        rights: `KyllBot Studio. Todos los derechos reservados.`,
        tagline: `Diseñado para creadores y formadores.`,
      },
    },
  },
};

/* ------------------------------------------------------------------ */
/* moteur                                                              */
/* ------------------------------------------------------------------ */

const I18N_FLAT = {};
for (const [code, dict] of Object.entries(I18N)) {
  const flat = {};
  const walk = (prefix, node) => {
    for (const [key, value] of Object.entries(node)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) walk(path, value);
      else flat[path] = value;
    }
  };
  walk('', dict);
  I18N_FLAT[code] = flat;
}

let i18nCurrent = null;

function i18nNormalize(code) {
  const value = String(code || '').trim().toLowerCase().slice(0, 2);
  return I18N_LANGUAGES.some((lang) => lang.code === value) ? value : null;
}

function i18nStored() {
  try {
    return i18nNormalize(localStorage.getItem(I18N_KEY));
  } catch {
    return null;
  }
}

function i18nBrowser() {
  const list = Array.isArray(navigator.languages) && navigator.languages.length ? navigator.languages : [navigator.language];
  for (const entry of list) {
    const code = i18nNormalize(entry);
    if (code) return code;
  }
  return null;
}

function i18nLang() {
  if (!i18nCurrent) i18nCurrent = i18nStored() || i18nBrowser() || I18N_DEFAULT;
  return i18nCurrent;
}

function i18nLookup(key, lang) {
  const flat = I18N_FLAT[lang] || {};
  if (Object.prototype.hasOwnProperty.call(flat, key)) return flat[key];
  const indexed = String(key).match(/^(.*)\.(\d+)$/);
  if (indexed && Array.isArray(flat[indexed[1]])) return flat[indexed[1]][Number(indexed[2])];
  return undefined;
}

function i18nT(key, vars) {
  const lang = i18nLang();
  const value = i18nLookup(key, lang) ?? i18nLookup(key, I18N_DEFAULT) ?? key;
  if (!vars || typeof value !== 'string') return value;
  return value.replace(/\{(\w+)\}/g, (match, name) => (Object.prototype.hasOwnProperty.call(vars, name) ? vars[name] : match));
}

function i18nList(key) {
  const value = i18nLookup(key, i18nLang()) ?? i18nLookup(key, I18N_DEFAULT);
  return Array.isArray(value) ? value : [];
}

function i18nApply(root) {
  const scope = root && typeof root.querySelectorAll === 'function' ? root : document;
  const lang = i18nLang();
  if (document.documentElement) document.documentElement.lang = lang;
  scope.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = i18nT(el.dataset.i18n);
  });
  scope.querySelectorAll('[data-i18n-html]').forEach((el) => {
    el.innerHTML = i18nT(el.dataset.i18nHtml);
  });
  scope.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', i18nT(el.dataset.i18nPlaceholder));
  });
  scope.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', i18nT(el.dataset.i18nTitle));
  });
  scope.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', i18nT(el.dataset.i18nAria));
  });
  scope.querySelectorAll('[data-i18n-select]').forEach((el) => {
    el.value = lang;
  });
}

function i18nSetLang(code, options = {}) {
  const next = i18nNormalize(code) || I18N_DEFAULT;
  i18nCurrent = next;
  if (options.persist !== false) {
    try {
      localStorage.setItem(I18N_KEY, next);
    } catch {
      /* stockage indisponible : la langue reste valable pour la page */
    }
  }
  i18nApply(options.root);
  document.dispatchEvent(new CustomEvent('kyllbot:lang', { detail: { lang: next } }));
  return next;
}

function i18nSelectHtml(attrs = '') {
  const current = i18nLang();
  const options = I18N_LANGUAGES
    .map((lang) => `<option value="${lang.code}" ${lang.code === current ? 'selected' : ''}>${lang.flag} ${lang.label}</option>`)
    .join('');
  return `<select ${attrs} data-i18n-select>${options}</select>`;
}

document.addEventListener('change', (event) => {
  const target = event.target;
  if (!target || !target.matches || !target.matches('[data-i18n-select]')) return;
  i18nSetLang(target.value);
});

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => i18nApply());
else i18nApply();
