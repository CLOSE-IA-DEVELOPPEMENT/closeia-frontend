/**
 * Marque un texte français écrit dans un fichier TypeScript, pour que « npm run i18n » le trouve.
 * Ne traduit rien : c'est le pipe « transloco » du template qui s'en charge.
 */
export const t = (text: string): string => text;
