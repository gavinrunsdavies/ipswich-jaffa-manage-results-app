import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/">Ipswich JAFFA <span>Results Management</span></a>
      @if (auth.user(); as user) {
        <nav aria-label="Main navigation">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Home</a>
          <a routerLink="/events" routerLinkActive="active">Events</a>
          <a routerLink="/races" routerLinkActive="active">Races</a>
          <a routerLink="/meetings" routerLinkActive="active">Meetings</a>
          <a routerLink="/volunteers" routerLinkActive="active">Volunteers</a>
          <a routerLink="/runners" routerLinkActive="active">Runners</a>
          <a routerLink="/results" routerLinkActive="active">Results</a>
          <a routerLink="/rotm" routerLinkActive="active">Runner of the Month</a>
        </nav>
        <div class="user-actions">
          <span>Hello {{ user.name }}</span>
          <button class="link-button" type="button" (click)="logout()">Logout</button>
        </div>
      }
    </header>
    <main class="page">
      <router-outlet />
    </main>
    <footer><a href="https://www.ipswichjaffa.org.uk" target="_blank" rel="noopener">www.ipswichjaffa.org.uk</a> · Ipswich JAFFA Results Management</footer>
  `
})
export class AppComponent {
  constructor(readonly auth: AuthService, private readonly router: Router) {}

  logout(): void {
    this.auth.logout();
    void this.router.navigate(['/login']);
  }
}
