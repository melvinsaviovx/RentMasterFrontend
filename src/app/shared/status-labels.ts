import {
  IdentityDocumentType,
  PropertyStatus,
  RentalApplicationStatus,
  TenancyStatus,
  VerificationStatus
} from '../models/api.models';

export const propertyStatusLabel: Record<PropertyStatus, string> = {
  [PropertyStatus.Draft]: 'Draft',
  [PropertyStatus.Published]: 'Published',
  [PropertyStatus.Occupied]: 'Occupied',
  [PropertyStatus.Inactive]: 'Inactive',
  [PropertyStatus.Reserved]: 'Reserved'
};

export const applicationStatusLabel: Record<RentalApplicationStatus, string> = {
  [RentalApplicationStatus.Submitted]: 'Submitted',
  [RentalApplicationStatus.Shortlisted]: 'Shortlisted',
  [RentalApplicationStatus.Accepted]: 'Accepted',
  [RentalApplicationStatus.Rejected]: 'Rejected',
  [RentalApplicationStatus.Withdrawn]: 'Withdrawn',
  [RentalApplicationStatus.Closed]: 'Closed'
};

export const tenancyStatusLabel: Record<TenancyStatus, string> = {
  [TenancyStatus.PendingTenantConfirmation]: 'Pending tenant confirmation',
  [TenancyStatus.Active]: 'Active',
  [TenancyStatus.EndRequested]: 'End requested',
  [TenancyStatus.Ended]: 'Ended',
  [TenancyStatus.Cancelled]: 'Cancelled',
  [TenancyStatus.EndScheduled]: 'Move-out scheduled',
  [TenancyStatus.Scheduled]: 'Move-in scheduled'
};

export const verificationStatusLabel: Record<VerificationStatus, string> = {
  [VerificationStatus.Pending]: 'Pending review',
  [VerificationStatus.Verified]: 'Verified',
  [VerificationStatus.Rejected]: 'Rejected'
};

export const documentTypeLabel: Record<IdentityDocumentType, string> = {
  [IdentityDocumentType.Aadhaar]: 'Aadhaar',
  [IdentityDocumentType.Passport]: 'Passport'
};

export function statusClass(value: string): string {
  const normalized = value.toLowerCase();
  if (normalized.includes('verified') || normalized.includes('published') || normalized === 'active' || normalized.includes('accepted') || normalized === 'ended') {
    return 'badge success';
  }
  if (normalized.includes('rejected') || normalized.includes('cancelled') || normalized.includes('withdrawn')) {
    return 'badge danger';
  }
  if (normalized.includes('pending') || normalized.includes('submitted') || normalized.includes('shortlisted') || normalized.includes('requested') || normalized.includes('scheduled') || normalized.includes('reserved')) {
    return 'badge warning';
  }
  return 'badge neutral';
}
