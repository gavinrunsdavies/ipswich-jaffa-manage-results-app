import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventRecord } from '../models';
import { ApiService } from '../services/api.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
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
        <label class="search">Search<input name="query" [(ngModel)]="query" (ngModelChange)="currentPage = 1" placeholder="Filter events"></label>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Website URL</th><th>Results</th><th>Actions</th></tr></thead>
          <tbody>
            @for (event of paginatedEvents; track event.id) {
              <tr>
                <td><input [name]="'eventName' + event.id" [(ngModel)]="event.name" aria-label="Event name"></td>
                <td><input [name]="'eventWebsite' + event.id" [(ngModel)]="event.website" type="url" aria-label="Event website"></td>
                <td>{{ event.count }}</td>
                <td class="actions">
                  <button class="small-button" type="button" (click)="updateEvent(event)">Save</button>
                  <button class="danger small-button" type="button" (click)="removeEvent(event)" [disabled]="event.count > 0">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="4">No events found.</td></tr>
            }
          </tbody>
        </table>
      </div>
      @if (totalPages > 1) {
        <nav class="pagination" aria-label="Event pages">
          <span>Showing {{ pageStart }}–{{ pageEnd }} of {{ filteredEvents.length }} events</span>
          <div class="pagination-controls">
            <button class="secondary small-button" type="button" (click)="goToPage(currentPage - 1)" [disabled]="currentPage === 1">Previous</button>
            <span>Page {{ currentPage }} of {{ totalPages }}</span>
            <button class="secondary small-button" type="button" (click)="goToPage(currentPage + 1)" [disabled]="currentPage === totalPages">Next</button>
          </div>
        </nav>
      }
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
  events: EventRecord[] = [];
  newEvent: Partial<EventRecord> = { name: '', website: '' };
  query = '';
  currentPage = 1;
  readonly pageSize = 10;
  fromEventId: number | null = null;
  toEventId: number | null = null;
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get filteredEvents(): EventRecord[] {
    const query = this.query.trim().toLocaleLowerCase();
    return query
      ? this.events.filter(event => `${event.name} ${event.website ?? ''}`.toLocaleLowerCase().includes(query))
      : this.events;
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredEvents.length / this.pageSize));
  }

  get paginatedEvents(): EventRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredEvents.slice(start, start + this.pageSize);
  }

  get pageStart(): number {
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get pageEnd(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredEvents.length);
  }

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.api.getEvents().subscribe({
      next: events => {
        this.events = events;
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
        this.currentPage = 1;
        this.newEvent = { name: '', website: '' };
        this.notice = 'Event added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateEvent(event: EventRecord): void {
    this.clearMessages();
    this.saving = true;
    this.api.updateEvent(event.id, 'name', event.name).subscribe({
      next: () => this.api.updateEvent(event.id, 'website', event.website ?? '').subscribe({
        next: () => {
          this.notice = 'Event updated.';
          this.saving = false;
          this.refresh();
        },
        error: error => this.showError(error)
      }),
      error: error => this.showError(error)
    });
  }

  removeEvent(event: EventRecord): void {
    if (event.count > 0 || !window.confirm(`Delete "${event.name}"?`)) return;
    this.clearMessages();
    this.api.deleteEvent(event.id).subscribe({
      next: () => {
        this.events = this.events.filter(item => item.id !== event.id);
        this.clampCurrentPage();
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
        this.clampCurrentPage();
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

  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
    }
  }

  private clampCurrentPage(): void {
    this.currentPage = Math.min(this.currentPage, this.totalPages);
  }

  private refresh(): void {
    this.changeDetector.detectChanges();
  }
}
