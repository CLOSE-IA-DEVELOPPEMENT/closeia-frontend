import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { t } from '../i18n/t';
import { DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Auth } from '../auth/auth';

export type NotificationKind = 'info' | 'success' | 'warning' | 'danger';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  /** Page du portail à ouvrir, si l'alerte en concerne une. */
  link?: string | null;
  createdAt: Date;
  read: boolean;
}

interface NotificationApiItem extends Omit<AppNotification, 'createdAt'> {
  createdAt: string;
}

interface NotificationListResponse {
  data: NotificationApiItem[];
  unreadCount: number;
}

/** Fréquence de vérification des nouvelles alertes, quand l'onglet est visible. */
const REFRESH_MS = 60_000;

const EMPTY: NotificationListResponse = { data: [], unreadCount: 0 };

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(Auth);

  private readonly _items = signal<AppNotification[]>([]);
  private readonly _unreadCount = signal(0);

  readonly items = this._items.asReadonly();
  readonly unreadCount = this._unreadCount.asReadonly();
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  private activeUserId: string | null = null;
  private requestGeneration = 0;

  constructor() {
    effect(() => {
      const userId = this.auth.user()?.id ?? null;
      if (userId === this.activeUserId) return;
      this.activeUserId = userId;
      this.requestGeneration += 1;
      this.loading.set(false);
      if (userId) {
        this.load();
      } else {
        this._items.set([]);
        this._unreadCount.set(0);
        this.error.set(null);
      }
    });

    const refresh = () => {
      if (document.visibilityState === 'visible') this.load(true);
    };
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    });
  }

  /** « silent » : actualisation automatique, sans message si le réseau est coupé. */
  load(silent = false): void {
    if (!this.activeUserId || this.loading()) return;
    this.loading.set(true);
    if (!silent) this.error.set(null);
    const generation = this.requestGeneration;
    this.http.get<NotificationListResponse>(`${environment.apiUrl}/notifications`).subscribe({
      next: (response) => {
        if (generation !== this.requestGeneration) return;
        this.setResponse(response);
        this.error.set(null);
        this.loading.set(false);
      },
      error: (error: unknown) => {
        if (generation !== this.requestGeneration) return;
        if (!silent) this.error.set(this.messageFrom(error));
        this.loading.set(false);
      },
    });
  }

  markRead(id: string): void {
    const userId = this.activeUserId;
    if (!userId || !this._items().some((item) => item.id === id && !item.read)) return;
    this.http.patch<void>(`${environment.apiUrl}/notifications/${id}/read`, {}).subscribe({
      next: () => {
        if (this.activeUserId !== userId) return;
        const wasUnread = this._items().some((item) => item.id === id && !item.read);
        this._items.update((items) =>
          items.map((item) => (item.id === id ? { ...item, read: true } : item)),
        );
        if (wasUnread) {
          this._unreadCount.update((count) => Math.max(0, count - 1));
        }
      },
      error: (error: unknown) => {
        if (this.activeUserId === userId) this.error.set(this.messageFrom(error));
      },
    });
  }

  markAllRead(): void {
    const userId = this.activeUserId;
    if (!userId || this.unreadCount() === 0) return;
    this.http.patch<void>(`${environment.apiUrl}/notifications/read-all`, {}).subscribe({
      next: () => {
        if (this.activeUserId !== userId) return;
        this._items.update((items) => items.map((item) => ({ ...item, read: true })));
        this._unreadCount.set(0);
      },
      error: (error: unknown) => {
        if (this.activeUserId === userId) this.error.set(this.messageFrom(error));
      },
    });
  }

  clear(): void {
    const userId = this.activeUserId;
    if (!userId) return;
    this.http.delete<void>(`${environment.apiUrl}/notifications`).subscribe({
      next: () => {
        if (this.activeUserId === userId) this.setResponse(EMPTY);
      },
      error: (error: unknown) => {
        if (this.activeUserId === userId) this.error.set(this.messageFrom(error));
      },
    });
  }

  private setResponse(response: NotificationListResponse): void {
    this._items.set(
      response.data.map((item) => ({ ...item, createdAt: new Date(item.createdAt) })),
    );
    this._unreadCount.set(response.unreadCount);
  }

  private messageFrom(error: unknown): string {
    if (error instanceof HttpErrorResponse && error.status === 0) {
      return t('Le service de notifications est momentanément inaccessible.');
    }
    return t('Impossible de mettre à jour les notifications. Réessayez.');
  }
}
