import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { RunnerRecord } from '../models';
import { ApiService, formatDate } from '../services/api.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatTableModule, MatSortModule, MatPaginatorModule],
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
        <label class="table-filter">Filter runners<input name="query" [(ngModel)]="query" (ngModelChange)="applyFilter($event)" placeholder="Name, gender or date"></label>
      </div>
      <div class="table-wrap">
        <table mat-table [dataSource]="dataSource" matSort>
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Name</th>
            <td mat-cell *matCellDef="let runner">
              @if (editingRunnerId === runner.id) {
                <input [name]="'runnerName' + runner.id" [(ngModel)]="editDraftName"
                  aria-label="Runner name" required minlength="2" [disabled]="saving">
              } @else {
                <span class="table-value">{{ runner.name }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="gender">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Gender</th>
            <td mat-cell *matCellDef="let runner">{{ runner.sex || genderName(runner.sexId) }}</td>
          </ng-container>
          <ng-container matColumnDef="dateOfBirth">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Date of birth</th>
            <td mat-cell *matCellDef="let runner">{{ displayDate(runner.dateOfBirth) }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef>Actions</th>
            <td mat-cell *matCellDef="let runner" class="actions">
              @if (editingRunnerId === runner.id) {
                <button class="icon-button" type="button" (click)="updateRunner(runner)"
                  [disabled]="saving || editDraftName.trim().length < 2"
                  [attr.aria-label]="'Save changes to ' + runner.name" [attr.title]="'Save changes to ' + runner.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                </button>
                <button class="icon-button" type="button" (click)="cancelEditing()" [disabled]="saving"
                  [attr.aria-label]="'Cancel editing ' + runner.name" [attr.title]="'Cancel editing ' + runner.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                </button>
              } @else {
                <button class="icon-button" type="button" (click)="startEditing(runner)"
                  [disabled]="saving || (editingRunnerId !== null && editingRunnerId !== runner.id)"
                  [attr.aria-label]="'Edit ' + runner.name" [attr.title]="'Edit ' + runner.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                </button>
              }
              <button class="icon-button danger" type="button" (click)="removeRunner(runner)"
                [disabled]="saving || (runner.count ?? 0) > 0"
                [attr.aria-label]="(runner.count ?? 0) > 0 ? 'Cannot delete ' + runner.name + ' because they have results' : 'Delete ' + runner.name"
                [attr.title]="(runner.count ?? 0) > 0 ? 'Cannot delete a runner with results' : 'Delete ' + runner.name">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"></path></svg>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
          <tr *matNoDataRow><td class="mat-mdc-cell empty" [attr.colspan]="displayedColumns.length">No runners found.</td></tr>
        </table>
      </div>
      <mat-paginator [pageSize]="10" hidePageSize showFirstLastButtons aria-label="Runner pages"></mat-paginator>
    </section>
  `
})
export class RunnersComponent implements OnInit {
  readonly displayedColumns = ['name', 'gender', 'dateOfBirth', 'actions'];
  readonly dataSource = new MatTableDataSource<RunnerRecord>([]);
  runners: RunnerRecord[] = [];
  genders: Array<{ id: number | string; description: string }> = [];
  newRunner: Partial<RunnerRecord> = { name: '', sexId: '' };
  query = '';
  editingRunnerId: number | null = null;
  editDraftName = '';
  saving = false;
  error = '';
  notice = '';

  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator | undefined) {
    this.dataSource.paginator = paginator ?? null;
  }

  get filteredRunners(): RunnerRecord[] {
    return this.dataSource.filteredData;
  }

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {
    this.dataSource.filterPredicate = (runner, filter) =>
      `${runner.name} ${runner.sex ?? this.genderName(runner.sexId)} ${runner.dateOfBirth}`
        .toLocaleLowerCase().includes(filter);
    this.dataSource.sortingDataAccessor = (runner, column) => {
      switch (column) {
        case 'name': return runner.name.toLocaleLowerCase();
        case 'gender': return (runner.sex ?? this.genderName(runner.sexId)).toLocaleLowerCase();
        case 'dateOfBirth': return runner.dateOfBirth;
        default: return '';
      }
    };
  }

  ngOnInit(): void {
    this.loadRunners();
    this.api.getGenders().subscribe({ next: genders => {
      this.genders = genders;
      this.dataSource.data = [...this.runners];
      this.refresh();
    }, error: error => this.showError(error) });
  }

  loadRunners(): void {
    this.api.getRunners().subscribe({
      next: runners => { this.runners = runners; this.dataSource.data = runners; this.refresh(); },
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
        this.dataSource.data = this.runners;
        this.dataSource.paginator?.firstPage();
        this.clearForm();
        this.notice = 'Runner added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateRunner(runner: RunnerRecord): void {
    if (this.editingRunnerId !== runner.id) return;
    this.clearMessages();
    this.saving = true;
    const updatedName = this.editDraftName;
    this.api.updateRunner(runner.id, 'name', updatedName).subscribe({
      next: () => {
        this.runners = this.runners.map(item => item.id === runner.id ? { ...item, name: updatedName } : item);
        this.dataSource.data = [...this.runners];
        this.cancelEditing();
        this.notice = 'Runner updated.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  startEditing(runner: RunnerRecord): void {
    this.clearMessages();
    this.editingRunnerId = runner.id;
    this.editDraftName = runner.name;
  }

  cancelEditing(): void {
    this.editingRunnerId = null;
    this.editDraftName = '';
  }

  removeRunner(runner: RunnerRecord): void {
    if ((runner.count ?? 0) > 0 || !window.confirm(`Delete "${runner.name}"?`)) return;
    this.clearMessages();
    this.api.deleteRunner(runner.id).subscribe({
      next: () => {
        if (this.editingRunnerId === runner.id) this.cancelEditing();
        this.runners = this.runners.filter(item => item.id !== runner.id);
        this.dataSource.data = this.runners;
        this.notice = 'Runner deleted.';
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  clearForm(): void {
    this.newRunner = { name: '', sexId: '' };
  }

  applyFilter(query: string): void {
    this.dataSource.filter = query.trim().toLocaleLowerCase();
    this.dataSource.paginator?.firstPage();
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
