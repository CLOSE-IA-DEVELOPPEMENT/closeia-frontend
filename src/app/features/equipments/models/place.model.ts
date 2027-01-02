/** Lieu de l’établissement : x mètres vers l’est et y mètres vers le nord depuis l’entrée. */
export interface Place {
  id: string;
  code: string;
  name: string;
  description: string;
  x: number;
  y: number;
  floor: number;
  /** Taille de la salle en mètres (est-ouest, nord-sud) ; null si elle n’est pas connue. */
  width: number | null;
  depth: number | null;
}

export type PlacePayload = Omit<Place, 'id'>;
/** Le code reste celui du QR déjà imprimé. */
export type PlaceUpdate = Partial<Omit<Place, 'id' | 'code'>>;
