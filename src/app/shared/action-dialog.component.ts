import { ChangeDetectionStrategy, Component, EventEmitter, HostListener, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type ActionDialogTone = 'primary' | 'danger';

@Component({
  selector: 'app-action-dialog',
  standalone: true,
  imports: [FormsModule],
  template: `
    @if (open) {
      <div class="dialog-backdrop" role="presentation" (mousedown)="onBackdrop($event)">
        <section class="action-dialog" [class.danger]="tone === 'danger'" role="dialog" aria-modal="true" [attr.aria-labelledby]="dialogId + '-title'" [attr.aria-busy]="busy">
          <header class="action-dialog-header">
            <div>
              @if (eyebrow) { <span class="eyebrow">{{ eyebrow }}</span> }
              <h2 [id]="dialogId + '-title'">{{ title }}</h2>
            </div>
            <button class="modal-close" type="button" aria-label="Close dialog" [disabled]="busy" (click)="cancelled.emit()">×</button>
          </header>

          <div class="action-dialog-body">
            @if (message) { <p>{{ message }}</p> }
            @if (errorMessage) { <div class="alert error" role="alert">{{ errorMessage }}</div> }
            @if (inputLabel) {
              <label class="field">
                <span>{{ inputLabel }}</span>
                <textarea
                  rows="4"
                  [maxlength]="maxLength"
                  [(ngModel)]="value"
                  [placeholder]="inputPlaceholder"
                  autofocus></textarea>
                <small class="form-hint">{{ value.length }}/{{ maxLength }} characters</small>
              </label>
              @if (validationError) { <small class="field-error">{{ validationError }}</small> }
            }
          </div>

          <footer class="action-dialog-actions">
            <button class="button ghost" type="button" [disabled]="busy" (click)="cancelled.emit()">{{ cancelLabel }}</button>
            <button
              class="button"
              [class.primary]="tone === 'primary'"
              [class.danger]="tone === 'danger'"
              type="button"
              [disabled]="busy"
              (click)="submit()">
              {{ busy ? busyLabel : confirmLabel }}
            </button>
          </footer>
        </section>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ActionDialogComponent implements OnChanges {
  @Input() open = false;
  @Input() eyebrow = '';
  @Input() title = 'Confirm action';
  @Input() message = '';
  @Input() confirmLabel = 'Confirm';
  @Input() cancelLabel = 'Cancel';
  @Input() tone: ActionDialogTone = 'primary';
  @Input() inputLabel = '';
  @Input() inputPlaceholder = '';
  @Input() inputRequired = false;
  @Input() initialValue = '';
  @Input() maxLength = 500;
  @Input() busy = false;
  @Input() busyLabel = 'Saving…';
  @Input() errorMessage = '';

  @Output() readonly cancelled = new EventEmitter<void>();
  @Output() readonly confirmed = new EventEmitter<string>();

  readonly dialogId = `rent-master-dialog-${Math.random().toString(36).slice(2)}`;
  value = '';
  validationError = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['open']?.currentValue === true) {
      this.value = this.initialValue;
      this.validationError = '';
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open && !this.busy) this.cancelled.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (!this.busy && event.target === event.currentTarget) this.cancelled.emit();
  }

  submit(): void {
    if (this.busy) return;
    const value = this.value.trim();
    if (this.inputRequired && !value) {
      this.validationError = `${this.inputLabel || 'A response'} is required.`;
      return;
    }
    this.validationError = '';
    this.confirmed.emit(value);
  }
}
