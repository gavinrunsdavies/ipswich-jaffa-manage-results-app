import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AppUser } from '../models';
import { WORDPRESS_API_ROOT } from './api.service';

interface LoginResponse {
  user_display_name?: string;
  token: string;
  data?: {
    display_name?: string;
  };
}

interface StoredGlobals {
  currentUser?: AppUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly storageKey = 'globals';
  private readonly currentUser = signal<AppUser | null>(this.readUser());
  readonly user = this.currentUser.asReadonly();

  constructor(private readonly http: HttpClient) {}

  get token(): string | null {
    const user = this.currentUser();
    if (user && this.isTokenExpired(user.token)) {
      this.logout();
      return null;
    }
    return user?.token ?? null;
  }

  get isAuthenticated(): boolean {
    return this.token !== null;
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${WORDPRESS_API_ROOT}jwt-auth/v1/token`, {
        username,
        password
      })
      .pipe(tap(response => {
        if (this.isTokenExpired(response.token)) {
          throw new Error('The login service returned an invalid or expired token.');
        }
        const user: AppUser = {
          username,
          name: response.data?.display_name ?? response.user_display_name ?? username,
          token: response.token
        };
        localStorage.setItem(this.storageKey, JSON.stringify({ currentUser: user }));
        this.currentUser.set(user);
      }));
  }

  logout(): void {
    this.removeStoredUser();
    this.currentUser.set(null);
  }

  private readUser(): AppUser | null {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return null;

      const stored = JSON.parse(raw) as StoredGlobals;
      const user = stored.currentUser;
      if (!user || typeof user.username !== 'string' || typeof user.name !== 'string' ||
          typeof user.token !== 'string' || this.isTokenExpired(user.token)) {
        this.removeStoredUser();
        return null;
      }
      return user;
    } catch (error) {
      console.warn('Unable to restore saved authentication data; signing out.', error);
      this.removeStoredUser();
      return null;
    }
  }

  private isTokenExpired(token: string): boolean {
    if (typeof token !== 'string') return true;
    const payload = token.split('.')[1];
    if (!payload) return true;

    try {
      const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
      const claims = JSON.parse(atob(padded)) as { exp?: unknown };
      return typeof claims.exp !== 'number' || claims.exp <= Date.now() / 1000;
    } catch {
      return true;
    }
  }

  private removeStoredUser(): void {
    try {
      localStorage.removeItem(this.storageKey);
    } catch (error) {
      console.warn('Unable to clear saved authentication data.', error);
    }
  }
}
