import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AiModelsOverview } from '../models/ai-model.model';

@Injectable({ providedIn: 'root' })
export class AiModelsService {
  private readonly http = inject(HttpClient);
  private readonly endpoint = `${environment.apiUrl}/admin/ai-models`;

  overview(): Observable<AiModelsOverview> {
    return this.http.get<AiModelsOverview>(this.endpoint);
  }

  change(modelId: string): Observable<unknown> {
    return this.http.put(`${this.endpoint}/current`, { modelId });
  }
}
