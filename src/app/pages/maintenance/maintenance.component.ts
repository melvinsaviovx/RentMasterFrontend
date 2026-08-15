import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { MaintenanceService } from '../../core/services/maintenance.service';
import { TenancyService } from '../../core/services/tenancy.service';
import {
  MaintenancePriority,
  MaintenanceRequestDto,
  MaintenanceRequestStatus,
  MaintenanceStaffDto,
  TenancyDto,
  TenancyStatus
} from '../../models/api.models';

@Component({
  selector: 'app-maintenance',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  template: `
    <header class="page-header hero-header maintenance-hero">
      <div>
        <span class="eyebrow">{{ pageEyebrow() }}</span>
        <h1>{{ pageTitle() }}</h1>
        <p>{{ pageDescription() }}</p>
      </div>
      <div class="maintenance-summary">
        <div><strong>{{ openCount() }}</strong><span>Open</span></div>
        <div><strong>{{ inProgressCount() }}</strong><span>In progress</span></div>
        <div><strong>{{ completedCount() }}</strong><span>Completed</span></div>
      </div>
    </header>

    @if (error()) { <div class="alert error" role="alert">{{ error() }}</div> }
    @if (success()) { <div class="alert success" role="status">{{ success() }}</div> }

    @if (auth.hasAnyRole(['Owner', 'Tenant'])) {
      <section class="panel maintenance-create-panel">
        <div class="panel-heading">
          <div><span class="eyebrow">New issue</span><h2>Raise a maintenance request</h2></div>
          <p>Keep the issue linked to the correct tenancy so the owner and maintenance team see the same status.</p>
        </div>

        @if (activeTenancies().length === 0) {
          <div class="empty-inline">You need an active or upcoming tenancy before a maintenance request can be raised.</div>
        } @else {
          <form class="maintenance-form" [formGroup]="requestForm" (ngSubmit)="createRequest()">
            <label class="field">
              <span>Tenancy</span>
              <select formControlName="tenancyId">
                <option value="">Choose tenancy</option>
                @for (tenancy of activeTenancies(); track tenancy.id) {
                  <option [value]="tenancy.id">{{ tenancy.propertyTitle }}</option>
                }
              </select>
            </label>
            <label class="field">
              <span>Priority</span>
              <select formControlName="priority">
                <option [ngValue]="MaintenancePriority.Low">Low</option>
                <option [ngValue]="MaintenancePriority.Normal">Normal</option>
                <option [ngValue]="MaintenancePriority.High">High</option>
                <option [ngValue]="MaintenancePriority.Urgent">Urgent</option>
              </select>
            </label>
            <label class="field maintenance-title-field">
              <span>Issue title</span>
              <input formControlName="title" maxlength="160" placeholder="Example: Water leak below kitchen sink">
            </label>
            <label class="field maintenance-description-field">
              <span>Description</span>
              <textarea formControlName="description" rows="4" maxlength="3000" placeholder="Describe what happened, when it started and anything the maintenance person should know."></textarea>
            </label>
            <button class="button primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Creating…' : 'Create request' }}
            </button>
          </form>
        }
      </section>
    }

    @if (auth.hasAnyRole(['Admin'])) {
      <section class="maintenance-admin-grid">
        <article class="panel">
          <div class="panel-heading"><div><span class="eyebrow">Access</span><h2>Create maintenance login</h2></div></div>
          <form class="stack-form" [formGroup]="staffForm" (ngSubmit)="createStaff()">
            <label class="field"><span>Full name</span><input formControlName="fullName" maxlength="150"></label>
            <label class="field"><span>Email</span><input type="email" formControlName="email"></label>
            <label class="field"><span>Phone</span><input formControlName="phoneNumber" placeholder="+91 98765 43210"></label>
            <label class="field"><span>Temporary password</span><input type="password" formControlName="temporaryPassword" autocomplete="new-password"></label>
            <small class="form-note">The account receives only the Maintenance role. It cannot access owner, tenant or admin screens.</small>
            <button class="button primary" type="submit" [disabled]="staffSaving()">{{ staffSaving() ? 'Creating…' : 'Create maintenance account' }}</button>
          </form>
        </article>
        <article class="panel">
          <div class="panel-heading"><div><span class="eyebrow">Team</span><h2>Maintenance staff</h2></div><span class="count-pill">{{ staff().length }}</span></div>
          <div class="staff-list">
            @for (person of staff(); track person.userId) {
              <div class="staff-row">
                <span class="avatar">{{ initials(person.fullName) }}</span>
                <div><strong>{{ person.fullName }}</strong><small>{{ person.email }} · {{ person.phoneNumber }}</small></div>
                <span class="badge" [class.success]="person.isActive">{{ person.isActive ? 'Active' : 'Inactive' }}</span>
              </div>
            } @empty {
              <div class="empty-inline">No maintenance accounts yet.</div>
            }
          </div>
        </article>
      </section>
    }

    <section class="panel maintenance-list-panel">
      <div class="panel-heading">
        <div><span class="eyebrow">Work queue</span><h2>{{ queueTitle() }}</h2></div>
        <button class="button ghost small" type="button" (click)="load()" [disabled]="loading()">Refresh</button>
      </div>

      @if (loading()) {
        <div class="loading-state"><span class="spinner"></span><p>Loading maintenance requests…</p></div>
      } @else if (requests().length === 0) {
        <div class="empty-state"><span>✓</span><h3>No maintenance requests</h3><p>{{ emptyMessage() }}</p></div>
      } @else {
        <div class="maintenance-board">
          @for (item of requests(); track item.id) {
            <article class="maintenance-card" [class.urgent]="item.priority === MaintenancePriority.Urgent">
              <header>
                <div>
                  <div class="maintenance-card-meta">
                    <span class="priority-chip" [class]="'priority-chip priority-' + item.priority">{{ priorityLabel(item.priority) }}</span>
                    <span class="status-chip" [class]="'status-chip maintenance-status-' + item.status">{{ statusLabel(item.status) }}</span>
                  </div>
                  <h3>{{ item.title }}</h3>
                  <p>{{ item.propertyTitle }}</p>
                </div>
                <time [attr.datetime]="item.createdAtUtc">{{ item.createdAtUtc | date:'d MMM, h:mm a' }}</time>
              </header>

              <p class="maintenance-description">{{ item.description }}</p>

              <div class="maintenance-details">
                <div><span>Raised by</span><strong>{{ item.createdByDisplayName }}</strong></div>
                <div><span>Assigned to</span><strong>{{ item.assignedToDisplayName || 'Not assigned' }}</strong></div>
                <div><span>Started</span><strong>{{ item.startedAtUtc ? (item.startedAtUtc | date:'d MMM, h:mm a') : '—' }}</strong></div>
                <div><span>Completed</span><strong>{{ item.completedAtUtc ? (item.completedAtUtc | date:'d MMM, h:mm a') : '—' }}</strong></div>
              </div>

              @if (item.maintenanceNote) {
                <div class="maintenance-note"><span>Maintenance note</span><p>{{ item.maintenanceNote }}</p></div>
              }

              @if (auth.hasAnyRole(['Owner', 'Admin']) && item.status < MaintenanceRequestStatus.Completed) {
                <div class="maintenance-actions assignment-actions">
                  <select [value]="assignmentFor(item)" (change)="setAssignment(item.id, $any($event.target).value)">
                    <option value="">Choose maintenance staff</option>
                    @for (person of activeStaff(); track person.userId) {
                      <option [value]="person.userId">{{ person.fullName }}</option>
                    }
                  </select>
                  <button class="button secondary small" type="button" [disabled]="!assignmentFor(item) || actionId() === item.id" (click)="assign(item)">
                    {{ item.assignedToUserId ? 'Reassign' : 'Assign' }}
                  </button>
                </div>
              }

              @if (auth.hasAnyRole(['Maintenance']) && item.status !== MaintenanceRequestStatus.Completed && item.status !== MaintenanceRequestStatus.Closed) {
                <div class="maintenance-actions maintenance-worker-actions">
                  <textarea rows="2" maxlength="2000" placeholder="Work note (recommended when completing)" [value]="noteFor(item)" (input)="setNote(item.id, $any($event.target).value)"></textarea>
                  @if (item.status === MaintenanceRequestStatus.Assigned) {
                    <button class="button secondary small" type="button" [disabled]="actionId() === item.id" (click)="updateStatus(item, MaintenanceRequestStatus.InProgress)">Start work</button>
                  }
                  @if (item.status === MaintenanceRequestStatus.InProgress || item.status === MaintenanceRequestStatus.Assigned) {
                    <button class="button primary small" type="button" [disabled]="actionId() === item.id" (click)="updateStatus(item, MaintenanceRequestStatus.Completed)">Mark completed</button>
                  }
                </div>
              }

              @if (auth.hasAnyRole(['Owner']) && item.status === MaintenanceRequestStatus.Completed) {
                <div class="maintenance-actions close-actions">
                  <span>Confirm the work is complete to close this request.</span>
                  <button class="button primary small" type="button" [disabled]="actionId() === item.id" (click)="updateStatus(item, MaintenanceRequestStatus.Closed)">Close request</button>
                </div>
              }
            </article>
          }
        </div>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MaintenanceComponent {
  readonly auth = inject(AuthService);
  private readonly service = inject(MaintenanceService);
  private readonly tenancyService = inject(TenancyService);
  private readonly errors = inject(ErrorMessageService);
  private readonly fb = inject(FormBuilder);

  readonly MaintenancePriority = MaintenancePriority;
  readonly MaintenanceRequestStatus = MaintenanceRequestStatus;
  readonly requests = signal<MaintenanceRequestDto[]>([]);
  readonly staff = signal<MaintenanceStaffDto[]>([]);
  readonly tenancies = signal<TenancyDto[]>([]);
  readonly loading = signal(true);
  readonly saving = signal(false);
  readonly staffSaving = signal(false);
  readonly actionId = signal('');
  readonly error = signal('');
  readonly success = signal('');
  readonly assignments = signal<Record<string, string>>({});
  readonly notes = signal<Record<string, string>>({});

  readonly requestForm = this.fb.nonNullable.group({
    tenancyId: ['', Validators.required],
    title: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required, Validators.maxLength(3000)]],
    priority: [MaintenancePriority.Normal, Validators.required]
  });

  readonly staffForm = this.fb.nonNullable.group({
    fullName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', Validators.required],
    temporaryPassword: ['', [Validators.required, Validators.minLength(10)]]
  });

  readonly activeTenancies = computed(() => this.tenancies().filter((item) =>
    item.status !== TenancyStatus.Ended && item.status !== TenancyStatus.Cancelled));

  readonly activeStaff = computed(() => this.staff().filter((item) => item.isActive));
  readonly openCount = computed(() => this.requests().filter((item) =>
    item.status === MaintenanceRequestStatus.New || item.status === MaintenanceRequestStatus.Assigned).length);
  readonly inProgressCount = computed(() => this.requests().filter((item) =>
    item.status === MaintenanceRequestStatus.InProgress).length);
  readonly completedCount = computed(() => this.requests().filter((item) =>
    item.status === MaintenanceRequestStatus.Completed || item.status === MaintenanceRequestStatus.Closed).length);

  constructor() {
    this.load();
  }

  pageEyebrow(): string {
    if (this.auth.hasAnyRole(['Maintenance'])) return 'Maintenance workspace';
    if (this.auth.hasAnyRole(['Admin'])) return 'Maintenance administration';
    return 'Property care';
  }

  pageTitle(): string {
    if (this.auth.hasAnyRole(['Maintenance'])) return 'Your assigned maintenance jobs';
    if (this.auth.hasAnyRole(['Admin'])) return 'Maintenance team & requests';
    return 'Maintenance requests';
  }

  pageDescription(): string {
    if (this.auth.hasAnyRole(['Maintenance'])) return 'Start assigned work, add a clear work note and mark the job complete when finished.';
    if (this.auth.hasAnyRole(['Admin'])) return 'Create restricted maintenance logins and oversee the maintenance queue.';
    return 'Raise tenancy-related issues, track assignment and see exactly when the work is completed.';
  }

  queueTitle(): string {
    return this.auth.hasAnyRole(['Maintenance']) ? 'My assigned jobs' : 'Maintenance activity';
  }

  emptyMessage(): string {
    return this.auth.hasAnyRole(['Maintenance'])
      ? 'New jobs will appear here after an owner or administrator assigns them to you.'
      : 'New requests will appear here when an issue is raised.';
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');

    const staff$ = this.auth.hasAnyRole(['Owner', 'Admin'])
      ? this.service.getStaff().pipe(catchError(() => of([] as MaintenanceStaffDto[])))
      : of([] as MaintenanceStaffDto[]);
    const tenancies$ = this.auth.hasAnyRole(['Owner', 'Tenant'])
      ? this.tenancyService.getMine(1, 100).pipe(catchError(() => of({ items: [], page: 1, pageSize: 100, totalCount: 0 })))
      : of({ items: [], page: 1, pageSize: 100, totalCount: 0 });

    forkJoin({
      queue: this.service.getMine(1, 100),
      staff: staff$,
      tenancies: tenancies$
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ queue, staff, tenancies }) => {
        this.requests.set(queue.items);
        this.staff.set(staff);
        this.tenancies.set(tenancies.items);
        const map: Record<string, string> = {};
        queue.items.forEach((item) => map[item.id] = item.assignedToUserId ?? '');
        this.assignments.set(map);
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  createRequest(): void {
    if (this.requestForm.invalid) {
      this.requestForm.markAllAsTouched();
      return;
    }
    const value = this.requestForm.getRawValue();
    this.saving.set(true);
    this.clearMessages();
    this.service.create(value).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: (item) => {
        this.requests.update((items) => [item, ...items]);
        this.requestForm.reset({ tenancyId: '', title: '', description: '', priority: MaintenancePriority.Normal });
        this.success.set('Maintenance request created.');
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  createStaff(): void {
    if (this.staffForm.invalid) {
      this.staffForm.markAllAsTouched();
      return;
    }
    this.staffSaving.set(true);
    this.clearMessages();
    this.service.createStaff(this.staffForm.getRawValue()).pipe(finalize(() => this.staffSaving.set(false))).subscribe({
      next: (person) => {
        this.staff.update((items) => [...items, person].sort((a, b) => a.fullName.localeCompare(b.fullName)));
        this.staffForm.reset({ fullName: '', email: '', phoneNumber: '', temporaryPassword: '' });
        this.success.set('Maintenance login created.');
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  assign(item: MaintenanceRequestDto): void {
    const maintenanceUserId = this.assignmentFor(item);
    if (!maintenanceUserId) return;
    this.actionId.set(item.id);
    this.clearMessages();
    this.service.assign(item.id, maintenanceUserId).pipe(finalize(() => this.actionId.set(''))).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.success.set('Maintenance request assigned.');
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  updateStatus(item: MaintenanceRequestDto, status: MaintenanceRequestStatus): void {
    this.actionId.set(item.id);
    this.clearMessages();
    this.service.updateStatus(item.id, status, this.noteFor(item).trim() || null).pipe(
      finalize(() => this.actionId.set(''))
    ).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.success.set(status === MaintenanceRequestStatus.Closed ? 'Maintenance request closed.' : 'Maintenance status updated.');
      },
      error: (error: unknown) => this.error.set(this.errors.getMessage(error))
    });
  }

  assignmentFor(item: MaintenanceRequestDto): string {
    return this.assignments()[item.id] ?? item.assignedToUserId ?? '';
  }

  setAssignment(id: string, value: string): void {
    this.assignments.update((current) => ({ ...current, [id]: value }));
  }

  noteFor(item: MaintenanceRequestDto): string {
    return this.notes()[item.id] ?? item.maintenanceNote ?? '';
  }

  setNote(id: string, value: string): void {
    this.notes.update((current) => ({ ...current, [id]: value }));
  }

  statusLabel(value: MaintenanceRequestStatus): string {
    return ({
      [MaintenanceRequestStatus.New]: 'New',
      [MaintenanceRequestStatus.Assigned]: 'Assigned',
      [MaintenanceRequestStatus.InProgress]: 'In progress',
      [MaintenanceRequestStatus.Completed]: 'Completed',
      [MaintenanceRequestStatus.Closed]: 'Closed'
    } as Record<number, string>)[value] ?? 'Unknown';
  }

  priorityLabel(value: MaintenancePriority): string {
    return ({
      [MaintenancePriority.Low]: 'Low',
      [MaintenancePriority.Normal]: 'Normal',
      [MaintenancePriority.High]: 'High',
      [MaintenancePriority.Urgent]: 'Urgent'
    } as Record<number, string>)[value] ?? 'Normal';
  }

  initials(name: string): string {
    return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'MT';
  }

  private replace(updated: MaintenanceRequestDto): void {
    this.requests.update((items) => items.map((item) => item.id === updated.id ? updated : item));
    this.assignments.update((current) => ({ ...current, [updated.id]: updated.assignedToUserId ?? '' }));
  }

  private clearMessages(): void {
    this.error.set('');
    this.success.set('');
  }
}
