export type AgreementAccountType = 'artist' | 'label';

export type ArtistProfileStatus =
  | 'Incomplete'
  | 'Submitted'
  | 'Under Review'
  | 'Profile Under Review'
  | 'Profile Approved – Agreement Pending'
  | 'Agreement Under Review'
  | 'Agreement Rejected'
  | 'Fully Approved'
  | 'Approved'
  | 'Profile Rejected'
  | 'Rejected'
  | 'Changes Requested';

export interface ArtistProfileForm {
  legalName: string;
  displayName: string;
  artistType: 'Individual Artist' | 'Label' | '';
  country: string;
  stateRegion: string;
  city: string;
  contactEmail: string;
  phoneNumber: string;
  musicGenre: string;
  biography: string;
  profileImageUrl: string;
  profileImageFileId?: string;
  spotifyUrl?: string;
  youtubeUrl?: string;
  otherDspUrls?: string;
  submittedAt?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  reviewNotes?: string;
  updatedAt?: string;
}

export interface UploadEligibilityReport {
  eligible: boolean;
  code?: string | null;
  reason?: string | null;
  blockingCode?: string | null;
  blockingMessage?: string | null;
  accessState?: string;
  profileStatus?: ArtistProfileStatus;
  profileCompletion?: number;
  missingProfileFields?: string[];
  reviewNotes?: string;
  subscriptionStatus: string;
  planActive?: boolean;
  planId?: string | null;
  planName?: string | null;
  isPromotional?: boolean;
  promoSlotNumber?: number;
  daysRemaining?: number;
  expiresAt?: string;
  releasesUsedInCycle?: number;
  releasesLimit?: number | null;
  remainingReleases?: number | null;
  isOneTimePlan?: boolean;
  oneTimeUsed?: boolean;
  isUnlimited?: boolean;
  maxTracksPerRelease?: number | null;
  allowedReleaseTypes?: Array<'Single' | 'EP' | 'Album'>;
  releaseLimitLabel?: string;
  upgradeRequired?: boolean;
  quota?: {
    limit: number | null;
    used: number;
    remaining: number | null;
  };
  checks?: {
    authenticated: boolean;
    emailVerified: boolean;
    profileCompleted: boolean;
    profileApproved: boolean;
    subscriptionActive: boolean;
    withinPlanQuota: boolean;
  };
}

export interface ArtistAccessSummaryClient {
  state:
    | 'PROFILE_INCOMPLETE'
    | 'PENDING_APPROVAL'
    | 'AGREEMENT_PENDING'
    | 'AGREEMENT_UNDER_REVIEW'
    | 'AGREEMENT_REJECTED'
    | 'REJECTED'
    | 'APPROVED';
  rawStatus: string;
  displayStatus: ArtistProfileStatus;
  isApproved: boolean;
  isProfileStageApproved?: boolean;
  canUploadAgreement?: boolean;
  accountType?: AgreementAccountType;
  isProfileComplete: boolean;
  canEditProfile: boolean;
  canSubmitProfile: boolean;
  canUploadMusic: boolean;
  canPurchasePlan: boolean;
  canAccessDashboard: boolean;
  completionPercent: number;
  missingFields: string[];
  rejectionReason?: string;
  agreementRejectionReason?: string;
  reviewNotes?: string;
  submittedAt?: string;
  reviewedAt?: string;
  isResubmission?: boolean;
  resubmissionCount?: number;
  resubmittedAt?: string;
  redirectTo: string;
}

export interface User {
  id: string;
  fullName: string;
  email: string;
  country: string;
  role: 'artist' | 'ARTIST' | 'label_manager' | 'LABEL' | 'admin' | 'SUPER_ADMIN';
  accountType?: 'ARTIST' | 'LABEL';
  isActive?: boolean;
  accountStatus?: 'active' | 'suspended' | 'terminated';
  selectedPlanId?: string;
  artistProfileStatus?: ArtistProfileStatus | string;
  profileCompletion?: number;
  accessState?:
    | 'PROFILE_INCOMPLETE'
    | 'PENDING_APPROVAL'
    | 'AGREEMENT_PENDING'
    | 'AGREEMENT_UNDER_REVIEW'
    | 'AGREEMENT_REJECTED'
    | 'REJECTED'
    | 'APPROVED';
  isProfileApproved?: boolean;
  artistAccess?: ArtistAccessSummaryClient;
  artistProfile?: ArtistProfileForm;
}

export interface PricingPlan {
  id: string;
  name: string;
  type: 'one-time' | 'monthly' | 'annual';
  badge?: string;
  priceINR: number;
  priceUSD?: number;
  region?: 'INDIA' | 'INTERNATIONAL';
  currency?: 'INR' | 'USD';
  gateway?: 'RAZORPAY' | 'PAYPAL';
  billingText: string;
  allowance: string;
  annualCalculation?: string;
  taxNote?: string;
  renewalNote?: string;
  description: string;
  features: string[];
  popular?: boolean;
}

export type ReleaseStatus =
  | 'Draft'
  | 'Under Review'
  | 'Changes Requested'
  | 'Approved'
  | 'Rejected'
  | 'Distributed'
  | 'Submitted'
  | 'Action Required'
  | 'Delivered'
  | 'Live'
  | 'Takedown Requested';

export interface ReleaseArtistSocialLinks {
  instagram?: string;
  youtube?: string;
  twitter?: string;
  website?: string;
}

export interface ReleaseArtistEntry {
  id?: string;
  role: 'Primary Artist' | 'Featured Artist' | 'Composer' | 'Lyricist' | 'Producer' | 'Remixer' | string;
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

export interface Release {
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
  status: ReleaseStatus;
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
  coverUrl?: string;
  genre?: string;
  lyrics?: string;
  lyricsFileUrl?: string;
  copyrightOwner: string;
  copyrightYear: number;
  recordingOwner: string;
  territories: string;
  rightsConfirmed: boolean;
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

export interface LabelItem {
  id: string;
  name: string;
  code: string;
  status: 'Approved' | 'Pending' | 'Rejected';
  catalogCount: number;
  date: string;
}

export interface ArtistProfile {
  id: string;
  name: string;
  primaryGenre: string;
  spotifyId?: string;
  appleMusicId?: string;
  releasesCount: number;
}

export interface SupportTicket {
  id: string;
  subject: string;
  category: string;
  priority: 'Low' | 'Medium' | 'High';
  status: 'Open' | 'Pending' | 'Resolved';
  updatedAt: string;
  messages: Array<{ sender: string; text: string; time: string }>;
}

export interface SmartLinkStores {
  spotify?: string;
  apple?: string;
  youtube?: string;
  amazon?: string;
  jiosaavn?: string;
  wynk?: string;
  gaana?: string;
  tidal?: string;
  deezer?: string;
  instagram?: string;
}

export interface SmartLink {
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
  stores: SmartLinkStores;
}

export interface OtherRequest {
  id: string;
  type: 'Metadata Correction' | 'Takedown' | 'Artist Name Update' | 'Other';
  details: string;
  status: 'Under Review' | 'Completed' | 'Pending';
  date: string;
}

export interface TransactionItem {
  id: string;
  type: 'Credit' | 'Debit' | 'Payout' | 'Refund';
  amount: number;
  description: string;
  status: 'Completed' | 'Processing' | 'Rejected';
  reference: string;
  date: string;
}

export interface NotificationItem {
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

export interface BlogArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  readTime: string;
  publishedDate: string;
  author: string;
  content: string[];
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

export interface RazorpayOrder {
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
  gateway?: 'RAZORPAY' | 'PAYPAL';
  artistCountry?: string;
  expectedAmount?: number;
  verifiedAmount?: number;
  refundedAt?: string;
  refundReason?: string;
  disputeStatus?: string;
  disputeReason?: string;
}

export interface UserSubscription {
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
  currency?: 'INR' | 'USD';
  gateway?: 'RAZORPAY' | 'PAYPAL' | 'PROMO' | 'ADMIN_GRANT';
  renewalStatus?: 'active' | 'manual_renewal' | 'cancelled' | 'expired' | 'failed_renewal' | 'not_applicable';
  manualRenewalRequired?: boolean;
  autoRenew: boolean;
  cancelledAt?: string;
  oneTimeUsed?: boolean;
  oneTimeUsedAt?: string;
  consumedReleaseId?: string;
}

export type ForecastModelType = 'ensemble' | 'holt_winters' | 'linear_regression' | 'polynomial';
export type ForecastScenario = 'conservative' | 'baseline' | 'optimistic';

export interface ForecastMonthData {
  month: string;
  monthLabel: string;
  isForecast: true;
  projectedNetRoyalty: number;
  projectedGrossRoyalty: number;
  lowerBound: number;
  upperBound: number;
  projectedStreams: number;
  confidenceScore: number;
  spotify: number;
  appleMusic: number;
  youtubeMusic: number;
  jioSaavn: number;
  amazonMusic: number;
  otherDSPs: number;
  projectedPayoutDate: string;
}

export interface CombinedChartPoint {
  month: string;
  monthLabel: string;
  isForecast: boolean;
  actualNet?: number;
  actualGross?: number;
  actualStreams?: number;
  forecastNet?: number;
  forecastGross?: number;
  forecastStreams?: number;
  lowerBound?: number;
  upperBound?: number;
  rangeSpan?: [number, number];
  spotify?: number;
  appleMusic?: number;
  youtubeMusic?: number;
  jioSaavn?: number;
  amazonMusic?: number;
  otherDSPs?: number;
  status?: string;
}

export interface QuarterlyForecastResult {
  available: boolean;
  unavailableReason?: string;
  quarterLabel: string;
  projectedQuarterNetTotal: number;
  projectedQuarterGrossTotal: number;
  projectedQuarterStreams: number;
  previousQuarterNetTotal: number;
  projectedQoQGrowth: number;
  projectedAvgRPM: number;
  rSquared: number;
  mape: number;
  rmse: number;
  modelType: ForecastModelType;
  scenario: ForecastScenario;
  forecastMonths: ForecastMonthData[];
  combinedChartData: CombinedChartPoint[];
}


