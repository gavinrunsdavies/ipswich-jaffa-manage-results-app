import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { EventRecord } from '../models';
import { ApiService } from '../services/api.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, MatTableModule, MatSortModule, MatPaginatorModule],
  template: `
    <header class="page-heading">
      <p class="eyebrow">Administration</p>
      <h1>Events</h1>
      <p class="muted">Add, edit, merge or delete events. Events with results cannot be deleted.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }

    <section class="panel">
      <div class="panel-heading"><strong>Add an event</strong></div>
      <div class="panel-body">
        <form class="inline-form" (ngSubmit)="saveEvent()">
          <label>Name<input name="newName" [(ngModel)]="newEvent.name" required minlength="2"></label>
          <label>Website<input name="newWebsite" [(ngModel)]="newEvent.website" type="url" placeholder="https://"></label>
          <button class="primary" type="submit" [disabled]="saving">Add event</button>
        </form>
      </div>
    </section>

    <section class="panel">
      <div class="panel-heading">
        <strong>Events ({{ filteredEvents.length }})</strong>
        <label class="table-filter">Filter events<input name="query" [(ngModel)]="query" (ngModelChange)="applyFilter($event)" placeholder="Name or website"></label>
      </div>
      <div class="table-wrap">
        <table mat-table [dataSource]="dataSource" matSort>
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Name</th>
            <td mat-cell *matCellDef="let event">
              @if (editingEventId === event.id) {
                <input [name]="'eventName' + event.id" [(ngModel)]="editDraft.name" aria-label="Event name" required minlength="2" [disabled]="saving">
              } @else {
                <span class="table-value">{{ event.name }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="website">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Website URL</th>
            <td mat-cell *matCellDef="let event">
              @if (editingEventId === event.id) {
                <input [name]="'eventWebsite' + event.id" [(ngModel)]="editDraft.website" type="url" aria-label="Event website" [disabled]="saving">
              } @else {
                <span class="table-value">{{ event.website || '—' }}</span>
              }
            </td>
          </ng-container>
          <ng-container matColumnDef="count">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Results</th>
            <td mat-cell *matCellDef="let event">{{ event.count }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef>Actions</th>
            <td mat-cell *matCellDef="let event" class="actions">
              @if (editingEventId === event.id) {
                <button class="icon-button" type="button" (click)="updateEvent(event)" [disabled]="saving || editDraft.name.trim().length < 2"
                  [attr.aria-label]="'Save changes to ' + event.name" [attr.title]="'Save changes to ' + event.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                </button>
                <button class="icon-button" type="button" (click)="cancelEditing()" [disabled]="saving"
                  [attr.aria-label]="'Cancel editing ' + event.name" [attr.title]="'Cancel editing ' + event.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                </button>
              } @else {
                <button class="icon-button" type="button" (click)="startEditing(event)"
                  [disabled]="saving || (editingEventId !== null && editingEventId !== event.id)"
                  [attr.aria-label]="'Edit ' + event.name" [attr.title]="'Edit ' + event.name">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                </button>
              }
              <button class="icon-button danger" type="button" (click)="removeEvent(event)" [disabled]="saving || event.count > 0"
                [attr.aria-label]="event.count > 0 ? 'Cannot delete ' + event.name + ' because it has results' : 'Delete ' + event.name"
                [attr.title]="event.count > 0 ? 'Cannot delete an event with results' : 'Delete ' + event.name">
                <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"></path></svg>
              </button>
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
          <tr *matNoDataRow><td class="mat-mdc-cell empty" [attr.colspan]="displayedColumns.length">No events found.</td></tr>
        </table>
      </div>
      <mat-paginator [pageSize]="10" hidePageSize showFirstLastButtons aria-label="Event pages"></mat-paginator>
    </section>

    <section class="panel">
      <div class="panel-heading"><strong>Merge events</strong></div>
      <div class="panel-body">
        <form class="inline-form" (ngSubmit)="mergeEvents()">
          <label>From event
            <select name="fromEvent" [(ngModel)]="fromEventId" required>
              <option [ngValue]="null">Select an event</option>
              @for (event of events; track event.id) { <option [ngValue]="event.id">{{ event.name }}</option> }
            </select>
          </label>
          <label>Into event
            <select name="toEvent" [(ngModel)]="toEventId" required>
              <option [ngValue]="null">Select an event</option>
              @for (event of events; track event.id) { <option [ngValue]="event.id">{{ event.name }}</option> }
            </select>
          </label>
          <button class="primary" type="submit" [disabled]="saving || !fromEventId || !toEventId || fromEventId === toEventId">Merge</button>
        </form>
      </div>
    </section>
  `
})
export class EventsComponent implements OnInit {
  readonly displayedColumns = ['name', 'website', 'count', 'actions'];
  readonly dataSource = new MatTableDataSource<EventRecord>([]);
  events: EventRecord[] = [];
  newEvent: Partial<EventRecord> = { name: '', website: '' };
  query = '';
  fromEventId: number | null = null;
  toEventId: number | null = null;
  editingEventId: number | null = null;
  editDraft = { name: '', website: '' };
  saving = false;
  error = '';
  notice = '';

  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator | undefined) {
    this.dataSource.paginator = paginator ?? null;
  }

  get filteredEvents(): EventRecord[] {
    return this.dataSource.filteredData;
  }

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {
    this.dataSource.filterPredicate = (event, filter) =>
      `${event.name} ${event.website ?? ''}`.toLocaleLowerCase().includes(filter);
    this.dataSource.sortingDataAccessor = (event, column) => {
      switch (column) {
        case 'name': return event.name.toLocaleLowerCase();
        case 'website': return (event.website ?? '').toLocaleLowerCase();
        case 'count': return event.count;
        default: return '';
      }
    };
  }

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.api.getEvents().subscribe({
      next: events => {
        this.events = events;
        this.dataSource.data = events;
        this.changeDetector.detectChanges();
      },
      error: error => {
        this.showError(error);
        this.changeDetector.detectChanges();
      }
    });
  }

  saveEvent(): void {
    this.clearMessages();
    this.saving = true;
    this.api.saveEvent(this.newEvent).subscribe({
      next: event => {
        this.events = [{ ...event, count: event.count ?? 0 }, ...this.events];
        this.dataSource.data = this.events;
        this.dataSource.paginator?.firstPage();
        this.newEvent = { name: '', website: '' };
        this.notice = 'Event added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateEvent(event: EventRecord): void {
    if (this.editingEventId !== event.id) return;
    this.clearMessages();
    this.saving = true;
    const updatedEvent = { ...event, ...this.editDraft };
    this.api.updateEvent(event.id, 'name', updatedEvent.name).subscribe({
      next: () => this.api.updateEvent(event.id, 'website', updatedEvent.website).subscribe({
        next: () => {
          this.events = this.events.map(item => item.id === event.id ? updatedEvent : item);
          this.dataSource.data = [...this.events];
          this.cancelEditing();
          this.notice = 'Event updated.';
          this.saving = false;
          this.refresh();
        },
        error: error => this.showError(error)
      }),
      error: error => this.showError(error)
    });
  }

  startEditing(event: EventRecord): void {
    this.clearMessages();
    this.editingEventId = event.id;
    this.editDraft = { name: event.name, website: event.website ?? '' };
  }

  cancelEditing(): void {
    this.editingEventId = null;
    this.editDraft = { name: '', website: '' };
  }

  removeEvent(event: EventRecord): void {
    if (event.count > 0 || !window.confirm(`Delete "${event.name}"?`)) return;
    this.clearMessages();
    this.api.deleteEvent(event.id).subscribe({
      next: () => {
        if (this.editingEventId === event.id) this.cancelEditing();
        this.events = this.events.filter(item => item.id !== event.id);
        this.dataSource.data = this.events;
        this.notice = 'Event deleted.';
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  mergeEvents(): void {
    if (!this.fromEventId || !this.toEventId || this.fromEventId === this.toEventId) return;
    const source = this.events.find(event => event.id === this.fromEventId);
    if (!source || !window.confirm(`Merge "${source.name}" into the selected event?`)) return;
    this.clearMessages();
    this.saving = true;
    this.api.mergeEvents(this.fromEventId, this.toEventId).subscribe({
      next: () => {
        this.events = this.events.filter(event => event.id !== this.fromEventId);
        this.dataSource.data = this.events;
        this.fromEventId = null;
        this.toEventId = null;
        this.notice = 'Events merged.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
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

  applyFilter(query: string): void {
    this.dataSource.filter = query.trim().toLocaleLowerCase();
    this.dataSource.paginator?.firstPage();
  }

  private refresh(): void {
    this.changeDetector.detectChanges();
  }
}
