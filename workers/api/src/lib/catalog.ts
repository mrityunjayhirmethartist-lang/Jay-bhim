import {
  AgreementAccountType,
  AiServiceSettings,
  ArtistAccessSummary,
  ArtistPricingContext,
  ArtistProfilePayload,
  ArtistProfileStatus,
  PaymentCurrency,
  PaymentGateway,
  PlatformSettings,
  PlanDefinition,
  PricingRegion,
  StoredUser,
  UserDashboardData
} from '../types';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  maintenanceMode: false,
  maintenanceMessage: 'Naadferry Music Distribution is undergoing scheduled maintenance. Please check back shortly.',
  websiteAnnouncement: '',
  homepageBannerTitle: 'Distribution · Devotion · Beyond',
  homepageBannerSubtitle: 'Global music distribution, 100% artist royalties, YouTube Content ID, and studio-grade catalog control.',
  seoTitle: 'Naadferry Music Distribution — Global Music Distribution',
  seoDescription: 'Independent Indian and global music distribution platform with 100% royalty transparency.',
  adsEnabled: false,
  analyticsId: '',
  services: {
    distribution: true,
    youtubeContentId: true,
    smartLinks: true,
    documents: true
  },
  paymentSettings: {
    currency: 'INR',
    minPayoutThresholdINR: 100,
    razorpayEnabled: true,
    gstPercentage: 18
  },
  platformPolicies: {
    financialRetentionYears: 7,
    kycMandatoryForDistribution: false,
    termsUpdatedAt: '2026-01-01'
  },
  adminTwoFactorEnabled: false,
  newRegistrationsEnabled: true,
  newReleaseSubmissionsEnabled: true,
  announcementBanner: '',
  announcementEnabled: false,
  payoutMinimumINR: 100,
  kycRequiredForDistribution: false,
  first10PromoEnabled: true,
  first10PromoLimit: 10,
  first10PromoDurationDays: 30,
  first10PromoMonthlyReleaseLimit: 5,
  promoBannerText:
    'Launch Offer: First 10 Verified Artists Receive 1 Month Complimentary Distribution (Up to 5 Releases)'
};

export const DEFAULT_AI_SETTINGS: AiServiceSettings = {
  aiAutoReviewEnabled: true,
  autoApproveThreshold: 22,
  autoRejectThreshold: 80,
  acoustIdThreshold: 0.72,
  geminiModel: 'gemini-3.5-flash-lite',
  maxRetries: 3
};

export const BASE_PLAN_CATALOG: Record<string, PlanDefinition> = {
  'single-track': {
    id: 'single-track',
    name: 'Single Track',
    type: 'one-time',
    priceINR: 20,
    amountPaise: 2000,
    billingText: 'one-time payment',
    allowance: '1 single-track release allowed',
    description: 'Distribute 1 single song with free ISRC & UPC barcode generation. Upgrade anytime for unlimited releases.',
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    features: [
      '1 single-track song release allowed (one-time credit)',
      'Free ISRC & UPC barcode generation',
      'Lossless WAV / FLAC audio ingestion',
      'Cover artwork technical verification',
      'Release scheduling (14+ days in advance)',
      'Standard artist royalty reporting',
      'Centralized artist dashboard access',
      'Email support assistance'
    ]
  },
  'ep-album': {
    id: 'ep-album',
    name: 'EP / Album',
    type: 'one-time',
    priceINR: 50,
    amountPaise: 5000,
    billingText: 'one-time payment',
    allowance: '1 EP or full album submission (up to 15 tracks)',
    description: 'Up to 15 tracks per album included with custom ISRCs and album UPC barcode.',
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    features: [
      'Up to 15 tracks per album included',
      'Sequential track ordering & disc numbering',
      'Custom ISRC assigned for every track',
      'Single album-level UPC barcode included',
      'Full metadata management & writer credits',
      'Explicit content declarations per track',
      'Consolidated album reporting breakdown',
      'Priority metadata verification check'
    ]
  },
  'starter-monthly': {
    id: 'starter-monthly',
    name: 'Starter Monthly',
    type: 'monthly',
    priceINR: 149,
    amountPaise: 14900,
    billingText: '/month',
    allowance: 'Unlimited releases',
    description: 'Unlimited singles, EPs, and albums for solo creators.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      'Unlimited music releases (singles, EPs & albums)',
      '1 primary artist profile management',
      'Free automated ISRC & UPC assignment',
      'Audio & artwork quality validation',
      'Centralized catalog management',
      'Monthly digital royalty statements',
      'Standard support ticketing (24–48h response)'
    ]
  },
  'growth-monthly': {
    id: 'growth-monthly',
    name: 'Growth Monthly',
    type: 'monthly',
    priceINR: 200,
    amountPaise: 20000,
    billingText: '/month',
    allowance: 'Unlimited releases',
    description: 'Unlimited releases, up to 3 artist profiles, and record label creation.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      'Unlimited music releases (singles, EPs & albums)',
      'Up to 3 artist profiles managed',
      'Record label profile creation (My Labels)',
      'Smart Links generator with pre-save landing page',
      'Catalog export & track-level breakdown',
      'Direct payout requests (Bank IMPS / UPI)',
      'Priority ticket queue handling'
    ]
  },
  'unlimited-monthly': {
    id: 'unlimited-monthly',
    name: 'Unlimited Monthly',
    type: 'monthly',
    priceINR: 300,
    amountPaise: 30000,
    billingText: '/month',
    allowance: 'Unlimited releases (fair use)',
    description: 'Unlimited releases, unlimited artist profiles, and priority verification queue.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    features: [
      'Unlimited release submissions (fair-use policy)',
      'Unlimited managed artist profiles',
      'Multi-label catalog management',
      'Team member workspace invites (Label Manager / Viewer)',
      'Fast-track metadata inspection queue',
      'Automated smart links & custom vanity URLs',
      'Dedicated artist relations desk'
    ]
  },
  'starter-annual': {
    id: 'starter-annual',
    name: 'Starter Annual',
    type: 'annual',
    priceINR: 1688,
    amountPaise: 168800,
    billingText: '/year',
    allowance: 'Unlimited releases',
    description: 'Save with annual billing. Unlimited singles, EPs & albums all year (₹1,688/year).',
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      'Unlimited music releases for a full 12 months',
      'Includes ₹100 direct annual savings',
      '1 primary artist profile',
      'Uninterrupted catalog preservation',
      'ISRC & UPC barcodes included at no extra fee',
      'Monthly royalty statements & CSV exports',
      'Full year of locked pricing'
    ]
  },
  'growth-annual': {
    id: 'growth-annual',
    name: 'Growth Annual',
    type: 'annual',
    priceINR: 2300,
    amountPaise: 230000,
    billingText: '/year',
    allowance: 'Unlimited releases',
    description: 'Save with annual billing. Unlimited releases & label tools (₹2,300/year).',
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      'Unlimited music releases all year (singles, EPs & albums)',
      'Includes ₹100 direct annual savings',
      'Up to 3 artist profiles and label records',
      'Smart Links & release landing pages included',
      'Catalog batch metadata management',
      'Priority customer assistance',
      'Consolidated annual financial ledger'
    ]
  },
  'unlimited-annual': {
    id: 'unlimited-annual',
    name: 'Unlimited Annual',
    type: 'annual',
    priceINR: 3500,
    amountPaise: 350000,
    billingText: '/year',
    allowance: 'Unlimited releases for 12 months (fair use)',
    description: 'Save with annual billing. ₹300 × 12 − ₹100 discount = ₹3,500/year.',
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    features: [
      'Unlimited release submissions all year long',
      'Includes ₹100 direct annual savings',
      'Unlimited artist profiles & label entities',
      'Multi-user team management & permissions',
      'Priority technical review queue',
      'Custom pre-save landing pages & tracking links',
      'Dedicated priority artist desk'
    ]
  },
  'promo-first-10-monthly': {
    id: 'promo-first-10-monthly',
    name: 'First 10 Artists Complimentary Plan',
    type: 'monthly',
    priceINR: 0,
    amountPaise: 0,
    billingText: '1-Month Complimentary',
    allowance: 'Up to 5 release submissions for 1 month',
    description: 'Complimentary 1-month distribution access exclusively for the first 10 Super Admin approved verified artists.',
    isSubscription: true,
    validityDays: 30,
    enabled: false,
    features: [
      '100% complimentary 1-month release access (Zero charges)',
      'Up to 5 release submissions included during promotional month',
      'Free automated ISRC & UPC barcode generation',
      '100% artist royalties retention on cleared DSP statements',
      'No automatic renewal or hidden billing after 1 month'
    ]
  }
};

export const INTERNATIONAL_PLAN_CATALOG: Record<string, PlanDefinition> = {
  'intl-one-time': {
    id: 'intl-one-time',
    name: 'One-Time Distribution',
    type: 'one-time',
    priceINR: 0,
    priceUSD: 3.99,
    amountPaise: 399,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: 'one-time payment',
    allowance: '1 single-track release allowed',
    description: 'Distribute 1 single song internationally with free ISRC & UPC barcodes and zero recurring commitment.',
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'One-time payment. Covers 1 single song release.',
    features: [
      '1 single-track song release allowed (one-time credit)',
      'Free automated ISRC & UPC barcode generation',
      'Lossless WAV / FLAC audio ingestion & validation',
      'Cover artwork technical compliance verification',
      'Release scheduling (14+ days in advance)',
      'Transparent artist royalty reporting',
      'Centralized international artist dashboard',
      'Email support assistance'
    ]
  },
  'intl-basic-monthly': {
    id: 'intl-basic-monthly',
    name: 'Basic Monthly',
    type: 'monthly',
    priceINR: 0,
    priceUSD: 7.0,
    amountPaise: 700,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/month',
    allowance: 'Unlimited releases',
    description: 'Unlimited monthly distribution plan for independent international artists.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled on merchant account.',
    features: [
      'Unlimited music releases (singles, EPs & albums)',
      '1 primary artist profile management',
      'Free automated ISRC & UPC assignment',
      'Audio & artwork quality validation',
      'Centralized catalog management',
      'Monthly digital royalty statements',
      'Standard support ticketing (24–48h response)'
    ]
  },
  'intl-premium-monthly': {
    id: 'intl-premium-monthly',
    name: 'Premium Monthly',
    type: 'monthly',
    priceINR: 0,
    priceUSD: 8.99,
    amountPaise: 899,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/month',
    allowance: 'Unlimited releases (fair use)',
    popular: true,
    badge: 'Most Popular',
    description: 'All available premium distribution features for active international artists, producers, and labels.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled on merchant account.',
    features: [
      'All available premium distribution features included',
      'Unlimited release submissions (fair-use policy)',
      'Unlimited managed artist profiles',
      'Multi-label catalog management',
      'Smart Links & custom pre-save landing pages',
      'Catalog export & track-level royalty breakdown',
      'Team member workspace invites (Label Manager / Viewer)',
      'Fast-track metadata inspection queue',
      'Dedicated priority artist relations desk'
    ]
  },
  'intl-premium-yearly': {
    id: 'intl-premium-yearly',
    name: 'Premium Yearly',
    type: 'annual',
    priceINR: 0,
    priceUSD: 15.99,
    amountPaise: 1599,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/year',
    allowance: 'Unlimited releases for 12 months (fair use)',
    badge: 'Best Value',
    description: 'All available premium distribution features billed once yearly at the special international rate of $15.99/year.',
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Billed upfront for 12 months. Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: [
      'All available premium distribution features included',
      'Unlimited release submissions all year long (fair use)',
      'Unlimited managed artist profiles & label entities',
      'Smart Links & custom pre-save landing pages',
      'Multi-user team management & workspace permissions',
      'Priority technical & metadata review queue',
      'Consolidated annual royalty reporting & CSV exports',
      'Full 12-month locked rate of $15.99 USD'
    ]
  }
};

export function isIndiaCountry(country?: unknown): boolean {
  const c = String(country || '').trim().toLowerCase();
  if (!c) return false;
  return (
    c === 'india' ||
    c === 'in' ||
    c === 'ind' ||
    c === 'bharat' ||
    c === 'republic of india'
  );
}

export function resolvePricingRegion(country?: unknown): PricingRegion {
  return isIndiaCountry(country) ? 'INDIA' : 'INTERNATIONAL';
}

export function resolvePaymentCurrency(country?: unknown): PaymentCurrency {
  return isIndiaCountry(country) ? 'INR' : 'USD';
}

export function resolvePaymentGateway(country?: unknown): PaymentGateway {
  return isIndiaCountry(country) ? 'RAZORPAY' : 'PAYPAL';
}

export function resolveArtistPricingContext(
  user: StoredUser,
  submission?: { status?: string; profileData?: Partial<ArtistProfilePayload> | null } | null
): ArtistPricingContext {
  const profileCountry = String(
    submission?.profileData?.country ||
      user.artistProfile?.country ||
      user.country ||
      ''
  ).trim();
  const isIndia = isIndiaCountry(profileCountry);
  const access = evaluateArtistAccessState(user, submission as any);
  return {
    country: profileCountry || 'Unknown',
    region: isIndia ? 'INDIA' : 'INTERNATIONAL',
    currency: isIndia ? 'INR' : 'USD',
    gateway: isIndia ? 'RAZORPAY' : 'PAYPAL',
    isIndia,
    isApproved: access.isApproved
  };
}

export function formatMoney(amount: number, currency: string = 'INR'): string {
  const cur = String(currency || 'INR').toUpperCase();
  const num = Number(amount || 0);
  if (cur === 'USD') return `$${num.toFixed(2)}`;
  return Number.isInteger(num) ? `₹${num}` : `₹${num.toFixed(2)}`;
}

/**
 * Returns authoritative Indian INR plan catalog (preserves existing Indian prices).
 */
export function buildPlanCatalog(overrides?: Record<string, Partial<PlanDefinition>>): Record<string, PlanDefinition> {
  const catalog: Record<string, PlanDefinition> = {};
  for (const [id, def] of Object.entries(BASE_PLAN_CATALOG)) {
    const ov = overrides?.[id];
    const priceINR = typeof ov?.priceINR === 'number' && Number.isFinite(ov.priceINR) && ov.priceINR >= 0 ? ov.priceINR : def.priceINR;
    catalog[id] = {
      ...def,
      ...(ov || {}),
      priceINR,
      amountPaise: Math.round(priceINR * 100),
      region: 'INDIA',
      currency: 'INR',
      gateway: 'RAZORPAY',
      taxNote: ov?.taxNote || def.taxNote || 'Inclusive of standard platform & barcode fees.',
      renewalNote:
        ov?.renewalNote ||
        def.renewalNote ||
        (def.isSubscription
          ? `Renews ${def.type === 'annual' ? 'yearly' : 'monthly'} only with your explicit authorization. Cancel anytime.`
          : 'One-time payment. No automatic renewal.'),
      enabled: typeof ov?.enabled === 'boolean' ? ov.enabled : def.enabled
    };
  }
  return catalog;
}

/**
 * Returns authoritative International USD plan catalog (exact USD prices preserved).
 */
export function buildInternationalPlanCatalog(
  overrides?: Record<string, Partial<PlanDefinition>>
): Record<string, PlanDefinition> {
  const catalog: Record<string, PlanDefinition> = {};
  for (const [id, def] of Object.entries(INTERNATIONAL_PLAN_CATALOG)) {
    const ov = overrides?.[id];
    const baseUsd = Number(def.priceUSD ?? 0);
    // Only allow valid non-negative USD overrides if explicitly set in international overrides
    const priceUSD =
      typeof ov?.priceUSD === 'number' && Number.isFinite(ov.priceUSD) && ov.priceUSD > 0
        ? Math.round(ov.priceUSD * 100) / 100
        : baseUsd;
    catalog[id] = {
      ...def,
      ...(ov || {}),
      priceINR: 0,
      priceUSD,
      amountPaise: Math.round(priceUSD * 100),
      region: 'INTERNATIONAL',
      currency: 'USD',
      gateway: 'PAYPAL',
      enabled: typeof ov?.enabled === 'boolean' ? ov.enabled : def.enabled
    };
  }
  return catalog;
}

export function buildCombinedPlanCatalog(
  overrides?: Record<string, Partial<PlanDefinition>>
): Record<string, PlanDefinition> {
  return {
    ...buildPlanCatalog(overrides),
    ...buildInternationalPlanCatalog(overrides)
  };
}

export function buildPlansForRegion(
  region: PricingRegion,
  overrides?: Record<string, Partial<PlanDefinition>>,
  includeDisabled: boolean = false
): PlanDefinition[] {
  const catalog = region === 'INDIA' ? buildPlanCatalog(overrides) : buildInternationalPlanCatalog(overrides);
  return Object.values(catalog).filter((p) => {
    if (p.id === 'promo-first-10-monthly') return false;
    return includeDisabled ? true : p.enabled !== false;
  });
}

export function createEmptyDashboard(user: StoredUser): UserDashboardData {
  return {
    labels: [],
    releases: [],
    artists: [{ id: 'art-1', name: user.fullName, primaryGenre: 'Independent', releasesCount: 0 }],
    tickets: [],
    smartLinks: [],
    requests: [],
    transactions: [],
    balance: 0,
    lastPayout: 0,
    planId: user.selectedPlanId || '',
    teamMembers: [{ id: 'tm-1', name: user.fullName, email: user.email, role: 'Account Owner', status: 'Active' }],
    monthlyRoyalties: [],
    dspBreakdown: [],
    topTracks: []
  };
}

export function resolveCanonicalAccountType(
  user: Pick<StoredUser, 'role'>
): 'ARTIST' | 'LABEL' {
  const roleUpper = String(user.role || '').trim().toUpperCase();
  if (roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER') {
    return 'LABEL';
  }
  return 'ARTIST';
}

export function resolveAgreementAccountType(
  user: Pick<StoredUser, 'role' | 'artistProfile'>,
  profile?: Partial<ArtistProfilePayload> | null
): AgreementAccountType {
  const roleUpper = String(user.role || '').trim().toUpperCase();
  if (roleUpper === 'LABEL' || roleUpper === 'LABEL_MANAGER') {
    return 'label';
  }
  if (roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN') {
    const artistType = String(profile?.artistType || user.artistProfile?.artistType || '').trim().toLowerCase();
    if (artistType === 'label') return 'label';
  }
  return 'artist';
}

export function normalizeArtistProfileStatus(status?: unknown): ArtistProfileStatus {
  const s = String(status || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (s === 'APPROVED' || s === 'FULLY_APPROVED') return 'APPROVED';
  if (s === 'AGREEMENT_UNDER_REVIEW') return 'AGREEMENT_UNDER_REVIEW';
  if (s === 'AGREEMENT_REJECTED') return 'AGREEMENT_REJECTED';
  if (s === 'PROFILE_APPROVED' || s === 'AGREEMENT_PENDING') return 'PROFILE_APPROVED';
  if (s === 'REJECTED' || s === 'PROFILE_REJECTED') return 'REJECTED';
  if (s === 'CHANGES_REQUIRED' || s === 'CHANGES_REQUESTED') return 'CHANGES_REQUIRED';
  if (s === 'UNDER_REVIEW') return 'UNDER_REVIEW';
  if (s === 'PENDING_REVIEW' || s === 'SUBMITTED' || s === 'PENDING_APPROVAL' || s === 'PROFILE_UNDER_REVIEW') return 'PENDING_REVIEW';
  return 'DRAFT';
}

export function toFrontendProfileStatus(
  status?: unknown
):
  | 'Incomplete'
  | 'Submitted'
  | 'Under Review'
  | 'Profile Approved – Agreement Pending'
  | 'Agreement Under Review'
  | 'Agreement Rejected'
  | 'Approved'
  | 'Changes Requested'
  | 'Rejected' {
  const norm = normalizeArtistProfileStatus(status);
  switch (norm) {
    case 'APPROVED':
      return 'Approved';
    case 'PROFILE_APPROVED':
      return 'Profile Approved – Agreement Pending';
    case 'AGREEMENT_UNDER_REVIEW':
      return 'Agreement Under Review';
    case 'AGREEMENT_REJECTED':
      return 'Agreement Rejected';
    case 'REJECTED':
      return 'Rejected';
    case 'CHANGES_REQUIRED':
      return 'Changes Requested';
    case 'UNDER_REVIEW':
      return 'Under Review';
    case 'PENDING_REVIEW':
      return 'Submitted';
    default:
      return 'Incomplete';
  }
}

export function computeArtistProfileCompletion(profile?: Partial<ArtistProfilePayload> | null): {
  percent: number;
  completedCount: number;
  totalRequired: number;
  missingFields: string[];
  isComplete: boolean;
} {
  const p = profile || {};
  const str = (v: unknown) => String(v ?? '').trim();

  const uses11FieldShape =
    !str(p.language) &&
    (p.displayName !== undefined ||
      p.artistType !== undefined ||
      p.stateRegion !== undefined ||
      p.contactEmail !== undefined ||
      p.phoneNumber !== undefined ||
      p.musicGenre !== undefined ||
      p.biography !== undefined);

  const stageVal = str(p.displayName || p.stageName);
  const legalVal = str(p.legalName);
  const bioVal = str(p.biography || p.bio);
  const genreVal = str(p.musicGenre || p.primaryGenre);
  const countryVal = str(p.country);
  const cityVal = str(p.city);
  const photoVal = str(p.profileImageUrl || p.profileImageFileId);

  const checks: Array<{ label: string; valid: boolean }> = [
    { label: 'Full Legal Name', valid: legalVal.length >= 2 },
    { label: 'Artist Display / Stage Name', valid: stageVal.length >= 2 },
    { label: 'Primary Genre / Music Category', valid: genreVal.length >= 2 },
    { label: 'Country', valid: countryVal.length >= 2 },
    { label: 'City', valid: cityVal.length >= 2 },
    { label: 'Bio / Artist Description', valid: bioVal.length >= 10 },
    { label: 'Profile Image / Logo', valid: photoVal.length >= 2 }
  ];

  if (uses11FieldShape) {
    const artistTypeVal = str(p.artistType);
    const stateVal = str(p.stateRegion);
    const emailVal = str(p.contactEmail);
    const phoneDigits = str(p.phoneNumber).replace(/\D/g, '');
    checks.push(
      { label: 'Individual Artist or Label Selection', valid: artistTypeVal === 'Individual Artist' || artistTypeVal === 'Label' },
      { label: 'State / Region', valid: stateVal.length >= 2 },
      { label: 'Contact Email', valid: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal) },
      { label: 'Phone Number', valid: phoneDigits.length >= 7 }
    );
  } else {
    checks.push({ label: 'Primary Language', valid: str(p.language).length >= 2 });
  }

  let completedCount = 0;
  const missingFields: string[] = [];
  for (const c of checks) {
    if (c.valid) completedCount += 1;
    else missingFields.push(c.label);
  }

  const totalRequired = checks.length;
  const percent = totalRequired === 0 ? 0 : Math.round((completedCount / totalRequired) * 100);
  return {
    percent: Math.min(100, percent),
    completedCount,
    totalRequired,
    missingFields,
    isComplete: completedCount === totalRequired
  };
}

export function evaluateArtistAccessState(
  user: StoredUser,
  submission?: {
    status?: string;
    profileData?: Partial<ArtistProfilePayload> | null;
    rejectionReason?: string;
    reviewNotes?: string;
    submittedAt?: string;
    reviewedAt?: string;
  } | null
): ArtistAccessSummary {
  const roleUpper = String(user.role || '').trim().toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const profileData: Partial<ArtistProfilePayload> =
    (submission?.profileData && typeof submission.profileData === 'object' ? submission.profileData : null) ||
    user.artistProfile ||
    {};
  const completion = computeArtistProfileCompletion(profileData);
  const rawStatus = normalizeArtistProfileStatus(submission?.status || user.artistProfileStatus);
  const isResubmission = Boolean((profileData as any)?.isResubmission || Number((profileData as any)?.resubmissionCount || 0) > 0);
  const resubmissionCount = Number((profileData as any)?.resubmissionCount || 0);
  const resubmittedAt = (profileData as any)?.resubmittedAt;
  const rejectionReason =
    submission?.rejectionReason ||
    (profileData as any)?.lastRejectionReason ||
    (rawStatus === 'REJECTED' || rawStatus === 'CHANGES_REQUIRED' ? submission?.reviewNotes : undefined);
  const reviewNotes = submission?.reviewNotes || (profileData as any)?.reviewNotes;

  const accountType = resolveAgreementAccountType(user, profileData);
  const portalBase = accountType === 'label' ? '/label' : '/dashboard';
  const agreementRejectionReason =
    rawStatus === 'AGREEMENT_REJECTED'
      ? submission?.rejectionReason || (profileData as any)?.lastAgreementRejectionReason || submission?.reviewNotes
      : undefined;

  if (isPrivileged) {
    return {
      state: 'APPROVED',
      rawStatus: 'APPROVED',
      displayStatus: 'Approved',
      isApproved: true,
      isProfileStageApproved: true,
      canUploadAgreement: false,
      accountType,
      isProfileComplete: true,
      canEditProfile: true,
      canSubmitProfile: false,
      canUploadMusic: true,
      canPurchasePlan: true,
      canAccessDashboard: true,
      completionPercent: 100,
      missingFields: [],
      isResubmission: false,
      resubmissionCount: 0,
      redirectTo: roleUpper === 'SUPER_ADMIN' ? '/super-admin' : '/admin'
    };
  }

  if (rawStatus === 'APPROVED') {
    return {
      state: 'APPROVED',
      rawStatus,
      displayStatus: 'Fully Approved',
      isApproved: true,
      isProfileStageApproved: true,
      canUploadAgreement: false,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: true,
      canSubmitProfile: false,
      canUploadMusic: true,
      canPurchasePlan: true,
      canAccessDashboard: true,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: portalBase
    };
  }

  if (rawStatus === 'PROFILE_APPROVED') {
    return {
      state: 'AGREEMENT_PENDING',
      rawStatus,
      displayStatus: 'Profile Approved – Agreement Pending',
      isApproved: false,
      isProfileStageApproved: true,
      canUploadAgreement: true,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: false,
      canSubmitProfile: false,
      canUploadMusic: false,
      canPurchasePlan: false,
      canAccessDashboard: false,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: `${portalBase}/approval-pending`
    };
  }

  if (rawStatus === 'AGREEMENT_UNDER_REVIEW') {
    return {
      state: 'AGREEMENT_UNDER_REVIEW',
      rawStatus,
      displayStatus: 'Agreement Under Review',
      isApproved: false,
      isProfileStageApproved: true,
      canUploadAgreement: false,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: false,
      canSubmitProfile: false,
      canUploadMusic: false,
      canPurchasePlan: false,
      canAccessDashboard: false,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: `${portalBase}/approval-pending`
    };
  }

  if (rawStatus === 'AGREEMENT_REJECTED') {
    return {
      state: 'AGREEMENT_REJECTED',
      rawStatus,
      displayStatus: 'Agreement Rejected',
      isApproved: false,
      isProfileStageApproved: true,
      canUploadAgreement: true,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: false,
      canSubmitProfile: false,
      canUploadMusic: false,
      canPurchasePlan: false,
      canAccessDashboard: false,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      rejectionReason:
        agreementRejectionReason || 'Your signed Distribution Agreement requires updates. Please re-download, re-sign, and re-upload.',
      agreementRejectionReason:
        agreementRejectionReason || 'Your signed Distribution Agreement requires updates. Please re-download, re-sign, and re-upload.',
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: `${portalBase}/approval-pending`
    };
  }

  if (rawStatus === 'PENDING_REVIEW' || rawStatus === 'UNDER_REVIEW') {
    return {
      state: 'PENDING_APPROVAL',
      rawStatus,
      displayStatus: 'Profile Under Review',
      isApproved: false,
      isProfileStageApproved: false,
      canUploadAgreement: false,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: false,
      canSubmitProfile: false,
      canUploadMusic: false,
      canPurchasePlan: false,
      canAccessDashboard: false,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: `${portalBase}/approval-pending`
    };
  }

  if (rawStatus === 'REJECTED' || rawStatus === 'CHANGES_REQUIRED') {
    return {
      state: 'REJECTED',
      rawStatus,
      displayStatus: rawStatus === 'CHANGES_REQUIRED' ? 'Changes Requested' : 'Profile Rejected',
      isApproved: false,
      isProfileStageApproved: false,
      canUploadAgreement: false,
      accountType,
      isProfileComplete: completion.isComplete,
      canEditProfile: true,
      canSubmitProfile: true,
      canUploadMusic: false,
      canPurchasePlan: false,
      canAccessDashboard: false,
      completionPercent: completion.percent,
      missingFields: completion.missingFields,
      rejectionReason: rejectionReason || 'Your Artist Profile requires updates before it can be approved.',
      reviewNotes,
      submittedAt: submission?.submittedAt,
      reviewedAt: submission?.reviewedAt,
      isResubmission,
      resubmissionCount,
      resubmittedAt,
      redirectTo: `${portalBase}/profile`
    };
  }

  return {
    state: 'PROFILE_INCOMPLETE',
    rawStatus: 'DRAFT',
    displayStatus: 'Incomplete',
    isApproved: false,
    isProfileStageApproved: false,
    canUploadAgreement: false,
    accountType,
    isProfileComplete: completion.isComplete,
    canEditProfile: true,
    canSubmitProfile: true,
    canUploadMusic: false,
    canPurchasePlan: false,
    canAccessDashboard: false,
    completionPercent: completion.percent,
    missingFields: completion.missingFields,
    reviewNotes,
    submittedAt: submission?.submittedAt,
    reviewedAt: submission?.reviewedAt,
    isResubmission,
    resubmissionCount,
    resubmittedAt,
    redirectTo: `${portalBase}/profile`
  };
}

export interface PlanReleaseRule {
  limit: number | null;
  scope: 'one-time' | 'monthly' | 'annual' | 'promo';
  isOneTime: boolean;
  isUnlimited: boolean;
  maxTracksPerRelease: number | null;
  allowedReleaseTypes: Array<'Single' | 'EP' | 'Album'>;
}

export function getPlanReleaseLimit(planId: string): PlanReleaseRule {
  switch (planId) {
    case 'single-track':
    case 'intl-one-time':
      return {
        limit: 1,
        scope: 'one-time',
        isOneTime: true,
        isUnlimited: false,
        maxTracksPerRelease: 1,
        allowedReleaseTypes: ['Single']
      };
    case 'ep-album':
      return {
        limit: 1,
        scope: 'one-time',
        isOneTime: true,
        isUnlimited: false,
        maxTracksPerRelease: 15,
        allowedReleaseTypes: ['Single', 'EP', 'Album']
      };
    case 'promo-first-10-monthly':
      return {
        limit: 5,
        scope: 'promo',
        isOneTime: false,
        isUnlimited: false,
        maxTracksPerRelease: null,
        allowedReleaseTypes: ['Single', 'EP', 'Album']
      };
    case 'starter-monthly':
    case 'growth-monthly':
    case 'unlimited-monthly':
    case 'intl-basic-monthly':
    case 'intl-premium-monthly':
      return {
        limit: null,
        scope: 'monthly',
        isOneTime: false,
        isUnlimited: true,
        maxTracksPerRelease: null,
        allowedReleaseTypes: ['Single', 'EP', 'Album']
      };
    case 'starter-annual':
    case 'growth-annual':
    case 'unlimited-annual':
    case 'intl-premium-yearly':
      return {
        limit: null,
        scope: 'annual',
        isOneTime: false,
        isUnlimited: true,
        maxTracksPerRelease: null,
        allowedReleaseTypes: ['Single', 'EP', 'Album']
      };
    default:
      return {
        limit: 0,
        scope: 'one-time',
        isOneTime: false,
        isUnlimited: false,
        maxTracksPerRelease: 0,
        allowedReleaseTypes: []
      };
  }
}

export function evaluateReleaseUploadEligibility(
  user: StoredUser,
  dashboard: UserDashboardData,
  hasPaidOrder: boolean = false,
  submission?: {
    status?: string;
    profileData?: Partial<ArtistProfilePayload> | null;
    rejectionReason?: string;
    reviewNotes?: string;
    submittedAt?: string;
    reviewedAt?: string;
  } | null
): {
  eligible: boolean;
  reason?: string;
  blockingMessage?: string;
  code?: string;
  blockingCode?: string;
  accessState?: ArtistAccessSummary['state'];
  planId?: string;
  planName?: string;
  isPromotional?: boolean;
  promoSlotNumber?: number;
  releasesUsedInCycle: number;
  releasesLimit: number | null;
  remainingReleases: number | null;
  isOneTimePlan?: boolean;
  oneTimeUsed?: boolean;
  isUnlimited?: boolean;
  maxTracksPerRelease?: number | null;
  allowedReleaseTypes?: Array<'Single' | 'EP' | 'Album'>;
  releaseLimitLabel?: string;
  upgradeRequired?: boolean;
  quota?: { limit: number | null; used: number; remaining: number | null };
  expiresAt?: string;
  daysRemaining?: number;
  subscriptionStatus: string;
} {
  if (user.role === 'SUPER_ADMIN' || user.role === 'admin') {
    return {
      eligible: true,
      accessState: 'APPROVED',
      planId: 'admin-bypass',
      planName: 'Administrative Access',
      releasesUsedInCycle: 0,
      releasesLimit: null,
      remainingReleases: null,
      isOneTimePlan: false,
      oneTimeUsed: false,
      isUnlimited: true,
      maxTracksPerRelease: null,
      allowedReleaseTypes: ['Single', 'EP', 'Album'],
      releaseLimitLabel: 'Unlimited Releases',
      upgradeRequired: false,
      quota: { limit: null, used: 0, remaining: null },
      subscriptionStatus: 'active'
    };
  }

  if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    const reason = user.statusReason || `Your account is ${user.accountStatus}.`;
    return {
      eligible: false,
      code: 'ACCOUNT_RESTRICTED',
      blockingCode: 'ACCOUNT_RESTRICTED',
      reason,
      blockingMessage: reason,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: false,
      oneTimeUsed: false,
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: 'Account Restricted',
      upgradeRequired: false,
      quota: { limit: 0, used: 0, remaining: 0 },
      subscriptionStatus: user.accountStatus
    };
  }

  const access = evaluateArtistAccessState(user, submission);
  if (!access.isApproved) {
    const reason =
      access.state === 'AGREEMENT_PENDING'
        ? 'Your profile has been approved! Please download, sign, and upload your official Distribution Agreement to unlock uploads and account activation.'
        : access.state === 'AGREEMENT_UNDER_REVIEW'
          ? 'Your signed Distribution Agreement is under Super Admin review. Uploads and release submissions remain locked until final approval.'
          : access.state === 'AGREEMENT_REJECTED'
            ? `Your signed Distribution Agreement was rejected (${access.agreementRejectionReason || access.rejectionReason || 'Updates required'}). Please re-download, re-sign, and re-upload your agreement.`
            : access.state === 'PENDING_APPROVAL'
              ? 'Your Artist Profile is currently awaiting Super Admin approval. Uploads and release submissions remain locked until approved.'
              : access.state === 'REJECTED'
                ? `Your Artist Profile requires updates before you can upload releases. Reason: ${access.rejectionReason || 'Updates required.'}`
                : 'Please complete and submit your Artist Profile for Super Admin approval before uploading releases.';
    return {
      eligible: false,
      code: access.state,
      blockingCode: access.state,
      accessState: access.state,
      reason,
      blockingMessage: reason,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: false,
      oneTimeUsed: false,
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: 'Approval Required',
      upgradeRequired: false,
      quota: { limit: 0, used: 0, remaining: 0 },
      subscriptionStatus: dashboard.subscription?.status || 'none'
    };
  }

  const sub = dashboard.subscription;
  if (!sub) {
    const reason = 'An active paid plan or Super Admin approved First-10 promotional allocation is required before uploading a release.';
    return {
      eligible: false,
      code: 'NO_ACTIVE_PLAN',
      blockingCode: 'NO_ACTIVE_PLAN',
      accessState: 'APPROVED',
      reason,
      blockingMessage: reason,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: false,
      oneTimeUsed: false,
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: 'No Active Plan',
      upgradeRequired: true,
      quota: { limit: 0, used: 0, remaining: 0 },
      subscriptionStatus: 'none'
    };
  }

  if (sub.status === 'revoked' || sub.status === 'cancelled' || sub.status === 'expired' || sub.status === 'pending') {
    const reason = `Your distribution plan is ${sub.status}. Activate a valid plan to submit releases.`;
    return {
      eligible: false,
      code: 'PLAN_INACTIVE',
      blockingCode: 'PLAN_INACTIVE',
      reason,
      blockingMessage: reason,
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: sub.billingFrequency === 'one-time',
      oneTimeUsed: Boolean(sub.oneTimeUsed),
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: `Plan ${sub.status}`,
      upgradeRequired: true,
      quota: { limit: 0, used: 0, remaining: 0 },
      expiresAt: sub.expiresAt,
      subscriptionStatus: sub.status
    };
  }

  const nowMs = Date.now();
  const expiresMs = sub.expiresAt ? new Date(sub.expiresAt).getTime() : 0;
  if (expiresMs && expiresMs <= nowMs) {
    const reason = 'Your active plan or promotional period has expired. Please renew or select a distribution plan.';
    return {
      eligible: false,
      code: 'PLAN_EXPIRED',
      blockingCode: 'PLAN_EXPIRED',
      reason,
      blockingMessage: reason,
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: sub.billingFrequency === 'one-time',
      oneTimeUsed: Boolean(sub.oneTimeUsed),
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: 'Plan Expired',
      upgradeRequired: true,
      quota: { limit: 0, used: 0, remaining: 0 },
      expiresAt: sub.expiresAt,
      daysRemaining: 0,
      subscriptionStatus: 'expired'
    };
  }

  const isPromo = Boolean(sub.isPromotional || sub.planId === 'promo-first-10-monthly');
  const isVerifiedGrant = Boolean(
    hasPaidOrder ||
      (sub.orderId &&
        (sub.orderId.startsWith('GRANT-') || sub.orderId.startsWith('PROMO-') || sub.orderId.startsWith('order_'))) ||
      (sub.paymentId && String(sub.paymentId).trim().length > 0)
  );

  if (!isPromo && !isVerifiedGrant && sub.amount <= 0) {
    const reason = 'Distribution plan payment has not been verified.';
    return {
      eligible: false,
      code: 'PAYMENT_NOT_VERIFIED',
      blockingCode: 'PAYMENT_NOT_VERIFIED',
      reason,
      blockingMessage: reason,
      planId: sub.planId,
      planName: sub.planName,
      releasesUsedInCycle: 0,
      releasesLimit: 0,
      remainingReleases: 0,
      isOneTimePlan: sub.billingFrequency === 'one-time',
      oneTimeUsed: Boolean(sub.oneTimeUsed),
      isUnlimited: false,
      maxTracksPerRelease: 0,
      allowedReleaseTypes: [],
      releaseLimitLabel: 'Payment Pending',
      upgradeRequired: false,
      quota: { limit: 0, used: 0, remaining: 0 },
      subscriptionStatus: 'pending'
    };
  }

  const planRule = getPlanReleaseLimit(sub.planId);
  const startedMs = sub.startedAt ? new Date(sub.startedAt).getTime() : 0;

  // Count only successfully accepted submissions (never Drafts or Rejected releases),
  // bound strictly to this subscription order (with safe startedAt fallback for legacy records).
  const activeReleasesInOrder = (dashboard.releases || []).filter((r) => {
    if (r.status === 'Draft' || r.status === 'Rejected') return false;
    if (r.subscriptionOrderId && sub.orderId) {
      return r.subscriptionOrderId === sub.orderId;
    }
    if (!startedMs) return true;
    const t = new Date(r.submittedAt || Date.now()).getTime();
    return t >= startedMs;
  });

  const usedFromReleases = activeReleasesInOrder.length;
  const oneTimeMarkedUsed =
    planRule.isOneTime &&
    Boolean(sub.oneTimeUsed) &&
    (!sub.consumedReleaseId || activeReleasesInOrder.some((r) => r.id === sub.consumedReleaseId));

  const used = planRule.isOneTime ? Math.max(usedFromReleases, oneTimeMarkedUsed ? 1 : 0) : usedFromReleases;
  const { limit } = planRule;
  const daysRemaining = expiresMs ? Math.max(0, Math.ceil((expiresMs - nowMs) / 86_400_000)) : sub.daysRemaining ?? 30;
  const releaseLimitLabel = planRule.isOneTime
    ? used >= 1
      ? '1/1 Release Used'
      : '1 Release Allowed'
    : limit === null
      ? 'Unlimited Releases'
      : `${used}/${limit} Releases Used`;

  if (limit !== null && used >= limit) {
    const reason = planRule.isOneTime
      ? `Your One-Time plan (${sub.planName}) has already been used for 1 release (1/1 Release Used). Upgrade to a Monthly or Yearly plan for unlimited music releases.`
      : `You have reached the ${limit} release submission limit for ${sub.planName}. Upgrade or renew to upload more releases.`;
    return {
      eligible: false,
      code: 'RELEASE_LIMIT_REACHED',
      blockingCode: 'RELEASE_LIMIT_REACHED',
      accessState: 'APPROVED',
      reason,
      blockingMessage: reason,
      planId: sub.planId,
      planName: sub.planName,
      isPromotional: isPromo,
      promoSlotNumber: sub.promoSlotNumber,
      releasesUsedInCycle: used,
      releasesLimit: limit,
      remainingReleases: 0,
      isOneTimePlan: planRule.isOneTime,
      oneTimeUsed: planRule.isOneTime,
      isUnlimited: false,
      maxTracksPerRelease: planRule.maxTracksPerRelease,
      allowedReleaseTypes: planRule.allowedReleaseTypes,
      releaseLimitLabel,
      upgradeRequired: true,
      quota: { limit, used, remaining: 0 },
      expiresAt: sub.expiresAt,
      daysRemaining,
      subscriptionStatus: 'active'
    };
  }

  return {
    eligible: true,
    accessState: 'APPROVED',
    planId: sub.planId,
    planName: sub.planName,
    isPromotional: isPromo,
    promoSlotNumber: sub.promoSlotNumber,
    releasesUsedInCycle: used,
    releasesLimit: limit,
    remainingReleases: limit === null ? null : Math.max(0, limit - used),
    isOneTimePlan: planRule.isOneTime,
    oneTimeUsed: false,
    isUnlimited: planRule.isUnlimited,
    maxTracksPerRelease: planRule.maxTracksPerRelease,
    allowedReleaseTypes: planRule.allowedReleaseTypes,
    releaseLimitLabel,
    upgradeRequired: false,
    quota: { limit, used, remaining: limit === null ? null : Math.max(0, limit - used) },
    expiresAt: sub.expiresAt,
    daysRemaining,
    subscriptionStatus: 'active'
  };
}

export function sanitizeUserForClient(
  user: StoredUser,
  access?: ArtistAccessSummary
): Omit<StoredUser, 'passwordHash'> & {
  accountType?: 'ARTIST' | 'LABEL';
  accessState?: ArtistAccessSummary['state'];
  isProfileApproved?: boolean;
  profileCompletion?: number;
  artistAccess?: ArtistAccessSummary;
} {
  const { passwordHash: _ignored, ...rest } = user;
  const roleUpper = String(rest.role || '').trim().toUpperCase();
  if (roleUpper === 'SUPER_ADMIN') {
    rest.role = 'SUPER_ADMIN';
  } else if (roleUpper === 'LABEL') {
    rest.role = 'LABEL';
  } else if (roleUpper === 'ARTIST' && rest.role === 'ARTIST') {
    rest.role = 'ARTIST';
  }
  const accountType = resolveCanonicalAccountType(rest);
  const withAccountType =
    roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN'
      ? rest
      : { ...rest, accountType };
  if (access) {
    return {
      ...withAccountType,
      artistProfileStatus: access.rawStatus,
      accessState: access.state,
      isProfileApproved: access.isApproved,
      profileCompletion: access.completionPercent,
      artistAccess: access
    };
  }
  return withAccountType;
}
