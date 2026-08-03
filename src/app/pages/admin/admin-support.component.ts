import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ErrorMessageService } from '../../core/services/error-message.service';
import { SupportService } from '../../core/services/support.service';
import { SupportTicketDto, SupportTicketStatus } from '../../models/api.models';
import { ActionDialogComponent } from '../../shared/action-dialog.component';

@Component({
  selector: 'app-admin-support', standalone: true, imports: [DatePipe, ActionDialogComponent],
  template: `
    <header class="page-header"><div><span class="eyebrow">User assistance</span><h1>Support requests</h1><p>Review user questions, provide a clear reply and record the current progress.</p></div><span class="badge warning large">{{ openCount() }} open</span></header>
    @if (error()) { <div class="alert error">{{ error() }}</div> }
    @if (success()) { <div class="alert success">{{ success() }}</div> }
    @if (loading()) { <div class="loading-state"><span class="spinner"></span><p>Loading support requests…</p></div> }
    @else if (tickets().length === 0) { <section class="empty-state"><span>✓</span><h2>No support requests</h2><p>New user requests will appear here.</p></section> }
    @else { <section class="review-grid admin-review-grid">
      @for (ticket of tickets(); track ticket.id) {
        <article class="panel support-ticket"><header><div><span class="eyebrow">{{ ticket.category }}</span><h3>{{ ticket.subject }}</h3></div><span class="badge" [class.warning]="ticket.status < 3" [class.success]="ticket.status === 3">{{ status(ticket.status) }}</span></header>
          <p><strong>{{ ticket.userFullName }}</strong><br>{{ ticket.userEmail }}</p><p>{{ ticket.description }}</p><small>Sent {{ ticket.createdAtUtc | date:'medium' }}</small>
          @if (ticket.adminReply) { <div class="support-reply"><strong>Latest reply</strong><p>{{ ticket.adminReply }}</p></div> }
          <div class="card-actions"><button class="button secondary" type="button" (click)="open(ticket, SupportTicketStatus.InProgress)">Mark in progress</button><button class="button primary" type="button" (click)="open(ticket, SupportTicketStatus.Resolved)">Resolve</button></div>
        </article>
      }
    </section> }
    <app-action-dialog [open]="!!selected()" eyebrow="Support reply" [title]="targetStatus() === SupportTicketStatus.Resolved ? 'Resolve this request' : 'Reply to this request'" message="Write a clear response that the user can understand." inputLabel="Reply" inputPlaceholder="Explain the answer or next step" [inputRequired]="true" [maxLength]="2000" [confirmLabel]="targetStatus() === SupportTicketStatus.Resolved ? 'Resolve request' : 'Save reply'" [busy]="saving()" (cancelled)="selected.set(null)" (confirmed)="confirm($event)" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminSupportComponent {
  private readonly service = inject(SupportService); private readonly errors = inject(ErrorMessageService);
  readonly SupportTicketStatus = SupportTicketStatus; readonly tickets = signal<SupportTicketDto[]>([]); readonly loading = signal(true); readonly saving = signal(false); readonly error = signal(''); readonly success = signal(''); readonly selected = signal<SupportTicketDto | null>(null); readonly targetStatus = signal(SupportTicketStatus.InProgress); readonly openCount = signal(0);
  constructor(){ this.load(); }
  status(value: SupportTicketStatus): string { return ({1:'Open',2:'In progress',3:'Resolved',4:'Closed'} as Record<number,string>)[value] ?? 'Open'; }
  open(ticket: SupportTicketDto, status: SupportTicketStatus): void { this.selected.set(ticket); this.targetStatus.set(status); }
  confirm(reply:string): void { const ticket=this.selected(); if(!ticket||this.saving()) return; this.saving.set(true); this.error.set(''); this.service.decide(ticket.id,this.targetStatus(),reply.trim()).pipe(finalize(()=>this.saving.set(false))).subscribe({next:()=>{this.selected.set(null);this.success.set('Support request updated.');this.load(false);},error:e=>this.error.set(this.errors.getMessage(e))}); }
  private load(show=true):void{ if(show)this.loading.set(true);this.service.getAll().pipe(finalize(()=>this.loading.set(false))).subscribe({next:r=>{this.tickets.set(r.items);this.openCount.set(r.items.filter(x=>x.status<SupportTicketStatus.Resolved).length);},error:e=>this.error.set(this.errors.getMessage(e))}); }
}
