/**
 * Vérification anti-arnaque des modèles (bots, commandes, flux, formations).
 * Le score part de 100 et baisse à chaque signal détecté dans le contenu réel
 * du modèle : textes de commandes, embeds, blocs de flux, leçons et quiz.
 */

const SCAN_LIMIT = 120000;

const LABELS = {
  safe: 'Vérifié',
  caution: 'À vérifier',
  danger: 'Arnaque probable',
};

const RULES = [
  {
    id: 'token-theft',
    severity: 'danger',
    weight: 60,
    label: 'Demande un token ou un mot de passe',
    detail: 'Le modèle réclame un token Discord, un mot de passe ou un code de connexion : personne de légitime ne demande ça.',
    test: /(?:envoie|donne|partage|colle|écris|ecris)[^.\n]{0,40}(?:token|jeton|mot de passe|password|identifiants?|2fa|double authentification|code de secours)|(?:ton|votre)\s+(?:token|mot de passe|password)\b/i,
  },
  {
    id: 'credential-form',
    severity: 'danger',
    weight: 50,
    label: 'Réclame des identifiants',
    detail: 'Le contenu demande de saisir un mot de passe, un code 2FA ou une phrase secrète : c’est du vol de compte.',
    test: /(?:donne|envoie|écris|ecris|tape|saisis|confirme|vérifie|verifie)[^.\n]{0,50}(?:mot de passe|password|2fa|double authentification|code de secours|phrase secrète|seed phrase)|(?:mot de passe|password)\s*(?::|=)\s*\S/i,
  },
  {
    id: 'credential-topic',
    severity: 'caution',
    weight: 10,
    label: 'Sujet sensible : identifiants',
    detail: 'Le contenu parle de mots de passe ou de 2FA : vérifie que c’est bien pour expliquer comment se protéger.',
    test: /\b(?:mot de passe|password|2fa|double authentification|code de secours)\b/i,
  },
  {
    id: 'free-nitro',
    severity: 'danger',
    weight: 45,
    label: 'Promesse de Nitro gratuit',
    detail: '« Nitro gratuit », « cadeau Steam » : ce sont presque toujours des arnaques qui vident les comptes.',
    test: /nitro\s*(?:gratuit|free)|free\s*nitro|gratuit[^.\n]{0,25}nitro|steam\s*gift|cadeau\s*steam/i,
  },
  {
    id: 'payment',
    severity: 'danger',
    weight: 45,
    label: 'Demande un paiement hors crédits',
    detail: 'Le modèle demande une carte bancaire, un virement, du crypto ou un portefeuille : un modèle ne doit jamais réclamer d’argent réel.',
    test: /\b(?:paypal|numéro de carte|carte bancaire|cvv|iban|western union|virement|bitcoin|ethereum|usdt|crypto|wallet|portefeuille crypto|airdrop)\b/i,
  },
  {
    id: 'raid-tool',
    severity: 'danger',
    weight: 55,
    label: 'Outil de raid ou de destruction',
    detail: 'Le contenu promet de détruire un serveur, de bannir tout le monde ou de spammer en masse.',
    test: /\b(?:nuke|raid\s*(?:tool|bot|serveur)|mass\s*dm|ban\s*all|bannir tout le monde|supprimer tous les salons|destroy|doxx?)\b/i,
  },
  {
    id: 'hidden-content',
    severity: 'danger',
    weight: 30,
    label: 'Contenu caché dans le texte',
    detail: 'Le texte contient des caractères invisibles ou un pavé illisible : le contenu réel n’est pas celui qu’on lit.',
    test: /\u200b|\u200c|\u200d|\u2060|\ufeff|\u202e/,
  },
  {
    id: 'short-link',
    severity: 'caution',
    weight: 30,
    label: 'Lien raccourci',
    detail: 'Les liens raccourcis cachent la vraie destination : préfère un lien clair et vérifiable.',
    test: /(?:bit\.ly|tinyurl|cutt\.ly|is\.gd|shorturl|rebrand\.ly|ow\.ly|buff\.ly|linktr\.ee)/i,
  },
  {
    id: 'invite-link',
    severity: 'caution',
    weight: 22,
    label: 'Invitation Discord externe',
    detail: 'Le modèle envoie vers un autre serveur Discord : vérifie que c’est bien le tien.',
    test: /discord\.(?:gg|com\/invite)\//i,
  },
  {
    id: 'telegram',
    severity: 'caution',
    weight: 28,
    label: 'Renvoi vers Telegram ou WhatsApp',
    detail: 'Les arnaques déplacent souvent la conversation hors de Discord : vérifie avant d’installer.',
    test: /(?:t\.me|telegram\.me|wa\.me|whatsapp\.com\/channel)/i,
  },
  {
    id: 'external-link',
    severity: 'caution',
    weight: 16,
    label: 'Lien externe',
    detail: 'Le contenu envoie les membres vers un site externe : vérifie qu’il est fiable.',
    test: /https?:\/\//i,
  },
  {
    id: 'money-claim',
    severity: 'caution',
    weight: 30,
    label: 'Promesse d’argent facile',
    detail: '« Gagne de l’argent facile », « investissement garanti » : aucune communauté sérieuse ne promet ça.',
    test: /(?:argent facile|gain garanti|rendement garanti|investis\s+(?:et|pour)|deviens riche|gagne[rz]?\s+(?:de l['’]argent|des (?:centaines|milliers)))/i,
  },
  {
    id: 'admin-grab',
    severity: 'caution',
    weight: 26,
    label: 'Rôle administrateur donné automatiquement',
    detail: 'Un flux ou une automatisation donne un rôle très puissant : vérifie à qui.',
    test: /(?:r[ôo]le|role)\s*(?::|=|«|"|'')?\s*(?:admin|administrateur)\b|(?:admin|administrateur|administrator)\s*(?::|=|«|")\s*\S/i,
  },
  {
    id: 'mass-mention',
    severity: 'caution',
    weight: 18,
    label: 'Mention générale répétée',
    detail: 'Le modèle mentionne @everyone ou @here : à garder seulement pour de vraies annonces.',
    test: /@everyone|@here/i,
  },
];

function collectText(value, parts, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return;
  if (typeof value === 'string') {
    if (value.trim()) parts.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value.slice(0, 200)) collectText(entry, parts, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const entry of Object.values(value)) collectText(entry, parts, depth + 1);
  }
}

function contentSize(kind, snapshot) {
  const source = snapshot || {};
  if (kind === 'commands') return (source.commands || []).length;
  if (kind === 'bot') return (source.commands || []).length + (source.flows || []).length;
  if (kind === 'flow') return (source.blocks || []).length;
  return (source.modules || []).reduce(
    (sum, module) => sum + (module.lessons || []).length + (module.title ? 1 : 0),
    0,
  );
}

export function analyzeTemplate({ kind = 'bot', snapshot = null, name = '', description = '', price = 0 } = {}) {
  const parts = [name, description];
  collectText(snapshot, parts);
  const text = parts.join('\n').slice(0, SCAN_LIMIT);

  const flags = RULES.filter((rule) => rule.test.test(text)).map((rule) => ({
    id: rule.id,
    label: rule.label,
    detail: rule.detail,
    severity: rule.severity,
    weight: rule.weight,
  }));

  const size = contentSize(kind, snapshot);
  if (Number(price) > 0 && size < 2) {
    flags.push({
      id: 'empty-paid',
      label: 'Modèle payant presque vide',
      detail: 'Un modèle payant doit contenir un vrai contenu : ajoute les commandes, blocs ou leçons avant de le vendre.',
      severity: 'caution',
      weight: 32,
    });
  }
  const hiddenChars = /[\u200b-\u200f\u2060\ufeff]/.test(String(name) + String(description));
  if (hiddenChars) {
    flags.push({
      id: 'hidden-title',
      label: 'Titre ou description avec caractères invisibles',
      detail: 'Le nom ou la description contient des caractères invisibles : réécris-les en texte normal.',
      severity: 'caution',
      weight: 20,
    });
  }

  const penalty = flags.reduce((sum, flag) => sum + flag.weight, 0);
  const score = Math.max(0, Math.min(100, 100 - penalty));
  const hasDanger = flags.some((flag) => flag.severity === 'danger');
  const level = hasDanger || score < 45 ? 'danger' : score < 75 ? 'caution' : 'safe';

  return {
    score,
    level,
    label: LABELS[level],
    flags,
    checkedAt: new Date().toISOString(),
    contentSize: size,
    canPublish: level !== 'danger',
  };
}

export function trustFromSnapshot(template = {}) {
  return analyzeTemplate({
    kind: template.kind,
    snapshot: template.snapshot,
    name: template.name,
    description: template.description,
    price: template.price,
  });
}
