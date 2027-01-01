/** Lieu de l’établissement : x mètres vers l’est et y mètres vers le nord depuis l’entrée. */
export interface Place {
  id: string;
  code: string;
  name: string;
  description: string;
  x: number;
  y: number;
  floor: number;
}

export type PlacePayload = Omit<Place, 'id'>;
