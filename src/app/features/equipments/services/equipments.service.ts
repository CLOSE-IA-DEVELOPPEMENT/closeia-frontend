import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { Equipment, EquipmentPayload } from '../models/equipment.model';

@Injectable({ providedIn: 'root' })
export class EquipmentsService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  list(spaceId: string): Observable<Equipment[]> {
    return this.http.get<Equipment[]>(`${this.base}/spaces/${spaceId}/equipments`);
  }

  create(spaceId: string, payload: EquipmentPayload): Observable<Equipment> {
    return this.http.post<Equipment>(`${this.base}/spaces/${spaceId}/equipments`, payload);
  }

  update(id: string, payload: EquipmentPayload): Observable<Equipment> {
    return this.http.patch<Equipment>(`${this.base}/equipments/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/equipments/${id}`);
  }

  /** Image SVG du QR code. */
  qrCode(id: string): Observable<Blob> {
    return this.http.get(`${this.base}/equipments/${id}/qr`, { responseType: 'blob' });
  }
}
