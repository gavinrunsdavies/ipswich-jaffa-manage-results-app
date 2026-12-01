import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { concatMap, from, tap, toArray } from 'rxjs';
import { EventRecord, RaceRecord, ResultRecord, RunnerRecord } from '../models';
import { SearchableOption, SearchableSelectComponent } from '../searchable-select.component';
import { ApiService, formatDate } from '../services/api.service';

type ImportField = 'Name' | 'Position' | 'Time' | 'Info';
interface ImportedResult {
  runnerName: string;
  runnerId: number;
  position?: number;
  result?: string;
  info?: string;
  team?: number;
}
interface ResultEditDraft {
  eventId: number | null;
  raceId: number | null;
  position: number | null | undefined;
  result: string;
  team: number | null | undefined;
  info: string;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule, SearchableSelectComponent],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Results</h1>
      <p class="muted">Add results individually or from a CSV file, search existing results and edit or delete entries.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }
    <details class="panel" open>
      <summary class="panel-heading">Add a result</summary>
      <div class="panel-body">
        <div class="form-grid">
          <label>Event
            <app-searchable-select name="eventId" [options]="eventOptions"
              [(ngModel)]="eventId" (ngModelChange)="eventChanged()" [allowEmpty]="true" [emptyValue]="null"
              emptyLabel="Select an event" placeholder="Type an event name"></app-searchable-select>
          </label>
          <label>Race
            <app-searchable-select name="raceId" [options]="raceOptions"
              [(ngModel)]="raceId" [allowEmpty]="true" [emptyValue]="null"
              emptyLabel="Select a race" placeholder="Type a race name"></app-searchable-select>
          </label>
        </div>
        @if (selectedRace) {
          <form class="form-grid section-gap" (ngSubmit)="saveResult()">
            <label>Runner
              <app-searchable-select name="runner" [options]="runnerOptions"
                [(ngModel)]="newResult.runnerId" [required]="true" [allowEmpty]="true" [emptyValue]="null"
                emptyLabel="Select a runner" placeholder="Type a runner name"></app-searchable-select>
            </label>
            <label>Position<input name="position" [(ngModel)]="newResult.position" type="number" min="0"></label>
            <label>Result<input name="result" [(ngModel)]="newResult.result" [placeholder]="resultPlaceholder" pattern="^(?:(?:(?:\\d\\d:)?[0-5]\\d:)?[0-5]\\d|\\d+(?:\\.\\d+)?)$"></label>
            <label>Team<input name="team" [(ngModel)]="newResult.team" type="number" min="0"></label>
            <label>Info<input name="info" [(ngModel)]="newResult.info"></label>
            <div class="form-actions"><button class="primary" type="submit" [disabled]="saving || !newResult.runnerId">Add result</button></div>
          </form>
        }
      </div>
    </details>

    <details class="panel">
      <summary class="panel-heading">Import results from CSV</summary>
      <div class="panel-body">
        <div class="form-grid">
          <label>CSV file<input type="file" accept=".csv,text/csv" (change)="onFileChange($event)"></label>
          <label>Header rows<input name="headerRows" [(ngModel)]="numberOfHeaderRows" type="number" min="0"></label>
        </div>
        <button class="primary section-gap" type="button" (click)="loadResults()" [disabled]="saving || !resultsFile || !selectedRace">Load CSV</button>
        @if (importedData.length) {
          <p class="help">Choose a field for each column. Name and at least one of Position or Time are required to match runners.</p>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  @for (column of importedData[0]; track $index; let i = $index) {
                    <th>
                      <select [name]="'mapping' + i" [(ngModel)]="importMatchedFields[i]">
                        <option value="">Ignore column</option>
                        @for (field of importFields; track field) {
                          <option [value]="field" [disabled]="!fieldAvailable(field, i)">{{ field }}</option>
                        }
                      </select>
                    </th>
                  }
                </tr>
              </thead>
              <tbody>
                @for (row of importedData.slice(0, 5); track $index) {
                  <tr>@for (cell of row; track $index) { <td>{{ cell }}</td> }</tr>
                }
              </tbody>
            </table>
          </div>
          <p class="help">Previewing {{ Math.min(importedData.length, 5) }} of {{ importedData.length }} rows.</p>
          <div class="form-actions section-gap">
            <button class="primary" type="button" (click)="matchRunners()" [disabled]="!canMatch">Match runners</button>
            <button class="secondary" type="button" (click)="clearImport()">Clear import</button>
          </div>
        }
        @if (matchedResults.length) {
          <h2 class="section-gap">Matched results</h2>
          <p>{{ matchedResults.length }} results; {{ unmatchedCount }} unmatched.</p>
          <div class="table-wrap">
            <table>
              <thead><tr><th>Runner</th><th>Position</th><th>Result</th><th>Team</th><th>Info</th><th>Action</th></tr></thead>
              <tbody>
                @for (item of matchedResults; track $index; let i = $index) {
                  <tr [class.row-unmatched]="!item.runnerId">
                    <td><app-searchable-select [name]="'importRunner' + i"
                      [options]="runnerOptions" [(ngModel)]="item.runnerId" [allowEmpty]="true" [emptyValue]="0"
                      [emptyLabel]="'Unmatched: ' + item.runnerName" [ariaLabel]="'Runner: ' + item.runnerName"
                      placeholder="Type a runner name"></app-searchable-select></td>
                    <td><input [name]="'importPosition' + i" [(ngModel)]="item.position" type="number"></td>
                    <td><input [name]="'importResult' + i" [(ngModel)]="item.result"></td>
                    <td><input [name]="'importTeam' + i" [(ngModel)]="item.team" type="number"></td>
                    <td><input [name]="'importInfo' + i" [(ngModel)]="item.info"></td>
                    <td><button class="danger small-button" type="button" (click)="removeImportedResult(item)">Remove</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <button class="primary section-gap" type="button" (click)="saveImportedResults()" [disabled]="saving || unmatchedCount > 0">Save all results</button>
        }
      </div>
    </details>

    <details class="panel">
      <summary class="panel-heading">Search results</summary>
      <div class="panel-body">
        <form class="form-grid" (ngSubmit)="searchResults()">
          <label>Event<app-searchable-select name="searchEvent" [options]="eventOptions"
            [(ngModel)]="search.eventId" [allowEmpty]="true" [emptyValue]="noEvent" emptyLabel="Any event"
            placeholder="Type an event name"></app-searchable-select></label>
          <label>From date<input name="fromDate" [(ngModel)]="search.fromDate" type="date"></label>
          <label>To date<input name="toDate" [(ngModel)]="search.toDate" type="date"></label>
          <label>Maximum results<input name="limit" [(ngModel)]="search.numberOfResults" type="number" min="1"></label>
          <div class="form-actions"><button class="primary" type="submit" [disabled]="saving">Find results</button></div>
        </form>
      </div>
    </details>

    <section class="panel">
      <div class="panel-heading">
        <strong>Results ({{ filteredResults.length }})</strong>
        <label>Search<input name="query" [(ngModel)]="query" placeholder="Search result rows"></label>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Event</th><th>Race</th><th>Date</th><th>Runner</th><th>Position</th><th>Result</th><th>Team</th><th>Info</th><th>Actions</th></tr></thead>
          <tbody>
            @for (result of filteredResults; track result.id) {
              <tr>
                <td>
                  @if (editingResultId === result.id) {
                    <app-searchable-select [name]="'resultEvent' + result.id"
                      [options]="eventOptions" [ngModel]="resultDraft.eventId"
                      (ngModelChange)="changeDraftResultEvent(result, $event)" [disabled]="saving"
                      [ariaLabel]="'Event for result ' + result.id" placeholder="Type an event"></app-searchable-select>
                  } @else {
                    <span class="table-value">{{ eventName(result.eventId, result.eventName) }}</span>
                  }
                </td>
                <td>
                  @if (editingResultId === result.id) {
                    <app-searchable-select [name]="'resultRace' + result.id"
                      [options]="resultDraft.eventId === null ? [] : resultRaceOptionsByEvent[resultDraft.eventId] ?? []"
                      [(ngModel)]="resultDraft.raceId" (focusin)="loadDraftResultRaces(result)" [disabled]="saving"
                      [ariaLabel]="'Race for result ' + result.id" placeholder="Type a race"></app-searchable-select>
                  } @else {
                    <span class="table-value">{{ raceName(result) }}</span>
                  }
                </td>
                <td><span class="table-value">{{ result.date }}</span></td>
                <td><span class="table-value">{{ runnerName(result) }}</span></td>
                <td>
                  @if (editingResultId === result.id) {
                    <input [name]="'position' + result.id" [(ngModel)]="resultDraft.position" type="number" aria-label="Position" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ result.position ?? '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingResultId === result.id) {
                    <input [name]="'time' + result.id" [(ngModel)]="resultDraft.result" aria-label="Result" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ result.result || '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingResultId === result.id) {
                    <input [name]="'team' + result.id" [(ngModel)]="resultDraft.team" type="number" aria-label="Team" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ result.team ?? '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingResultId === result.id) {
                    <input [name]="'info' + result.id" [(ngModel)]="resultDraft.info" aria-label="Info" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ result.info || '—' }}</span>
                  }
                </td>
                <td class="actions">
                  @if (editingResultId === result.id) {
                    <button class="icon-button" type="button" (click)="saveResultEdits(result)"
                      [disabled]="saving || !resultDraft.eventId || !resultDraft.raceId"
                      [attr.aria-label]="'Save changes to result for ' + runnerName(result)"
                      [attr.title]="'Save changes to result for ' + runnerName(result)">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                    </button>
                    <button class="icon-button" type="button" (click)="cancelEditingResult()" [disabled]="saving"
                      [attr.aria-label]="'Cancel editing result for ' + runnerName(result)"
                      [attr.title]="'Cancel editing result for ' + runnerName(result)">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                    </button>
                  } @else {
                    <button class="icon-button" type="button" (click)="startEditingResult(result)"
                      [disabled]="saving || (editingResultId !== null && editingResultId !== result.id)"
                      [attr.aria-label]="'Edit result for ' + runnerName(result)"
                      [attr.title]="'Edit result for ' + runnerName(result)">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                    </button>
                  }
                  <button class="icon-button danger" type="button" (click)="removeResult(result)" [disabled]="saving"
                    [attr.aria-label]="'Delete result for ' + runnerName(result)"
                    [attr.title]="'Delete result for ' + runnerName(result)">
                    <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3"></path></svg>
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="9">No results found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `
})
export class ResultsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  readonly Math = Math;
  readonly importFields: ImportField[] = ['Name', 'Position', 'Time', 'Info'];
  events: EventRecord[] = [];
  eventOptions: SearchableOption[] = [];
  runners: RunnerRecord[] = [];
  runnerOptions: SearchableOption[] = [];
  races: RaceRecord[] = [];
  raceOptions: SearchableOption[] = [];
  results: ResultRecord[] = [];
  resultRaceChoices: Record<number, RaceRecord[]> = {};
  resultRaceOptionsByEvent: Record<number, SearchableOption[]> = {};
  private resultRacesByEvent: Record<number, RaceRecord[]> = {};
  eventId: number | null = null;
  raceId: number | null = null;
  readonly noEvent: undefined = undefined;
  newResult: { runnerId: number | null; position?: number; result?: string; team?: number; info?: string } = { runnerId: null };
  resultsFile?: File;
  numberOfHeaderRows = 0;
  importedData: string[][] = [];
  importMatchedFields: Array<ImportField | ''> = [];
  matchedResults: ImportedResult[] = [];
  query = '';
  search: { eventId?: number; fromDate?: string; toDate?: string; numberOfResults?: number } = {};
  editingResultId: number | null = null;
  resultDraft: ResultEditDraft = { eventId: null, raceId: null, position: null, result: '', team: null, info: '' };
  saving = false;
  error = '';
  notice = '';

  constructor(private readonly api: ApiService) {}

  get selectedRace(): RaceRecord | undefined {
    return this.races.find(race => race.id === this.raceId);
  }

  get resultPlaceholder(): string {
    switch (this.selectedRace?.resultMeasurementUnitTypeId) {
      case 1: return 'Time: hh:mm:ss or mm:ss';
      case 2: return 'Time in seconds, e.g. 12.3';
      case 3: return 'Distance in metres, e.g. 2.3';
      default: return 'Result';
    }
  }

  get canMatch(): boolean {
    return this.importMatchedFields.includes('Name') &&
      (this.importMatchedFields.includes('Position') || this.importMatchedFields.includes('Time'));
  }

  get unmatchedCount(): number {
    return this.matchedResults.filter(item => !item.runnerId).length;
  }

  get filteredResults(): ResultRecord[] {
    const query = this.query.trim().toLocaleLowerCase();
    return query ? this.results.filter(result => {
      const text = `${result.eventName ?? this.eventName(result.eventId)} ${this.raceName(result)} ${this.runnerName(result)} ${result.position ?? ''} ${result.result ?? ''} ${result.info ?? ''} ${result.team ?? ''}`;
      return text.toLocaleLowerCase().includes(query);
    }) : this.results;
  }

  ngOnInit(): void {
    this.api.getEvents().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: events => {
      this.events = events;
      this.eventOptions = events.map(event => ({ value: event.id, label: event.name }));
    }, error: error => this.showError(error) });
    this.api.getRunners().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ next: runners => {
      this.runners = runners;
      this.runnerOptions = runners.map(runner => ({ value: runner.id, label: runner.name }));
    }, error: error => this.showError(error) });
    this.api.getResults().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: results => { this.results = results; },
      error: error => this.showError(error)
    });
  }

  eventChanged(): void {
    this.raceId = null;
    this.races = [];
    this.raceOptions = [];
    if (!this.eventId) return;
    this.api.getRaces(this.eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: races => {
        this.races = races;
        this.raceOptions = this.toRaceOptions(races);
      },
      error: error => this.showError(error)
    });
  }

  saveResult(): void {
    const race = this.selectedRace;
    if (!race || !this.eventId || !this.newResult.runnerId) return;
    const item: ImportedResult = {
      runnerId: this.newResult.runnerId,
      runnerName: this.runnerNameById(this.newResult.runnerId),
      position: this.newResult.position,
      result: this.newResult.result,
      team: this.newResult.team,
      info: this.newResult.info
    };
    const payload = this.resultPayload(item, false);
    this.clearMessages();
    this.saving = true;
    this.api.saveResult(payload).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: result => {
        this.results = [result, ...this.results];
        this.newResult = { runnerId: null };
        this.notice = 'Result added.';
        this.saving = false;
      },
      error: error => this.showError(error)
    });
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.resultsFile = input.files?.[0];
  }

  loadResults(): void {
    if (!this.resultsFile || !this.selectedRace) return;
    this.clearMessages();
    this.saving = true;
    this.api.loadResults(this.resultsFile, this.numberOfHeaderRows).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: data => {
        this.importedData = data;
        this.importMatchedFields = data[0]?.map(() => '') ?? [];
        this.matchedResults = [];
        this.notice = `Loaded ${data.length} CSV rows.`;
        this.saving = false;
      },
      error: error => this.showError(error)
    });
  }

  fieldAvailable(field: ImportField, column: number): boolean {
    return !this.importMatchedFields.some((value, index) => index !== column && value === field);
  }

  matchRunners(): void {
    if (!this.canMatch) return;
    const nameIndex = this.importMatchedFields.indexOf('Name');
    const positionIndex = this.importMatchedFields.indexOf('Position');
    const timeIndex = this.importMatchedFields.indexOf('Time');
    const infoIndex = this.importMatchedFields.indexOf('Info');
    this.matchedResults = this.importedData.map(row => {
      const runnerName = row[nameIndex]?.trim() ?? '';
      const runner = this.runners.find(item => this.normalizeName(item.name) === this.normalizeName(runnerName));
      const position = positionIndex >= 0 ? Number.parseInt(row[positionIndex] ?? '', 10) : undefined;
      return {
        runnerName,
        runnerId: runner?.id ?? 0,
        position: Number.isFinite(position) ? position : undefined,
        result: timeIndex >= 0 ? row[timeIndex] : undefined,
        info: infoIndex >= 0 ? row[infoIndex] : undefined
      };
    });
  }

  removeImportedResult(result: ImportedResult): void {
    this.matchedResults = this.matchedResults.filter(item => item !== result);
  }

  saveImportedResults(): void {
    if (!this.selectedRace || !this.eventId || this.unmatchedCount > 0 || !this.matchedResults.length) return;
    const pending = [...this.matchedResults];
    this.clearMessages();
    this.saving = true;
    from(pending).pipe(
      concatMap(item => this.api.saveResult(this.resultPayload(item, true)).pipe(
        tap(saved => {
          this.results = [saved, ...this.results];
          this.matchedResults = this.matchedResults.filter(row => row !== item);
        })
      )),
      toArray(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        this.notice = 'Imported results saved.';
        this.saving = false;
      },
      error: error => this.showError(error)
    });
  }

  clearImport(): void {
    this.importedData = [];
    this.importMatchedFields = [];
    this.matchedResults = [];
    this.resultsFile = undefined;
  }

  searchResults(): void {
    this.clearMessages();
    this.saving = true;
    this.api.getResults(
      this.search.eventId,
      formatDate(this.search.fromDate),
      formatDate(this.search.toDate),
      this.search.numberOfResults
    ).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: results => {
        this.results = results;
        this.saving = false;
      },
      error: error => this.showError(error)
    });
  }

  startEditingResult(result: ResultRecord): void {
    this.clearMessages();
    this.editingResultId = result.id;
    this.resultDraft = {
      eventId: result.eventId,
      raceId: result.raceId,
      position: result.position ?? null,
      result: result.result ?? '',
      team: result.team ?? null,
      info: result.info ?? ''
    };
    this.loadResultRaces(result, result.eventId);
  }

  cancelEditingResult(): void {
    this.editingResultId = null;
    this.resultDraft = { eventId: null, raceId: null, position: null, result: '', team: null, info: '' };
  }

  changeDraftResultEvent(result: ResultRecord, eventId: number | null): void {
    this.resultDraft.eventId = eventId;
    this.resultDraft.raceId = null;
    if (eventId !== null) this.loadResultRaces(result, eventId);
  }

  loadDraftResultRaces(result: ResultRecord): void {
    if (this.resultDraft.eventId !== null) {
      this.loadResultRaces(result, this.resultDraft.eventId);
    }
  }

  saveResultEdits(result: ResultRecord): void {
    const eventId = this.resultDraft.eventId;
    const raceId = this.resultDraft.raceId;
    if (this.editingResultId !== result.id || eventId === null || raceId === null) return;

    const race = this.resultRaceChoices[result.id]?.find(item => item.id === raceId) ??
      this.resultRacesByEvent[eventId]?.find(item => item.id === raceId);
    if (race) {
      this.persistResultEdits(result, race, { ...this.resultDraft });
      return;
    }

    this.api.getRaces(eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: races => {
        this.cacheResultRaces(eventId, races);
        this.resultRaceChoices[result.id] = races;
        const selectedRace = races.find(item => item.id === raceId);
        if (!selectedRace) {
          this.showError(new Error(`Unable to find race ${raceId} for result ${result.id}.`));
          return;
        }
        this.persistResultEdits(result, selectedRace, { ...this.resultDraft });
      },
      error: error => this.showError(error)
    });
  }

  private persistResultEdits(result: ResultRecord, race: RaceRecord, draft: ResultEditDraft): void {
    const updates: Array<[string, unknown]> = [];
    if (race.id !== result.raceId) updates.push(['race_id', race.id]);
    if (draft.position !== (result.position ?? null)) updates.push(['position', draft.position]);
    const normalizedResult = draft.result ? this.normalizeResultValue(draft.result, race) : '';
    if (normalizedResult !== (result.result ?? '')) updates.push(['result', normalizedResult]);
    if (draft.team !== (result.team ?? null)) updates.push(['scoring_team', draft.team]);
    if (draft.info !== (result.info ?? '')) updates.push(['info', draft.info]);

    if (!updates.length) {
      this.cancelEditingResult();
      return;
    }

    this.clearMessages();
    this.saving = true;
    from(updates).pipe(
      concatMap(([field, value]) => this.api.updateResult(result.id, field, value)),
      toArray(),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: () => {
        const updatedResult: ResultRecord = {
          ...result,
          eventId: race.eventId,
          raceId: race.id,
          date: race.date,
          raceDescription: race.description,
          position: draft.position ?? undefined,
          result: draft.result || undefined,
          team: draft.team ?? undefined,
          info: draft.info || undefined
        };
        this.results = this.results.map(item => item.id === result.id ? updatedResult : item);
        this.cancelEditingResult();
        this.notice = 'Result updated.';
        this.saving = false;
      },
      error: error => this.showError(error)
    });
  }

  private raceForResult(result: ResultRecord): RaceRecord | undefined {
    return this.races.find(race => race.id === result.raceId) ??
      this.resultRaceChoices[result.id]?.find(race => race.id === result.raceId) ??
      this.resultRacesByEvent[result.eventId]?.find(race => race.id === result.raceId);
  }

  private cacheResultRaces(eventId: number, races: RaceRecord[]): void {
    this.resultRacesByEvent[eventId] = races;
    this.resultRaceOptionsByEvent[eventId] = this.toRaceOptions(races);
  }

  private normalizeResultValue(value: unknown, race: RaceRecord): unknown {
    return race.resultMeasurementUnitTypeId === 1 && String(value).length === 5
      ? `00:${value}`
      : value;
  }

  loadResultRaces(result: ResultRecord, eventId: number): void {
    delete this.resultRaceChoices[result.id];
    const cachedRaces = this.resultRacesByEvent[eventId];
    if (cachedRaces) {
      this.resultRaceChoices[result.id] = cachedRaces;
      return;
    }
    this.api.getRaces(eventId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: races => {
        this.cacheResultRaces(eventId, races);
        this.resultRaceChoices[result.id] = races;
      },
      error: error => this.showError(error)
    });
  }

  removeResult(result: ResultRecord): void {
    if (!window.confirm(`Delete the result for ${this.runnerName(result)}?`)) return;
    this.clearMessages();
    this.api.deleteResult(result.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        if (this.editingResultId === result.id) this.cancelEditingResult();
        this.results = this.results.filter(item => item.id !== result.id);
        this.notice = 'Result deleted.';
      },
      error: error => this.showError(error)
    });
  }

  eventName(id: number, fallback?: string): string {
    return this.events.find(event => event.id === id)?.name ?? fallback ?? 'Not set';
  }

  raceName(result: ResultRecord): string {
    const race = this.raceForResult(result);
    return race ? `${race.date} ${race.description ?? ''}`.trim() :
      result.raceDescription ? `${result.date} ${result.raceDescription}` : result.date;
  }

  runnerName(result: ResultRecord): string {
    return result.runnerId ? this.runnerNameById(result.runnerId) : result.runnerName ?? 'Not set';
  }

  private runnerNameById(id: number): string {
    return this.runners.find(runner => runner.id === id)?.name ?? 'Not set';
  }

  private toRaceOptions(races: RaceRecord[]): SearchableOption[] {
    return races.map(race => ({
      value: race.id,
      label: `${race.date} ${race.description}`.trim()
    }));
  }

  private resultPayload(item: ImportedResult, imported: boolean): Partial<ResultRecord> {
    const race = this.selectedRace;
    if (!race || !this.eventId) return {};
    let result = item.result;
    if (result && race.resultMeasurementUnitTypeId === 1 && imported) {
      const parts = result.split(':');
      if (parts.length === 1) result = `00:00:${this.padTime(parts[0])}`;
      else if (parts.length === 2) result = `00:${this.padTime(parts[0])}:${this.padTime(parts[1])}`;
      else if (parts.length === 3) result = parts.map(part => this.padTime(part)).join(':');
    } else if (result && race.resultMeasurementUnitTypeId === 1 && result.length === 5) {
      result = `00:${result}`;
    }
    return {
      eventId: this.eventId,
      raceId: race.id,
      runnerId: item.runnerId,
      position: item.position,
      result,
      info: item.info,
      team: item.team,
      date: race.date,
      courseId: race.courseId ?? 0,
      isGrandPrixResult: race.isGrandPrixRace ?? 0
    };
  }

  private padTime(part: string): string {
    return part.padStart(2, '0');
  }

  private normalizeName(name: string): string {
    return name.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
  }

  private showError(error: unknown): void {
    this.error = this.api.errorMessage(error);
    this.saving = false;
  }

  private clearMessages(): void {
    this.error = '';
    this.notice = '';
  }

}
