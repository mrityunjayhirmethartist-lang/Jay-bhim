export interface WorkerEnv {
  NODE_ENV?: string;
  APP_URL?: string;
  FRONTEND_URL?: string;
  ADMIN_LOGIN_URL?: string;
  ALLOWED_ORIGINS?: string;
  API_BASE_URL?: string;
  BACKEND_URL?: string;
  DATABASE_URL?: string;
  EXTERNAL_DATABASE_URL?: string;
  SUPER_ADMIN_EMAIL?: string;
  SUPER_ADMIN_INVITE_KEY?: string;
  SUPER_ADMIN_PASSWORD?: string;
  SUPER_ADMIN_PASSWORD_HASH?: string;
  SUPER_ADMIN_NAME?: string;
  GOOGLE_SCRIPT_URL?: string;
  GOOGLE_SCRIPT_SECRET?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  PAYPAL_WEBHOOK_ID?: string;
  PAYPAL_ENV?: string;
  YOUTUBE_CLIENT_ID?: string;
  YOUTUBE_CLIENT_SECRET?: string;
  YOUTUBE_REDIRECT_URI?: string;
  YOUTUBE_API_KEY?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GMAIL_REDIRECT_URI?: string;
  DRIVE_CLIENT_ID?: string;
  DRIVE_CLIENT_SECRET?: string;
  DRIVE_REDIRECT_URI?: string;
  DRIVE_TOKEN_ENCRYPTION_KEY?: string;
  DRIVE_ROOT_FOLDER_NAME?: string;
  BREVO_API_KEY?: string;
  GEMINI_API_KEY?: string;
  ACOUSTID_API_KEY?: string;
  UNSUBSCRIBE_SECRET?: string;
  S3_BUCKET?: string;
  S3_ENDPOINT?: string;
  S3_REGION?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_PUBLIC_URL?: string;
  PASSWORD_VERIFIER_URL?: string;
  PASSWORD_VERIFIER_TOKEN?: string;
  MEDIA_BUCKET?: WorkerR2Bucket;
}

export interface WorkerR2Bucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(
    key: string,
    value: Uint8Array | ArrayBuffer | string,
    options?: { httpMetadata?: { contentType?: string } }
  ): Promise<unknown>;
  delete?(key: string): Promise<void>;
}

export type OtpPurpose = 'signup' | 'login' | 'reset';

export interface OtpRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  purpose: OtpPurpose;
}

export interface ArtistProfilePayload {
  stageName?: string;
  displayName?: string;
  legalName?: string;
  artistType?: 'Individual Artist' | 'Label' | '';
  bio?: string;
  biography?: string;
  primaryGenre?: string;
  musicGenre?: string;
  secondaryGenre?: string;
  country?: string;
  stateRegion?: string;
  city?: string;
  contactEmail?: string;
  phoneNumber?: string;
  language?: string;
  profileImageUrl?: string;
  profileImageFileId?: string;
  instagramUrl?: string;
  youtubeUrl?: string;
  spotifyUrl?: string;
  appleMusicUrl?: string;
  otherDspUrls?: string;
  websiteUrl?: string;
  upiId?: string;
  bankAccountHolder?: string;
  bankAccountNumberMasked?: string;
  bankIfsc?: string;
  reviewNotes?: string;
  lastRejectionReason?: string;
  isResubmission?: boolean;
  resubmissionCount?: number;
  resubmittedAt?: string;
  updatedAt?: string;
}

export type ArtistProfileStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'PROFILE_APPROVED'
  | 'AGREEMENT_UNDER_REVIEW'
  | 'AGREEMENT_REJECTED'
  | 'APPROVED'
  | 'CHANGES_REQUIRED'
  | 'REJECTED';

export type ArtistAccessState =
  | 'PROFILE_INCOMPLETE'
  | 'PENDING_APPROVAL'
  | 'REJECTED'
  | 'AGREEMENT_PENDING'
  | 'AGREEMENT_UNDER_REVIEW'
  | 'AGREEMENT_REJECTED'
  | 'APPROVED';

export type AgreementAccountType = 'artist' | 'label';

export interface AgreementTemplateRecord {
  id: string;
  agreementType: AgreementAccountType;
  title: string;
  description: string;
  version: number;
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  isActive: boolean;
  uploadedById: string;
  uploadedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export type SignedAgreementStatus = 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';

export interface SignedAgreementRecord {
  id: string;
  userId: string;
  userEmail: string;
  artistName: string;
  accountType: AgreementAccountType;
  templateId?: string | null;
  templateVersion?: number | null;
  templateTitle: string;
  fileId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  status: SignedAgreementStatus;
  submissionNumber?: number;
  rejectionReason?: string | null;
  reviewNotes?: string | null;
  reviewedBy?: string | null;
  submittedAt: string;
  reviewedAt?: string | null;
  updatedAt: string;
}

export interface ArtistAccessSummary {
  state: ArtistAccessState;
  rawStatus: ArtistProfileStatus;
  displayStatus:
    | 'Incomplete'
    | 'Submitted'
    | 'Under Review'
    | 'Profile Under Review'
    | 'Profile Approved – Agreement Pending'
    | 'Agreement Under Review'
    | 'Agreement Rejected'
    | 'Fully Approved'
    | 'Approved'
    | 'Changes Requested'
    | 'Profile Rejected'
    | 'Rejected';
  isApproved: boolean;
  isProfileStageApproved: boolean;
  isProfileComplete: boolean;
  canEditProfile: boolean;
  canSubmitProfile: boolean;
  canUploadAgreement: boolean;
  canUploadMusic: boolean;
  canPurchasePlan: boolean;
  canAccessDashboard: boolean;
  accountType: AgreementAccountType;
  completionPercent: number;
  missingFields: string[];
  rejectionReason?: string;
  agreementRejectionReason?: string;
  reviewNotes?: string;
  submittedAt?: string;
  reviewedAt?: string;
  isResubmission: boolean;
  resubmissionCount: number;
  resubmittedAt?: string;
  redirectTo: string;
}

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  country: string;
  passwordHash: string;
  role: 'artist' | 'ARTIST' | 'label_manager' | 'LABEL' | 'admin' | 'SUPER_ADMIN';
  isActive: boolean;
  isTestUser?: boolean;
  accountStatus?: 'active' | 'suspended' | 'terminated';
  statusReason?: string;
  kyc?: any;
  artistProfile?: ArtistProfilePayload;
  artistProfileStatus?: ArtistProfileStatus;
  promoOptOut?: boolean;
  promoOptOutAt?: string;
  promoOptOutToken?: string;
  selectedPlanId?: string;
  createdAt: string;
}

export interface Session {
  token: string;
  userId: string;
  expiresAt: number;
  createdAt?: number;
  lastSeenAt?: number;
  userRole?: StoredUser['role'];
  ipHash?: string;
  userAgentHash?: string;
}

export interface ReleaseArtistSocialLinks {
  instagram?: string;
  youtube?: string;
  twitter?: string;
  website?: string;
}

export interface ReleaseArtistEntry {
  id?: string;
  role: string;
  name: string;
  spotifyProfile?: string;
  appleMusicProfile?: string;
  biography?: string;
  imageUrl?: string;
  socialLinks?: ReleaseArtistSocialLinks;
}

export interface ReleaseTrack {
  trackNumber: number;
  title: string;
  version?: string;
  isrc?: string;
  primaryArtist: string;
  featuredArtists?: string;
  composer: string;
  lyricist: string;
  producer?: string;
  musicDirector?: string;
  language?: string;
  duration?: string;
  audioFileName?: string;
  audioFileUrl?: string;
  audioFileSize?: number;
  audioQuality?: {
    format: string;
    sampleRate?: number;
    bitDepth?: number;
    channels?: number;
    duration?: number;
    bitrate?: number;
    cbrVbr?: string;
    isCompliant?: boolean;
    issues?: string[];
  };
  explicit: boolean;
}

export interface StoredRelease {
  id: string;
  userId: string;
  title: string;
  version?: string;
  aiContentDeclaration?: 'No AI' | 'Partially AI' | 'Entirely AI';
  artist: string;
  featuredArtists?: string;
  isVariousArtists?: boolean;
  label: string;
  upc: string;
  catalogNumber?: string;
  type: 'Single' | 'EP' | 'Album';
  status:
    | 'Draft'
    | 'Submitted'
    | 'Under Review'
    | 'Action Required'
    | 'Changes Requested'
    | 'Approved'
    | 'Distributed'
    | 'Delivered'
    | 'Live'
    | 'Rejected'
    | 'Takedown Requested';
  language: string;
  primaryGenre: string;
  secondaryGenre?: string;
  releaseDate: string;
  originalReleaseDate?: string;
  digitalReleaseDate?: string;
  preOrderDate?: string;
  timeZone?: string;
  distributionPlatforms?: string[];
  productionYear?: number;
  pLine?: string;
  cLine?: string;
  artistDetails?: {
    primaryArtists: ReleaseArtistEntry[];
    featuredArtists: ReleaseArtistEntry[];
  };
  tracks: ReleaseTrack[];
  artworkUrl?: string;
  lyrics?: string;
  lyricsFileUrl?: string;
  rightsDeclarations?: {
    usesSamples?: boolean;
    sampleLicenseConfirmed?: boolean;
    sampleDetails?: string;
    isRemix?: boolean;
    remixPermissionConfirmed?: boolean;
    isCoverSong?: boolean;
    coverLicenseConfirmed?: boolean;
    hasCollaborators?: boolean;
    collaborationConfirmed?: boolean;
  };
  copyrightOwner: string;
  copyrightYear: number;
  recordingOwner: string;
  territories: string;
  rightsConfirmed: boolean;
  submittedAt: string;
  updatedAt?: string;
  distributedAt?: string;
  lastReviewedAt?: string;
  reviewedByEmail?: string;
  adminReviewNotes?: string;
  adminRejectReason?: string;
  adminChangesRequired?: string;
  clientSubmissionToken?: string;
  subscriptionOrderId?: string;
  subscriptionPlanId?: string;
}

export interface StoredNotification {
  id: string;
  recipient_user_id: string;
  release_id: string;
  notification_type: 'approved' | 'changes_requested' | 'rejected';
  title: string;
  message: string;
  admin_reason?: string;
  release_title: string;
  artist_name: string;
  artwork_url?: string;
  created_at: string;
  expires_at: number;
  read_at?: string;
  dismissed_at?: string;
}

export interface AuditLog {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  timestamp: string;
}

export type PaymentGateway = 'RAZORPAY' | 'PAYPAL';
export type PricingRegion = 'INDIA' | 'INTERNATIONAL';
export type PaymentCurrency = 'INR' | 'USD';

export interface ArtistPricingContext {
  country: string;
  region: PricingRegion;
  currency: PaymentCurrency;
  gateway: PaymentGateway;
  isIndia: boolean;
  isApproved: boolean;
}

export interface PricingAuditLogEntry {
  id: string;
  adminId: string;
  adminEmail: string;
  region: PricingRegion;
  planId: string;
  currency: PaymentCurrency;
  previousPrice?: number;
  newPrice?: number;
  previousEnabled?: boolean;
  newEnabled?: boolean;
  reason?: string;
  createdAt: string;
}

export interface RazorpayOrderRecord {
  orderId: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: string;
  planName: string;
  planType: 'one-time' | 'monthly' | 'annual';
  amount: number;
  amountPaise: number;
  currency: string;
  status: 'created' | 'approved' | 'pending' | 'paid' | 'failed' | 'cancelled' | 'refunded' | 'disputed';
  recurringConsent: boolean;
  autoRenew: boolean;
  paymentId?: string;
  signature?: string;
  failureReason?: string;
  createdAt: string;
  paidAt?: string;
  isTestMode: boolean;
  refundedAt?: string;
  refundReason?: string;
  refundedAmount?: number;
  gateway?: PaymentGateway;
  artistCountry?: string;
  expectedAmount?: number;
  verifiedAmount?: number;
  verifiedCurrency?: string;
  verifiedAt?: string;
  gatewayOrderId?: string;
  disputeStatus?: string;
  disputeReason?: string;
  disputedAt?: string;
}

export interface UserSubscriptionInfo {
  status: 'active' | 'cancelled' | 'expired' | 'pending' | 'revoked';
  planId: string;
  planName: string;
  billingFrequency: 'one-time' | 'monthly' | 'annual';
  startedAt: string;
  renewsAt?: string;
  expiresAt?: string;
  orderId: string;
  paymentId?: string;
  amount: number;
  currency?: PaymentCurrency;
  gateway?: PaymentGateway | 'PROMO' | 'ADMIN_GRANT';
  renewalStatus?: 'active' | 'manual_renewal' | 'cancelled' | 'expired' | 'failed_renewal' | 'not_applicable';
  manualRenewalRequired?: boolean;
  autoRenew: boolean;
  cancelledAt?: string;
  revokedAt?: string;
  revocationReason?: string;
  paymentStatus?: string;
  daysRemaining?: number;
  isPromotional?: boolean;
  promoSlotNumber?: number;
  lastRenewalNoticeKey?: string;
  oneTimeUsed?: boolean;
  oneTimeUsedAt?: string;
  consumedReleaseId?: string;
}

export interface PlanDefinition {
  id: string;
  name: string;
  type: 'one-time' | 'monthly' | 'annual';
  priceINR: number;
  priceUSD?: number;
  amountPaise: number;
  region?: PricingRegion;
  currency?: PaymentCurrency;
  gateway?: PaymentGateway;
  billingText: string;
  allowance: string;
  description: string;
  isSubscription: boolean;
  validityDays: number;
  enabled: boolean;
  popular?: boolean;
  badge?: string;
  annualCalculation?: string;
  taxNote?: string;
  renewalNote?: string;
  features: string[];
}

export interface MonthlyRoyalty {
  month: string;
  monthLabel: string;
  grossRoyalty: number;
  netRoyalty: number;
  streams: number;
  spotify: number;
  appleMusic: number;
  youtubeMusic: number;
  jioSaavn: number;
  amazonMusic: number;
  otherDSPs: number;
  status: 'Cleared' | 'In Clearance' | 'Processing';
  statementId: string;
  payoutDate?: string;
}

export interface DspRoyaltyShare {
  name: string;
  royalties: number;
  streams: number;
  percentage: number;
  color: string;
}

export interface TrackRoyalty {
  id: string;
  title: string;
  artist: string;
  streams: number;
  royalties: number;
  topPlatform: string;
}

export interface UserDashboardData {
  labels: Array<{ id: string; name: string; code: string; status: 'Approved' | 'Pending' | 'Rejected'; catalogCount: number; date: string }>;
  releases: StoredRelease[];
  artists: Array<{ id: string; name: string; primaryGenre: string; spotifyId?: string; appleMusicId?: string; releasesCount: number }>;
  tickets: Array<{
    id: string;
    subject: string;
    category: string;
    priority: 'Low' | 'Medium' | 'High';
    status: 'Open' | 'Pending' | 'Resolved';
    updatedAt: string;
    messages: Array<{ sender: string; text: string; time: string }>;
  }>;
  smartLinks: Array<{
    id: string;
    title: string;
    artist: string;
    slug: string;
    clicks: number;
    coverUrl?: string;
    previewAudioUrl?: string;
    releaseDate?: string;
    description?: string;
    genre?: string;
    createdAt?: string;
    stores: Record<string, string>;
  }>;
  requests: Array<{
    id: string;
    type: 'Metadata Correction' | 'Takedown' | 'Artist Name Update' | 'Other';
    details: string;
    status: 'Under Review' | 'Completed' | 'Pending';
    date: string;
  }>;
  transactions: Array<{
    id: string;
    type: 'Credit' | 'Debit' | 'Payout' | 'Refund';
    amount: number;
    description: string;
    status: 'Completed' | 'Processing' | 'Rejected';
    reference: string;
    date: string;
  }>;
  balance: number;
  lastPayout: number;
  planId: string;
  subscription?: UserSubscriptionInfo;
  teamMembers: Array<{ id: string; name: string; email: string; role: string; status: string }>;
  monthlyRoyalties: MonthlyRoyalty[];
  dspBreakdown: DspRoyaltyShare[];
  topTracks: TrackRoyalty[];
}

export interface PlatformSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  websiteAnnouncement: string;
  homepageBannerTitle: string;
  homepageBannerSubtitle: string;
  seoTitle: string;
  seoDescription: string;
  adsEnabled: boolean;
  analyticsId: string;
  services: {
    distribution: boolean;
    youtubeContentId: boolean;
    smartLinks: boolean;
    documents: boolean;
  };
  paymentSettings: {
    currency: string;
    minPayoutThresholdINR: number;
    razorpayEnabled: boolean;
    gstPercentage: number;
  };
  platformPolicies: {
    financialRetentionYears: number;
    kycMandatoryForDistribution: boolean;
    termsUpdatedAt: string;
  };
  adminTwoFactorEnabled: boolean;
  adminTotpPinHash?: string;
  newRegistrationsEnabled: boolean;
  newReleaseSubmissionsEnabled: boolean;
  announcementBanner: string;
  announcementEnabled: boolean;
  payoutMinimumINR: number;
  kycRequiredForDistribution: boolean;
  first10PromoEnabled?: boolean;
  first10PromoLimit?: number;
  first10PromoDurationDays?: number;
  first10PromoMonthlyReleaseLimit?: number;
  promoBannerText?: string;
}

export interface YoutubeConnectionRecord {
  userId: string;
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  scope?: string;
  expiryDate?: number;
  channelId?: string;
  channelTitle?: string;
  channelThumbnail?: string;
  channelCustomUrl?: string;
  subscriberCount?: number;
  videoCount?: number;
  viewCount?: number;
  status: 'connected' | 'needs_reconnect' | 'error';
  lastError?: string;
  connectedAt: number;
  updatedAt?: string;
}

export interface OAuthStateRecord {
  state: string;
  userId: string;
  provider: string;
  redirectUri: string;
  appOrigin?: string;
  expiresAt: number;
}

export interface AiServiceSettings {
  aiAutoReviewEnabled: boolean;
  autoApproveThreshold: number;
  autoRejectThreshold: number;
  acoustIdThreshold: number;
  geminiModel: string;
  maxRetries: number;
}

export interface AiReviewJob {
  id: string;
  releaseId: string;
  userId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  triggerType: string;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
}

export interface AiReviewFinding {
  category: 'metadata' | 'audio' | 'artwork' | 'copyright' | 'duplicate' | 'policy';
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  field?: string;
  suggestion?: string;
}

export interface AiReviewResult {
  id: string;
  jobId: string;
  releaseId: string;
  userId: string;
  decision: 'auto_approved' | 'flagged_for_review' | 'rejected' | 'manual_review_required';
  riskScore: number;
  summary: string;
  findings: AiReviewFinding[];
  copyrightStatus: 'clear' | 'possible_match' | 'high_risk' | 'unverified';
  metadataScore: number;
  audioComplianceScore: number;
  artworkComplianceScore: number;
  recommendedAction: string;
  modelUsed: string;
  rawAiOutput?: any;
  createdAt: string;
}

export type ForecastModelType = 'ensemble' | 'holt_winters' | 'linear_regression' | 'polynomial';
export type ForecastScenario = 'conservative' | 'baseline' | 'optimistic';

export interface SqlQueryResult<T = Record<string, any>> {
  rows: T[];
  rowCount: number;
}

export interface SqlDriver {
  query<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<SqlQueryResult<T>>;
  transaction?<T>(fn: (tx: SqlDriver) => Promise<T>): Promise<T>;
  close?(): Promise<void>;
}

export interface AppContextVariables {
  sql: SqlDriver;
  authUser?: StoredUser;
  authSession?: Session;
  parsedBody?: unknown;
  fetcher: typeof fetch;
}

export type AppHonoEnv = {
  Bindings: WorkerEnv;
  Variables: AppContextVariables;
};

export type DocumentVisibility = 'published' | 'draft' | 'private';

export interface PlatformDocumentRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  fileId: string;
  originalName: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  storageProvider: string;
  visibility: DocumentVisibility;
  isPublished: boolean;
  version: number;
  downloadCount: number;
  uploadedById: string;
  uploadedByEmail: string;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type DriveConnectionStatus = 'connected' | 'needs_reconnect' | 'disconnected' | 'error';
export type DriveArchiveEntityType = 'artist' | 'label';
export type DriveArchiveFileKind = 'master' | 'artwork' | 'metadata' | 'artist_image';
export type DriveArchiveFileStatus = 'pending' | 'uploading' | 'verifying' | 'archived' | 'failed';

export interface DriveArchiveConnectionRecord {
  id: string;
  status: DriveConnectionStatus;
  accessTokenEnc?: string | null;
  refreshTokenEnc?: string | null;
  tokenType?: string | null;
  scope?: string | null;
  expiryDate?: number | null;
  googleAccountEmail?: string | null;
  googleAccountName?: string | null;
  rootFolderId?: string | null;
  rootFolderName: string;
  quotaLimitBytes?: number | null;
  quotaUsageBytes?: number | null;
  quotaUsageDriveBytes?: number | null;
  quotaUsageTrashBytes?: number | null;
  quotaCheckedAt?: string | null;
  lastError?: string | null;
  connectedBy?: string | null;
  connectedAt?: string | null;
  updatedAt: string;
}

export interface DriveArchiveFileRecord {
  id: string;
  ownerUserId: string;
  entityType: DriveArchiveEntityType;
  entityId: string;
  releaseId?: string | null;
  trackNumber?: number | null;
  fileKind: DriveArchiveFileKind;
  sourceFileId?: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256?: string | null;
  checksumMd5?: string | null;
  driveFileId?: string | null;
  driveFolderId?: string | null;
  driveFolderPath?: string | null;
  uploadSessionUrlEnc?: string | null;
  status: DriveArchiveFileStatus;
  verified: boolean;
  verifiedAt?: string | null;
  attempts: number;
  lastError?: string | null;
  duplicateOfId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DriveArchiveLogRecord {
  id: string;
  archiveFileId?: string | null;
  actorUserId?: string | null;
  actorEmail?: string | null;
  actorRole: string;
  action: string;
  status: string;
  details: string;
  metadata?: Record<string, any>;
  createdAt: string;
}


