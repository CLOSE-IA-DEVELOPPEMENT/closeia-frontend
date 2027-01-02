import type { IconName } from '../../../shared/ui/icon/icon';

export interface PlaceKind {
  icon: IconName;
  color: string;
}

/** Le premier mot reconnu dans le nom donne l’icône : « Salle informatique » est d’abord un lieu informatique. */
const KINDS: readonly [RegExp, PlaceKind][] = [
  [/\b(entree|accueil|portail|hall|reception)/, { icon: 'door', color: '#1f7a50' }],
  [/\b(infirmerie|sante|medical)/, { icon: 'medical', color: '#b3303a' }],
  [/\b(biblio|cdi\b|library)/, { icon: 'book', color: '#7b4fb5' }],
  [/\b(labo)/, { icon: 'flask', color: '#0e7c86' }],
  [/\b(informatique|ordinateur|computer|serveur)/, { icon: 'monitor', color: '#0e7c86' }],
  [/\b(cantine|restaurant|cafeteria|refectoire|canteen)/, { icon: 'utensils', color: '#b34d27' }],
  [/\b(vie scolaire|etudiant|club|reunion)/, { icon: 'users', color: '#286fc0' }],
  [
    /\b(secretariat|administration|bureau|scolarite|direction|comptabilite|office)/,
    { icon: 'briefcase', color: '#286fc0' },
  ],
  [/\b(salle|amphi|classe|room|classroom)/, { icon: 'presentation', color: '#0e7c86' }],
];
const OTHER: PlaceKind = { icon: 'mapPin', color: '#4b6078' };

/** Icône et couleur d’un lieu, d’après son nom. */
export function placeKind(name: string): PlaceKind {
  const text = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return KINDS.find(([words]) => words.test(text))?.[1] ?? OTHER;
}
