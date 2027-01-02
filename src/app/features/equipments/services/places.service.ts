import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Place, PlacePayload, PlaceUpdate } from '../models/place.model';

@Injectable({ providedIn: 'root' })
export class PlacesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/ar/places`;

  list(): Observable<Place[]> {
    return this.http.get<Place[]>(this.base);
  }

  create(payload: PlacePayload): Observable<Place> {
    return this.http.post<Place>(this.base, payload);
  }

  update(id: string, changes: PlaceUpdate): Observable<Place> {
    return this.http.patch<Place>(`${this.base}/${id}`, changes);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Image SVG du QR code. */
  qrCode(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/${id}/qr`, { responseType: 'blob' });
  }
}
