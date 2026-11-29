import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { concatMap, from, toArray } from 'rxjs';
import { EventRecord, RaceRecord, CountryRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { ApiService, formatDate } from '../services/api.service';

interface DistanceOption { id: number; text: string; }
interface CourseTypeOption { id: number; description: string; }
type RaceField = [string, unknown];

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Races</h1>
      <p class="muted">Create, edit, copy and delete event races. Races with results cannot be deleted.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }
    <section class="panel">
      <div class="panel-heading"><strong>Add or copy a race</strong></div>
      <div class="panel-body">
        <form (ngSubmit)="saveRace()">
          <div class="form-grid">
            <label>Event
              <app-searchable-select name="eventId" [options]="eventOptions"
                [(ngModel)]="selectedEventId" (ngModelChange)="eventChanged()" [required]="true" [allowEmpty]="true"
                [emptyValue]="null" emptyLabel="Select an event" placeholder="Type an event name"></app-searchable-select>
            </label>
            <label>Date<input name="date" [(ngModel)]="newRace.date" type="date" required></label>
            <label>Course number<input name="courseNumber" [(ngModel)]="newRace.courseNumber"></label>
            <label>Description<input name="description" [(ngModel)]="newRace.description" placeholder="Senior Men, U17 Ladies…"></label>
            <label>Conditions<input name="conditions" [(ngModel)]="newRace.conditions"></label>
            <label>Venue<input name="venue" [(ngModel)]="newRace.venue"></label>
            <label>Country
              <app-searchable-select name="countryCode" [options]="countryOptions"
                [(ngModel)]="newRace.countryCode" [allowEmpty]="true" [emptyValue]="''"
                emptyLabel="Select a country" placeholder="Type a country"></app-searchable-select>
            </label>
            @if (newRace.countryCode === 'GB') {
              <label>English county
                <app-searchable-select name="county" [options]="countyOptions"
                  [(ngModel)]="newRace.county" [allowEmpty]="true" [emptyValue]="''"
                  emptyLabel="Select a county" placeholder="Type a county"></app-searchable-select>
              </label>
              <label>Area
                <app-searchable-select name="area" [options]="areaOptions"
                  [(ngModel)]="newRace.area" [allowEmpty]="true" [emptyValue]="''"
                  emptyLabel="Select an area" placeholder="Type an area"></app-searchable-select>
              </label>
            }
            <label>Distance
              <select name="distanceId" [(ngModel)]="newRace.distanceId">
                <option [ngValue]="undefined">Select a distance</option>
                @for (distance of distances; track distance.id) { <option [ngValue]="distance.id">{{ distance.text }}</option> }
              </select>
            </label>
            <label>Course type
              <select name="courseTypeId" [(ngModel)]="newRace.courseTypeId" required>
                <option [ngValue]="undefined">Select a course type</option>
                @for (type of courseTypes; track type.id) { <option [ngValue]="type.id">{{ type.description }}</option> }
              </select>
            </label>
            <label class="check-label"><input name="grandPrix" [(ngModel)]="newRace.isGrandPrixRace" type="checkbox"> Grand Prix race</label>
          </div>
          <div class="form-actions">
            <button class="primary" type="submit" [disabled]="saving || !selectedEventId || !newRace.date || !newRace.courseTypeId">Add race</button>
            <button class="secondary" type="button" (click)="clearForm()">Clear</button>
          </div>
        </form>
      </div>
    </section>

    <section class="panel">
      <div class="panel-heading">
        <strong>Event races</strong>
        <span>{{ selectedEventName }}</span>
      </div>
      @if (selectedEventId) {
        <div class="table-wrap">
          <table>
            <thead><tr><th>Event</th><th>Description</th><th>Date</th><th>Course type</th><th>Course no.</th><th>County / area</th><th>Country</th><th>Conditions / venue</th><th>Distance</th><th>Grand Prix</th><th>Results</th><th>Actions</th></tr></thead>
            <tbody>
              @for (race of races; track race.id) {
                <tr>
                  <td><app-searchable-select [name]="'event' + race.id"
                    [options]="eventOptions" [(ngModel)]="race.eventId" [ariaLabel]="'Event for race ' + race.id"
                    placeholder="Type an event"></app-searchable-select></td>
                  <td><input [name]="'description' + race.id" [(ngModel)]="race.description" aria-label="Race description"></td>
                  <td>{{ race.date }}</td>
                  <td>
                    <select [name]="'courseType' + race.id" [(ngModel)]="race.courseTypeId" aria-label="Course type">
                      @for (type of courseTypes; track type.id) { <option [ngValue]="type.id">{{ type.description }}</option> }
                    </select>
                  </td>
                  <td><input [name]="'courseNumber' + race.id" [(ngModel)]="race.courseNumber"></td>
                  <td>
                    <app-searchable-select [name]="'county' + race.id"
                      [options]="countyOptions" [(ngModel)]="race.county" [ariaLabel]="'County for race ' + race.id"
                      [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type a county"></app-searchable-select>
                    <app-searchable-select [name]="'area' + race.id"
                      [options]="areaOptions" [(ngModel)]="race.area" [ariaLabel]="'Area for race ' + race.id"
                      [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type an area"></app-searchable-select>
                  </td>
                  <td>
                    <app-searchable-select [name]="'country' + race.id"
                      [options]="countryOptions" [(ngModel)]="race.countryCode" [ariaLabel]="'Country for race ' + race.id"
                      [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type a country"></app-searchable-select>
                  </td>
                  <td>
                    <input [name]="'conditions' + race.id" [(ngModel)]="race.conditions" placeholder="Conditions">
                    <input [name]="'venue' + race.id" [(ngModel)]="race.venue" placeholder="Venue">
                  </td>
                  <td>
                    <select [name]="'distance' + race.id" [(ngModel)]="race.distanceId" aria-label="Distance">
                      <option [ngValue]="undefined">Not set</option>
                      @for (distance of distances; track distance.id) { <option [ngValue]="distance.id">{{ distance.text }}</option> }
                    </select>
                  </td>
                  <td><input [name]="'grandPrix' + race.id" [(ngModel)]="race.isGrandPrixRace" type="checkbox" aria-label="Grand Prix race"></td>
                  <td>{{ race.count }}</td>
                  <td class="actions">
                    <button class="small-button" type="button" (click)="updateRace(race)" [disabled]="saving">Save</button>
                    <button class="secondary small-button" type="button" (click)="copyRace(race)">Copy</button>
                    <button class="danger small-button" type="button" (click)="removeRace(race)" [disabled]="saving || race.count > 0">Delete</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="12" class="empty">No races found for this event.</td></tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <div class="empty">Choose an event to see its races.</div>
      }
    </section>
  `
})
export class RacesComponent implements OnInit {
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  races: RaceRecord[] = [];
  distances: DistanceOption[] = [];
  courseTypes: CourseTypeOption[] = [];
  countryOptions: SearchableOption[] = [];
  countyOptions: SearchableOption[] = [];
  areaOptions: SearchableOption[] = [];
  selectedEventId: number | null = null;
  newRace: Partial<RaceRecord> = {};
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get selectedEventName(): string {
    return this.events.find(event => event.id === this.selectedEventId)?.name ?? '';
  }

  ngOnInit(): void {
    this.api.getEvents().subscribe({ next: data => {
      this.events = data;
      this.eventOptions = data.map(event => ({ value: event.id, label: event.name }));
      this.refresh();
    }, error: error => this.showError(error) });
    this.api.getDistances().subscribe({ next: data => { this.distances = data; this.refresh(); }, error: error => this.showError(error) });
    this.api.getCourseTypes().subscribe({ next: data => { this.courseTypes = data; this.refresh(); }, error: error => this.showError(error) });
    this.api.getLocal<CountryRecord[]>('/data/countryCodes.json').subscribe({ next: data => {
      this.countryOptions = data.map(country => ({ value: country.code, label: country.name }));
      this.refresh();
    }, error: error => this.showError(error) });
    this.api.getLocal<string[]>('/data/englishCounties.json').subscribe({ next: data => {
      this.countyOptions = data.map(county => ({ value: county, label: county }));
      this.refresh();
    }, error: error => this.showError(error) });
    this.api.getLocal<string[]>('/data/areas.json').subscribe({ next: data => {
      this.areaOptions = data.map(area => ({ value: area, label: area }));
      this.refresh();
    }, error: error => this.showError(error) });
  }

  eventChanged(): void {
    this.clearForm();
    this.races = [];
    if (!this.selectedEventId) return;
    this.newRace.eventId = this.selectedEventId;
    this.api.getRaces(this.selectedEventId).subscribe({
      next: races => { this.races = races; this.refresh(); },
      error: error => this.showError(error)
    });
  }

  clearForm(): void {
    this.newRace = { eventId: this.selectedEventId ?? undefined, isGrandPrixRace: false };
  }

  saveRace(): void {
    if (!this.selectedEventId || !this.newRace.date || !this.newRace.courseTypeId) return;
    this.clearMessages();
    this.saving = true;
    const race = { ...this.newRace, eventId: this.selectedEventId, date: formatDate(this.newRace.date) };
    this.api.saveRace(race).subscribe({
      next: saved => {
        this.races = [{ ...saved, count: saved.count ?? 0 }, ...this.races];
        this.clearForm();
        this.notice = 'Race added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateRace(race: RaceRecord): void {
    const fields: RaceField[] = [
      ['event_id', race.eventId],
      ['description', race.description],
      ['courseNumber', race.courseNumber ?? ''],
      ['conditions', race.conditions ?? ''],
      ['venue', race.venue ?? ''],
      ['county', race.county ?? ''],
      ['area', race.area ?? ''],
      ['country_code', race.countryCode ?? ''],
      ['distance_id', race.distanceId ?? 0],
      ['course_type_id', race.courseTypeId ?? 0],
      ['grand_prix', race.isGrandPrixRace ? 1 : 0]
    ];
    this.clearMessages();
    this.saving = true;
    from(fields).pipe(
      concatMap(([field, value]) => this.api.updateRace(race.id, field, value)),
      toArray()
    ).subscribe({
      next: () => {
        this.notice = 'Race updated.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  copyRace(race: RaceRecord): void {
    this.newRace = {
      eventId: race.eventId,
      date: race.date,
      courseNumber: race.courseNumber,
      conditions: race.conditions,
      description: race.description,
      venue: race.venue,
      countryCode: race.countryCode,
      county: race.county,
      isGrandPrixRace: race.isGrandPrixRace,
      area: race.area,
      courseTypeId: race.courseTypeId,
      distanceId: race.distanceId
    };
  }

  removeRace(race: RaceRecord): void {
    if (race.count > 0 || !window.confirm(`Delete "${race.description}"?`)) return;
    this.clearMessages();
    this.api.deleteRace(race.eventId, race.id).subscribe({
      next: () => {
        this.races = this.races.filter(item => item.id !== race.id);
        this.notice = 'Race deleted.';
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
