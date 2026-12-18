import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { EventRecord, MeetingRecord, MeetingVolunteerRecord, RunnerRecord, VolunteerRoleRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { PageState } from '../page-state';

interface PendingVolunteer {
  runnerId: number;
  name: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Volunteers</h1>
      <p class="muted">Manage volunteer roles, then assign runners to a role for a meeting.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }

    <section class="panel">
      <div class="panel-heading"><strong>Volunteer roles</strong></div>
      <div class="panel-body">
        <form class="inline-form" (ngSubmit)="saveRole()">
          <label>New role
            <input name="newRole" [(ngModel)]="newRole" placeholder="e.g. Pacer" maxlength="100" [disabled]="saving">
          </label>
          <button class="primary" type="submit" [disabled]="saving || !newRole.trim()">Add role</button>
        </form>
        <div class="section-gap">
          @for (role of roles; track role.id) {
            <div class="list-row">
              @if (editingRoleId === role.id) {
                <input [name]="'role' + role.id" [(ngModel)]="roleDraft" aria-label="Role name" maxlength="100" [disabled]="saving"
                  (keydown.enter)="updateRole(role)" (keydown.escape)="cancelEditingRole()">
                <span class="actions">
                  <button class="primary small-button" type="button" (click)="updateRole(role)"
                    [disabled]="saving || !roleDraft.trim()">Save</button>
                  <button class="secondary small-button" type="button" (click)="cancelEditingRole()" [disabled]="saving">Cancel</button>
                </span>
              } @else {
                <span>{{ role.role }}</span>
                <button class="secondary small-button" type="button" (click)="startEditingRole(role)"
                  [disabled]="saving || editingRoleId !== null" [attr.aria-label]="'Rename ' + role.role">Rename</button>
              }
            </div>
          } @empty {
            <p class="empty">No volunteer roles yet.</p>
          }
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-heading"><strong>Select meeting</strong></div>
      <div class="panel-body">
        <div class="form-grid">
          <label>Event
            <app-searchable-select name="eventId" [options]="eventOptions"
              [(ngModel)]="eventId" (ngModelChange)="eventChanged()" [allowEmpty]="true" [emptyValue]="null"
              emptyLabel="Select an event" placeholder="Type an event name"></app-searchable-select>
          </label>
          <label>Meeting
            <select name="meetingId" [(ngModel)]="meetingId" (ngModelChange)="meetingChanged()" [disabled]="!eventId">
              <option [ngValue]="null">Select a meeting</option>
              @for (meeting of meetings; track meeting.id) {
                <option [ngValue]="meeting.id">{{ meetingLabel(meeting) }}</option>
              }
            </select>
          </label>
        </div>
        @if (eventId && !meetings.length) { <p class="help section-gap">This event has no meetings yet.</p> }
      </div>
    </section>

    @if (meetingId) {
      <section class="two-column">
        <div class="panel">
          <div class="panel-heading"><strong>Add volunteers</strong></div>
          <div class="panel-body">
            <label>Role
              <select name="roleId" [(ngModel)]="roleId" [disabled]="saving">
                <option [ngValue]="null">Select a role</option>
                @for (role of roles; track role.id) {
                  <option [ngValue]="role.id">{{ role.role }}</option>
                }
              </select>
            </label>
            <label class="section-gap">Runner
              <app-searchable-select name="runnerPick" [options]="runnerOptions"
                [(ngModel)]="runnerPick" (ngModelChange)="runnerPicked($event)" [allowEmpty]="true" [emptyValue]="null"
                emptyLabel="Select a runner" placeholder="Type a runner name"></app-searchable-select>
            </label>
            <p class="help">Pick one or more runners, then add them all in one go.</p>
            <div class="section-gap">
              @for (volunteer of pending; track volunteer.runnerId) {
                <div class="list-row">
                  <span>{{ volunteer.name }}</span>
                  <button class="secondary small-button" type="button" (click)="removePending(volunteer)" [disabled]="saving">Remove</button>
                </div>
              } @empty {
                <p class="empty">No runners selected.</p>
              }
            </div>
            <div class="form-actions section-gap">
              <button class="primary" type="button" (click)="saveVolunteers()"
                [disabled]="saving || !roleId || !pending.length">
                Add {{ pending.length || '' }} volunteer{{ pending.length === 1 ? '' : 's' }}
              </button>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-heading"><strong>Volunteers for this meeting</strong></div>
          <div class="panel-body">
            @if (volunteersLoading) {
              <p class="help" role="status">Loading volunteers…</p>
            } @else {
              @for (group of volunteerGroups; track group.role) {
                <h3>{{ group.role }} ({{ group.volunteers.length }})</h3>
                @for (volunteer of group.volunteers; track volunteer.runner_id) {
                  <div class="list-row">
                    <span>{{ volunteer.runner_name }}</span>
                    <button class="secondary small-button" type="button" (click)="removeVolunteer(volunteer)"
                      [disabled]="saving" [attr.aria-label]="'Remove ' + volunteer.runner_name + ' from this meeting'">Remove</button>
                  </div>
                }
              } @empty {
                <p class="empty">No volunteers assigned to this meeting yet.</p>
              }
            }
          </div>
        </div>
      </section>
    }
  `
})
export class VolunteersComponent extends PageState implements OnInit {
  roles: VolunteerRoleRecord[] = [];
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  meetings: MeetingRecord[] = [];
  runners: RunnerRecord[] = [];
  runnerOptions: SearchableOption[] = [];

  newRole = '';
  editingRoleId: number | null = null;
  roleDraft = '';
  eventId: number | null = null;
  meetingId: number | null = null;
  roleId: number | null = null;
  runnerPick: number | null = null;
  pending: PendingVolunteer[] = [];
  volunteers: MeetingVolunteerRecord[] = [];
  volunteersLoading = false;

  ngOnInit(): void {
    this.loadRoles();
    this.api.getEvents().subscribe({
      next: events => {
        this.events = events;
        this.eventOptions = events.map(event => ({ value: event.id, label: event.name }));
        this.refresh();
      },
      error: error => this.showError(error)
    });
    this.api.getRunners().subscribe({
      next: runners => {
        this.runners = [...runners].sort((a, b) => a.name.localeCompare(b.name));
        this.runnerOptions = this.runners.map(runner => ({ value: runner.id, label: runner.name }));
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  get volunteerGroups(): Array<{ role: string; volunteers: MeetingVolunteerRecord[] }> {
    const groups = new Map<string, MeetingVolunteerRecord[]>();
    for (const volunteer of this.volunteers) {
      const list = groups.get(volunteer.volunteer_role_name) ?? [];
      list.push(volunteer);
      groups.set(volunteer.volunteer_role_name, list);
    }
    return [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([role, volunteers]) => ({ role, volunteers }));
  }

  meetingLabel(meeting: MeetingRecord): string {
    const dates = meeting.fromDate === meeting.toDate ? meeting.fromDate : `${meeting.fromDate} – ${meeting.toDate}`;
    return meeting.name ? `${meeting.name} (${dates})` : dates;
  }

  saveRole(): void {
    const role = this.newRole.trim();
    if (!role) return;
    if (this.roles.some(existing => existing.role.toLowerCase() === role.toLowerCase())) {
      this.showError(new Error(`The role "${role}" already exists.`));
      return;
    }
    this.clearMessages();
    this.saving = true;
    this.api.saveVolunteerRole(role).subscribe({
      next: () => {
        this.newRole = '';
        this.notice = 'Volunteer role added.';
        this.saving = false;
        this.loadRoles();
      },
      error: error => this.showError(error)
    });
  }

  startEditingRole(role: VolunteerRoleRecord): void {
    this.clearMessages();
    this.editingRoleId = role.id;
    this.roleDraft = role.role;
  }

  cancelEditingRole(): void {
    this.editingRoleId = null;
    this.roleDraft = '';
  }

  updateRole(role: VolunteerRoleRecord): void {
    if (this.editingRoleId !== role.id) return;
    const name = this.roleDraft.trim();
    if (!name) return;
    if (name === role.role) { this.cancelEditingRole(); return; }
    if (this.roles.some(existing => existing.id !== role.id && existing.role.toLowerCase() === name.toLowerCase())) {
      this.showError(new Error(`The role "${name}" already exists.`));
      return;
    }
    this.clearMessages();
    this.saving = true;
    this.api.updateVolunteerRole(role.id, 'role', name).subscribe({
      next: () => {
        this.roles = this.roles.map(item => item.id === role.id ? { ...item, role: name } : item);
        this.volunteers = this.volunteers.map(item =>
          Number(item.volunteer_role_id) === Number(role.id) ? { ...item, volunteer_role_name: name } : item);
        this.cancelEditingRole();
        this.notice = 'Volunteer role renamed.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  eventChanged(): void {
    this.meetings = [];
    this.meetingId = null;
    this.resetAssignment();
    if (!this.eventId) return;
    this.api.getMeetings(this.eventId).subscribe({
      next: meetings => { this.meetings = meetings ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  meetingChanged(): void {
    this.resetAssignment();
    this.loadVolunteers();
  }

  runnerPicked(runnerId: number | null): void {
    if (runnerId === null || runnerId === undefined) return;
    const id = Number(runnerId);
    const runner = this.runners.find(item => Number(item.id) === id);
    if (runner && !this.pending.some(item => item.runnerId === id)) {
      if (this.roleId && this.isAssigned(id, this.roleId)) {
        this.showError(new Error(`${runner.name} is already assigned to that role for this meeting.`));
        this.runnerPick = null;
        return;
      }
      this.clearMessages();
      this.pending = [...this.pending, { runnerId: id, name: runner.name }];
    }
    // Clear the picker so the next runner can be chosen.
    this.runnerPick = null;
    this.refresh();
  }

  removePending(volunteer: PendingVolunteer): void {
    this.pending = this.pending.filter(item => item.runnerId !== volunteer.runnerId);
  }

  saveVolunteers(): void {
    const meetingId = this.meetingId;
    const roleId = this.roleId;
    if (!meetingId || !roleId || !this.pending.length) return;
    const batch = [...this.pending];
    this.clearMessages();
    this.saving = true;
    this.api.saveVolunteerAssignments(batch.map(volunteer => ({
      meetingId,
      runnerId: volunteer.runnerId,
      volunteerRoleId: roleId
    }))).subscribe({
      next: () => {
        this.pending = [];
        this.notice = `${batch.length} volunteer${batch.length === 1 ? '' : 's'} added.`;
        this.saving = false;
        this.loadVolunteers();
      },
      error: error => this.showError(error)
    });
  }

  private loadRoles(): void {
    this.api.getVolunteerRoles().subscribe({
      next: roles => { this.roles = roles ?? []; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  removeVolunteer(volunteer: MeetingVolunteerRecord): void {
    const meetingId = this.meetingId;
    if (!meetingId) return;
    const runnerId = Number(volunteer.runner_id);
    const roleCount = this.volunteers.filter(item => Number(item.runner_id) === runnerId).length;
    const message = roleCount > 1
      ? `${volunteer.runner_name} has ${roleCount} roles at this meeting. Removing them will remove them from this meeting entirely.`
      : `Remove ${volunteer.runner_name} (${volunteer.volunteer_role_name}) from this meeting?`;
    this.confirmDialog.confirm({
      title: 'Remove volunteer?',
      message,
      confirmText: 'Remove'
    }).subscribe(confirmed => {
      if (!confirmed) return;
      this.clearMessages();
      this.saving = true;
      this.api.deleteMeetingVolunteer(meetingId, runnerId).subscribe({
        next: () => {
          this.notice = `${volunteer.runner_name} removed from this meeting.`;
          this.saving = false;
          this.loadVolunteers();
        },
        error: error => this.showError(error)
      });
    });
  }

  private isAssigned(runnerId: number, roleId: number): boolean {
    return this.volunteers.some(item =>
      Number(item.runner_id) === runnerId && Number(item.volunteer_role_id) === roleId);
  }

  private loadVolunteers(): void {
    const meetingId = this.meetingId;
    if (!meetingId) return;
    this.volunteersLoading = true;
    this.api.getMeetingVolunteers(meetingId).subscribe({
      next: volunteers => {
        if (this.meetingId !== meetingId) return;
        this.volunteers = volunteers ?? [];
        this.volunteersLoading = false;
        this.refresh();
      },
      error: error => {
        if (this.meetingId !== meetingId) return;
        this.volunteersLoading = false;
        this.showError(error);
      }
    });
  }

  private resetAssignment(): void {
    this.pending = [];
    this.volunteers = [];
    this.volunteersLoading = false;
    this.roleId = null;
    this.runnerPick = null;
  }
}
