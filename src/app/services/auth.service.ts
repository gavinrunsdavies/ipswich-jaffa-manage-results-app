import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { AppUser } from '../models';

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
    return this.currentUser()?.token ?? null;
  }

  login(username: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>('https://www.ipswichjaffa.org.uk/wp-json/jwt-auth/v1/token', {
        username,
        password
      })
      .pipe(tap(response => {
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
    localStorage.removeItem(this.storageKey);
    this.currentUser.set(null);
  }

  private readUser(): AppUser | null {
    const raw = localStorage.getItem(this.storageKey);
    if (!raw) return null;
    const stored = JSON.parse(raw) as StoredGlobals;
    return stored.currentUser ?? null;
  }
}
