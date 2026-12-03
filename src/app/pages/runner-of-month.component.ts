import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { concatMap, from, toArray } from 'rxjs';
import { MonthlyWinners, RunnerOfMonthRecord, RunnerRecord } from '../models';
import { ApiService } from '../services/api.service';

type WinnerCategory = 'girls' | 'boys' | 'ladies' | 'men';

interface WinnerMonthView {
  year: number;
  month: number;
  girls: RunnerOfMonthRecord;
  boys: RunnerOfMonthRecord;
  ladies: RunnerOfMonthRecord;
  men: RunnerOfMonthRecord;
}

@Component({
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <header>
      <p class="eyebrow">Administration</p>
      <h1>Runner of the Month</h1>
      <p class="muted">Declare monthly winners, update previous awards and email nomination requests.</p>
    </header>
    @if (error) { <div class="alert error" role="alert">{{ error }}</div> }
    @if (notice) { <div class="alert success" role="status">{{ notice }}</div> }

    <section class="two-column">
      <div class="panel">
        <div class="panel-heading"><strong>Declare winners</strong></div>
        <div class="panel-body">
          <form (ngSubmit)="saveWinners()">
            <div class="form-grid">
              <label>Year<select name="year" [(ngModel)]="year">
                @for (option of years; track option) { <option [ngValue]="option">{{ option }}</option> }
              </select></label>
              <label>Month<select name="month" [(ngModel)]="month">
                @for (option of months; track option.id) { <option [ngValue]="option.id">{{ option.text }}</option> }
              </select></label>
              <label>Men<input name="men" list="male-runner-options" [ngModel]="runnerName(newWinners.men)" (ngModelChange)="selectNewWinner('men', $event)" placeholder="Type a runner name"></label>
              <label>Ladies<input name="women" list="female-runner-options" [ngModel]="runnerName(newWinners.women)" (ngModelChange)="selectNewWinner('women', $event)" placeholder="Type a runner name"></label>
              <label>Boys<input name="boys" list="male-runner-options" [ngModel]="runnerName(newWinners.boys)" (ngModelChange)="selectNewWinner('boys', $event)" placeholder="Type a runner name"></label>
              <label>Girls<input name="girls" list="female-runner-options" [ngModel]="runnerName(newWinners.girls)" (ngModelChange)="selectNewWinner('girls', $event)" placeholder="Type a runner name"></label>
            </div>
            <button class="primary" type="submit" [disabled]="saving">Submit winners</button>
          </form>
        </div>
      </div>
      <datalist id="male-runner-options">
        @for (runner of maleRunners; track runner.id) { <option [value]="runner.name"></option> }
      </datalist>
      <datalist id="female-runner-options">
        @for (runner of femaleRunners; track runner.id) { <option [value]="runner.name"></option> }
      </datalist>

      <div class="panel">
        <div class="panel-heading"><strong>Email nominations</strong></div>
        <div class="panel-body">
          <form (ngSubmit)="sendNominations()">
            <div class="form-grid">
              <label>Year<select name="emailYear" [(ngModel)]="emailYear" required>
                @for (option of years; track option) { <option [ngValue]="option">{{ option }}</option> }
              </select></label>
              <label>Month<select name="emailMonth" [(ngModel)]="emailMonth" required>
                @for (option of months; track option.id) { <option [ngValue]="option.id">{{ option.text }}</option> }
              </select></label>
            </div>
            <label class="radio-option"><input name="emailSource" [(ngModel)]="emailSource" type="radio" value="chair" required> chair&#64;ipswichjaffa.org.uk</label>
            <label class="radio-option"><input name="emailSource" [(ngModel)]="emailSource" type="radio" value="committee" required> committee&#64;ipswichjaffa.org.uk</label>
            <label class="radio-option"><input name="emailSource" [(ngModel)]="emailSource" type="radio" value="custom" required> Custom email</label>
            @if (emailSource === 'custom') {
              <label>Recipient<input name="customEmail" [(ngModel)]="customEmail" type="email" placeholder="other@example.com" required></label>
            }
            <button class="primary" type="submit" [disabled]="saving || !emailSource || (emailSource === 'custom' && !customEmail)">Send nominations</button>
          </form>
        </div>
      </div>
    </section>

    <section class="panel">
      <div class="panel-heading">
        <strong>Previous winners</strong>
        <label>Search<input name="query" [(ngModel)]="query" placeholder="Search year, month or runner"></label>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Year</th><th>Month</th><th>Girls</th><th>Boys</th><th>Ladies</th><th>Men</th><th>Actions</th></tr></thead>
          <tbody>
            @for (winner of filteredWinners; track winner.year + '-' + winner.month) {
              <tr>
                <td><span class="table-value">{{ winner.year }}</span></td>
                <td><span class="table-value">{{ monthName(winner.month) }}</span></td>
                <td>
                  @if (editingWinnerKey === winnerKey(winner)) {
                    <input [name]="'girls' + winner.year + winner.month" list="female-runner-options" [(ngModel)]="winnerDraft.girls" placeholder="Type a name" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ winnerName(winner.girls) || '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingWinnerKey === winnerKey(winner)) {
                    <input [name]="'boys' + winner.year + winner.month" list="male-runner-options" [(ngModel)]="winnerDraft.boys" placeholder="Type a name" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ winnerName(winner.boys) || '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingWinnerKey === winnerKey(winner)) {
                    <input [name]="'ladies' + winner.year + winner.month" list="female-runner-options" [(ngModel)]="winnerDraft.ladies" placeholder="Type a name" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ winnerName(winner.ladies) || '—' }}</span>
                  }
                </td>
                <td>
                  @if (editingWinnerKey === winnerKey(winner)) {
                    <input [name]="'men' + winner.year + winner.month" list="male-runner-options" [(ngModel)]="winnerDraft.men" placeholder="Type a name" [disabled]="saving">
                  } @else {
                    <span class="table-value">{{ winnerName(winner.men) || '—' }}</span>
                  }
                </td>
                <td class="actions">
                  @if (editingWinnerKey === winnerKey(winner)) {
                    <button class="icon-button" type="button" (click)="savePreviousWinnerEdits(winner)" [disabled]="saving"
                      [attr.aria-label]="'Save changes to winners for ' + monthName(winner.month) + ' ' + winner.year"
                      [attr.title]="'Save changes to winners for ' + monthName(winner.month) + ' ' + winner.year">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"></path></svg>
                    </button>
                    <button class="icon-button" type="button" (click)="cancelEditingWinner()" [disabled]="saving"
                      [attr.aria-label]="'Cancel editing winners for ' + monthName(winner.month) + ' ' + winner.year"
                      [attr.title]="'Cancel editing winners for ' + monthName(winner.month) + ' ' + winner.year">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"></path></svg>
                    </button>
                  } @else {
                    <button class="icon-button" type="button" (click)="startEditingWinner(winner)"
                      [disabled]="saving || (editingWinnerKey !== null && editingWinnerKey !== winnerKey(winner))"
                      [attr.aria-label]="'Edit winners for ' + monthName(winner.month) + ' ' + winner.year"
                      [attr.title]="'Edit winners for ' + monthName(winner.month) + ' ' + winner.year">
                      <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z"></path></svg>
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="7">No winners found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `
})
export class RunnerOfMonthComponent implements OnInit {
  readonly months = [
    { id: 0, text: 'January' }, { id: 1, text: 'February' }, { id: 2, text: 'March' },
    { id: 3, text: 'April' }, { id: 4, text: 'May' }, { id: 5, text: 'June' },
    { id: 6, text: 'July' }, { id: 7, text: 'August' }, { id: 8, text: 'September' },
    { id: 9, text: 'October' }, { id: 10, text: 'November' }, { id: 11, text: 'December' }
  ];
  readonly years = Array.from({ length: 21 }, (_, index) => new Date().getFullYear() - index);
  runners: RunnerRecord[] = [];
  maleRunners: RunnerRecord[] = [];
  femaleRunners: RunnerRecord[] = [];
  genders: Array<{ id: number | string; description: string }> = [];
  winners: WinnerMonthView[] = [];
  year = new Date().getFullYear();
  month = new Date().getMonth();
  emailYear = new Date().getFullYear();
  emailMonth = new Date().getMonth();
  newWinners: { men: number | null; women: number | null; boys: number | null; girls: number | null } = {
    men: null, women: null, boys: null, girls: null
  };
  emailSource = '';
  customEmail = '';
  query = '';
  editingWinnerKey: string | null = null;
  winnerDraft = { girls: '', boys: '', ladies: '', men: '' };
  saving = false;
  error = '';
  notice = '';
  private runnerNamesById = new Map<number, string>();

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get filteredWinners(): WinnerMonthView[] {
    const query = this.query.trim().toLocaleLowerCase();
    if (!query) return this.winners;
    return this.winners.filter(item => {
      const text = `${item.year} ${this.monthName(item.month)} ${this.winnerName(item.girls)} ${this.winnerName(item.boys)} ${this.winnerName(item.ladies)} ${this.winnerName(item.men)}`;
      return text.toLocaleLowerCase().includes(query);
    });
  }

  ngOnInit(): void {
    this.api.getRunners().subscribe({
      next: runners => { this.runners = runners; this.indexRunners(); this.refresh(); },
      error: error => this.showError(error)
    });
    this.api.getGenders().subscribe({
      next: genders => { this.genders = genders; this.indexRunners(); this.refresh(); },
      error: error => this.showError(error)
    });
    this.api.getRunnerWinners().subscribe({
      next: rows => { this.winners = rows.map(row => this.toView(row)); this.refresh(); },
      error: error => this.showError(error)
    });
  }

  saveWinners(): void {
    this.clearMessages();
    this.saving = true;
    this.api.saveRunnerWinners({
      year: this.year,
      month: this.month,
      men: this.newWinners.men,
      women: this.newWinners.women,
      boys: this.newWinners.boys,
      girls: this.newWinners.girls
    }).subscribe({
      next: () => {
        this.newWinners = { men: null, women: null, boys: null, girls: null };
        this.notice = 'Runner of the Month winners submitted.';
        this.refresh();
        this.reloadWinners();
      },
      error: error => this.showError(error)
    });
  }

  selectNewWinner(category: 'men' | 'women' | 'boys' | 'girls', name: string): void {
    const runner = this.findCategoryRunner(category, name);
    this.newWinners[category] = runner?.id ?? null;
  }

  startEditingWinner(winner: WinnerMonthView): void {
    this.clearMessages();
    this.editingWinnerKey = this.winnerKey(winner);
    this.winnerDraft = {
      girls: this.winnerName(winner.girls),
      boys: this.winnerName(winner.boys),
      ladies: this.winnerName(winner.ladies),
      men: this.winnerName(winner.men)
    };
  }

  cancelEditingWinner(): void {
    this.editingWinnerKey = null;
    this.winnerDraft = { girls: '', boys: '', ladies: '', men: '' };
  }

  savePreviousWinnerEdits(winner: WinnerMonthView): void {
    if (this.editingWinnerKey !== this.winnerKey(winner)) return;
    const categories: WinnerCategory[] = ['girls', 'boys', 'ladies', 'men'];
    const changes: Array<{ category: WinnerCategory; record: RunnerOfMonthRecord; runnerId: number }> = [];
    for (const category of categories) {
      const current = winner[category];
      const name = this.winnerDraft[category].trim();
      if (name === this.runnerName(current.runnerId).trim()) continue;
      if (!name) {
        this.showError(new Error('Removing an existing winner is not supported.'));
        return;
      }
      const runner = this.findCategoryRunner(category, name);
      if (!runner) {
        this.showError(new Error(`Select a valid ${category} runner from the suggestions.`));
        return;
      }
      changes.push({ category, record: current, runnerId: runner.id });
    }

    if (!changes.length) {
      this.cancelEditingWinner();
      return;
    }

    this.clearMessages();
    this.saving = true;
    from(changes).pipe(
      concatMap(({ category, record, runnerId }) => record.winner_id
        ? this.api.updateRunnerWinner(record.winner_id, runnerId)
        : this.api.saveRunnerWinners({ year: winner.year, month: winner.month, [category]: runnerId })),
      toArray()
    ).subscribe({
      next: () => {
        this.cancelEditingWinner();
        this.notice = 'Previous winners updated.';
        this.saving = false;
        this.refresh();
        this.reloadWinners();
      },
      error: error => this.showError(error)
    });
  }

  winnerKey(winner: WinnerMonthView): string {
    return `${winner.year}-${winner.month}`;
  }

  sendNominations(): void {
    const addresses: Record<string, string> = {
      chair: 'chair@ipswichjaffa.org.uk',
      committee: 'committee@ipswichjaffa.org.uk'
    };
    const toAddress = this.emailSource === 'custom' ? this.customEmail : addresses[this.emailSource];
    if (!toAddress) return;
    this.clearMessages();
    this.saving = true;
    this.api.sendRunnerOfMonthEmail({
      year: this.emailYear,
      month: this.emailMonth + 1,
      toAddress
    }).subscribe({
      next: () => {
        this.notice = 'Nomination email sent.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  monthName(month: number): string {
    return this.months.find(item => item.id === Number(month))?.text ?? 'Not set';
  }

  runnerName(id: number | null | undefined): string {
    const runnerId = Number(id);
    return id == null || !Number.isFinite(runnerId) ? '' : this.runnerNamesById.get(runnerId) ?? '';
  }

  winnerName(winner: RunnerOfMonthRecord): string {
    return winner.name?.trim() || this.runnerName(winner.runnerId);
  }

  private findCategoryRunner(category: 'men' | 'women' | 'boys' | 'girls' | 'ladies', name: string): RunnerRecord | undefined {
    const runners = category === 'men' || category === 'boys' ? this.maleRunners : this.femaleRunners;
    const query = name.trim().toLocaleLowerCase();
    return runners.find(runner => runner.name.trim().toLocaleLowerCase() === query);
  }

  private indexRunners(): void {
    this.runnerNamesById = new Map(this.runners.map(runner => [runner.id, runner.name]));
    this.maleRunners = this.runners.filter(runner => this.runnerGender(runner) === 'male');
    this.femaleRunners = this.runners.filter(runner => this.runnerGender(runner) === 'female');
  }

  private runnerGender(runner: RunnerRecord): 'male' | 'female' | null {
    const genderFromId = this.genders.find(gender => String(gender.id) === String(runner.sexId))?.description;
    for (const value of [runner.sex, genderFromId]) {
      const sex = value?.trim().toLocaleLowerCase();
      if (sex === 'male' || sex === 'm') return 'male';
      if (sex === 'female' || sex === 'f') return 'female';
    }
    return null;
  }

  private toView(row: MonthlyWinners): WinnerMonthView {
    const view: WinnerMonthView = {
      year: row.year,
      month: row.month,
      girls: {},
      boys: {},
      ladies: {},
      men: {}
    };
    for (const winner of row.winners ?? []) {
      const category = winner.category?.toLocaleLowerCase();
      const normalized = { ...winner, runnerId: winner.runnerId ?? winner.id };
      if (category === 'girls') view.girls = normalized;
      else if (category === 'boys') view.boys = normalized;
      else if (category === 'ladies') view.ladies = normalized;
      else if (category === 'men') view.men = normalized;
    }
    return view;
  }

  private reloadWinners(): void {
    this.api.getRunnerWinners().subscribe({
      next: rows => {
        this.winners = rows.map(row => this.toView(row));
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
