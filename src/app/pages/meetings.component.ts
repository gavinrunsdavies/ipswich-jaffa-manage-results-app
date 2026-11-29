import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventRecord, MeetingRecord, RaceRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { ApiService, formatDate } from '../services/api.service';

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Meetings</h1>
      <p class="muted">Group an event's races into a meeting, then associate or disassociate races.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }

    <section class="panel">
      <div class="panel-heading"><strong>Select event</strong></div>
      <div class="panel-body">
        <label>Event
          <app-searchable-select name="eventId" [options]="eventOptions"
            [(ngModel)]="eventId" (ngModelChange)="eventChanged()" [allowEmpty]="true" [emptyValue]="null"
            emptyLabel="Select an event" placeholder="Type an event name"></app-searchable-select>
        </label>
      </div>
    </section>
    @if (eventId) {
      <section class="panel">
        <div class="panel-heading"><strong>Create meeting</strong></div>
        <div class="panel-body">
          <form class="inline-form" (ngSubmit)="saveMeeting()">
            <label>Name (optional)<input name="name" [(ngModel)]="newMeeting.name"></label>
            <label>From date<input name="fromDate" [(ngModel)]="newMeeting.fromDate" type="date" required></label>
            <label>To date<input name="toDate" [(ngModel)]="newMeeting.toDate" type="date" required></label>
            <button class="primary" type="submit" [disabled]="saving || !newMeeting.fromDate || !newMeeting.toDate">Add meeting</button>
          </form>
        </div>
      </section>

      <section class="panel">
        <div class="panel-heading"><strong>Existing meetings</strong></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>From date</th><th>To date</th><th>Actions</th></tr></thead>
            <tbody>
              @for (meeting of meetings; track meeting.id) {
                <tr [class.selected-row]="meeting.id === meetingId">
                  <td><input [name]="'meetingName' + meeting.id" [(ngModel)]="meeting.name"></td>
                  <td><input [name]="'meetingFrom' + meeting.id" [(ngModel)]="meeting.fromDate" type="date"></td>
                  <td><input [name]="'meetingTo' + meeting.id" [(ngModel)]="meeting.toDate" type="date"></td>
                  <td class="actions">
                    <button class="small-button" type="button" (click)="selectMeeting(meeting)">Select</button>
                    <button class="secondary small-button" type="button" (click)="updateMeeting(meeting)" [disabled]="saving">Save</button>
                    <button class="danger small-button" type="button" (click)="removeMeeting(meeting)" [disabled]="saving">Delete</button>
                  </td>
                </tr>
              } @empty {
                <tr><td class="empty" colspan="4">No meetings for this event yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="two-column">
        <div class="panel">
          <div class="panel-heading"><strong>Races available</strong></div>
          <div class="panel-body">
            @if (!meetingId) { <p class="help">Select a meeting before changing race associations.</p> }
            @for (race of availableRaces; track race.id) {
              <div class="list-row">
                <span>{{ race.description || 'Race' }} · {{ race.date }}</span>
                <button class="small-button" type="button" (click)="associateRace(race)" [disabled]="!meetingId || saving">Add</button>
              </div>
            } @empty { <p class="empty">No available races.</p> }
          </div>
        </div>
        <div class="panel">
          <div class="panel-heading"><strong>Races associated</strong></div>
          <div class="panel-body">
            @if (!meetingId) { <p class="help">Select a meeting to view its races.</p> }
            @for (race of meetingRaces; track race.id) {
              <div class="list-row">
                <span>{{ race.description || 'Race' }} · {{ race.date }}</span>
                <button class="secondary small-button" type="button" (click)="disassociateRace(race)" [disabled]="saving">Remove</button>
              </div>
            } @empty {
              @if (meetingId) { <p class="empty">No races associated with this meeting.</p> }
            }
          </div>
        </div>
      </section>
    }
  `
})
export class MeetingsComponent implements OnInit {
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  meetings: MeetingRecord[] = [];
  races: RaceRecord[] = [];
  meetingRaces: RaceRecord[] = [];
  eventId: number | null = null;
  meetingId: number | null = null;
  newMeeting: Partial<MeetingRecord> = {};
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get availableRaces(): RaceRecord[] {
    return this.races.filter(race => !race.meetingId || Number(race.meetingId) === 0);
  }

  ngOnInit(): void {
    this.api.getEvents().subscribe({
      next: events => {
        this.events = events;
        this.eventOptions = events.map(event => ({ value: event.id, label: event.name }));
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  eventChanged(): void {
    this.meetings = [];
    this.races = [];
    this.meetingRaces = [];
    this.meetingId = null;
    this.newMeeting = {};
    if (!this.eventId) return;
    this.api.getMeetings(this.eventId).subscribe({
      next: meetings => { this.meetings = meetings ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
    this.api.getRaces(this.eventId).subscribe({
      next: races => { this.races = races ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  saveMeeting(): void {
    if (!this.eventId || !this.newMeeting.fromDate || !this.newMeeting.toDate) return;
    this.clearMessages();
    this.saving = true;
    const meeting = {
      ...this.newMeeting,
      fromDate: formatDate(this.newMeeting.fromDate),
      toDate: formatDate(this.newMeeting.toDate)
    };
    this.api.saveMeeting(this.eventId, meeting).subscribe({
      next: rows => {
        const inserted = rows[0];
        if (inserted) {
          this.meetings = [inserted, ...this.meetings];
        }
        this.newMeeting = {};
        this.notice = 'Meeting added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  selectMeeting(meeting: MeetingRecord): void {
    if (!this.eventId) return;
    this.meetingId = meeting.id;
    this.meetingRaces = [];
    this.api.getMeetingRaces(this.eventId, meeting.id).subscribe({
      next: races => { this.meetingRaces = races ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  updateMeeting(meeting: MeetingRecord): void {
    if (!this.eventId) return;
    const eventId = this.eventId;
    const fields: Array<[string, string]> = [
      ['name', meeting.name ?? ''],
      ['from_date', formatDate(meeting.fromDate) ?? meeting.fromDate],
      ['to_date', formatDate(meeting.toDate) ?? meeting.toDate]
    ];
    this.clearMessages();
    this.saving = true;
    let index = 0;
    const saveNext = (): void => {
      const field = fields[index];
      if (!field) {
        this.notice = 'Meeting updated.';
        this.saving = false;
        this.refresh();
        return;
      }
      this.api.updateMeeting(eventId, meeting.id, field[0], field[1]).subscribe({
        next: () => { index += 1; saveNext(); },
        error: error => this.showError(error)
      });
    };
    saveNext();
  }

  removeMeeting(meeting: MeetingRecord): void {
    if (!this.eventId || !window.confirm(`Delete "${meeting.name || 'this meeting'}"?`)) return;
    this.clearMessages();
    this.api.deleteMeeting(this.eventId, meeting.id).subscribe({
      next: () => {
        this.meetings = this.meetings.filter(item => item.id !== meeting.id);
        if (this.meetingId === meeting.id) {
          this.meetingId = null;
          this.meetingRaces = [];
        }
        this.notice = 'Meeting deleted.';
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  associateRace(race: RaceRecord): void {
    if (!this.meetingId) return;
    this.changeRaceMeeting(race, this.meetingId);
  }

  disassociateRace(race: RaceRecord): void {
    this.changeRaceMeeting(race, 0);
  }

  private changeRaceMeeting(race: RaceRecord, meetingId: number): void {
    this.clearMessages();
    this.saving = true;
    this.api.updateRace(race.id, 'meeting_id', meetingId).subscribe({
      next: () => {
        race.meetingId = meetingId;
        this.meetingRaces = this.meetingRaces.filter(item => item.id !== race.id);
        if (meetingId > 0) this.meetingRaces = [race, ...this.meetingRaces];
        this.notice = meetingId > 0 ? 'Race associated.' : 'Race disassociated.';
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

  private refresh(): void {
    this.changeDetector.detectChanges();
  }
}
