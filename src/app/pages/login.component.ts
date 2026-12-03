import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { PageState } from '../page-state';

@Component({
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="login-card card">
      <p class="eyebrow">Ipswich JAFFA RC</p>
      <h1>Sign in</h1>
      <p>Use your Ipswich JAFFA WordPress account.</p>
      @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
      <form (ngSubmit)="login()">
        <label>Username
          <input name="username" [(ngModel)]="username" autocomplete="username" required>
        </label>
        <label>Password
          <input name="password" [(ngModel)]="password" type="password" autocomplete="current-password" required>
        </label>
        <button class="primary" type="submit" [disabled]="loading || !username || !password">
          {{ loading ? 'Signing in…' : 'Login' }}
        </button>
      </form>
    </section>
  `
})
export class LoginComponent extends PageState {
  username = '';
  password = '';
  loading = false;

  constructor(
    private readonly auth: AuthService,
    private readonly route: ActivatedRoute,
    private readonly router: Router
  ) {
    super();
    if (auth.user()) void router.navigate(['/']);
  }

  login(): void {
    this.clearMessages();
    this.loading = true;
    this.auth.login(this.username, this.password).subscribe({
      next: () => {
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        void this.router.navigateByUrl(returnUrl?.startsWith('/') ? returnUrl : '/');
      },
      error: error => {
        this.loading = false;
        this.showError(error);
      },
      complete: () => {
        this.loading = false;
      }
    });
  }
}
