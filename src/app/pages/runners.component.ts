import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RunnerRecord } from '../models';
import { ApiService, formatDate } from '../services/api.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Runners</h1>
      <p class="muted">Add runners, update names, and remove runners without associated results.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }

    <section class="panel">
      <div class="panel-heading"><strong>Add a runner</strong></div>
      <div class="panel-body">
        <form (ngSubmit)="saveRunner()">
          <div class="form-grid">
            <label>Name<input name="name" [(ngModel)]="newRunner.name" required minlength="2"></label>
            <label>Gender
              <select name="sexId" [(ngModel)]="newRunner.sexId" required>
                <option value="">Select a gender</option>
                @for (gender of genders; track gender.id) { <option [value]="gender.id">{{ gender.description }}</option> }
              </select>
            </label>
            <label>Date of birth<input name="dateOfBirth" [(ngModel)]="newRunner.dateOfBirth" type="date" required></label>
          </div>
          <div class="form-actions">
            <button class="primary" type="submit" [disabled]="saving || !newRunner.name || !newRunner.sexId || !newRunner.dateOfBirth">Add runner</button>
            <button class="secondary" type="button" (click)="clearForm()">Clear</button>
          </div>
        </form>
      </div>
    </section>

    <section class="panel">
      <div class="panel-heading">
        <strong>Runners ({{ filteredRunners.length }})</strong>
        <label>Search<input name="query" [(ngModel)]="query" (ngModelChange)="currentPage = 1" placeholder="Search runners"></label>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Gender</th><th>Date of birth</th><th>Actions</th></tr></thead>
          <tbody>
            @for (runner of paginatedRunners; track runner.id) {
              <tr>
                <td><input [name]="'runnerName' + runner.id" [(ngModel)]="runner.name" (ngModelChange)="clampCurrentPage()"></td>
                <td>{{ runner.sex || genderName(runner.sexId) }}</td>
                <td>{{ displayDate(runner.dateOfBirth) }}</td>
                <td class="actions">
                  <button class="small-button" type="button" (click)="updateRunner(runner)" [disabled]="saving">Save</button>
                  <button class="danger small-button" type="button" (click)="removeRunner(runner)" [disabled]="saving || (runner.count ?? 0) > 0">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="4">No runners found.</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (totalPages > 1) {
        <nav class="pagination" aria-label="Runner pages">
          <span>Showing {{ pageStart }}–{{ pageEnd }} of {{ filteredRunners.length }} runners</span>
          <div class="pagination-controls">
            <button class="secondary small-button" type="button" (click)="goToPage(currentPage - 1)" [disabled]="currentPage === 1">Previous</button>
            <span>Page {{ currentPage }} of {{ totalPages }}</span>
            <button class="secondary small-button" type="button" (click)="goToPage(currentPage + 1)" [disabled]="currentPage === totalPages">Next</button>
          </div>
        </nav>
      }
    </section>
  `
})
export class RunnersComponent implements OnInit {
  runners: RunnerRecord[] = [];
  genders: Array<{ id: number | string; description: string }> = [];
  newRunner: Partial<RunnerRecord> = { name: '', sexId: '' };
  query = '';
  currentPage = 1;
  readonly pageSize = 10;
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get filteredRunners(): RunnerRecord[] {
    const query = this.query.trim().toLocaleLowerCase();
    return query ? this.runners.filter(runner => runner.name.toLocaleLowerCase().includes(query)) : this.runners;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredRunners.length / this.pageSize));
  }

  get paginatedRunners(): RunnerRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredRunners.slice(start, start + this.pageSize);
  }

  get pageStart(): number {
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get pageEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredRunners.length);
  }

  ngOnInit(): void {
    this.loadRunners();
    this.api.getGenders().subscribe({ next: genders => { this.genders = genders; this.refresh(); }, error: error => this.showError(error) });
  }

  loadRunners(): void {
    this.api.getRunners().subscribe({
      next: runners => { this.runners = runners; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  saveRunner(): void {
    if (!this.newRunner.name || !this.newRunner.sexId || !this.newRunner.dateOfBirth) return;
    this.clearMessages();
    this.saving = true;
    const runner = { ...this.newRunner, dateOfBirth: formatDate(this.newRunner.dateOfBirth) };
    this.api.saveRunner(runner).subscribe({
      next: saved => {
        this.runners = [saved, ...this.runners];
        this.currentPage = 1;
        this.clearForm();
        this.notice = 'Runner added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateRunner(runner: RunnerRecord): void {
    this.clearMessages();
    this.saving = true;
    this.api.updateRunner(runner.id, 'name', runner.name).subscribe({
      next: () => {
        this.notice = 'Runner updated.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  removeRunner(runner: RunnerRecord): void {
    if ((runner.count ?? 0) > 0 || !window.confirm(`Delete "${runner.name}"?`)) return;
    this.clearMessages();
    this.api.deleteRunner(runner.id).subscribe({
      next: () => {
        this.runners = this.runners.filter(item => item.id !== runner.id);
        this.clampCurrentPage();
        this.notice = 'Runner deleted.';
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  clearForm(): void {
    this.newRunner = { name: '', sexId: '' };
  }

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  clampCurrentPage(): void {
    this.currentPage = Math.min(this.currentPage, this.totalPages);
  }

  genderName(id: number | string | undefined): string {
    return this.genders.find(gender => String(gender.id) === String(id))?.description ?? '—';
  }

  displayDate(value: string): string {
    if (!value) return '—';
    const parts = value.split('-');
    return parts.length === 3 ? new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).toDateString() : value;
  }

  private showError(error: unknown): void {
    this.error = this.api.errorMessage(error);
    this.saving = false;
    this.refresh();
  }

  private clearMessages(): void {
    this.error = '';
    this.notice = '';
  }

  private refresh(): void {
    this.changeDetector.detectChanges();
  }
}
