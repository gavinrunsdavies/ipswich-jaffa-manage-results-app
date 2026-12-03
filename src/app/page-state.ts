import { ChangeDetectorRef, inject } from '@angular/core';
import { ApiService } from './services/api.service';
import { ConfirmDialogService } from './shared/confirm-dialog.service';

export abstract class PageState {
  protected readonly api = inject(ApiService);
  protected readonly confirmDialog = inject(ConfirmDialogService);
  private readonly changeDetector = inject(ChangeDetectorRef);

  saving = false;
  error = '';
  notice = '';

  protected showError(error: unknown): void {
    this.error = this.api.errorMessage(error);
    this.saving = false;
    this.refresh();
  }

  protected clearMessages(): void {
    this.error = '';
    this.notice = '';
  }

  protected refresh(): void {
    this.changeDetector.detectChanges();
  }
}
