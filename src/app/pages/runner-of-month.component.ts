import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MonthlyWinners, RunnerOfMonthRecord, RunnerRecord } from '../models';
import { ApiService } from '../services/api.service';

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
          <thead><tr><th>Year</th><th>Month</th><th>Girls</th><th>Boys</th><th>Ladies</th><th>Men</th></tr></thead>
          <tbody>
            @for (winner of filteredWinners; track winner.year + '-' + winner.month) {
              <tr>
                <td>{{ winner.year }}</td>
                <td>{{ monthName(winner.month) }}</td>
                <td><input [name]="'girls' + winner.year + winner.month" list="female-runner-options" [ngModel]="runnerName(winner.girls.runnerId)" (ngModelChange)="selectPreviousWinner(winner, 'girls', $event)" placeholder="Type a name"></td>
                <td><input [name]="'boys' + winner.year + winner.month" list="male-runner-options" [ngModel]="runnerName(winner.boys.runnerId)" (ngModelChange)="selectPreviousWinner(winner, 'boys', $event)" placeholder="Type a name"></td>
                <td><input [name]="'ladies' + winner.year + winner.month" list="female-runner-options" [ngModel]="runnerName(winner.ladies.runnerId)" (ngModelChange)="selectPreviousWinner(winner, 'ladies', $event)" placeholder="Type a name"></td>
                <td><input [name]="'men' + winner.year + winner.month" list="male-runner-options" [ngModel]="runnerName(winner.men.runnerId)" (ngModelChange)="selectPreviousWinner(winner, 'men', $event)" placeholder="Type a name"></td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="6">No winners found.</td></tr>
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
  saving = false;
  error = '';
  notice = '';
  private runnerNamesById = new Map<number, string>();

  constructor(private readonly api: ApiService, private readonly changeDetector: ChangeDetectorRef) {}

  get filteredWinners(): WinnerMonthView[] {
    const query = this.query.trim().toLocaleLowerCase();
    if (!query) return this.winners;
    return this.winners.filter(item => {
      const text = `${item.year} ${this.monthName(item.month)} ${this.runnerName(item.girls.runnerId)} ${this.runnerName(item.boys.runnerId)} ${this.runnerName(item.ladies.runnerId)} ${this.runnerName(item.men.runnerId)}`;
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

  updateWinner(winner: WinnerMonthView, category: 'girls' | 'boys' | 'ladies' | 'men', runnerId: number | null): void {
    if (!runnerId) return;
    const current = winner[category];
    this.clearMessages();
    this.saving = true;
    const request = current.winner_id
      ? this.api.updateRunnerWinner(current.winner_id, runnerId)
      : this.api.saveRunnerWinners({ year: winner.year, month: winner.month, [category]: runnerId });
    request.subscribe({
      next: () => {
        current.runnerId = runnerId;
        this.notice = 'Winner updated.';
        this.saving = false;
        this.refresh();
      },
      error: error => this.showError(error)
    });
  }

  selectNewWinner(category: 'men' | 'women' | 'boys' | 'girls', name: string): void {
    const runner = this.findCategoryRunner(category, name);
    this.newWinners[category] = runner?.id ?? null;
  }

  selectPreviousWinner(winner: WinnerMonthView, category: 'girls' | 'boys' | 'ladies' | 'men', name: string): void {
    const runner = this.findCategoryRunner(category, name);
    if (runner) {
      this.updateWinner(winner, category, runner.id);
    }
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
