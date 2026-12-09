import type { WordCategory, WordPair } from './types';

// ── Headphone challenge: main word database (110 words) ─────

export const DEFAULT_CATEGORIES: WordCategory[] = [
  {
    id: 'social',
    name: 'Social Media & Digital Communication',
    emoji: '📱',
    enabled: true,
    words: [
      'TikTok', 'Instagram', 'Facebook', 'Like', 'Follow', 'Photo', 'Video', 'Story', 'Comment', 'Share',
      'Hashtag', 'Influenceur', 'Abonné', 'Publication', 'Algorithme', "Fil d'actualité", 'Réseaux sociaux',
      'Publicité', 'Buzz', 'Notification', 'Direct', 'Podcast', 'Montage vidéo', 'Filtre', 'Viral',
    ],
  },
  {
    id: 'finance',
    name: 'Accounting & Finance',
    emoji: '📊',
    enabled: true,
    words: [
      'Comptable', 'Expert-comptable', 'Commissaire aux comptes', 'Audit', 'Facture', 'Bilan', 'Trésorerie',
      'Débit', 'Crédit', 'TVA', 'Impôt', 'Salaire', 'Budget', 'Bénéfice', 'Perte', "Chiffre d'affaires",
      'Amortissement', 'Provision', 'Actif', 'Passif', 'Fournisseur', 'Client', 'Banque', 'Rapprochement bancaire',
      'Déclaration fiscale', 'États financiers', 'Capital', 'Stock', 'Résultat net', 'Liquidité',
      'Recette', 'Dépense', 'Créancier', 'Débiteur', 'TVA collectée', 'TVA déductible', 'Journal comptable',
      'Grand livre', 'Balance comptable', 'Exercice comptable', 'Charges', 'Produits', 'Immobilisation',
      'Échéance', 'Pénalité', 'Redressement fiscal', 'Contrôle fiscal', 'Cotisation', 'Prêt bancaire',
      'Crédit fournisseur',
    ],
  },
  {
    id: 'business',
    name: 'Professional Life & Business',
    emoji: '💼',
    enabled: true,
    words: [
      'Réunion', 'Bureau', 'Entreprise', 'Associé', 'Entrepreneur', 'Secrétaire', 'Directeur', 'Signature',
      'Contrat', 'Dossier', 'Archive', 'Document', 'Cachet', 'Échéancier', 'Retraite',
    ],
  },
  {
    id: 'fun',
    name: 'Everyday & Fun Words',
    emoji: '☕',
    enabled: true,
    words: [
      'Calculatrice', 'Agrafeuse', 'Imprimante', 'Scanner', 'Clavier', 'Souris', 'Mot de passe', 'Café',
      'Retard', 'Panique', 'Réveil', 'Lunettes', 'Téléphone', 'Ordinateur', 'Papier', 'Stylo', 'Réclamation',
      'Erreur', 'Stress', 'Deadline',
    ],
  },
];

// ── Mr White secret word pairs ──────────────────────────────

export const DEFAULT_WORD_PAIRS: WordPair[] = [
  { civilian: 'Amortissement', undercover: 'Provisions' },
  { civilian: 'TikTok', undercover: 'LinkedIn' },
  { civilian: 'Cabinet', undercover: 'Entreprise' },
];

/** Extra pairs used by the "randomize" buttons. */
export const WORD_PAIR_POOL: WordPair[] = [
  ...DEFAULT_WORD_PAIRS,
  { civilian: 'Facture', undercover: 'Devis' },
  { civilian: 'Banque', undercover: 'Assurance' },
  { civilian: 'Audit', undercover: 'Contrôle fiscal' },
  { civilian: 'Salaire', undercover: 'Prime' },
  { civilian: 'Instagram', undercover: 'Snapchat' },
  { civilian: 'Café', undercover: 'Thé' },
  { civilian: 'Bilan', undercover: 'Compte de résultat' },
  { civilian: 'Stylo', undercover: 'Crayon' },
  { civilian: 'Réunion', undercover: 'Conférence' },
  { civilian: 'Stagiaire', undercover: 'Apprenti' },
  { civilian: 'Excel', undercover: 'Calculatrice' },
  { civilian: 'Vacances', undercover: 'Congé maladie' },
];
