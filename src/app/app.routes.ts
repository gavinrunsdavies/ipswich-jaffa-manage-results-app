import { Routes } from '@angular/router';
import { HomeComponent } from './pages/home.component';
import { LoginComponent } from './pages/login.component';
import { authGuard } from './services/auth.guard';

export const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { path: '', component: HomeComponent, canActivate: [authGuard] },
  {
    path: 'events',
    loadComponent: () => import('./pages/events.component').then(module => module.EventsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'races',
    loadComponent: () => import('./pages/races.component').then(module => module.RacesComponent),
    canActivate: [authGuard]
  },
  {
    path: 'meetings',
    loadComponent: () => import('./pages/meetings.component').then(module => module.MeetingsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'volunteers',
    loadComponent: () => import('./pages/volunteers.component').then(module => module.VolunteersComponent),
    canActivate: [authGuard]
  },
  {
    path: 'results',
    loadComponent: () => import('./pages/results.component').then(module => module.ResultsComponent),
    canActivate: [authGuard]
  },
  {
    path: 'runners',
    loadComponent: () => import('./pages/runners.component').then(module => module.RunnersComponent),
    canActivate: [authGuard]
  },
  {
    path: 'rotm',
    loadComponent: () => import('./pages/runner-of-month.component').then(module => module.RunnerOfMonthComponent),
    canActivate: [authGuard]
  },
  { path: '**', redirectTo: '' }
];
