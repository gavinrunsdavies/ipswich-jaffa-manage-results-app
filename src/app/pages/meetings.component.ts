import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventRecord, MeetingRecord, RaceRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { PageState } from '../page-state';
import { formatDate } from '../services/api.service';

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
                  <td>
                    @if (editingMeetingId === meeting.id) {
                      <input [name]="'meetingName' + meeting.id" [(ngModel)]="meetingDraft.name" aria-label="Meeting name" [disabled]="saving">
                    } @else {
                      <span class="table-value">{{ meeting.name || '—' }}</span>
                    }
                  </td>
                  <td>
                    @if (editingMeetingId === meeting.id) {
                      <input [name]="'meetingFrom' + meeting.id" [(ngModel)]="meetingDraft.fromDate" type="date" aria-label="Meeting from date" [disabled]="saving">
                    } @else {
                      <span class="table-value">{{ meeting.fromDate }}</span>
                    }
                  </td>
                  <td>
                    @if (editingMeetingId === meeting.id) {
                      <input [name]="'meetingTo' + meeting.id" [(ngModel)]="meetingDraft.toDate" type="date" aria-label="Meeting to date" [disabled]="saving">
                    } @else {
                      <span class="table-value">{{ meeting.toDate }}</span>
                    }
                  </td>
                  <td class="actions">
                    <button class="icon-button" type="button" (click)="selectMeeting(meeting)" [disabled]="saving || editingMeetingId !== null"
                      [attr.aria-label]="'Select meeting ' + (meeting.name || 'without a name')"
                      [attr.title]="'Select meeting ' + (meeting.name || 'without a name')">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="m8 12 2.5 2.5L16 9"></path></svg>
                    </button>
                    @if (editingMeetingId === meeting.id) {
                      <button class="icon-button" type="button" (click)="updateMeeting(meeting)" [disabled]="saving"
                        [attr.aria-label]="'Save changes to ' + (meeting.name || 'meeting')"
                        [attr.title]="'Save changes to ' + (meeting.name || 'meeting')">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                      </button>
                      <button class="icon-button" type="button" (click)="cancelEditing()" [disabled]="saving"
                        [attr.aria-label]="'Cancel editing ' + (meeting.name || 'meeting')"
                        [attr.title]="'Cancel editing ' + (meeting.name || 'meeting')">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                      </button>
                    } @else {
                      <button class="icon-button" type="button" (click)="startEditing(meeting)"
                        [disabled]="saving || (editingMeetingId !== null && editingMeetingId !== meeting.id)"
                        [attr.aria-label]="'Edit ' + (meeting.name || 'meeting')"
                        [attr.title]="'Edit ' + (meeting.name || 'meeting')">
                        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                      </button>
                    }
                    <button class="icon-button danger" type="button" (click)="removeMeeting(meeting)" [disabled]="saving"
                      [attr.aria-label]="'Delete ' + (meeting.name || 'meeting')"
                      [attr.title]="'Delete ' + (meeting.name || 'meeting')">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"></path></svg>
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr><td class="empty" colspan="4">No meetings for this event yet.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      @if (meetingId) {
        <section class="panel">
          <div class="panel-heading"><strong>Meeting report and featured image</strong></div>
          <div class="panel-body">
            @if (reportLoading) {
              <p class="help" role="status">Loading saved meeting content…</p>
            } @else {
              <div class="form-grid">
                <label>Report (HTML)
                  <textarea name="meetingReport" [(ngModel)]="meetingReportDraft" rows="10" [disabled]="saving"
                    placeholder="Generate a report or enter HTML"></textarea>
                </label>
                <div>
                  <label>Featured image URL
                    <input name="featuredImageUrl" [(ngModel)]="featuredImageDraft" type="url" [disabled]="saving"
                      placeholder="https://…">
                  </label>
                  <label class="section-gap">Upload an image to WordPress
                    <input name="featuredImageFile" type="file" accept="image/*"
                      (change)="onFeaturedImageSelected($event)" [disabled]="saving">
                  </label>
                  <div class="form-actions section-gap">
                    <button class="secondary" type="button" (click)="uploadFeaturedImage()"
                      [disabled]="saving || !selectedImageFile">Upload image</button>
                    @if (selectedImageFile) { <span class="help">{{ selectedImageFile.name }}</span> }
                  </div>
                  @if (featuredImageDraft) {
                    <figure class="meeting-image-preview">
                      <img [src]="featuredImageDraft" alt="Meeting featured image preview">
                    </figure>
                  }
                </div>
              </div>
              <p class="help">Generate creates a draft for review. Save stores whichever report and image fields you changed.</p>
              <div class="form-actions section-gap">
                <button class="secondary" type="button" (click)="generateMeetingReport()"
                  [disabled]="saving || !meetingId">Generate report</button>
                <button class="primary" type="button" (click)="saveMeetingReport()"
                  [disabled]="saving || !hasMeetingContentChanges">Save changes</button>
              </div>
            }
          </div>
        </section>
      }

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
export class MeetingsComponent extends PageState implements OnInit {
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  meetings: MeetingRecord[] = [];
  races: RaceRecord[] = [];
  meetingRaces: RaceRecord[] = [];
  eventId: number | null = null;
  meetingId: number | null = null;
  editingMeetingId: number | null = null;
  meetingDraft = { name: '', fromDate: '', toDate: '' };
  newMeeting: Partial<MeetingRecord> = {};
  meetingReportDraft = '';
  featuredImageDraft = '';
  reportLoading = false;
  selectedImageFile?: File;
  private savedMeetingReport = '';
  private savedFeaturedImage = '';

  get hasMeetingContentChanges(): boolean {
    return this.meetingReportDraft.trim() !== this.savedMeetingReport ||
      this.featuredImageDraft.trim() !== this.savedFeaturedImage;
  }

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
    this.resetMeetingContent();
    this.cancelEditing();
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
    this.resetMeetingContent();
    this.reportLoading = true;
    this.api.getMeetingDetails(meeting.id).subscribe({
      next: response => {
        if (this.meetingId !== meeting.id) return;
        this.meetingReportDraft = response.meeting.report ?? '';
        this.featuredImageDraft = response.meeting.image ?? '';
        this.savedMeetingReport = this.meetingReportDraft.trim();
        this.savedFeaturedImage = this.featuredImageDraft.trim();
        this.reportLoading = false;
        this.refresh();
      },
      error: error => {
        if (this.meetingId !== meeting.id) return;
        this.reportLoading = false;
        this.showError(error);
      }
    });
    this.api.getMeetingRaces(this.eventId, meeting.id).subscribe({
      next: races => { this.meetingRaces = races ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  generateMeetingReport(): void {
    const meetingId = this.meetingId;
    if (!meetingId || this.reportLoading) return;
    this.clearMessages();
    this.saving = true;
    this.api.generateMeetingReport(meetingId).subscribe({
      next: response => {
        if (!response.success || !response.content) {
          this.showError(new Error(response.error || 'The report generator returned no content.'));
          return;
        }
        this.meetingReportDraft = response.content;
        this.notice = 'Report generated. Review it before saving.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  saveMeetingReport(): void {
    const meetingId = this.meetingId;
    if (!meetingId || this.reportLoading) return;
    const report = this.meetingReportDraft.trim();
    const featuredImage = this.featuredImageDraft.trim();
    const updates: { report?: string; featuredImage?: string } = {};
    if (report !== this.savedMeetingReport) {
      if (!report) {
        this.showError(new Error('A report cannot be cleared. Enter report content or restore the saved report.'));
        return;
      }
      updates.report = report;
    }
    if (featuredImage !== this.savedFeaturedImage) updates.featuredImage = featuredImage;
    if (!Object.keys(updates).length) return;

    this.clearMessages();
    this.saving = true;
    this.api.saveMeetingReport(meetingId, updates).subscribe({
      next: saved => {
        this.meetingReportDraft = saved.meeting.report ?? this.meetingReportDraft;
        this.featuredImageDraft = saved.meeting.image ?? this.featuredImageDraft;
        this.savedMeetingReport = this.meetingReportDraft.trim();
        this.savedFeaturedImage = this.featuredImageDraft.trim();
        this.notice = 'Meeting content saved.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  onFeaturedImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.selectedImageFile = undefined;
      input.value = '';
      this.showError(new Error('Choose an image file to upload.'));
      return;
    }
    this.selectedImageFile = file;
    this.clearMessages();
  }

  uploadFeaturedImage(): void {
    const file = this.selectedImageFile;
    if (!file) return;
    this.clearMessages();
    this.saving = true;
    this.api.uploadWordPressMedia(file).subscribe({
      next: media => {
        this.featuredImageDraft = media.source_url;
        this.selectedImageFile = undefined;
        this.notice = 'Image uploaded to WordPress. Save changes to attach it to the meeting.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateMeeting(meeting: MeetingRecord): void {
    if (!this.eventId || this.editingMeetingId !== meeting.id) return;
    const eventId = this.eventId;
    const fields: Array<[string, string]> = [
      ['name', this.meetingDraft.name],
      ['from_date', formatDate(this.meetingDraft.fromDate) ?? this.meetingDraft.fromDate],
      ['to_date', formatDate(this.meetingDraft.toDate) ?? this.meetingDraft.toDate]
    ];
    this.clearMessages();
    this.saving = true;
    let index = 0;
    const saveNext = (): void => {
      const field = fields[index];
      if (!field) {
        this.meetings = this.meetings.map(item => item.id === meeting.id ? { ...item, ...this.meetingDraft } : item);
        this.cancelEditing();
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

  startEditing(meeting: MeetingRecord): void {
    this.clearMessages();
    this.editingMeetingId = meeting.id;
    this.meetingDraft = {
      name: meeting.name ?? '',
      fromDate: meeting.fromDate,
      toDate: meeting.toDate
    };
  }

  cancelEditing(): void {
    this.editingMeetingId = null;
    this.meetingDraft = { name: '', fromDate: '', toDate: '' };
  }

  removeMeeting(meeting: MeetingRecord): void {
    const eventId = this.eventId;
    if (!eventId) return;
    this.confirmDialog.confirm({
      title: 'Delete meeting?',
      message: `Delete "${meeting.name || 'this meeting'}"?`,
      confirmText: 'Delete'
    }).subscribe(confirmed => {
      if (!confirmed) return;
      this.clearMessages();
      this.api.deleteMeeting(eventId, meeting.id).subscribe({
        next: () => {
          if (this.editingMeetingId === meeting.id) this.cancelEditing();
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

  private resetMeetingContent(): void {
    this.meetingReportDraft = '';
    this.featuredImageDraft = '';
    this.savedMeetingReport = '';
    this.savedFeaturedImage = '';
    this.selectedImageFile = undefined;
    this.reportLoading = false;
  }

}
