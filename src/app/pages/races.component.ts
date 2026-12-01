import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSort, MatSortModule } from '@angular/material/sort';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { concatMap, from, toArray } from 'rxjs';
import { EventRecord, RaceRecord, CountryRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { ApiService, formatDate } from '../services/api.service';

interface DistanceOption { id: number; text: string; }
interface CourseTypeOption { id: number; description: string; }
type RaceField = [string, unknown];
type RaceEditDraft = Pick<RaceRecord,
  'eventId' | 'description' | 'courseNumber' | 'conditions' | 'venue' |
  'countryCode' | 'county' | 'area' | 'courseTypeId' | 'distanceId' | 'isGrandPrixRace'>;

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent, MatTableModule, MatSortModule, MatPaginatorModule],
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
        @if (selectedEventId) {
          <label class="table-filter">Filter races<input name="raceQuery" [(ngModel)]="raceQuery"
            (ngModelChange)="applyRaceFilter($event)" placeholder="Description, date, location…"></label>
        }
        <span>{{ selectedEventName }}</span>
      </div>
      @if (selectedEventId) {
        <div class="table-wrap">
          <table mat-table [dataSource]="dataSource" matSort>
            <ng-container matColumnDef="event">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Event</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <app-searchable-select [name]="'event' + race.id" [options]="eventOptions"
                    [(ngModel)]="raceDraft.eventId" [ariaLabel]="'Event for race ' + race.id"
                    placeholder="Type an event" [disabled]="saving"></app-searchable-select>
                } @else {
                  <span class="table-value">{{ eventName(race.eventId) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="description">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Description</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <input [name]="'description' + race.id" [(ngModel)]="raceDraft.description" aria-label="Race description" [disabled]="saving">
                } @else {
                  <span class="table-value">{{ race.description || '—' }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="date">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Date</th>
              <td mat-cell *matCellDef="let race"><span class="table-value">{{ race.date }}</span></td>
            </ng-container>
            <ng-container matColumnDef="courseType">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Course type</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <select [name]="'courseType' + race.id" [(ngModel)]="raceDraft.courseTypeId" aria-label="Course type" [disabled]="saving">
                    @for (type of courseTypes; track type.id) { <option [ngValue]="type.id">{{ type.description }}</option> }
                  </select>
                } @else {
                  <span class="table-value">{{ courseTypeName(race.courseTypeId) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="courseNumber">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Course no.</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <input [name]="'courseNumber' + race.id" [(ngModel)]="raceDraft.courseNumber" aria-label="Course number" [disabled]="saving">
                } @else {
                  <span class="table-value">{{ race.courseNumber || '—' }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="countyArea">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>County / area</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <app-searchable-select [name]="'county' + race.id" [options]="countyOptions"
                    [(ngModel)]="raceDraft.county" [ariaLabel]="'County for race ' + race.id"
                    [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type a county" [disabled]="saving"></app-searchable-select>
                  <app-searchable-select [name]="'area' + race.id" [options]="areaOptions"
                    [(ngModel)]="raceDraft.area" [ariaLabel]="'Area for race ' + race.id"
                    [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type an area" [disabled]="saving"></app-searchable-select>
                } @else {
                  <span class="table-value">{{ countyAreaName(race) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="country">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Country</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <app-searchable-select [name]="'country' + race.id" [options]="countryOptions"
                    [(ngModel)]="raceDraft.countryCode" [ariaLabel]="'Country for race ' + race.id"
                    [allowEmpty]="true" [emptyValue]="''" emptyLabel="Not set" placeholder="Type a country" [disabled]="saving"></app-searchable-select>
                } @else {
                  <span class="table-value">{{ countryName(race.countryCode) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="conditionsVenue">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Conditions / venue</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <input [name]="'conditions' + race.id" [(ngModel)]="raceDraft.conditions" placeholder="Conditions" [disabled]="saving">
                  <input [name]="'venue' + race.id" [(ngModel)]="raceDraft.venue" placeholder="Venue" [disabled]="saving">
                } @else {
                  <span class="table-value">{{ conditionsVenueName(race) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="distance">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Distance</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <select [name]="'distance' + race.id" [(ngModel)]="raceDraft.distanceId" aria-label="Distance" [disabled]="saving">
                    <option [ngValue]="undefined">Not set</option>
                    @for (distance of distances; track distance.id) { <option [ngValue]="distance.id">{{ distance.text }}</option> }
                  </select>
                } @else {
                  <span class="table-value">{{ distanceName(race.distanceId) }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="grandPrix">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Grand Prix</th>
              <td mat-cell *matCellDef="let race">
                @if (editingRaceId === race.id) {
                  <input [name]="'grandPrix' + race.id" [(ngModel)]="raceDraft.isGrandPrixRace" type="checkbox" aria-label="Grand Prix race" [disabled]="saving">
                } @else {
                  <span class="table-value">{{ race.isGrandPrixRace ? 'Yes' : 'No' }}</span>
                }
              </td>
            </ng-container>
            <ng-container matColumnDef="results">
              <th mat-header-cell *matHeaderCellDef mat-sort-header>Results</th>
              <td mat-cell *matCellDef="let race"><span class="table-value">{{ race.count }}</span></td>
            </ng-container>
            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef>Actions</th>
              <td mat-cell *matCellDef="let race" class="actions">
                @if (editingRaceId === race.id) {
                  <button class="icon-button" type="button" (click)="updateRace(race)" [disabled]="saving"
                    [attr.aria-label]="'Save changes to ' + race.description" [attr.title]="'Save changes to ' + race.description">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                  </button>
                  <button class="icon-button" type="button" (click)="cancelEditing()" [disabled]="saving"
                    [attr.aria-label]="'Cancel editing ' + race.description" [attr.title]="'Cancel editing ' + race.description">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                  </button>
                } @else {
                  <button class="icon-button" type="button" (click)="startEditing(race)"
                    [disabled]="saving || (editingRaceId !== null && editingRaceId !== race.id)"
                    [attr.aria-label]="'Edit ' + race.description" [attr.title]="'Edit ' + race.description">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                  </button>
                }
                <button class="icon-button" type="button" (click)="copyRace(race)" [disabled]="saving || editingRaceId !== null"
                  [attr.aria-label]="'Copy ' + race.description" [attr.title]="'Copy ' + race.description">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M8 8V4h12v12h-4M4 8h12v12H4z"></path></svg>
                </button>
                <button class="icon-button danger" type="button" (click)="removeRace(race)"
                  [disabled]="saving || race.count > 0"
                  [attr.aria-label]="race.count > 0 ? 'Cannot delete ' + race.description + ' because it has results' : 'Delete ' + race.description"
                  [attr.title]="race.count > 0 ? 'Cannot delete a race with results' : 'Delete ' + race.description">
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"></path></svg>
                </button>
              </td>
            </ng-container>
            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>
            <tr *matNoDataRow><td class="mat-mdc-cell empty" [attr.colspan]="displayedColumns.length">No races match this filter.</td></tr>
          </table>
        </div>
        <mat-paginator [pageSize]="10" hidePageSize showFirstLastButtons aria-label="Race pages"></mat-paginator>
      } @else {
        <div class="empty">Choose an event to see its races.</div>
      }
    </section>
  `
})
export class RacesComponent implements OnInit {
  readonly displayedColumns = [
    'event', 'description', 'date', 'courseType', 'courseNumber', 'countyArea',
    'country', 'conditionsVenue', 'distance', 'grandPrix', 'results', 'actions'
  ];
  readonly dataSource = new MatTableDataSource<RaceRecord>([]);
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  races: RaceRecord[] = [];
  distances: DistanceOption[] = [];
  courseTypes: CourseTypeOption[] = [];
  countryOptions: SearchableOption[] = [];
  countyOptions: SearchableOption[] = [];
  areaOptions: SearchableOption[] = [];
  selectedEventId: number | null = null;
  editingRaceId: number | null = null;
  raceDraft: RaceEditDraft = {
    eventId: 0,
    description: '',
    courseNumber: '',
    conditions: '',
    venue: '',
    countryCode: '',
    county: '',
    area: '',
    isGrandPrixRace: false
  };
  raceQuery = '';
  newRace: Partial<RaceRecord> = {};
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {
    this.dataSource.filterPredicate = (race, filter) => this.raceFilterText(race).includes(filter);
    this.dataSource.sortingDataAccessor = (race, column) => {
      switch (column) {
        case 'event': return this.events.find(event => event.id === race.eventId)?.name.toLocaleLowerCase() ?? '';
        case 'description': return race.description.toLocaleLowerCase();
        case 'date': return race.date;
        case 'courseType': return this.courseTypes.find(type => type.id === race.courseTypeId)?.description.toLocaleLowerCase() ?? '';
        case 'courseNumber': return (race.courseNumber ?? '').toLocaleLowerCase();
        case 'countyArea': return `${race.county ?? ''} ${race.area ?? ''}`.toLocaleLowerCase();
        case 'country': return this.countryOptions.find(option => option.value === race.countryCode)?.label.toLocaleLowerCase() ?? '';
        case 'conditionsVenue': return `${race.conditions ?? ''} ${race.venue ?? ''}`.toLocaleLowerCase();
        case 'distance': return this.distances.find(distance => distance.id === race.distanceId)?.text.toLocaleLowerCase() ?? '';
        case 'grandPrix': return race.isGrandPrixRace ? 1 : 0;
        case 'results': return race.count;
        default: return '';
      }
    };
  }

  @ViewChild(MatSort) set sort(sort: MatSort | undefined) {
    this.dataSource.sort = sort ?? null;
  }

  @ViewChild(MatPaginator) set paginator(paginator: MatPaginator | undefined) {
    this.dataSource.paginator = paginator ?? null;
  }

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
    this.cancelEditing();
    this.clearForm();
    this.races = [];
    this.dataSource.data = [];
    this.raceQuery = '';
    this.dataSource.filter = '';
    if (!this.selectedEventId) return;
    this.newRace.eventId = this.selectedEventId;
    this.api.getRaces(this.selectedEventId).subscribe({
      next: races => { this.races = races; this.dataSource.data = races; this.refresh(); },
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
        this.dataSource.data = this.races;
        this.clearForm();
        this.notice = 'Race added.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  updateRace(race: RaceRecord): void {
    if (this.editingRaceId !== race.id) return;
    const updatedRace = { ...race, ...this.raceDraft };
    const fields: RaceField[] = [
      ['event_id', updatedRace.eventId],
      ['description', updatedRace.description],
      ['courseNumber', updatedRace.courseNumber ?? ''],
      ['conditions', updatedRace.conditions ?? ''],
      ['venue', updatedRace.venue ?? ''],
      ['county', updatedRace.county ?? ''],
      ['area', updatedRace.area ?? ''],
      ['country_code', updatedRace.countryCode ?? ''],
      ['distance_id', updatedRace.distanceId ?? 0],
      ['course_type_id', updatedRace.courseTypeId ?? 0],
      ['grand_prix', updatedRace.isGrandPrixRace ? 1 : 0]
    ];
    this.clearMessages();
    this.saving = true;
    from(fields).pipe(
      concatMap(([field, value]) => this.api.updateRace(race.id, field, value)),
      toArray()
    ).subscribe({
      next: () => {
        this.races = this.races.map(item => item.id === race.id ? updatedRace : item);
        this.dataSource.data = [...this.races];
        this.cancelEditing();
        this.notice = 'Race updated.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  startEditing(race: RaceRecord): void {
    this.clearMessages();
    this.editingRaceId = race.id;
    this.raceDraft = {
      eventId: race.eventId,
      description: race.description,
      courseNumber: race.courseNumber ?? '',
      conditions: race.conditions ?? '',
      venue: race.venue ?? '',
      countryCode: race.countryCode ?? '',
      county: race.county ?? '',
      area: race.area ?? '',
      courseTypeId: race.courseTypeId,
      distanceId: race.distanceId,
      isGrandPrixRace: race.isGrandPrixRace ?? false
    };
  }

  cancelEditing(): void {
    this.editingRaceId = null;
    this.raceDraft = {
      eventId: this.selectedEventId ?? 0,
      description: '',
      courseNumber: '',
      conditions: '',
      venue: '',
      countryCode: '',
      county: '',
      area: '',
      isGrandPrixRace: false
    };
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
        if (this.editingRaceId === race.id) this.cancelEditing();
        this.races = this.races.filter(item => item.id !== race.id);
        this.dataSource.data = this.races;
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

  applyRaceFilter(query: string): void {
    this.dataSource.filter = query.trim().toLocaleLowerCase();
    this.dataSource.paginator?.firstPage();
  }

  eventName(eventId: number): string {
    return this.events.find(event => event.id === eventId)?.name ?? '—';
  }

  courseTypeName(courseTypeId?: number): string {
    return this.courseTypes.find(type => type.id === courseTypeId)?.description ?? '—';
  }

  distanceName(distanceId?: number): string {
    return this.distances.find(distance => distance.id === distanceId)?.text ?? '—';
  }

  countryName(countryCode?: string): string {
    return this.countryOptions.find(option => option.value === countryCode)?.label ?? countryCode ?? '—';
  }

  countyAreaName(race: RaceRecord): string {
    return [race.county, race.area].filter(Boolean).join(' / ') || '—';
  }

  conditionsVenueName(race: RaceRecord): string {
    return [race.conditions, race.venue].filter(Boolean).join(' / ') || '—';
  }

  private raceFilterText(race: RaceRecord): string {
    const text = [
      this.events.find(event => event.id === race.eventId)?.name,
      race.description,
      race.date,
      this.courseTypes.find(type => type.id === race.courseTypeId)?.description,
      race.courseNumber,
      race.county,
      race.area,
      this.countryOptions.find(option => option.value === race.countryCode)?.label,
      race.conditions,
      race.venue,
      this.distances.find(distance => distance.id === race.distanceId)?.text,
      race.isGrandPrixRace ? 'grand prix' : '',
      race.count
    ].join(' ');
    return text.toLocaleLowerCase();
  }

  private refresh(): void {
    this.changeDetector.detectChanges();
  }
}
