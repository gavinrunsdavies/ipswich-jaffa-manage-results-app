import { Component, inject } from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';

export interface ConfirmDialogData {
  title: string;
  message: string;
  confirmText?: string;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    <div class="confirm-dialog">
      <h2>{{ data.title }}</h2>
      <p id="confirm-dialog-message">{{ data.message }}</p>
      <div class="confirm-dialog-actions">
        <button class="secondary" type="button" (click)="close(false)">Cancel</button>
        <button class="danger" type="button" (click)="close(true)">{{ data.confirmText || 'Confirm' }}</button>
      </div>
    </div>
  `,
  styles: [`
    .confirm-dialog { padding: 1.25rem; }
    h2 { margin-bottom: .6rem; }
    p { color: var(--muted); }
    .confirm-dialog-actions { display: flex; justify-content: flex-end; gap: .6rem; margin-top: 1.25rem; }
  `]
})
export class ConfirmDialogComponent {
  readonly data = inject<ConfirmDialogData>(DIALOG_DATA);
  private readonly dialogRef = inject<DialogRef<boolean>>(DialogRef);

  close(confirmed: boolean): void {
    this.dialogRef.close(confirmed);
  }
}
