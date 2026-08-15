export type AppRole = 'Owner' | 'Tenant' | 'Admin' | 'Moderator' | 'Maintenance';

export enum IdentityDocumentType {
  Aadhaar = 1,
  Passport = 2
}

export enum VerificationStatus {
  Pending = 1,
  Verified = 2,
  Rejected = 3
}

export enum PropertyStatus {
  Draft = 1,
  Published = 2,
  Occupied = 3,
  Inactive = 4,
  Reserved = 5
}

export enum RentalApplicationStatus {
  Submitted = 1,
  Shortlisted = 2,
  Accepted = 3,
  Rejected = 4,
  Withdrawn = 5,
  Closed = 6
}

export enum TenancyStatus {
  PendingTenantConfirmation = 1,
  Active = 2,
  EndRequested = 3,
  Ended = 4,
  Cancelled = 5,
  EndScheduled = 6,
  Scheduled = 7
}

export enum ReviewDirection {
  OwnerToTenant = 1,
  TenantToOwner = 2
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: 'Owner' | 'Tenant';
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  accessToken: string;
  accessTokenExpiresAtUtc: string;
  refreshToken: string;
  refreshTokenExpiresAtUtc: string;
  userId: string;
  publicProfileCode: string;
  email: string;
  roles: AppRole[];
}

export interface IdentityDocumentDto {
  id: string;
  documentType: IdentityDocumentType;
  documentNumber: string;
  status: VerificationStatus;
  rejectionReason: string | null;
  submittedAtUtc: string;
  reviewedAtUtc: string | null;
}

export interface VerificationStatusDto {
  isComplete: boolean;
  documents: IdentityDocumentDto[];
  requiredDocuments: IdentityDocumentType[];
  minimumVerifiedDocuments: number;
  autoApprovalEnabled: boolean;
}

export interface PendingIdentityDocumentDto {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  documentType: IdentityDocumentType;
  documentNumber: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  submittedAtUtc: string;
}

export interface VerifiedIdentityDocumentDto {
  id: string;
  documentType: IdentityDocumentType;
  documentNumber: string;
  originalFileName: string;
  contentType: string;
  verifiedAtUtc: string;
}

export interface VerifiedIdentityUserDto {
  userId: string;
  userFullName: string;
  userEmail: string;
  userPhoneNumber: string;
  roles: AppRole[];
  publicProfileCode: string;
  verifiedAtUtc: string;
  documents: VerifiedIdentityDocumentDto[];
}

export interface PropertyPhotoDto {
  id: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
  sortOrder: number;
}

export interface CreatePropertyRequest {
  title: string;
  addressLine1: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  monthlyRent: number;
  securityDeposit: number;
  bedrooms: number;
  bathrooms: number;
  publish: boolean;
}

export interface UpdatePropertyRequest extends Omit<CreatePropertyRequest, 'publish'> {
  status: PropertyStatus;
  rowVersion: string;
}

export interface OwnerPropertyDto {
  id: string;
  title: string;
  addressLine1: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  monthlyRent: number;
  securityDeposit: number;
  bedrooms: number;
  bathrooms: number;
  status: PropertyStatus;
  coverPhotoId: string | null;
  photoCount: number;
  rowVersion: string;
}

export interface PublicPropertyDto {
  id: string;
  ownerProfileCode: string;
  title: string;
  locality: string;
  city: string;
  state: string;
  postalCode: string;
  monthlyRent: number;
  securityDeposit: number;
  bedrooms: number;
  bathrooms: number;
  coverPhotoId: string | null;
}

export interface PublicPropertyDetailsDto extends PublicPropertyDto {
  status: PropertyStatus;
  hasActiveApplication: boolean;
  photos: PropertyPhotoDto[];
}

export interface PropertySearchParams {
  city?: string;
  locality?: string;
  maximumRent?: number | null;
  minimumBedrooms?: number | null;
  page?: number;
  pageSize?: number;
}

export interface CreateRentalApplicationRequest {
  expectedMoveInDate: string;
  expectedMoveOutDate: string | null;
  occupantCount: number;
  message: string;
}

export interface RentalApplicationDto {
  id: string;
  propertyId: string;
  propertyTitle: string;
  tenantProfileCode: string;
  tenantDisplayName: string;
  expectedMoveInDate: string;
  expectedMoveOutDate: string | null;
  occupantCount: number;
  message: string;
  status: RentalApplicationStatus;
  tenancyId: string | null;
  conversationId: string | null;
  createdAtUtc: string;
  rowVersion: string;
}

export interface RequestTenancyEndRequest {
  requestedEndDate: string;
  reason: string;
}

export interface TenancyDto {
  id: string;
  propertyId: string;
  propertyTitle: string;
  ownerUserId: string;
  tenantUserId: string;
  startDate: string;
  expectedEndDate: string | null;
  actualEndDate: string | null;
  agreedMonthlyRent: number;
  agreedSecurityDeposit: number;
  status: TenancyStatus;
  endRequestedByUserId: string | null;
  endRequestedAtUtc: string | null;
  requestedEndDate: string | null;
  endRequestReason: string | null;
  endApprovedByUserId: string | null;
  endApprovedAtUtc: string | null;
  conversationId: string | null;
  hasReviewed: boolean;
  createdAtUtc: string;
}

export interface ChatConversationDto {
  id: string;
  propertyId: string;
  propertyTitle: string;
  counterpartyDisplayName: string;
  counterpartyProfileCode: string;
  counterpartyLastSeenAtUtc: string | null;
  rentalApplicationId: string | null;
  tenancyId: string | null;
  lastMessagePreview: string | null;
  lastMessageAtUtc: string | null;
  unreadCount: number;
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderDisplayName: string;
  content: string;
  isSystemMessage: boolean;
  isMine: boolean;
  deliveredAtUtc: string | null;
  readAtUtc: string | null;
  createdAtUtc: string;
}

export interface ReviewScoreDto {
  category: string;
  score: number;
}

export interface PublicReviewDto {
  id: string;
  direction: ReviewDirection;
  reviewerType: string;
  overallRating: number;
  scores: ReviewScoreDto[];
  comment: string | null;
  publishedAtUtc: string;
  isDisputed: boolean;
}

export interface RatingDistributionDto {
  rating: number;
  count: number;
}

export interface CategoryRatingAverageDto {
  category: string;
  average: number;
}

export interface ReputationProfileDto {
  publicProfileCode: string;
  displayName: string;
  roles: AppRole[];
  isIdentityVerified: boolean;
  averageRating: number | null;
  totalPublishedReviews: number;
  ratingDistribution: RatingDistributionDto[];
  categoryAverages: CategoryRatingAverageDto[];
  reviews: PagedResult<PublicReviewDto>;
}

export interface SubmitReviewRequest {
  tenancyId: string;
  overallRating: number;
  categoryScores: Record<string, number>;
  comment: string | null;
}

export interface PendingReviewDto {
  id: string;
  tenancyId: string;
  reviewerUserId: string;
  subjectUserId: string;
  direction: ReviewDirection;
  overallRating: number;
  scores: ReviewScoreDto[];
  comment: string | null;
  submittedAtUtc: string;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  errors?: Record<string, string[]>;
  traceId?: string;
}

export interface DisputedReviewDto {
  reviewId: string;
  disputeId: string;
  tenancyId: string;
  reviewerUserId: string;
  subjectUserId: string;
  direction: ReviewDirection;
  overallRating: number;
  scores: ReviewScoreDto[];
  comment: string | null;
  disputeReason: string;
  raisedAtUtc: string;
}

export enum SupportTicketStatus {
  Open = 1,
  InProgress = 2,
  Resolved = 3,
  Closed = 4
}

export interface CreateSupportTicketRequest {
  category: string;
  subject: string;
  description: string;
}

export interface SupportTicketDto {
  id: string;
  userId: string;
  userFullName: string;
  userEmail: string;
  category: string;
  subject: string;
  description: string;
  status: SupportTicketStatus;
  adminReply: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  resolvedAtUtc: string | null;
}


export enum MaintenancePriority {
  Low = 1,
  Normal = 2,
  High = 3,
  Urgent = 4
}

export enum MaintenanceRequestStatus {
  New = 1,
  Assigned = 2,
  InProgress = 3,
  Completed = 4,
  Closed = 5
}

export interface CreateMaintenanceRequest {
  tenancyId: string;
  title: string;
  description: string;
  priority: MaintenancePriority;
}

export interface MaintenanceStaffDto {
  userId: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  isActive: boolean;
}

export interface CreateMaintenanceStaffRequest {
  fullName: string;
  email: string;
  phoneNumber: string;
  temporaryPassword: string;
}

export interface MaintenanceRequestDto {
  id: string;
  tenancyId: string;
  propertyId: string;
  propertyTitle: string;
  createdByUserId: string;
  createdByDisplayName: string;
  assignedToUserId: string | null;
  assignedToDisplayName: string | null;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceRequestStatus;
  maintenanceNote: string | null;
  createdAtUtc: string;
  assignedAtUtc: string | null;
  startedAtUtc: string | null;
  completedAtUtc: string | null;
  closedAtUtc: string | null;
}
