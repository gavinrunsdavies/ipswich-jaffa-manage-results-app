import { inject, Injectable } from '@angular/core';
import { Dialog } from '@angular/cdk/dialog';
import { map, Observable } from 'rxjs';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  private readonly dialog = inject(Dialog);

  confirm(data: ConfirmDialogData): Observable<boolean> {
    return this.dialog.open<boolean, ConfirmDialogData, ConfirmDialogComponent>(ConfirmDialogComponent, {
      data,
      role: 'alertdialog',
      ariaLabel: data.title,
      ariaDescribedBy: 'confirm-dialog-message',
      ariaModal: true,
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      panelClass: 'confirm-dialog-panel',
      backdropClass: 'confirm-dialog-backdrop'
    }).closed.pipe(map(result => result === true));
  }
}
