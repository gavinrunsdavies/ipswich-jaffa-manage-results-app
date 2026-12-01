import { Combobox, ComboboxPopup, ComboboxWidget } from '@angular/aria/combobox';
import { Listbox, Option } from '@angular/aria/listbox';
import { OverlayModule } from '@angular/cdk/overlay';
import { afterRenderEffect, Component, computed, forwardRef, Input, OnChanges, signal, viewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface SearchableOption {
  value: string | number;
  label: string;
}

type SearchableValue = string | number | null | undefined;
const MAX_VISIBLE_OPTIONS = 50;

@Component({
  selector: 'app-searchable-select',
  standalone: true,
  imports: [Combobox, ComboboxPopup, ComboboxWidget, Listbox, Option, OverlayModule],
  template: `
    <div class="searchable-select">
      <div #origin>
        <input
          #combobox="ngCombobox"
          ngCombobox
          [(value)]="query"
          [(expanded)]="expanded"
          [placeholder]="hasSelectedOption() ? '' : isEmptyValue() && emptyLabel ? emptyLabel : placeholder"
          [required]="required"
          [disabled]="disabled"
          [attr.aria-label]="ariaLabel || null"
          (valueChange)="onQueryChange($event)"
          (focus)="focused = true"
          (click)="expanded.set(true)"
          (blur)="onBlur()">
      </div>
      <ng-template
        [cdkConnectedOverlay]="{ origin: origin, usePopover: 'inline', matchWidth: true }"
        [cdkConnectedOverlayOpen]="expanded()">
        <ng-template ngComboboxPopup [combobox]="combobox">
          <div class="searchable-select-popup">
            @if (filteredOptions().length === 0) {
              <div class="searchable-select-empty" role="status">No matching options.</div>
            }
            <div
              #listbox="ngListbox"
              ngListbox
              ngComboboxWidget
              class="searchable-select-listbox"
              focusMode="activedescendant"
              [tabindex]="-1"
              [activeDescendant]="listbox.activeDescendant()"
              [(value)]="selectedOption"
              (mousedown)="$event.preventDefault()"
              (keydown.enter)="commitSelection()">
              @for (option of filteredOptions(); track option.key) {
                <div
                  class="searchable-select-option"
                  ngOption
                  [value]="option.key"
                  [label]="option.label"
                  (click)="onOptionClick($event, option)">{{ option.label }}</div>
              }
            </div>
          </div>
        </ng-template>
      </ng-template>
    </div>
  `,
  styles: [`
    :host, .searchable-select { display: block; min-width: 0; width: 100%; }
    .searchable-select-popup {
      max-height: 16rem;
      margin-top: .25rem;
      overflow-y: auto;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: .25rem;
      background: var(--surface-raised);
      box-shadow: 0 8px 24px #0009;
    }
    .searchable-select-listbox { max-height: 15rem; overflow-y: auto; outline: none; }
    .searchable-select-option { border-radius: 5px; padding: .55rem .7rem; cursor: pointer; }
    .searchable-select-option[data-active='true'],
    .searchable-select-option[aria-selected='true'] { color: var(--text); background: #e8811233; }
    .searchable-select-empty { padding: .6rem; color: var(--muted); }
  `],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => SearchableSelectComponent),
    multi: true
  }]
})
export class SearchableSelectComponent implements ControlValueAccessor, OnChanges {
  @Input() options: readonly SearchableOption[] = [];
  @Input() placeholder = 'Type to search';
  @Input() ariaLabel = '';
  @Input() required = false;
  @Input() allowEmpty = false;
  @Input() emptyValue: SearchableValue = null;
  @Input() emptyLabel = '';

  readonly query = signal('');
  readonly expanded = signal(false);
  readonly selectedOption = signal<string[]>([]);
  readonly filteredOptions = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    return this.options
      .filter(option => !query || option.label.toLocaleLowerCase().includes(query))
      .slice(0, MAX_VISIBLE_OPTIONS)
      .map(option => ({ ...option, key: String(option.value) }));
  });
  readonly combobox = viewChild(Combobox);
  readonly listbox = viewChild(Listbox);

  disabled = false;
  focused = false;
  private value: SearchableValue = null;
  private propagateChange: (value: SearchableValue) => void = () => {};
  private propagateTouched: () => void = () => {};

  constructor() {
    afterRenderEffect(() => {
      if (this.expanded()) this.listbox()?.scrollActiveItemIntoView();
    });
  }

  ngOnChanges(): void {
    if (!this.focused) this.syncInputValue();
  }

  writeValue(value: unknown): void {
    this.value = typeof value === 'string' || typeof value === 'number' || value == null
      ? value
      : null;
    this.syncInputValue();
  }

  registerOnChange(fn: (value: SearchableValue) => void): void {
    this.propagateChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.propagateTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.disabled = disabled;
  }

  isEmptyValue(): boolean {
    return this.allowEmpty && this.valuesMatch(this.emptyValue, this.value);
  }

  hasSelectedOption(): boolean {
    return this.selectedOption().length > 0;
  }

  onQueryChange(text: string): void {
    this.focused = true;
    if (text === '' && this.allowEmpty) {
      this.value = this.emptyValue;
      this.selectedOption.set([]);
      this.propagateChange(this.emptyValue);
    } else {
      const option = this.options.find(item => this.normalize(item.label) === this.normalize(text));
      this.selectedOption.set(option ? [String(option.value)] : []);
      if (option) {
        this.value = option.value;
        this.propagateChange(option.value);
      }
    }
    this.expanded.set(true);
  }

  onBlur(): void {
    this.focused = false;
    this.expanded.set(false);
    this.syncInputValue();
    this.propagateTouched();
  }

  commitSelection(): void {
    const selected = this.selectedOption()[0];
    const option = this.options.find(item => String(item.value) === selected);
    if (!option) return;

    this.commitOption(option);
  }

  onOptionClick(event: MouseEvent, option: SearchableOption): void {
    event.preventDefault();
    event.stopPropagation();
    this.commitOption(option);
  }

  private commitOption(option: SearchableOption): void {
    this.value = option.value;
    this.query.set(option.label);
    this.selectedOption.set([String(option.value)]);
    this.propagateChange(option.value);
    this.expanded.set(false);
    this.combobox()?.element.focus();
  }

  private syncInputValue(): void {
    const option = this.options.find(item => this.valuesMatch(item.value, this.value));
    if (option) {
      this.query.set(option.label);
      this.selectedOption.set([String(option.value)]);
    } else {
      this.query.set('');
      this.selectedOption.set([]);
    }
  }

  private valuesMatch(left: SearchableValue, right: SearchableValue): boolean {
    return left === right || (left != null && right != null && String(left) === String(right));
  }

  private normalize(value: string): string {
    return value.trim().toLocaleLowerCase();
  }
}
