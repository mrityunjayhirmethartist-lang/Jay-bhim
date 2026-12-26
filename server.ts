import express from 'express';
import path from 'path';
import crypto from 'crypto';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import multer from 'multer';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { generateRoyaltyForecast } from './src/utils/mlForecasting';
import { ForecastModelType, ForecastScenario, CombinedChartPoint } from './src/types';
import {
  initDatabase,
  isDatabaseEnabled,
  getDbPool,
  dbUpsertUser,
  dbDeleteUserByEmail,
  dbSaveOtp,
  dbDeleteOtp,
  dbSaveSession,
  dbDeleteSession,
  dbSaveDashboard,
  dbSaveOrder,
  dbSaveNotification,
  dbSaveAuditLog,
  dbSavePlatformSetting,
  dbGetAllPlatformSettings,
  dbSaveLedgerEntry,
  dbSavePayoutRequest,
  dbSyncAndListPromotions
} from './server/db';
import { registerDocumentRoutes } from './server/documents';
import { registerYoutubeRoutes } from './server/youtube';
import { saveUploadedMedia, getStoredMedia, getStorageProviderName } from './server/storage';
import {
  registerSuperAdminRoutes,
  DEFAULT_PLATFORM_SETTINGS,
  PlatformSettings
} from './server/superAdmin';
import { registerCommandCenterRoutes, recordAdminSessionMeta } from './server/commandCenter';
import {
  registerArtistOnboardingAndFinanceRoutes,
  evaluateReleaseUploadEligibility,
  getPlanSubmissionQuota,
  computeRealFinancialSummary,
  computeArtistProfileCompletion,
  type ArtistProfilePayload,
  type ArtistProfileStatus
} from './server/artistOnboardingAndFinance';
import {
  DEFAULT_AI_SETTINGS,
  AiServiceSettings,
  AiReviewJob,
  AiReviewResult,
  enqueueAiReviewJob
} from './server/ai/reviewQueue';
import { registerAiRoutes } from './server/ai/routes';
import {
  registerAiAutomationRoutes,
  hydrateAiAutomationState,
  processSupportTicketWithAi,
  getAiAutomationSettings
} from './server/aiAutomation';
import {
  getSafeEmailDiagnostics,
  logEmailStartupDiagnostics,
  sendAppsScriptOtpEmail,
  OFFICIAL_DOMAIN,
  OFFICIAL_SENDER_NAME,
  OFFICIAL_COMPANY_EMAIL,
  OFFICIAL_SUPPORT_EMAIL
} from './server/appsScriptEmail';
import {
  filterMonthlyRoyalties,
  generateRoyaltyCsv,
  generateRoyaltyPdfBuffer
} from './server/royaltyReportExport';
import {
  OTP_EXPIRY_SECONDS,
  OTP_COOLDOWN_SECONDS,
  OTP_MAX_ATTEMPTS,
  checkOtpCooldown,
  checkOtpRequestQuota,
  recordOtpRequest,
  createOtpRecord,
  verifyOtpSubmission,
  type OtpPurpose,
  type OtpRecord
} from './server/otpSecurity';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Local dev upload folders (production uses S3-compatible object storage or PostgreSQL persistent storage)
const audioUploadDir = path.join(__dirname, 'uploads', 'audio');
const artworkUploadDir = path.join(__dirname, 'uploads', 'artwork');
const localKycDir = path.join(__dirname, 'uploads', 'kyc');
const localLyricsDir = path.join(__dirname, 'uploads', 'lyrics');
const localEvidenceDir = path.join(__dirname, 'uploads', 'evidence');
const localProfileDir = path.join(__dirname, 'uploads', 'profiles');
if (process.env.NODE_ENV !== 'production') {
  fs.mkdirSync(audioUploadDir, { recursive: true });
  fs.mkdirSync(artworkUploadDir, { recursive: true });
  fs.mkdirSync(localKycDir, { recursive: true });
  fs.mkdirSync(localLyricsDir, { recursive: true });
  fs.mkdirSync(localEvidenceDir, { recursive: true });
  fs.mkdirSync(localProfileDir, { recursive: true });
}

const app = express();
app.set('trust proxy', 1); // Required behind Render / Netlify reverse proxies for rate limiting
const PORT = Number(process.env.PORT) || 3000;

// ======================== CORS CONFIGURATION (NETLIFY + CUSTOM DOMAINS + LOCALHOST) ========================
const extraAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter((o) => /^https:\/\//i.test(o));

const configuredOrigins = [
  process.env.FRONTEND_URL,
  process.env.APP_URL,
  process.env.ADMIN_LOGIN_URL,
  ...extraAllowedOrigins,
  'https://naadferry.online',
  'https://www.naadferry.online',
  'https://admin.naadferry.online',
  'https://rudraatmamusic.netlify.app',
  'https://rudraatma-music.netlify.app',
  'https://rudraatmamusic.com',
  'https://www.rudraatmamusic.com',
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173'
]
  .filter((o): o is string => Boolean(o && o.trim()))
  .map(o => o.trim().replace(/\/+$/, ''));

function isOriginAllowed(origin?: string): boolean {
  if (!origin) return true;
  const cleanOrigin = origin.trim().replace(/\/+$/, '');
  if (
    configuredOrigins.includes(cleanOrigin) ||
    /^https:\/\/rudraatma[^.]*\.(netlify\.app|onrender\.com)$/i.test(cleanOrigin) ||
    /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/i.test(cleanOrigin) ||
    cleanOrigin === 'https://aistudio.google.com'
  ) {
    return true;
  }
  if (
    process.env.NODE_ENV !== 'production' &&
    (cleanOrigin.startsWith('http://localhost:') || cleanOrigin.startsWith('http://127.0.0.1:'))
  ) {
    return true;
  }
  return false;
}

const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    console.warn(`[CORS Blocked] Rejected request from origin: ${origin}`);
    const err: any = new Error(`CORS policy blocked origin: ${origin}`);
    err.status = 403;
    return callback(err);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  exposedHeaders: ['Content-Disposition', 'X-RateLimit-Limit', 'X-RateLimit-Remaining'],
  maxAge: 86400,
  optionsSuccessStatus: 204
});

app.use(corsMiddleware);
app.options('*', corsMiddleware);

export interface ServerLogEntry {
  id: string;
  level: 'warn' | 'error';
  source: string;
  method?: string;
  path?: string;
  statusCode?: number;
  message: string;
  timestamp: string;
}

const recentServerLogs: ServerLogEntry[] = [];
function pushServerLog(entry: Omit<ServerLogEntry, 'id' | 'timestamp'>) {
  recentServerLogs.unshift({
    ...entry,
    id: 'srv_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex'),
    timestamp: new Date().toISOString()
  });
  if (recentServerLogs.length > 200) recentServerLogs.length = 200;
}

// Prevent browser/proxy caching of authentication and private dashboard API responses
app.use(['/api/auth', '/api/dashboard', '/api/admin', '/api/super-admin', '/api/notifications', '/api/youtube'], (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Production-safe request error diagnostic logger (never logs passwords, OTPs, tokens, or secrets)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    if (res.statusCode >= 500) {
      pushServerLog({
        level: 'error',
        source: 'http-server',
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        message: `HTTP ${res.statusCode} on ${req.method} ${req.path} (${Date.now() - start}ms)`
      });
    } else if (
      (req.path.startsWith('/api/auth/') || req.path.startsWith('/api/super-admin/')) &&
      res.statusCode >= 400
    ) {
      const msg = `[Auth Diagnostic] ${req.method} ${req.path} -> HTTP ${res.statusCode} (${Date.now() - start}ms) origin=${req.headers.origin || 'same-origin'}`;
      console.warn(msg);
      if (res.statusCode === 401 || res.statusCode === 403 || res.statusCode === 429) {
        pushServerLog({
          level: 'warn',
          source: 'auth-guard',
          method: req.method,
          path: req.path,
          statusCode: res.statusCode,
          message: `Blocked ${req.method} ${req.path} with HTTP ${res.statusCode}`
        });
      }
    }
  });
  next();
});

app.use(express.json({
  verify: (req: any, _res, buf) => {
    req.rawBody = buf;
  }
}));

// Never publicly expose private KYC or copyright evidence directories in local static uploads
app.use('/uploads', (req, res, next) => {
  const norm = req.path.toLowerCase();
  if (norm.startsWith('/kyc') || norm.startsWith('/evidence')) {
    return res.status(403).json({ error: 'Direct public access to private documents is forbidden.' });
  }
  next();
});
if (process.env.NODE_ENV !== 'production') {
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
}

// Health check endpoint for Render & monitoring (verifies live PostgreSQL connectivity)
app.get('/api/health', async (_req, res) => {
  let dbStatus: 'postgresql' | 'in-memory-dev' | 'error' = isDatabaseEnabled() ? 'postgresql' : 'in-memory-dev';
  let dbLatencyMs: number | undefined;

  if (isDatabaseEnabled()) {
    const start = Date.now();
    try {
      await getDbPool().query('SELECT 1');
      dbLatencyMs = Date.now() - start;
    } catch (err: any) {
      dbStatus = 'error';
      return res.status(503).json({
        status: 'error',
        service: 'rudraatma-music-api',
        environment: process.env.NODE_ENV || 'development',
        database: 'error',
        error: 'Database health check failed.',
        storage: getStorageProviderName(),
        timestamp: new Date().toISOString()
      });
    }
  } else if (process.env.NODE_ENV === 'production' && !process.env.K_SERVICE) {
    return res.status(503).json({
      status: 'error',
      service: 'rudraatma-music-api',
      environment: 'production',
      database: 'disconnected',
      error: 'PostgreSQL database is not connected in production.',
      storage: getStorageProviderName(),
      timestamp: new Date().toISOString()
    });
  }

  return res.json({
    status: 'ok',
    service: 'rudraatma-music-api',
    environment: process.env.NODE_ENV || 'development',
    database: dbStatus,
    ...(typeof dbLatencyMs === 'number' ? { dbLatencyMs } : {}),
    storage: getStorageProviderName(),
    timestamp: new Date().toISOString()
  });
});

// Rate limiter for authentication endpoints (20 requests per 15 min per IP)
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication requests from this IP. Please wait 15 minutes and try again.' }
});

// Audio Multer Setup (memoryStorage so files persist to S3 or PostgreSQL, never ephemeral Render disk)
const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 150 * 1024 * 1024 }, // 150MB limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.wav', '.flac', '.mp3'];
    const allowedMimes = [
      'audio/wav',
      'audio/x-wav',
      'audio/wave',
      'audio/flac',
      'audio/x-flac',
      'audio/mpeg',
      'audio/mp3'
    ];
    if (allowedExts.includes(ext) || allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid audio file format. Only WAV, FLAC, and MP3 files are permitted for release submissions.'));
    }
  }
});

// Artwork & Artist Photo Multer Setup (memoryStorage so files persist to S3 or PostgreSQL)
const artworkUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB limit
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedExts.includes(ext) && allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid image format. Only high-resolution JPG, PNG, or WEBP images are accepted.'));
    }
  }
});

// ======================== COMPANY TRANSACTIONAL EMAIL CONFIGURATION ========================
export const OFFICIAL_SENDER_EMAIL = 'no-reply@naadferry.online';

// Email delivery helper via Google Apps Script MailApp Web App (server-to-server HTTPS POST)
async function sendEmailOtp(
  toEmail: string,
  code: string,
  purpose: 'signup' | 'login' | 'reset' = 'signup'
): Promise<{
  success: boolean;
  delivered: boolean;
  missingConfig?: boolean;
  error?: string;
  sender: string;
  senderAddress: string;
}> {
  const result = await sendAppsScriptOtpEmail({
    email: toEmail,
    otp: code,
    purpose
  });

  return {
    success: result.success,
    delivered: result.delivered,
    missingConfig: result.missingConfig,
    error: result.error,
    sender: result.sender,
    senderAddress: result.senderAddress
  };
}

function hashString(str: string): string {
  return crypto.createHash('sha256').update(str).digest('hex');
}

const BCRYPT_ROUNDS = 12;

async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/**
 * Verifies a password against bcrypt (preferred) or legacy SHA-256 hash.
 * If legacy SHA-256 matches, automatically upgrades user.passwordHash to bcrypt and persists to PostgreSQL.
 */
async function verifyAndUpgradePassword(user: StoredUser, plainPassword: string): Promise<boolean> {
  if (!user.passwordHash) return false;
  if (user.passwordHash.startsWith('$2a$') || user.passwordHash.startsWith('$2b$') || user.passwordHash.startsWith('$2y$')) {
    return bcrypt.compare(plainPassword, user.passwordHash);
  }
  // Legacy SHA-256 migration path (preserves existing accounts seamlessly)
  if (hashString(plainPassword) === user.passwordHash) {
    user.passwordHash = await hashPassword(plainPassword);
    await dbUpsertUser(user);
    return true;
  }
  return false;
}

// ======================== DATA SCHEMAS ========================

export interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  country: string;
  passwordHash: string;
  role: 'artist' | 'label_manager' | 'admin' | 'SUPER_ADMIN';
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

export type StoredOtp = OtpRecord;

export const SESSION_IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes idle expiry
export const SESSION_ABSOLUTE_MAX_MS = 4 * 60 * 60 * 1000; // Hard 4-hour cap (non-persistent)

export interface Session {
  token: string;
  userId: string;
  expiresAt: number;
  createdAt?: number;
  lastSeenAt?: number;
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
  expires_at: number; // 48 hours from creation in ms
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

// In-Memory Storage
const users: Map<string, StoredUser> = new Map();
const signupOtps: Map<string, StoredOtp> = new Map();
const loginOtps: Map<string, StoredOtp> = new Map();
const resetOtps: Map<string, StoredOtp> = new Map();
const otps = signupOtps; // Alias for backward compatibility
const failedLoginAttempts: Map<string, { count: number; lockedUntil: number; lastAttempt: number }> = new Map();
const sessions: Map<string, Session> = new Map();
const passwordResetTokens: Map<string, { email: string; expiresAt: number }> = new Map();
const contactSubmissions: Array<{ id: string; name: string; email: string; subject: string; message: string; date: string }> = [];
const artistFeedbacks: Array<{ id: string; name: string; email: string; role: string; feedback: string; rating: number; date: string }> = [];
const auditLogs: AuditLog[] = [];
const notifications: Map<string, StoredNotification> = new Map();

// Razorpay Payment Schemas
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
  status: 'created' | 'paid' | 'failed' | 'cancelled';
  recurringConsent: boolean;
  autoRenew: boolean;
  paymentId?: string;
  signature?: string;
  failureReason?: string;
  createdAt: string;
  paidAt?: string;
  isTestMode: boolean;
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
  autoRenew: boolean;
  cancelledAt?: string;
  revokedAt?: string;
  revocationReason?: string;
  paymentStatus?: string;
  daysRemaining?: number;
  isPromotional?: boolean;
  promoSlotNumber?: number;
  oneTimeUsed?: boolean;
  oneTimeUsedAt?: string;
  consumedReleaseId?: string;
}

const razorpayOrders: Map<string, RazorpayOrderRecord> = new Map();
const processedWebhookEvents: Set<string> = new Set();
const recentOrderAttempts: Map<string, number> = new Map();

export interface PlanDefinition {
  id: string;
  name: string;
  type: 'one-time' | 'monthly' | 'annual';
  priceINR: number;
  amountPaise: number;
  billingText: string;
  allowance: string;
  description: string;
  isSubscription: boolean;
  validityDays: number;
  enabled: boolean;
  features: string[];
}

// Plan Catalog definition (server source of truth - exact prices specified by user)
export const PLAN_CATALOG: Record<string, PlanDefinition> = {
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

// Dev-only Test/Demo Seed Users (explicitly flagged isTestUser so production KPIs isolate them)
const demoUserId = 'usr_demo_8821';
const adminUserId = 'usr_admin_001';
if (process.env.NODE_ENV !== 'production') {
  users.set('demo@rudraatmamusic.com', {
    id: demoUserId,
    fullName: 'Aarav Mehta (Demo)',
    email: 'demo@rudraatmamusic.com',
    country: 'India',
    passwordHash: bcrypt.hashSync('Password123!', 10),
    role: 'artist',
    isActive: true,
    isTestUser: true,
    selectedPlanId: 'growth-monthly',
    createdAt: '2026-01-10T08:00:00.000Z'
  } as any);

  users.set('admin@rudraatmamusic.com', {
    id: adminUserId,
    fullName: 'Rudra Admin Desk (Demo)',
    email: 'admin@rudraatmamusic.com',
    country: 'India',
    passwordHash: bcrypt.hashSync('AdminPass123!', 10),
    role: 'admin',
    isActive: true,
    isTestUser: true,
    createdAt: '2025-12-01T00:00:00.000Z'
  } as any);
}

// Royalty Analytics Data Schemas
export interface MonthlyRoyaltyData {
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

export interface DspRoyaltyShareData {
  name: string;
  royalties: number;
  streams: number;
  percentage: number;
  color: string;
}

export interface TrackRoyaltyData {
  id: string;
  title: string;
  artist: string;
  streams: number;
  royalties: number;
  topPlatform: string;
}

// User Dashboard Data Record
interface UserDashboardData {
  labels: Array<{ id: string; name: string; code: string; status: 'Approved' | 'Pending' | 'Rejected'; catalogCount: number; date: string }>;
  releases: StoredRelease[];
  artists: Array<{ id: string; name: string; primaryGenre: string; spotifyId?: string; appleMusicId?: string; releasesCount: number }>;
  tickets: Array<{ id: string; subject: string; category: string; priority: 'Low' | 'Medium' | 'High'; status: 'Open' | 'Pending' | 'Resolved'; updatedAt: string; messages: Array<{ sender: string; text: string; time: string }> }>;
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
  requests: Array<{ id: string; type: 'Metadata Correction' | 'Takedown' | 'Artist Name Update' | 'Other'; details: string; status: 'Under Review' | 'Completed' | 'Pending'; date: string }>;
  transactions: Array<{ id: string; type: 'Credit' | 'Debit' | 'Payout' | 'Refund'; amount: number; description: string; status: 'Completed' | 'Processing'; reference: string; date: string }>;
  balance: number;
  lastPayout: number;
  planId: string;
  subscription?: UserSubscriptionInfo;
  teamMembers: Array<{ id: string; name: string; email: string; role: string; status: string }>;
  monthlyRoyalties: MonthlyRoyaltyData[];
  dspBreakdown: DspRoyaltyShareData[];
  topTracks: TrackRoyaltyData[];
}

const userDashboards: Map<string, UserDashboardData> = new Map();

// Dev-only demo user dashboard data (strictly isolated to non-production dev environments)
if (process.env.NODE_ENV !== 'production') {
  userDashboards.set(demoUserId, {
    labels: [
      { id: 'lbl-101', name: 'Rudra Sounds Records', code: 'RSR-01', status: 'Approved', catalogCount: 2, date: '2026-01-15' },
      { id: 'lbl-102', name: 'Aarav Music Works', code: 'AMW-02', status: 'Approved', catalogCount: 1, date: '2026-02-10' }
    ],
    releases: [
      {
        id: 'rel-201',
        userId: demoUserId,
        title: 'Midnight Ragas in Blue',
        artist: 'Aarav Mehta',
        label: 'Rudra Sounds Records',
        upc: '8901234567891',
        type: 'Single',
        status: 'Approved',
        language: 'Hindi',
        primaryGenre: 'Fusion / Ambient',
        releaseDate: '2026-03-01',
        tracks: [
          { trackNumber: 1, title: 'Midnight Ragas in Blue', isrc: 'IN-RUD-26-0001', primaryArtist: 'Aarav Mehta', composer: 'Aarav Mehta', lyricist: 'Traditional', explicit: false }
        ],
        copyrightOwner: 'Rudra Sounds Records',
        copyrightYear: 2026,
        recordingOwner: 'Aarav Mehta',
        territories: 'Worldwide',
        rightsConfirmed: true,
        submittedAt: '2026-02-10T14:30:00.000Z',
        lastReviewedAt: '2026-02-12T16:00:00.000Z',
        adminReviewNotes: 'Audio verified (24-bit 48kHz WAV). Clean mastering. Artwork 3000x3000px passes all QC specs.'
      },
      {
        id: 'rel-202',
        userId: demoUserId,
        title: 'Urban Monsoon EP',
        artist: 'Aarav Mehta ft. Neha',
        label: 'Aarav Music Works',
        upc: '8901234567892',
        type: 'EP',
        status: 'Under Review',
        language: 'Hindi',
        primaryGenre: 'Contemporary Indian',
        releaseDate: '2026-04-20',
        tracks: [
          { trackNumber: 1, title: 'Rain Clouds Awakening', isrc: 'IN-RUD-26-0002', primaryArtist: 'Aarav Mehta', composer: 'Aarav Mehta', lyricist: 'Aarav Mehta', explicit: false },
          { trackNumber: 2, title: 'Streets in Chai Mist', isrc: 'IN-RUD-26-0003', primaryArtist: 'Aarav Mehta', composer: 'Aarav Mehta', lyricist: 'Neha V.', explicit: false },
          { trackNumber: 3, title: 'Thunderclap Horizon', isrc: 'IN-RUD-26-0004', primaryArtist: 'Aarav Mehta', composer: 'Aarav Mehta', lyricist: 'Aarav Mehta', explicit: false },
          { trackNumber: 4, title: 'Evening Petrichor', isrc: 'IN-RUD-26-0005', primaryArtist: 'Aarav Mehta', composer: 'Aarav Mehta', lyricist: 'Neha V.', explicit: false }
        ],
        copyrightOwner: 'Aarav Music Works',
        copyrightYear: 2026,
        recordingOwner: 'Aarav Mehta',
        territories: 'Worldwide',
        rightsConfirmed: true,
        submittedAt: '2026-03-20T10:00:00.000Z'
      }
    ],
  artists: [
    { id: 'art-301', name: 'Aarav Mehta', primaryGenre: 'Contemporary Fusion / Ambient', spotifyId: '4Xaarav9021', releasesCount: 2 },
    { id: 'art-302', name: 'Neha V.', primaryGenre: 'Classical Vocal', releasesCount: 1 }
  ],
  tickets: [
    {
      id: 'TCK-401',
      subject: 'ISRC Assignment Confirmation for EP',
      category: 'Metadata',
      priority: 'Medium',
      status: 'Resolved',
      updatedAt: '2026-03-25',
      messages: [
        { sender: 'Aarav Mehta', text: 'Hello, I wanted to verify the generated ISRCs for tracks 2 and 3 on Urban Monsoon EP.', time: '2026-03-24 10:14' },
        { sender: 'Naadferry Support', text: 'Confirmed! The ISRCs have been assigned and locked for metadata delivery.', time: '2026-03-25 11:30' }
      ]
    }
  ],
  smartLinks: [
    {
      id: 'sml-501',
      title: 'Midnight Ragas in Blue',
      artist: 'Aarav Mehta',
      slug: 'midnight-ragas',
      clicks: 342,
      coverUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
      genre: 'Contemporary Fusion',
      releaseDate: '2026-03-01',
      description: 'The hypnotic studio single blending Indian classical sitar ragas with modern ambient sub-bass. Out now worldwide on all major platforms.',
      createdAt: '2026-03-01',
      stores: {
        spotify: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
        apple: 'https://music.apple.com/in/album/midnight-ragas/173928190',
        youtube: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
        amazon: 'https://music.amazon.in/albums/B09XYZ888',
        jiosaavn: 'https://www.jiosaavn.com/song/midnight-ragas/X12345',
        wynk: 'https://wynk.in/music/song/midnight-ragas/sr_123',
        gaana: 'https://gaana.com/song/midnight-ragas'
      }
    },
    {
      id: 'sml-502',
      title: 'Urban Monsoon EP',
      artist: 'Aarav Mehta ft. Neha',
      slug: 'urban-monsoon',
      clicks: 189,
      coverUrl: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?w=600&auto=format&fit=crop&q=80',
      genre: 'Contemporary Indian',
      releaseDate: '2026-04-20',
      description: 'Four evocative acoustic soundscapes capturing the rain-washed streets of Mumbai and Delhi.',
      createdAt: '2026-03-20',
      stores: {
        spotify: 'https://open.spotify.com/album/37i9dQZF1DX4WYpdgoIcn6',
        apple: 'https://music.apple.com/in/album/urban-monsoon-ep/184920192',
        youtube: 'https://music.youtube.com/playlist?list=OLAK5uy_k',
        amazon: 'https://music.amazon.in/albums/B09ABC777',
        jiosaavn: 'https://www.jiosaavn.com/album/urban-monsoon-ep/Y98765'
      }
    }
  ],
  requests: [
    { id: 'req-601', type: 'Metadata Correction', details: 'Update featured artist credit spelling on Track 3', status: 'Completed', date: '2026-03-12' }
  ],
  transactions: [],
  balance: 0,
  lastPayout: 0,
  planId: 'growth-monthly',
  subscription: {
    status: 'active',
    planId: 'growth-monthly',
    planName: 'Growth Monthly',
    billingFrequency: 'monthly',
    startedAt: '2026-02-01T00:00:00.000Z',
    renewsAt: '2026-04-01',
    orderId: 'order_demo_1001',
    paymentId: 'pay_demo_984120',
    amount: 200,
    autoRenew: true
  },
  teamMembers: [
    { id: 'tm-1', name: 'Aarav Mehta', email: 'demo@rudraatmamusic.com', role: 'Owner', status: 'Active' }
  ],
  monthlyRoyalties: [],
  dspBreakdown: [],
  topTracks: []
  });

  // Dev-only sample notification
  const initialNotificationId = 'notif_init_001';
  notifications.set(initialNotificationId, {
    id: initialNotificationId,
    recipient_user_id: demoUserId,
    release_id: 'rel-201',
    notification_type: 'approved',
    title: 'Congratulations!',
    message: 'Your song has been approved! Your release has passed our review. You can check its status and view the next steps in your dashboard.',
    admin_reason: 'Audio quality and metadata approved.',
    release_title: 'Midnight Ragas in Blue',
    artist_name: 'Aarav Mehta',
    created_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    expires_at: Date.now() + (48 - 4) * 3600 * 1000
  });
}

function createEphemeralSession(userId: string, prefix = 'sess_'): Session {
  const now = Date.now();
  return {
    token: prefix + crypto.randomBytes(28).toString('hex'),
    userId,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_IDLE_TIMEOUT_MS
  };
}

// Helper for session token (ephemeral active session with idle + absolute expiry)
function getAuthenticatedUser(req: express.Request): StoredUser | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.split(' ')[1];
  const session = sessions.get(token);
  if (!session) return null;
  const now = Date.now();
  const createdAt = session.createdAt || now;
  if (now > session.expiresAt || now > createdAt + SESSION_ABSOLUTE_MAX_MS) {
    sessions.delete(token);
    void dbDeleteSession(token);
    return null;
  }
  for (const user of users.values()) {
    if (user.id === session.userId) {
      if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
        sessions.delete(token);
        void dbDeleteSession(token);
        return null;
      }
      // Slide idle expiration within the hard absolute session cap while user actively browses
      session.lastSeenAt = now;
      session.expiresAt = Math.min(now + SESSION_IDLE_TIMEOUT_MS, createdAt + SESSION_ABSOLUTE_MAX_MS);
      return user;
    }
  }
  return null;
}

function getUserDashboard(userId: string): UserDashboardData {
  if (!userDashboards.has(userId)) {
    // Strictly zeroed real-data initialization (ZERO fake balances, royalties, plans, or transactions)
    userDashboards.set(userId, {
      labels: [],
      releases: [],
      artists: [],
      tickets: [],
      smartLinks: [],
      requests: [],
      transactions: [],
      balance: 0,
      lastPayout: 0,
      planId: '',
      subscription: undefined,
      teamMembers: [],
      monthlyRoyalties: [],
      dspBreakdown: [],
      topTracks: []
    });
  }

  const dashboard = userDashboards.get(userId)!;

  // Enforce automatic expiration check on active subscriptions (paid or promotional)
  if (dashboard.subscription && (dashboard.subscription.status === 'active' || dashboard.subscription.status === 'cancelled')) {
    const exp = dashboard.subscription.expiresAt || dashboard.subscription.renewsAt;
    if (exp) {
      const expTime = new Date(exp).getTime();
      if (expTime <= Date.now()) {
        dashboard.subscription.status = 'expired';
        dashboard.subscription.daysRemaining = 0;
      } else {
        dashboard.subscription.daysRemaining = Math.max(1, Math.ceil((expTime - Date.now()) / (1000 * 3600 * 24)));
      }
    }
  }

  return dashboard;
}

// Find release across all users
function findReleaseById(releaseId: string): { release: StoredRelease; dashboard: UserDashboardData } | null {
  for (const dashboard of userDashboards.values()) {
    const r = dashboard.releases.find(x => x.id === releaseId);
    if (r) return { release: r, dashboard };
  }
  return null;
}

// ======================== AUTH ROUTES (6-DIGIT CSPRNG OTP, 10-MIN EXPIRY, 2FA LOGIN) ========================

app.post('/api/auth/register', authRateLimiter, async (req, res) => {
  const { fullName, email, country, password, confirmPassword, termsAccepted, selectedPlanId } = req.body;

  if (!fullName || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: 'Full name, email address, and password are required.' });
  }

  if (!termsAccepted) {
    return res.status(400).json({ error: 'You must agree to the Terms & Conditions and Privacy Policy.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Password and Confirm Password do not match.' });
  }

  const existing = users.get(normalizedEmail);
  if (existing && existing.isActive) {
    return res.status(409).json({ error: 'An account with this email address already exists. Please log in or reset your password.' });
  }

  // Enforce 60-second resend cooldown on repeated unverified signup attempts
  const existingSignupOtp = signupOtps.get(normalizedEmail);
  const cooldownCheck = checkOtpCooldown(existingSignupOtp);
  if (!cooldownCheck.allowed) {
    return res.status(429).json({
      error: `Please wait ${cooldownCheck.remainingSeconds} seconds before requesting a new verification code.`
    });
  }

  // Prevent excessive OTP generation requests for the same email
  const quotaCheck = checkOtpRequestQuota(normalizedEmail, 'signup');
  if (!quotaCheck.allowed) {
    return res.status(429).json({
      error: `Too many verification code requests for this email. Please wait ${Math.ceil(quotaCheck.retryAfterSeconds / 60)} minute(s) before trying again.`
    });
  }

  // Invalidate any previous signup OTP immediately before creating a fresh one
  signupOtps.delete(normalizedEmail);
  await dbDeleteOtp(normalizedEmail, 'signup');

  const userId = existing ? existing.id : 'usr_' + crypto.randomBytes(6).toString('hex');
  const passwordHash = await hashPassword(password);
  const newUser: StoredUser = {
    id: userId,
    fullName: fullName.trim(),
    email: normalizedEmail,
    country: (country || 'India').trim(),
    passwordHash,
    role: 'artist',
    isActive: false, // Activated ONLY after verified 6-digit OTP
    selectedPlanId: selectedPlanId || 'growth-monthly',
    createdAt: new Date().toISOString()
  };
  users.set(normalizedEmail, newUser);
  await dbUpsertUser(newUser);

  // Cryptographically secure 6-digit OTP, salted hash, 10-minute expiration
  const { code: otpCode, record: otpData } = createOtpRecord({
    email: normalizedEmail,
    purpose: 'signup'
  });

  recordOtpRequest(normalizedEmail, 'signup');
  signupOtps.set(normalizedEmail, otpData);
  await dbSaveOtp(otpData);

  // Dispatch signup OTP via Google Apps Script MailApp HTTPS relay
  const emailResult = await sendEmailOtp(normalizedEmail, otpCode, 'signup');
  if (!emailResult.delivered) {
    signupOtps.delete(normalizedEmail);
    await dbDeleteOtp(normalizedEmail, 'signup');
    return res.status(emailResult.missingConfig ? 503 : 502).json({
      success: false,
      smtpDelivered: false,
      smtpConfigured: !emailResult.missingConfig,
      error: emailResult.error || 'Unable to send verification code email. Please try again later.'
    });
  }

  return res.json({
    success: true,
    message: `A 6-digit verification code has been dispatched to ${normalizedEmail} from ${emailResult.sender}.`,
    email: normalizedEmail,
    senderEmail: emailResult.senderAddress,
    smtpDelivered: true,
    smtpConfigured: true,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

async function verifySignupOtpInternal(_req: express.Request, res: express.Response, normalizedEmail: string, code: string) {
  const verification = await verifyOtpSubmission({
    email: normalizedEmail,
    purpose: 'signup',
    enteredCode: code,
    otpMap: signupOtps,
    saveOtp: dbSaveOtp,
    deleteOtp: dbDeleteOtp,
    missingMessage: 'No active verification code was requested for this email. Please sign up or resend code.',
    expiredMessage: 'This verification code has expired (10-minute limit). Please request a fresh code.',
    lockedMessage: `Too many incorrect attempts (maximum ${OTP_MAX_ATTEMPTS} attempts reached). For your security, this code has been invalidated. Please request a new verification code.`,
    invalidPrefix: 'Invalid verification code'
  });

  if (!verification.ok) {
    return res.status(verification.status).json({ error: verification.error });
  }

  const user = users.get(normalizedEmail);
  if (!user) return res.status(404).json({ error: 'Account record not found.' });

  // Activate account
  user.isActive = true;
  await dbUpsertUser(user);
  const dashboard = getUserDashboard(user.id);
  await dbSaveDashboard(user.id, dashboard);

  const sessionRecord = createEphemeralSession(user.id, 'sess_');
  const sessionToken = sessionRecord.token;
  sessions.set(sessionToken, sessionRecord);

  return res.json({
    success: true,
    message: 'Account verified and activated successfully.',
    token: sessionToken,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      country: user.country,
      role: user.role,
      selectedPlanId: user.selectedPlanId
    }
  });
}

// Verify Registration OTP & Activate Account
app.post('/api/auth/verify-otp', authRateLimiter, async (req, res) => {
  const { email, code, type } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Email and 6-digit verification code are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (type === 'reset') {
    return res.status(400).json({ error: 'Password reset codes must be verified on the password reset endpoint.' });
  }

  // Enforce purpose-bound verification when type is explicitly provided
  if (type === 'login') {
    return verifyLoginOtpInternal(req, res, normalizedEmail, code);
  }
  if (type === 'signup') {
    return verifySignupOtpInternal(req, res, normalizedEmail, code);
  }

  // Backward-compatible fallback only when type is omitted
  if (!signupOtps.has(normalizedEmail) && loginOtps.has(normalizedEmail)) {
    return verifyLoginOtpInternal(req, res, normalizedEmail, code);
  }

  return verifySignupOtpInternal(req, res, normalizedEmail, code);
});

// Change Registration Email before account activation
app.post('/api/auth/change-registration-email', authRateLimiter, async (req, res) => {
  const { oldEmail, newEmail } = req.body;
  if (!oldEmail || !newEmail) {
    return res.status(400).json({ error: 'Both current email and new email are required.' });
  }

  const normalizedOld = oldEmail.trim().toLowerCase();
  const normalizedNew = newEmail.trim().toLowerCase();

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(normalizedNew)) {
    return res.status(400).json({ error: 'Please enter a valid new email address.' });
  }

  if (normalizedOld === normalizedNew) {
    return res.status(400).json({ error: 'The new email address is identical to the current one.' });
  }

  // Check if new email already belongs to an active user
  const existingActive = users.get(normalizedNew);
  if (existingActive && existingActive.isActive) {
    return res.status(409).json({ error: 'An active account with this email already exists. Please log in.' });
  }

  // Find the unverified user record
  const oldUser = users.get(normalizedOld);
  if (!oldUser) {
    return res.status(404).json({ error: 'No pending registration found for the specified email.' });
  }

  if (oldUser.isActive) {
    return res.status(400).json({ error: 'This account is already activated. Please log in.' });
  }

  // Enforce 60-second cooldown & excessive request protection before dispatching another OTP
  const oldOtp = signupOtps.get(normalizedOld);
  const cooldownCheck = checkOtpCooldown(oldOtp);
  if (!cooldownCheck.allowed) {
    return res.status(429).json({
      error: `Please wait ${cooldownCheck.remainingSeconds} seconds before requesting a new verification code.`
    });
  }

  const quotaCheck = checkOtpRequestQuota(normalizedNew, 'signup');
  if (!quotaCheck.allowed) {
    return res.status(429).json({
      error: `Too many verification code requests for this email. Please wait ${Math.ceil(quotaCheck.retryAfterSeconds / 60)} minute(s) before trying again.`
    });
  }

  // Migrate user record to new email & invalidate any previous OTPs for both emails
  users.delete(normalizedOld);
  signupOtps.delete(normalizedOld);
  signupOtps.delete(normalizedNew);
  await dbDeleteUserByEmail(normalizedOld);
  await dbDeleteOtp(normalizedOld, 'signup');
  await dbDeleteOtp(normalizedNew, 'signup');

  const updatedUser: StoredUser = {
    ...oldUser,
    email: normalizedNew
  };
  users.set(normalizedNew, updatedUser);
  await dbUpsertUser(updatedUser);

  // Generate fresh 6-digit OTP (10-minute expiration, salted hash)
  const { code: freshCode, record: newOtpData } = createOtpRecord({
    email: normalizedNew,
    purpose: 'signup'
  });

  recordOtpRequest(normalizedNew, 'signup');
  signupOtps.set(normalizedNew, newOtpData);
  await dbSaveOtp(newOtpData);

  const emailResult = await sendEmailOtp(normalizedNew, freshCode, 'signup');

  console.log(`[Naadferry Music Email Change] Migrated registration from ${normalizedOld} to ${normalizedNew}.`);

  if (!emailResult.delivered) {
    signupOtps.delete(normalizedNew);
    await dbDeleteOtp(normalizedNew, 'signup');
    return res.status(emailResult.missingConfig ? 503 : 502).json({
      success: false,
      smtpDelivered: false,
      smtpConfigured: !emailResult.missingConfig,
      error: emailResult.error || 'Email updated, but verification code delivery failed.'
    });
  }

  return res.json({
    success: true,
    email: normalizedNew,
    message: `Email address updated. A fresh 6-digit verification code has been dispatched to ${normalizedNew} from ${emailResult.sender}.`,
    senderEmail: emailResult.senderAddress,
    replyTo: OFFICIAL_COMPANY_EMAIL,
    smtpDelivered: true,
    smtpConfigured: true,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    expiresInSeconds: OTP_EXPIRY_SECONDS
  });
});

// Dedicated verify-signup-otp alias (direct handler, no internal router recursion)
app.post('/api/auth/verify-signup-otp', authRateLimiter, async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Email and 6-digit verification code are required.' });
  }
  const normalizedEmail = email.trim().toLowerCase();
  return verifySignupOtpInternal(req, res, normalizedEmail, code);
});

// Login Step 1: Verify Password & Dispatch 6-digit Login OTP (2FA)
app.post('/api/auth/login', authRateLimiter, async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });

  const normalizedEmail = email.trim().toLowerCase();

  // Rate Limiting & Brute-Force Protection
  const attempt = failedLoginAttempts.get(normalizedEmail);
  if (attempt && attempt.lockedUntil > Date.now()) {
    const minutesLeft = Math.ceil((attempt.lockedUntil - Date.now()) / 60000);
    return res.status(429).json({
      error: `Account temporarily locked due to repeated failed login attempts. Please wait ${minutesLeft} minute(s) before trying again, or reset your password.`
    });
  }

  const user = users.get(normalizedEmail);

  // Unregistered users must never be allowed to log in
  if (!user) {
    const curr = failedLoginAttempts.get(normalizedEmail) || { count: 0, lockedUntil: 0, lastAttempt: Date.now() };
    curr.count += 1;
    curr.lastAttempt = Date.now();
    if (curr.count >= 5) {
      curr.lockedUntil = Date.now() + 10 * 60 * 1000;
    }
    failedLoginAttempts.set(normalizedEmail, curr);
    return res.status(401).json({ error: 'No registered account found with this email. Please sign up first.' });
  }

  // Unverified users must complete registration verification first
  if (!user.isActive) {
    return res.status(403).json({
      error: 'Your email address has not been verified yet. Please complete verification to activate your account.',
      needsVerification: true,
      email: normalizedEmail
    });
  }

  // Block suspended or terminated accounts
  if (user.accountStatus === 'suspended') {
    return res.status(403).json({
      error: `Your account has been suspended by Naadferry Music Distribution Administration.${user.statusReason ? ` Reason: ${user.statusReason}` : ''}`
    });
  }
  if (user.accountStatus === 'terminated') {
    return res.status(403).json({
      error: `Your account has been permanently terminated.${user.statusReason ? ` Reason: ${user.statusReason}` : ''}`
    });
  }

  // Password verification (bcrypt with automatic legacy SHA-256 upgrade)
  const passwordValid = await verifyAndUpgradePassword(user, password);
  if (!passwordValid) {
    const curr = failedLoginAttempts.get(normalizedEmail) || { count: 0, lockedUntil: 0, lastAttempt: Date.now() };
    curr.count += 1;
    curr.lastAttempt = Date.now();
    if (curr.count >= 5) {
      curr.lockedUntil = Date.now() + 10 * 60 * 1000;
      failedLoginAttempts.set(normalizedEmail, curr);
      return res.status(429).json({
        error: 'Too many incorrect password attempts. Your account has been temporarily locked for 10 minutes for your security.'
      });
    }
    failedLoginAttempts.set(normalizedEmail, curr);
    return res.status(401).json({
      error: `Invalid email or password. ${5 - curr.count} attempt(s) remaining before temporary account lock.`
    });
  }

  // Password is correct! Clear failed password attempts
  failedLoginAttempts.delete(normalizedEmail);

  if (String(user.role || '').trim().toUpperCase() === 'SUPER_ADMIN') {
    return res.status(403).json({
      error: 'Super Admin accounts must sign in using the dedicated Admin Login page.'
    });
  }

  // Standard registered Artist / non-SUPER_ADMIN login: MANDATORY 6-digit email OTP verification.
  // Never issue a session token until /api/auth/verify-login-otp succeeds.
  const existingLoginOtp = loginOtps.get(normalizedEmail);
  const loginCooldown = checkOtpCooldown(existingLoginOtp);
  if (!loginCooldown.allowed) {
    return res.status(429).json({
      error: `A login verification code was already sent to ${normalizedEmail}. Please check your inbox or wait ${loginCooldown.remainingSeconds} seconds before requesting a new code.`,
      requiresOtp: true,
      otpAlreadySent: true,
      cooldownRemainingSeconds: loginCooldown.remainingSeconds,
      email: normalizedEmail
    });
  }

  const loginQuota = checkOtpRequestQuota(normalizedEmail, 'login');
  if (!loginQuota.allowed) {
    return res.status(429).json({
      error: `Too many login OTP requests. Please wait ${Math.ceil(loginQuota.retryAfterSeconds / 60)} minute(s) before trying again.`,
      requiresOtp: true,
      email: normalizedEmail
    });
  }

  loginOtps.delete(normalizedEmail);
  await dbDeleteOtp(normalizedEmail, 'login');

  const { code: loginCode, record: loginOtpRecord } = createOtpRecord({
    email: normalizedEmail,
    purpose: 'login'
  });

  recordOtpRequest(normalizedEmail, 'login');
  loginOtps.set(normalizedEmail, loginOtpRecord);
  await dbSaveOtp(loginOtpRecord);

  const emailResult = await sendEmailOtp(normalizedEmail, loginCode, 'login');
  if (!emailResult.delivered) {
    loginOtps.delete(normalizedEmail);
    await dbDeleteOtp(normalizedEmail, 'login');
    return res.status(emailResult.missingConfig ? 503 : 502).json({
      success: false,
      emailError: true,
      error: emailResult.error || 'Failed to send login verification OTP email. Please try again.'
    });
  }

  return res.json({
    success: true,
    requiresOtp: true,
    email: normalizedEmail,
    message: `A 6-digit login verification code has been sent to ${normalizedEmail}. Please enter it to access your dashboard.`,
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// Helper for login OTP verification
async function verifyLoginOtpInternal(_req: express.Request, res: express.Response, normalizedEmail: string, code: string) {
  const verification = await verifyOtpSubmission({
    email: normalizedEmail,
    purpose: 'login',
    enteredCode: code,
    otpMap: loginOtps,
    saveOtp: dbSaveOtp,
    deleteOtp: dbDeleteOtp,
    missingMessage: 'No login authorization code was requested for this email. Please enter your credentials to log in.',
    expiredMessage: 'This login verification code has expired (10-minute limit). Please log in again to request a fresh code.',
    lockedMessage: `Too many incorrect verification attempts (maximum ${OTP_MAX_ATTEMPTS} attempts reached). For your security, this code has been invalidated. Please log in again to request a new code.`,
    invalidPrefix: 'Invalid login verification code'
  });

  if (!verification.ok) {
    return res.status(verification.status).json({ error: verification.error });
  }

  const user = users.get(normalizedEmail);
  if (!user || !user.isActive) {
    return res.status(403).json({ error: 'Account record is invalid or unverified.' });
  }
  if (user.accountStatus === 'suspended' || user.accountStatus === 'terminated') {
    return res.status(403).json({ error: user.statusReason || `Your account is ${user.accountStatus}.` });
  }
  if (String(user.role || '').trim().toUpperCase() === 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Super Admin accounts must sign in using the dedicated Admin Login page.' });
  }

  // Issue ephemeral authenticated session token (not persisted permanently)
  const sessionRecord = createEphemeralSession(user.id, 'sess_');
  const sessionToken = sessionRecord.token;
  sessions.set(sessionToken, sessionRecord);

  return res.json({
    success: true,
    message: 'Login verified successfully. Welcome back!',
    redirectTo: '/dashboard',
    token: sessionToken,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      country: user.country,
      role: user.role,
      selectedPlanId: user.selectedPlanId
    }
  });
}

// Login Step 2: Verify 6-digit Login OTP & Grant Dashboard Access
app.post('/api/auth/verify-login-otp', authRateLimiter, async (req, res) => {
  const { email, code } = req.body;
  if (!email || !code) {
    return res.status(400).json({ error: 'Email and 6-digit login verification code are required.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  return verifyLoginOtpInternal(req, res, normalizedEmail, code);
});

// Resend OTP (Handles Signup, Login 2FA, and Password Reset)
app.post('/api/auth/resend-otp', authRateLimiter, async (req, res) => {
  const { email, type } = req.body;
  if (!email) return res.status(400).json({ error: 'Email address is required.' });

  if (type !== undefined && type !== 'signup' && type !== 'login' && type !== 'reset') {
    return res.status(400).json({ error: 'Invalid OTP purpose specified.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const targetType: OtpPurpose = type === 'login' || type === 'reset' ? type : 'signup';

  const user = users.get(normalizedEmail);
  if (targetType === 'login' && (!user || !user.isActive)) {
    return res.status(404).json({ error: 'No active registered account found with this email.' });
  }

  if (targetType === 'signup' && (!user || user.isActive)) {
    return res.status(400).json({ error: user?.isActive ? 'This account is already verified. Please log in.' : 'No pending registration found.' });
  }

  if (targetType === 'reset' && (!user || !user.isActive)) {
    const quota = checkOtpRequestQuota(normalizedEmail, 'reset');
    if (!quota.allowed) {
      return res.status(429).json({
        error: `Too many password reset requests. Please wait ${Math.ceil(quota.retryAfterSeconds / 60)} minute(s) before trying again.`
      });
    }
    recordOtpRequest(normalizedEmail, 'reset');
    return res.json({
      success: true,
      message: 'If an active account exists with this email address, a fresh 6-digit password reset code has been dispatched.',
      cooldownSeconds: OTP_COOLDOWN_SECONDS,
      expiresInSeconds: OTP_EXPIRY_SECONDS
    });
  }

  const targetMap = targetType === 'login' ? loginOtps : targetType === 'reset' ? resetOtps : signupOtps;
  const currentOtp = targetMap.get(normalizedEmail);

  if (targetType === 'login' && !currentOtp) {
    return res.status(400).json({
      error: 'No active login verification session found. Please enter your email and password again.'
    });
  }

  // Enforce 60-second resend cooldown strictly
  const cooldownCheck = checkOtpCooldown(currentOtp);
  if (!cooldownCheck.allowed) {
    return res.status(429).json({
      error: `Please wait ${cooldownCheck.remainingSeconds} seconds before requesting a new code.`
    });
  }

  // Enforce rolling excessive OTP request cap
  const quotaCheck = checkOtpRequestQuota(normalizedEmail, targetType);
  if (!quotaCheck.allowed) {
    return res.status(429).json({
      error: `Too many verification code requests. Please wait ${Math.ceil(quotaCheck.retryAfterSeconds / 60)} minute(s) before requesting another code.`
    });
  }

  // Invalidate any previous OTP immediately when generating a new one
  targetMap.delete(normalizedEmail);
  await dbDeleteOtp(normalizedEmail, targetType);

  // Generate cryptographically secure 6-digit code (10-minute expiration, salted hash)
  const { code: newCode, record: newOtpRecord } = createOtpRecord({
    email: normalizedEmail,
    purpose: targetType
  });

  recordOtpRequest(normalizedEmail, targetType);
  targetMap.set(normalizedEmail, newOtpRecord);
  await dbSaveOtp(newOtpRecord);

  const emailResult = await sendEmailOtp(normalizedEmail, newCode, targetType);
  if (!emailResult.delivered) {
    targetMap.delete(normalizedEmail);
    await dbDeleteOtp(normalizedEmail, targetType);
    return res.status(emailResult.missingConfig ? 503 : 502).json({
      success: false,
      smtpDelivered: false,
      smtpConfigured: !emailResult.missingConfig,
      error: emailResult.error || 'Failed to resend verification email.'
    });
  }

  return res.json({
    success: true,
    message: `A fresh 6-digit ${targetType === 'login' ? 'login' : 'verification'} code has been dispatched to ${normalizedEmail} from ${emailResult.sender}.`,
    email: normalizedEmail,
    senderEmail: emailResult.senderAddress,
    smtpDelivered: true,
    smtpConfigured: true,
    cooldownSeconds: OTP_COOLDOWN_SECONDS,
    expiresInSeconds: OTP_EXPIRY_SECONDS
  });
});

// Forgot Password - Step 1: Dispatch 6-digit Reset OTP
app.post('/api/auth/forgot-password', authRateLimiter, async (req, res) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email address is required.' });

  const normalizedEmail = email.trim().toLowerCase();
  const user = users.get(normalizedEmail);

  const existingReset = resetOtps.get(normalizedEmail);
  const cooldownCheck = checkOtpCooldown(existingReset);
  if (!cooldownCheck.allowed) {
    return res.status(429).json({
      error: `Please wait ${cooldownCheck.remainingSeconds} seconds before requesting a new password reset code.`
    });
  }

  const quotaCheck = checkOtpRequestQuota(normalizedEmail, 'reset');
  if (!quotaCheck.allowed) {
    return res.status(429).json({
      error: `Too many password reset requests. Please wait ${Math.ceil(quotaCheck.retryAfterSeconds / 60)} minute(s) before trying again.`
    });
  }

  if (user && user.isActive) {
    // Invalidate prior reset OTP before creating a new one
    resetOtps.delete(normalizedEmail);
    await dbDeleteOtp(normalizedEmail, 'reset');

    const { code: resetCode, record: resetRecord } = createOtpRecord({
      email: normalizedEmail,
      purpose: 'reset'
    });

    recordOtpRequest(normalizedEmail, 'reset');
    resetOtps.set(normalizedEmail, resetRecord);
    await dbSaveOtp(resetRecord);

    const emailResult = await sendEmailOtp(normalizedEmail, resetCode, 'reset');
    if (!emailResult.delivered) {
      resetOtps.delete(normalizedEmail);
      await dbDeleteOtp(normalizedEmail, 'reset');
      return res.status(emailResult.missingConfig ? 503 : 502).json({
        success: false,
        smtpDelivered: false,
        smtpConfigured: !emailResult.missingConfig,
        error: emailResult.error || 'Unable to send password reset email.'
      });
    }
  } else {
    recordOtpRequest(normalizedEmail, 'reset');
  }

  return res.json({
    success: true,
    message: 'If an active account exists with this email address, a 6-digit password reset code has been dispatched to your inbox.',
    expiresInSeconds: OTP_EXPIRY_SECONDS,
    cooldownSeconds: OTP_COOLDOWN_SECONDS
  });
});

// Forgot Password - Step 2: Verify 6-digit OTP & Set New Password
app.post('/api/auth/reset-password', authRateLimiter, async (req, res) => {
  const { email, code, newPassword, confirmPassword } = req.body;
  if (!email || !code || !newPassword || !confirmPassword) {
    return res.status(400).json({ error: 'Email, 6-digit reset code, and new password are required.' });
  }

  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const verification = await verifyOtpSubmission({
    email: normalizedEmail,
    purpose: 'reset',
    enteredCode: code,
    otpMap: resetOtps,
    saveOtp: dbSaveOtp,
    deleteOtp: dbDeleteOtp,
    missingMessage: 'No active password reset request was found for this email. Please request a new code.',
    expiredMessage: 'This password reset code has expired (10-minute limit). Please request a new code.',
    lockedMessage: `Too many incorrect attempts (maximum ${OTP_MAX_ATTEMPTS} attempts reached). For your security, this reset code has been invalidated. Please request a new code.`,
    invalidPrefix: 'Invalid reset code'
  });

  if (!verification.ok) {
    return res.status(verification.status).json({ error: verification.error });
  }

  const user = users.get(normalizedEmail);
  if (!user) return res.status(404).json({ error: 'Account not found.' });

  // Update password hash using bcrypt
  user.passwordHash = await hashPassword(newPassword);
  await dbUpsertUser(user);

  // Invalidate any existing active sessions to force re-authentication with new password + 2FA
  for (const [tokenKey, sess] of sessions.entries()) {
    if (sess.userId === user.id) {
      sessions.delete(tokenKey);
      await dbDeleteSession(tokenKey);
    }
  }

  return res.json({
    success: true,
    message: 'Your password has been successfully updated. You may now log in with your new password.'
  });
});

// Safe email relay configuration diagnostics (never exposes GOOGLE_SCRIPT_URL or GOOGLE_SCRIPT_SECRET)
const emailStatusHandler: express.RequestHandler = (_req, res) => {
  const diag = getSafeEmailDiagnostics();

  return res.json({
    ...diag,
    domain: OFFICIAL_DOMAIN,
    senderDisplay: `"${OFFICIAL_SENDER_NAME}" <${diag.senderEmail}>`,
    supportEmail: OFFICIAL_SUPPORT_EMAIL,
    instructions: diag.configured
      ? `Email delivery configured via Google Apps Script MailApp (HTTPS POST). Active sender is ${diag.senderEmail}.`
      : `Email delivery configuration incomplete (missing: ${diag.missingVars.join(', ')}). Configure GOOGLE_SCRIPT_URL and GOOGLE_SCRIPT_SECRET on Render.`
  });
};

app.get('/api/auth/smtp-status', emailStatusHandler);
app.get('/api/auth/email-status', emailStatusHandler);

app.get('/api/auth/session', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ authenticated: false });
  const profCompletion = computeArtistProfileCompletion(user.artistProfile);

  return res.json({
    authenticated: true,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      country: user.country,
      role: user.role,
      isActive: user.isActive,
      selectedPlanId: user.selectedPlanId,
      artistProfileStatus: user.artistProfileStatus || 'Incomplete',
      profileCompletion: profCompletion.completionPercent,
      artistProfile: user.artistProfile || undefined
    }
  });
});

app.post('/api/auth/logout', async (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    sessions.delete(token);
    await dbDeleteSession(token);
  }
  res.clearCookie('rad_token');
  res.clearCookie('token');
  res.clearCookie('session');
  res.clearCookie('connect.sid');
  return res.json({ success: true, message: 'Logged out successfully.' });
});

// ======================== NOTIFICATION SYSTEM (48H RULES) ========================

// Get active notifications for authenticated user
app.get('/api/notifications', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const now = Date.now();
  const userNotifs: StoredNotification[] = [];

  for (const notif of notifications.values()) {
    // Must be for this user and not expired (within 48 hours)
    if (notif.recipient_user_id === user.id && notif.expires_at > now) {
      userNotifs.push(notif);
    }
  }

  // Sort newest first
  userNotifs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return res.json({
    notifications: userNotifs,
    activePopup: userNotifs.find(n => !n.dismissed_at) || null
  });
});

// Dismiss popup (keeps in center, does not reopen)
app.post('/api/notifications/:id/dismiss', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const notif = notifications.get(req.params.id);
  if (!notif || notif.recipient_user_id !== user.id) {
    return res.status(404).json({ error: 'Notification not found.' });
  }

  notif.dismissed_at = new Date().toISOString();
  await dbSaveNotification({ ...notif, userId: notif.recipient_user_id });
  return res.json({ success: true, notification: notif });
});

// Mark notification read
app.post('/api/notifications/:id/read', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const notif = notifications.get(req.params.id);
  if (!notif || notif.recipient_user_id !== user.id) {
    return res.status(404).json({ error: 'Notification not found.' });
  }

  notif.read_at = new Date().toISOString();
  await dbSaveNotification({ ...notif, userId: notif.recipient_user_id });
  return res.json({ success: true, notification: notif });
});

// ======================== ADMIN ENDPOINTS ========================

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  const roleUpper = String(user.role || '').toUpperCase();
  if (roleUpper !== 'ADMIN' && roleUpper !== 'SUPER_ADMIN') {
    return res.status(403).json({ error: 'Access forbidden. Administrator privileges required.' });
  }
  next();
}

// Admin overview data
app.get('/api/admin/overview', requireAdmin, (req, res) => {
  let totalReleases = 0;
  let inReviewReleases = 0;
  let approvedReleases = 0;

  const allReleases: StoredRelease[] = [];
  for (const db of userDashboards.values()) {
    for (const r of db.releases) {
      allReleases.push(r);
      totalReleases++;
      if (r.status === 'Under Review' || r.status === 'Submitted') inReviewReleases++;
      if (r.status === 'Approved' || r.status === 'Distributed' || r.status === 'Live') approvedReleases++;
    }
  }

  const allUsersList = Array.from(users.values()).map(u => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    country: u.country,
    role: u.role,
    isActive: u.isActive,
    selectedPlanId: u.selectedPlanId,
    createdAt: u.createdAt
  }));

  const verifiedPaymentTotals = Array.from(razorpayOrders.values())
    .filter(o => o.status === 'paid')
    .reduce((sum, o) => sum + o.amount, 0);

  return res.json({
    metrics: {
      registeredUsers: allUsersList.length,
      activeSubscriptions: allUsersList.filter(u => u.isActive).length,
      releasesAwaitingReview: inReviewReleases,
      totalReleases,
      approvedReleases,
      verifiedPaymentTotals,
      supportQueueCount: 3,
      providerDeliveryHealth: 'Operational (Connected test bridge)'
    },
    users: allUsersList,
    recentReleases: allReleases.slice(0, 10),
    auditLogs: auditLogs.slice(-20).reverse()
  });
});

// Admin Review Release (Approve / Changes Requested / Reject / Mark Distributed)
app.post('/api/admin/releases/:id/review', requireAdmin, async (req, res) => {
  const user = getAuthenticatedUser(req)!;
  const releaseId = req.params.id;
  const { action, notes, reason } = req.body;

  if (!action || !['approve', 'request_changes', 'reject', 'mark_distributed'].includes(action)) {
    return res.status(400).json({ error: 'Valid action (approve, request_changes, reject, mark_distributed) is required.' });
  }

  if ((action === 'request_changes' || action === 'reject') && (!reason || !String(reason).trim())) {
    return res.status(400).json({ error: 'A clear explanation reason is required for this action.' });
  }

  const found = findReleaseById(releaseId);
  if (!found) {
    return res.status(404).json({ error: 'Release not found.' });
  }

  const { release, dashboard } = found;

  // Security RBAC rule: Admins cannot approve/reject/review their own releases
  if (release.userId === user.id) {
    return res.status(403).json({
      error: 'Administrators cannot approve, reject, or review their own releases.'
    });
  }

  // Save previous status
  const previousStatus = release.status;

  if (action === 'mark_distributed') {
    if (previousStatus !== 'Approved' && previousStatus !== 'Distributed') {
      return res.status(400).json({
        error: 'Only Approved releases can be marked as Distributed.'
      });
    }
    release.status = 'Distributed';
    release.distributedAt = new Date().toISOString();
    release.adminReviewNotes = notes?.trim() || release.adminReviewNotes || 'Release delivered to selected DSP platforms.';
  } else if (action === 'approve') {
    release.status = 'Approved';
    release.adminReviewNotes = notes?.trim() || 'Release has passed internal technical and metadata review.';
    release.adminChangesRequired = undefined;
    release.adminRejectReason = undefined;
  } else if (action === 'request_changes') {
    release.status = 'Changes Requested';
    release.adminChangesRequired = String(reason).trim();
    release.adminReviewNotes = notes?.trim() || release.adminReviewNotes;
  } else if (action === 'reject') {
    release.status = 'Rejected';
    release.adminRejectReason = String(reason).trim();
    release.adminReviewNotes = notes?.trim() || release.adminReviewNotes;
    if (dashboard.subscription && dashboard.subscription.consumedReleaseId === release.id) {
      const otherActive = (dashboard.releases || []).some(
        (r) => r.id !== release.id && r.status !== 'Draft' && r.status !== 'Rejected' && (!r.subscriptionOrderId || r.subscriptionOrderId === dashboard.subscription?.orderId)
      );
      if (!otherActive) {
        dashboard.subscription.oneTimeUsed = false;
        dashboard.subscription.oneTimeUsedAt = undefined;
        dashboard.subscription.consumedReleaseId = undefined;
      }
    }
  }

  release.lastReviewedAt = new Date().toISOString();
  release.reviewedByEmail = user.email;

  // Create In-App Notification with 48h expiry
  const notifId = 'notif_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const now = Date.now();
  const expiresAt = now + 48 * 3600 * 1000; // Exactly 48 hours

  let notifType: 'approved' | 'changes_requested' | 'rejected' = 'approved';
  let title = 'Congratulations!';
  let message = 'Your song has been approved! Your release has passed our review. You can check its status and view the next steps in your dashboard.';

  if (action === 'mark_distributed') {
    notifType = 'approved';
    title = 'Release Distributed!';
    message = `Your release "${release.title}" has been dispatched to your selected streaming platforms.`;
  } else if (action === 'request_changes') {
    notifType = 'changes_requested';
    title = 'Changes Requested';
    message = 'Your release needs a few corrections before it can be approved.';
  } else if (action === 'reject') {
    notifType = 'rejected';
    title = 'Release Not Approved';
    message = 'Unfortunately, your release could not be approved at this time.';
  }

  const newNotif: StoredNotification = {
    id: notifId,
    recipient_user_id: release.userId,
    release_id: release.id,
    notification_type: notifType,
    title,
    message,
    admin_reason: reason?.trim() || notes?.trim(),
    release_title: release.title,
    artist_name: release.artist,
    artwork_url: release.artworkUrl,
    created_at: new Date().toISOString(),
    expires_at: expiresAt
  };

  notifications.set(notifId, newNotif);
  await dbSaveNotification({ ...newNotif, userId: release.userId });
  await dbSaveDashboard(release.userId, dashboard);

  // Add audit log
  const auditEntry: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: `RELEASE_${action.toUpperCase()}`,
    entityType: 'Release',
    entityId: release.id,
    details: `Status changed from ${previousStatus} to ${release.status}. Note/Reason: ${reason || notes || 'None'}`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(auditEntry);
  await dbSaveAuditLog(auditEntry);

  return res.json({
    success: true,
    release,
    notification: newNotif,
    message: `Release "${release.title}" status updated to ${release.status}.`
  });
});

// Admin All Releases
app.get('/api/admin/releases', requireAdmin, (req, res) => {
  const allReleases: StoredRelease[] = [];
  for (const db of userDashboards.values()) {
    allReleases.push(...db.releases);
  }
  return res.json({ releases: allReleases });
});

// Admin All Users
app.get('/api/admin/users', requireAdmin, (req, res) => {
  const list = Array.from(users.values()).map(u => ({
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    country: u.country,
    role: u.role,
    isActive: u.isActive,
    selectedPlanId: u.selectedPlanId,
    createdAt: u.createdAt
  }));
  return res.json({ users: list });
});

// Public Plans API (Preserves exact Indian INR plans & exposes exact International USD plans)
const INTERNATIONAL_PLANS_EXPRESS = [
  {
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
    description: 'Distribute 1 single song internationally with free ISRC & UPC barcodes.',
    isSubscription: false,
    validityDays: 365,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'One-time payment. Covers 1 single song release.',
    features: ['1 single-track song release allowed', 'Free ISRC & UPC barcodes', 'Lossless WAV/FLAC ingestion', 'Artist royalty reporting']
  },
  {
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
    description: 'Unlimited monthly international distribution plan for solo creators.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: ['Unlimited music releases (singles, EPs & albums)', '1 primary artist profile', 'Free ISRC & UPC assignment', 'Monthly royalty statements']
  },
  {
    id: 'intl-premium-monthly',
    name: 'Premium Monthly',
    type: 'monthly',
    popular: true,
    badge: 'Most Popular',
    priceINR: 0,
    priceUSD: 8.99,
    amountPaise: 899,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/month',
    allowance: 'Unlimited releases (fair use)',
    description: 'All available premium distribution features.',
    isSubscription: true,
    validityDays: 30,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Manual renewal required before expiry unless PayPal recurring billing is enabled.',
    features: ['All available premium distribution features', 'Unlimited releases (fair use)', 'Smart Links & pre-saves', 'Multi-label & team access']
  },
  {
    id: 'intl-premium-yearly',
    name: 'Premium Yearly',
    type: 'annual',
    badge: 'Best Value',
    priceINR: 0,
    priceUSD: 15.99,
    amountPaise: 1599,
    region: 'INTERNATIONAL',
    currency: 'USD',
    gateway: 'PAYPAL',
    billingText: '/year',
    allowance: 'Unlimited releases for 12 months (fair use)',
    description: 'All available premium distribution features at $15.99/year.',
    isSubscription: true,
    validityDays: 365,
    enabled: true,
    taxNote: 'Applicable local taxes may apply at PayPal checkout.',
    renewalNote: 'Billed upfront for 12 months. Manual renewal required before expiry.',
    features: ['All available premium distribution features', 'Unlimited releases all year long', 'Locked rate of $15.99 USD/year', 'Priority artist desk']
  }
];

function isIndiaCountryServer(country?: unknown): boolean {
  const c = String(country || '').trim().toLowerCase();
  return c === 'india' || c === 'in' || c === 'ind' || c === 'bharat' || c === 'republic of india';
}

app.get('/api/plans', (req, res) => {
  const indianPlans = Object.values(PLAN_CATALOG).filter(p => p.enabled !== false).map(p => ({ ...p, region: 'INDIA', currency: 'INR', gateway: 'RAZORPAY' }));
  const regionQuery = String(req.query.region || '').toUpperCase();
  const user = getAuthenticatedUser(req);
  const country = user?.artistProfile?.country || user?.country || '';
  const activeRegion = user ? (isIndiaCountryServer(country) ? 'INDIA' : 'INTERNATIONAL') : regionQuery === 'INTERNATIONAL' ? 'INTERNATIONAL' : 'INDIA';
  return res.json({
    success: true,
    region: activeRegion,
    currency: activeRegion === 'INDIA' ? 'INR' : 'USD',
    gateway: activeRegion === 'INDIA' ? 'RAZORPAY' : 'PAYPAL',
    plans: activeRegion === 'INDIA' ? indianPlans : INTERNATIONAL_PLANS_EXPRESS,
    indianPlans,
    internationalPlans: INTERNATIONAL_PLANS_EXPRESS
  });
});

app.get('/api/paypal/config', (_req, res) => {
  const isConfigured = Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());
  const isLive = isConfigured && String(process.env.PAYPAL_ENV || '').toLowerCase() === 'live';
  return res.json({
    clientId: isConfigured ? process.env.PAYPAL_CLIENT_ID : '',
    isConfigured,
    isLive,
    mode: isConfigured ? (isLive ? 'live' : 'sandbox') : 'unconfigured',
    webhookConfigured: Boolean(process.env.PAYPAL_WEBHOOK_ID?.trim()),
    merchantEligibilityStatus: isLive ? 'live' : isConfigured ? 'sandbox_ready' : 'configuration_pending',
    recurringBillingSupported: false,
    renewalMode: 'manual_renewal',
    currency: 'USD',
    brandName: 'Naadferry',
    companyName: 'Naadferry Music Distribution',
    eligibilityNotice: isConfigured
      ? isLive
        ? 'PayPal live mode enabled.'
        : 'PayPal sandbox mode active. Confirm merchant eligibility before switching to live.'
      : 'PayPal credentials are not configured yet (configuration pending).'
  });
});

app.get('/api/payments/context', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  const country = String(user.artistProfile?.country || user.country || '').trim();
  const isIndia = isIndiaCountryServer(country);
  const region = isIndia ? 'INDIA' : 'INTERNATIONAL';
  const indianPlans = Object.values(PLAN_CATALOG).filter(p => p.enabled !== false).map(p => ({ ...p, region: 'INDIA', currency: 'INR', gateway: 'RAZORPAY' }));
  const paypalConfigured = Boolean(process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim());
  return res.json({
    success: true,
    pricingContext: {
      country: country || 'Unknown',
      region,
      currency: isIndia ? 'INR' : 'USD',
      gateway: isIndia ? 'RAZORPAY' : 'PAYPAL',
      isIndia,
      isApproved: String(user.artistProfileStatus || '').toUpperCase() === 'APPROVED'
    },
    plans: isIndia ? indianPlans : INTERNATIONAL_PLANS_EXPRESS,
    gateways: {
      razorpay: {
        isConfigured: Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()),
        isLive: Boolean(process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_')),
        mode: process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'live' : 'test',
        currency: 'INR'
      },
      paypal: {
        isConfigured: paypalConfigured,
        isLive: paypalConfigured && String(process.env.PAYPAL_ENV || '').toLowerCase() === 'live',
        mode: paypalConfigured ? (String(process.env.PAYPAL_ENV || '').toLowerCase() === 'live' ? 'live' : 'sandbox') : 'unconfigured',
        merchantEligibilityStatus: paypalConfigured ? 'sandbox_ready' : 'configuration_pending',
        currency: 'USD'
      }
    }
  });
});

app.get('/api/dashboard/payments', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });
  const payments = Array.from(razorpayOrders.values()).filter(o => o.userId === user.id);
  const dash = userDashboards.get(user.id);
  return res.json({ success: true, payments, subscription: dash?.subscription || null });
});

// Admin All Plans API (Enabled and Disabled)
app.get('/api/admin/plans', requireAdmin, (_req, res) => {
  const allPlans = Object.values(PLAN_CATALOG);
  return res.json({ plans: allPlans });
});

// Admin Create or Edit Plan
app.post('/api/admin/plans', requireAdmin, async (req, res) => {
  const user = getAuthenticatedUser(req)!;
  const { id, name, type, priceINR, billingText, allowance, description, isSubscription, validityDays, enabled, features } = req.body;

  if (!name || priceINR === undefined || !type) {
    return res.status(400).json({ error: 'Plan name, type, and price are required.' });
  }

  const planId = (id || name.toLowerCase().replace(/[^a-z0-9]/g, '-')).trim();
  const price = Number(priceINR);
  if (isNaN(price) || price < 0) {
    return res.status(400).json({ error: 'Valid price in INR is required.' });
  }

  const isExisting = Boolean(PLAN_CATALOG[planId]);
  const plan: PlanDefinition = {
    id: planId,
    name: name.trim(),
    type: (type === 'annual' ? 'annual' : type === 'monthly' ? 'monthly' : 'one-time'),
    priceINR: price,
    amountPaise: Math.round(price * 100),
    billingText: billingText ? billingText.trim() : (type === 'monthly' ? '/month' : type === 'annual' ? '/year' : 'one-time payment'),
    allowance: allowance ? allowance.trim() : (type === 'one-time' ? '1 release submission' : 'Standard allowance'),
    description: description ? description.trim() : '',
    isSubscription: isSubscription !== undefined ? Boolean(isSubscription) : (type !== 'one-time'),
    validityDays: Number(validityDays) || (type === 'monthly' ? 30 : 365),
    enabled: enabled !== undefined ? Boolean(enabled) : true,
    features: Array.isArray(features) ? features : (features ? String(features).split('\n').filter(Boolean) : [])
  };

  PLAN_CATALOG[planId] = plan;
  await dbSavePlatformSetting('plan_catalog_overrides', PLAN_CATALOG);

  const planAudit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: isExisting ? 'ADMIN_PLAN_UPDATED' : 'ADMIN_PLAN_CREATED',
    entityType: 'Plan',
    entityId: planId,
    details: `${isExisting ? 'Updated' : 'Created'} plan "${plan.name}" at ₹${plan.priceINR} (${plan.type}, ${plan.validityDays} days validity). Status: ${plan.enabled ? 'Enabled' : 'Disabled'}.`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(planAudit);
  await dbSaveAuditLog(planAudit);

  return res.json({ success: true, plan });
});

// Admin Toggle Plan Enabled/Disabled
app.post('/api/admin/plans/:id/toggle', requireAdmin, async (req, res) => {
  const user = getAuthenticatedUser(req)!;
  const planId = req.params.id;
  const plan = PLAN_CATALOG[planId];
  if (!plan) return res.status(404).json({ error: 'Plan not found.' });

  plan.enabled = !plan.enabled;
  await dbSavePlatformSetting('plan_catalog_overrides', PLAN_CATALOG);

  const toggleAudit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: plan.enabled ? 'ADMIN_PLAN_ENABLED' : 'ADMIN_PLAN_DISABLED',
    entityType: 'Plan',
    entityId: planId,
    details: `Toggled plan "${plan.name}" to ${plan.enabled ? 'Enabled (Active in Catalog)' : 'Disabled (Hidden from Catalog)'}.`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(toggleAudit);
  await dbSaveAuditLog(toggleAudit);

  return res.json({ success: true, plan });
});

// Admin Customers & Subscriptions List
app.get('/api/admin/customers', requireAdmin, (_req, res) => {
  const customers = Array.from(users.values()).map(u => {
    const db = getUserDashboard(u.id);
    const sub = db.subscription;
    const isSubActive = sub && sub.status === 'active';
    const isSubExpired = sub && sub.status === 'expired';
    const isSubRevoked = sub && sub.status === 'revoked';

    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      country: u.country,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt,
      planId: db.planId || u.selectedPlanId || 'none',
      planName: sub?.planName || PLAN_CATALOG[db.planId]?.name || 'No Active Plan',
      planPrice: sub?.amount !== undefined ? sub.amount : (PLAN_CATALOG[db.planId]?.priceINR || 0),
      billingFrequency: sub?.billingFrequency || PLAN_CATALOG[db.planId]?.type || 'monthly',
      subscriptionStatus: isSubRevoked ? 'Revoked' : isSubExpired ? 'Expired' : isSubActive ? 'Active' : (sub?.status === 'pending' ? 'Pending' : 'No Plan'),
      startedAt: sub?.startedAt,
      expiresAt: sub?.expiresAt || sub?.renewsAt,
      daysRemaining: sub?.daysRemaining !== undefined ? sub.daysRemaining : 0,
      paymentId: sub?.paymentId,
      orderId: sub?.orderId,
      paymentStatus: sub?.paymentStatus || (isSubActive ? 'Verified & Paid' : 'Pending Payment'),
      totalReleases: db.releases.length
    };
  });

  return res.json({ customers });
});

// Admin Manually Grant Plan
app.post('/api/admin/subscriptions/grant', requireAdmin, async (req, res) => {
  const adminUser = getAuthenticatedUser(req)!;
  const { userEmail, planId, validityDays, reason } = req.body;

  if (!userEmail || !planId) {
    return res.status(400).json({ error: 'Target customer email and plan ID are required.' });
  }

  const targetEmail = userEmail.trim().toLowerCase();
  const targetUser = users.get(targetEmail);
  if (!targetUser) {
    return res.status(404).json({ error: 'No registered customer found with email ' + targetEmail });
  }

  const plan = PLAN_CATALOG[planId];
  if (!plan) {
    return res.status(400).json({ error: 'Invalid plan selected from catalog.' });
  }

  const days = Number(validityDays) || plan.validityDays || (plan.type === 'monthly' ? 30 : 365);
  const now = new Date();
  const expiresAtDate = new Date(now.getTime() + days * 86400000).toISOString();
  const renewsAtDate = expiresAtDate.split('T')[0];

  const db = getUserDashboard(targetUser.id);
  db.planId = plan.id;
  targetUser.selectedPlanId = plan.id;

  const grantRef = 'MANUAL_GRANT_' + Date.now().toString().slice(-6);
  db.subscription = {
    status: 'active',
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtDate,
    renewsAt: renewsAtDate,
    orderId: 'admin_grant_' + Date.now().toString().slice(-8),
    paymentId: grantRef,
    amount: plan.priceINR,
    autoRenew: false,
    paymentStatus: 'Manually Granted by Super Admin',
    daysRemaining: days,
    oneTimeUsed: false,
    oneTimeUsedAt: undefined,
    consumedReleaseId: undefined
  };

  // Add ledger credit transaction
  db.transactions.unshift({
    id: 'tx-grant-' + Date.now().toString().slice(-6),
    type: 'Credit',
    amount: plan.priceINR,
    description: `Administrative Plan Grant: ${plan.name} (${days} days) - ${reason || 'Admin Authorized'}`,
    status: 'Completed',
    reference: grantRef,
    date: now.toISOString().split('T')[0]
  });

  await dbUpsertUser(targetUser);
  await dbSaveDashboard(targetUser.id, db);

  const grantAudit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: 'SUBSCRIPTION_MANUALLY_GRANTED',
    entityType: 'UserSubscription',
    entityId: targetUser.id,
    details: `Super Admin (${adminUser.email}) manually granted "${plan.name}" (valid for ${days} days until ${renewsAtDate}) to customer ${targetUser.email}. Reason: ${reason || 'Administrative Grant'}.`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(grantAudit);
  await dbSaveAuditLog(grantAudit);

  return res.json({
    success: true,
    message: `Successfully granted "${plan.name}" to ${targetUser.email} for ${days} days.`,
    subscription: db.subscription
  });
});

// Admin Manually Revoke Plan
app.post('/api/admin/subscriptions/revoke', requireAdmin, async (req, res) => {
  const adminUser = getAuthenticatedUser(req)!;
  const { userEmail, reason } = req.body;

  if (!userEmail) {
    return res.status(400).json({ error: 'Customer email is required.' });
  }

  const targetEmail = userEmail.trim().toLowerCase();
  const targetUser = users.get(targetEmail);
  if (!targetUser) {
    return res.status(404).json({ error: 'No registered customer found with email ' + targetEmail });
  }

  const db = getUserDashboard(targetUser.id);
  const prevPlan = db.subscription?.planName || 'Current Plan';
  if (db.subscription) {
    db.subscription.status = 'revoked';
    db.subscription.revokedAt = new Date().toISOString();
    db.subscription.revocationReason = reason || 'Revoked by Super Admin';
    db.subscription.daysRemaining = 0;
  }

  await dbSaveDashboard(targetUser.id, db);

  const revokeAudit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: adminUser.email,
    actorRole: adminUser.role,
    action: 'SUBSCRIPTION_MANUALLY_REVOKED',
    entityType: 'UserSubscription',
    entityId: targetUser.id,
    details: `Super Admin (${adminUser.email}) revoked subscription for "${prevPlan}" from customer ${targetUser.email}. Reason: ${reason || 'Administrative Revocation'}.`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(revokeAudit);
  await dbSaveAuditLog(revokeAudit);

  return res.json({
    success: true,
    message: `Successfully revoked subscription for ${targetUser.email}.`,
    subscription: db.subscription
  });
});

// Admin Audit Logs API
app.get('/api/admin/audit-logs', requireAdmin, (_req, res) => {
  return res.json({
    auditLogs: auditLogs.slice().reverse()
  });
});

// ======================== RAZORPAY INTEGRATION & GATEWAY ========================

async function createRazorpayOrderOnGateway(params: {
  amountPaise: number;
  currency: string;
  receipt: string;
  notes: Record<string, string>;
}): Promise<{ success: boolean; orderId: string; isReal: boolean; error?: string }> {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = process.env.NODE_ENV === 'production';

  // If real test or live keys are configured
  if (keyId && keySecret && (keyId.startsWith('rzp_test_') || keyId.startsWith('rzp_live_')) && keySecret.length > 5) {
    try {
      const authHeader = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          'Authorization': authHeader,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          amount: params.amountPaise,
          currency: params.currency,
          receipt: params.receipt,
          notes: params.notes
        })
      });

      const data = await response.json();
      if (response.ok && data.id) {
        return { success: true, orderId: data.id, isReal: true };
      } else {
        const msg = data.error?.description || `Razorpay API returned HTTP ${response.status}.`;
        console.warn('[Razorpay API Gateway Error]:', msg);
        return { success: false, orderId: '', isReal: false, error: msg };
      }
    } catch (err: any) {
      console.error('[Razorpay Network Error]:', err.message);
      return { success: false, orderId: '', isReal: false, error: err.message };
    }
  }

  if (isProd) {
    return {
      success: false,
      orderId: '',
      isReal: false,
      error: 'Payment gateway is not configured for live checkout (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing).'
    };
  }

  // Development-only sandbox order when keys are absent
  const testOrderId = `order_test_${Date.now().toString().slice(-8)}_${crypto.randomBytes(4).toString('hex')}`;
  return { success: true, orderId: testOrderId, isReal: false };
}

function verifyRazorpayPaymentSignature(orderId: string, paymentId: string, signature: string): boolean {
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const isProd = process.env.NODE_ENV === 'production';
  if (keySecret && !orderId.startsWith('order_test_') && !orderId.startsWith('order_sim_')) {
    const text = `${orderId}|${paymentId}`;
    const generated = crypto.createHmac('sha256', keySecret).update(text).digest('hex');
    try {
      return crypto.timingSafeEqual(Buffer.from(generated, 'utf-8'), Buffer.from(signature, 'utf-8'));
    } catch {
      return false;
    }
  }
  // Never accept simulated order prefixes in production
  if (!isProd && !keySecret && orderId.startsWith('order_test_')) {
    return true;
  }
  return false;
}

function verifyRazorpayWebhookSignature(rawBody: Buffer, signature: string, secret: string): boolean {
  if (!signature || !secret || !rawBody) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'utf-8'), Buffer.from(signature, 'utf-8'));
  } catch {
    return false;
  }
}

// 1. Razorpay Public Client Configuration
app.get('/api/razorpay/config', (_req, res) => {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const isConfigured = Boolean(keyId && process.env.RAZORPAY_KEY_SECRET);
  const isLive = Boolean(keyId.startsWith('rzp_live_'));
  return res.json({
    keyId: keyId || 'rzp_test_placeholder',
    isConfigured,
    isLive,
    mode: isLive ? 'live' : 'test',
    companyName: 'Naadferry Music Distribution',
    themeColor: '#2563eb'
  });
});

// 2. Razorpay Order Creation (Backend trusted catalogue calculation)
app.post('/api/razorpay/create-order', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required to initiate checkout.' });
  }
  const roleUpper = String(user.role || '').toUpperCase();
  if (roleUpper !== 'SUPER_ADMIN' && roleUpper !== 'ADMIN' && String(user.artistProfileStatus || '').toUpperCase() !== 'APPROVED') {
    return res.status(403).json({
      error: 'Access locked: Your Artist Profile must be completed and approved by Super Admin before purchasing a distribution plan.',
      code: user.artistProfileStatus === 'Submitted' || user.artistProfileStatus === 'Under Review' ? 'PENDING_APPROVAL' : user.artistProfileStatus === 'Rejected' || user.artistProfileStatus === 'Changes Requested' ? 'REJECTED' : 'PROFILE_INCOMPLETE'
    });
  }

  const artistCountry = String(user.artistProfile?.country || user.country || '').trim();
  if (!isIndiaCountryServer(artistCountry)) {
    return res.status(403).json({
      error: `Razorpay INR checkout is exclusively for Artists located in India. Your approved profile country is "${artistCountry}". Please use PayPal USD checkout.`,
      code: 'WRONG_GATEWAY_FOR_COUNTRY',
      expectedGateway: 'PAYPAL',
      expectedCurrency: 'USD'
    });
  }

  const { planId, autoRenewConsent, currency, amount } = req.body;
  if (currency && String(currency).toUpperCase() !== 'INR') {
    return res.status(400).json({ error: 'Invalid currency for Indian Razorpay checkout. Only INR is permitted.', code: 'INVALID_CURRENCY' });
  }
  const plan = PLAN_CATALOG[planId];
  if (!plan) {
    return res.status(400).json({ error: 'Invalid product or plan specified in catalogue.' });
  }
  if (plan.enabled === false) {
    return res.status(400).json({ error: 'This plan is currently disabled and not available for new purchases.' });
  }
  if (amount !== undefined && Math.abs(Number(amount) - Number(plan.priceINR)) > 0.001) {
    return res.status(400).json({ error: 'Payment amount does not match server pricing.', code: 'INVALID_AMOUNT' });
  }

  // Prevent duplicate orders from repeated rapid clicks (within 3 seconds)
  const now = Date.now();
  const lastAttempt = recentOrderAttempts.get(user.id);
  if (lastAttempt && now - lastAttempt < 3000) {
    return res.status(429).json({ error: 'Checkout request is already processing. Please wait.' });
  }
  recentOrderAttempts.set(user.id, now);

  createRazorpayOrderOnGateway({
    amountPaise: plan.amountPaise,
    currency: 'INR',
    receipt: `rcpt_${Date.now().toString().slice(-8)}`,
    notes: {
      userId: user.id,
      userEmail: user.email,
      planId: plan.id,
      planName: plan.name,
      planType: plan.type
    }
  }).then(async orderRes => {
    if (!orderRes.success || !orderRes.orderId) {
      return res.status(502).json({
        error: orderRes.error || 'Failed to create payment order on gateway.'
      });
    }

    const orderRecord: RazorpayOrderRecord = {
      orderId: orderRes.orderId,
      userId: user.id,
      userEmail: user.email,
      userName: user.fullName,
      planId: plan.id,
      planName: plan.name,
      planType: plan.type,
      amount: plan.priceINR,
      amountPaise: plan.amountPaise,
      currency: 'INR',
      status: 'created',
      recurringConsent: plan.isSubscription ? Boolean(autoRenewConsent) : false,
      autoRenew: plan.isSubscription ? Boolean(autoRenewConsent) : false,
      createdAt: new Date().toISOString(),
      isTestMode: !orderRes.isReal
    };

    razorpayOrders.set(orderRes.orderId, orderRecord);
    await dbSaveOrder(orderRecord);

    return res.json({
      success: true,
      orderId: orderRes.orderId,
      amount: plan.priceINR,
      amountPaise: plan.amountPaise,
      currency: 'INR',
      plan,
      user: {
        fullName: user.fullName,
        email: user.email,
        country: user.country
      },
      keyId: process.env.RAZORPAY_KEY_ID?.trim() || 'rzp_test_placeholder',
      isTestMode: !orderRes.isReal
    });
  }).catch(err => {
    console.error('Order creation failure:', err);
    return res.status(500).json({ error: 'Failed to create payment order on gateway.' });
  });
});

// 3. Razorpay Payment Verification & Activation (Server-side HMAC verification)
app.post('/api/razorpay/verify-payment', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Authentication required to verify payment.' });
  }
  const roleUpper = String(user.role || '').toUpperCase();
  if (roleUpper !== 'SUPER_ADMIN' && roleUpper !== 'ADMIN' && String(user.artistProfileStatus || '').toUpperCase() !== 'APPROVED') {
    return res.status(403).json({
      error: 'Access locked: Your Artist Profile must be completed and approved by Super Admin before completing payment.',
      code: user.artistProfileStatus === 'Submitted' || user.artistProfileStatus === 'Under Review' ? 'PENDING_APPROVAL' : user.artistProfileStatus === 'Rejected' || user.artistProfileStatus === 'Changes Requested' ? 'REJECTED' : 'PROFILE_INCOMPLETE'
    });
  }

  const { orderId, paymentId, signature, planId } = req.body;
  if (!orderId || !paymentId) {
    return res.status(400).json({ error: 'Order reference and Payment ID are required.' });
  }

  const order = razorpayOrders.get(orderId);
  if (!order) {
    return res.status(404).json({ error: 'Order record not found or expired.' });
  }

  if (order.userId !== user.id) {
    return res.status(403).json({ error: 'Unauthorized: order belongs to another artist workspace.' });
  }

  // Prevent plan-substitution attack: strictly enforce the server-locked order.planId
  if (planId && planId !== order.planId) {
    return res.status(400).json({ error: 'Plan mismatch detected during payment verification.' });
  }

  const plan = PLAN_CATALOG[order.planId];
  if (!plan) {
    return res.status(400).json({ error: 'Plan mismatch during payment reconciliation.' });
  }

  // Idempotent check: if already processed and paid, return clean success without duplicating
  if (order.status === 'paid') {
    return res.json({
      success: true,
      message: 'Payment has already been confirmed and plan activated.',
      order,
      plan,
      alreadyProcessed: true
    });
  }

  // Verify HMAC-SHA256 signature
  const isValid = verifyRazorpayPaymentSignature(orderId, paymentId, signature || '');
  if (!isValid) {
    order.status = 'failed';
    order.failureReason = 'Cryptographic signature mismatch';
    await dbSaveOrder(order);
    const sigAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PAYMENT_SIGNATURE_FAILED',
      entityType: 'Order',
      entityId: orderId,
      details: `Payment verification failed for payment ${paymentId}. Signature mismatch.`,
      timestamp: new Date().toISOString()
    };
    auditLogs.push(sigAudit);
    await dbSaveAuditLog(sigAudit);
    return res.status(400).json({ error: 'Invalid payment signature. Verification failed on server.' });
  }

  // Update order status
  order.status = 'paid';
  order.paymentId = paymentId;
  order.signature = signature;
  order.paidAt = new Date().toISOString();

  // Activate Plan in User Profile and Dashboard
  user.selectedPlanId = plan.id;
  const dashboard = getUserDashboard(user.id);
  dashboard.planId = plan.id;

  const now = new Date();
  const validityDays = plan.validityDays || (plan.type === 'monthly' ? 30 : 365);
  const expiresAtDate = new Date(now.getTime() + validityDays * 24 * 3600 * 1000).toISOString();
  const renewsAtDate = expiresAtDate.split('T')[0];

  dashboard.subscription = {
    status: 'active',
    planId: plan.id,
    planName: plan.name,
    billingFrequency: plan.type,
    startedAt: now.toISOString(),
    expiresAt: expiresAtDate,
    renewsAt: renewsAtDate,
    orderId,
    paymentId,
    amount: plan.priceINR,
    autoRenew: order.autoRenew,
    paymentStatus: 'Verified & Paid',
    daysRemaining: validityDays,
    oneTimeUsed: false,
    oneTimeUsedAt: undefined,
    consumedReleaseId: undefined
  };

  // Add confirmed debit transaction to artist wallet ledger
  const tx = {
    id: 'tx-rzp-' + Date.now().toString().slice(-6),
    type: 'Debit' as const,
    amount: plan.priceINR,
    description: `Razorpay Payment: ${plan.name} (${plan.type === 'one-time' ? 'One-time Release' : plan.type + ' Subscription'})`,
    status: 'Completed' as const,
    reference: paymentId,
    date: new Date().toISOString().split('T')[0]
  };
  dashboard.transactions.unshift(tx);

  await dbSaveOrder(order);
  await dbUpsertUser(user);
  await dbSaveDashboard(user.id, dashboard);

  // Audit log
  const rzpAudit: AuditLog = {
    id: 'aud_' + Date.now(),
    actorEmail: user.email,
    actorRole: user.role,
    action: 'RAZORPAY_PAYMENT_VERIFIED',
    entityType: 'Payment',
    entityId: orderId,
    details: `Verified payment ${paymentId} for ₹${plan.priceINR} (${plan.name}). Activated for ${user.email}.`,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(rzpAudit);
  await dbSaveAuditLog(rzpAudit);

  return res.json({
    success: true,
    message: `Payment verified successfully! Your plan "${plan.name}" is now active.`,
    order,
    plan,
    transaction: tx
  });
});

// 4. Record Payment Failure
app.post('/api/razorpay/record-failure', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { orderId, errorReason, paymentId } = req.body;
  const order = razorpayOrders.get(orderId);
  if (order) {
    if (order.userId !== user.id && user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Unauthorized: order belongs to another user.' });
    }
    order.status = 'failed';
    order.failureReason = errorReason || 'Customer bank authorization rejected';
    if (paymentId) order.paymentId = paymentId;
    await dbSaveOrder(order);

    const failAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'PAYMENT_FAILED',
      entityType: 'Order',
      entityId: orderId,
      details: `Payment failure recorded for order ${orderId}: ${errorReason || 'Unspecified'}`,
      timestamp: new Date().toISOString()
    };
    auditLogs.push(failAudit);
    await dbSaveAuditLog(failAudit);
  }

  return res.json({ success: true });
});

// 5. Record Payment Dismissal / Cancellation
app.post('/api/razorpay/record-cancellation', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { orderId } = req.body;
  const order = razorpayOrders.get(orderId);
  if (order) {
    if (order.userId !== user.id && user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Unauthorized: order belongs to another user.' });
    }
    if (order.status === 'created') {
      order.status = 'cancelled';
      await dbSaveOrder(order);
    }
  }
  return res.json({ success: true });
});

// 6. Subscription Cancellation / Auto-Renew Toggle
app.post('/api/razorpay/cancel-subscription', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });
  const roleUpper = String(user.role || '').toUpperCase();
  if (roleUpper !== 'SUPER_ADMIN' && roleUpper !== 'ADMIN' && String(user.artistProfileStatus || '').toUpperCase() !== 'APPROVED') {
    return res.status(403).json({
      error: 'Access locked: Your Artist Profile must be completed and approved by Super Admin before managing subscriptions.',
      code: 'PROFILE_INCOMPLETE'
    });
  }

  const dashboard = getUserDashboard(user.id);
  if (dashboard.subscription) {
    dashboard.subscription.autoRenew = false;
    dashboard.subscription.status = 'cancelled';
    dashboard.subscription.cancelledAt = new Date().toISOString();
    await dbSaveDashboard(user.id, dashboard);

    const cancelAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'SUBSCRIPTION_AUTORENEW_CANCELLED',
      entityType: 'Subscription',
      entityId: dashboard.subscription.orderId,
      details: `Auto-renewal cancelled by user ${user.email} for plan ${dashboard.subscription.planName}.`,
      timestamp: new Date().toISOString()
    };
    auditLogs.push(cancelAudit);
    await dbSaveAuditLog(cancelAudit);
  }

  return res.json({
    success: true,
    message: 'Subscription auto-renewal has been cancelled. Your benefits remain active until the end of your billing cycle.'
  });
});

// 7. Razorpay Webhook Handler (Fail-closed HMAC signature verification + Idempotent reconciliation)
app.post('/api/razorpay/webhook', async (req: any, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  const signature = req.headers['x-razorpay-signature'] as string;

  if (!webhookSecret) {
    console.warn('[Razorpay Webhook Rejected] RAZORPAY_WEBHOOK_SECRET is not configured.');
    return res.status(503).json({ error: 'Webhook verification secret is not configured on the server.' });
  }

  const isValid = verifyRazorpayWebhookSignature(req.rawBody, signature, webhookSecret);
  if (!isValid) {
    console.warn('[Razorpay Webhook Warning] Invalid webhook signature detected.');
    return res.status(400).json({ error: 'Invalid webhook signature.' });
  }

  const eventPayload = req.body;
  const eventType = eventPayload?.event;
  const eventId = eventPayload?.event_id || req.headers['x-razorpay-event-id'] || `${eventType}_${Date.now()}`;

  // Idempotency: Ignore duplicate webhook event dispatches
  if (processedWebhookEvents.has(eventId)) {
    return res.status(200).json({ status: 'duplicate_event_acknowledged' });
  }
  processedWebhookEvents.add(eventId);

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const paymentEntity = eventPayload?.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id || eventPayload?.payload?.order?.entity?.id;
      const paymentId = paymentEntity?.id;

      if (orderId && razorpayOrders.has(orderId)) {
        const order = razorpayOrders.get(orderId)!;
        if (order.status !== 'paid') {
          order.status = 'paid';
          order.paymentId = paymentId;
          order.paidAt = new Date().toISOString();

          // Reconcile user plan and ledger
          const user = Array.from(users.values()).find(u => u.id === order.userId);
          if (user) {
            user.selectedPlanId = order.planId;
            const dashboard = getUserDashboard(user.id);
            dashboard.planId = order.planId;
            const plan = PLAN_CATALOG[order.planId];
            const validityDays = plan?.validityDays || (order.planType === 'monthly' ? 30 : 365);
            const expiresAtIso = new Date(Date.now() + validityDays * 86400000).toISOString();

            dashboard.subscription = {
              status: 'active',
              planId: order.planId,
              planName: order.planName,
              billingFrequency: order.planType,
              startedAt: new Date().toISOString(),
              expiresAt: expiresAtIso,
              renewsAt: expiresAtIso.split('T')[0],
              daysRemaining: validityDays,
              paymentStatus: 'Verified & Paid',
              orderId,
              paymentId,
              amount: order.amount,
              autoRenew: order.autoRenew,
              oneTimeUsed: false,
              oneTimeUsedAt: undefined,
              consumedReleaseId: undefined
            };

            dashboard.transactions.unshift({
              id: 'tx-rzp-wh-' + Date.now().toString().slice(-5),
              type: 'Debit',
              amount: order.amount,
              description: `Razorpay Webhook: ${order.planName} (${order.planType})`,
              status: 'Completed',
              reference: paymentId,
              date: new Date().toISOString().split('T')[0]
            });
            await dbUpsertUser(user);
            await dbSaveDashboard(user.id, dashboard);
          }

          await dbSaveOrder(order);
          const whAudit: AuditLog = {
            id: 'aud_' + Date.now(),
            actorEmail: 'system@razorpay.webhook',
            actorRole: 'system',
            action: 'WEBHOOK_PAYMENT_RECONCILED',
            entityType: 'Payment',
            entityId: orderId,
            details: `Reconciled payment ${paymentId} via Razorpay webhook (${eventType}).`,
            timestamp: new Date().toISOString()
          };
          auditLogs.push(whAudit);
          await dbSaveAuditLog(whAudit);
        }
      }
    } else if (eventType === 'payment.failed') {
      const paymentEntity = eventPayload?.payload?.payment?.entity;
      const orderId = paymentEntity?.order_id;
      if (orderId && razorpayOrders.has(orderId)) {
        const order = razorpayOrders.get(orderId)!;
        order.status = 'failed';
        order.failureReason = paymentEntity?.error_description || 'Gateway reported transaction failure';
        await dbSaveOrder(order);
      }
    } else if (eventType === 'subscription.cancelled') {
      const subEntity = eventPayload?.payload?.subscription?.entity;
      // Reconcile subscription cancellation
      for (const [ownerId, db] of userDashboards.entries()) {
        if (db.subscription && db.subscription.paymentId === subEntity?.id) {
          db.subscription.status = 'cancelled';
          db.subscription.autoRenew = false;
          await dbSaveDashboard(ownerId, db);
        }
      }
    }
  } catch (err: any) {
    console.error('[Razorpay Webhook Processing Error]:', err.message);
  }

  return res.status(200).json({ status: 'ok', eventId });
});

// 8. Admin Payment Ledger API
app.get('/api/admin/payments', requireAdmin, (_req, res) => {
  const allOrders = Array.from(razorpayOrders.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const totalRevenue = allOrders
    .filter(o => o.status === 'paid')
    .reduce((sum, o) => sum + o.amount, 0);

  const paidCount = allOrders.filter(o => o.status === 'paid').length;
  const failedCount = allOrders.filter(o => o.status === 'failed').length;
  const createdCount = allOrders.filter(o => o.status === 'created').length;

  return res.json({
    payments: allOrders,
    metrics: {
      totalRevenue,
      paidCount,
      failedCount,
      createdCount,
      totalOrders: allOrders.length
    }
  });
});

// Legacy unverified checkout endpoints disabled to prevent unverified plan activation
app.post('/api/checkout/create-order', (_req, res) => {
  return res.status(410).json({ error: 'Deprecated endpoint. Use /api/razorpay/create-order.' });
});

app.post('/api/checkout/verify-payment', (_req, res) => {
  return res.status(410).json({ error: 'Deprecated endpoint. Use /api/razorpay/verify-payment.' });
});

// ======================== DASHBOARD API ========================

app.get('/api/dashboard/data', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized. Please log in.' });
  }

  const data = getUserDashboard(user.id);
  await dbSyncAndListPromotions().catch(() => []);
  const eligibility = evaluateReleaseUploadEligibility(user, data, PLAN_CATALOG);

  // Strict real ledger & statement verification for all accounts
  const realFinance = await computeRealFinancialSummary(user.id);
  if (realFinance.dataUnavailable) {
    return res.status(503).json({
      error: 'Data Unavailable: Unable to query verified financial ledger.',
      dataUnavailable: true
    });
  }

  const promotions = await dbSyncAndListPromotions().catch(() => []);
  const userPromo = promotions.find(p => p.userId === user.id || p.userEmail === user.email);

  return res.json({
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      country: user.country,
      role: user.role,
      isActive: user.isActive,
      artistProfileStatus: user.artistProfileStatus || 'Incomplete',
      artistProfile: user.artistProfile || undefined
    },
    ...data,
    balance: realFinance.clearedBalance,
    lastPayout: realFinance.lastPayout,
    pendingRoyalties: realFinance.pendingRoyalties,
    projectedRoyalties: 0,
    totalNetRoyalties: realFinance.totalNetRoyalties,
    hasFinancialRecords: realFinance.hasFinancialRecords,
    monthlyRoyalties: realFinance.monthlyRoyalties,
    dspBreakdown: realFinance.dspBreakdown,
    topTracks: realFinance.topTracks,
    transactions: realFinance.transactions,
    payouts: realFinance.payouts,
    eligibility,
    promotionalProgram: {
      totalSlots: 10,
      slotsUsed: promotions.length,
      slotsRemaining: Math.max(0, 10 - promotions.length),
      userAllocation: userPromo || null
    }
  });
});

// Release Details by ID
app.get('/api/dashboard/releases/:id', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const release = dashboard.releases.find(r => r.id === req.params.id);

  if (!release && user.role !== 'admin' && user.role !== 'SUPER_ADMIN') {
    return res.status(404).json({ error: 'Release not found or unauthorized.' });
  }

  // Admin access fallback
  if (!release && (user.role === 'admin' || user.role === 'SUPER_ADMIN')) {
    const found = findReleaseById(req.params.id);
    if (!found) return res.status(404).json({ error: 'Release not found.' });
    return res.json({ release: found.release });
  }

  return res.json({ release });
});

// Upload Audio Master endpoint (Multer -> S3 or PostgreSQL persistent storage)
app.post('/api/dashboard/upload/audio', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const eligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  if (!eligibility.eligible) {
    return res.status(403).json({
      error: eligibility.blockingMessage || 'Release upload is currently locked until onboarding and subscription requirements are met.',
      eligibility
    });
  }

  audioUpload.single('audioFile')(req, res, async (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Failed to upload audio file.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file was received.' });
    }

    try {
      const file = req.file;
      const stored = await saveUploadedMedia({
        userId: user.id,
        category: 'audio',
        originalName: file.originalname,
        mimeType: file.mimetype || 'audio/wav',
        buffer: file.buffer,
        localUploadDir: audioUploadDir
      });
      return res.json({
        success: true,
        fileName: stored.fileName,
        originalName: file.originalname,
        size: stored.size,
        mimetype: stored.mimeType,
        fileUrl: stored.fileUrl,
        storageProvider: stored.storageProvider
      });
    } catch (uploadErr: any) {
      return res.status(500).json({ error: uploadErr.message || 'Failed to persist audio file.' });
    }
  });
});

// Upload Artwork endpoint (Multer -> S3 or PostgreSQL persistent storage)
app.post('/api/dashboard/upload/artwork', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const eligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  if (!eligibility.eligible) {
    return res.status(403).json({
      error: eligibility.blockingMessage || 'Artwork upload is currently locked until onboarding and subscription requirements are met.',
      eligibility
    });
  }

  artworkUpload.single('artworkFile')(req, res, async (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Failed to upload artwork file.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No artwork file was received.' });
    }

    try {
      const file = req.file;
      const stored = await saveUploadedMedia({
        userId: user.id,
        category: 'artwork',
        originalName: file.originalname,
        mimeType: file.mimetype || 'image/jpeg',
        buffer: file.buffer,
        localUploadDir: artworkUploadDir
      });
      return res.json({
        success: true,
        fileName: stored.fileName,
        originalName: file.originalname,
        size: stored.size,
        mimetype: stored.mimeType,
        fileUrl: stored.fileUrl,
        storageProvider: stored.storageProvider
      });
    } catch (uploadErr: any) {
      return res.status(500).json({ error: uploadErr.message || 'Failed to persist artwork file.' });
    }
  });
});

// Upload Artist Image endpoint (Multer -> S3 or PostgreSQL persistent storage)
app.post('/api/dashboard/upload/artist-image', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const eligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  if (!eligibility.eligible) {
    return res.status(403).json({
      error: eligibility.blockingMessage || 'Artist image upload is currently locked until onboarding and subscription requirements are met.',
      eligibility
    });
  }

  artworkUpload.single('artistImage')(req, res, async (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Failed to upload artist image.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'No artist image file was received.' });
    }

    try {
      const file = req.file;
      const stored = await saveUploadedMedia({
        userId: user.id,
        category: 'artwork',
        originalName: file.originalname,
        mimeType: file.mimetype || 'image/jpeg',
        buffer: file.buffer,
        localUploadDir: artworkUploadDir
      });
      return res.json({
        success: true,
        fileName: stored.fileName,
        originalName: file.originalname,
        size: stored.size,
        mimetype: stored.mimeType,
        fileUrl: stored.fileUrl,
        storageProvider: stored.storageProvider
      });
    } catch (uploadErr: any) {
      return res.status(500).json({ error: uploadErr.message || 'Failed to persist artist image.' });
    }
  });
});

// Stream / download persisted public release media (explicitly forbids private kyc/evidence files)
app.get('/api/media/:fileId', async (req, res) => {
  try {
    const fileId = req.params.fileId;
    if (
      fileId.startsWith('kyc-') ||
      fileId.startsWith('evidence-') ||
      fileId.startsWith('document-') ||
      fileId.startsWith('agreement-template-') ||
      fileId.startsWith('signed-agreement-')
    ) {
      return res.status(403).json({ error: 'Access forbidden to private compliance documents.' });
    }
    const media = await getStoredMedia(fileId);
    if (!media) {
      return res.status(404).json({ error: 'Media file not found.' });
    }
    if (
      media.category === 'kyc' ||
      media.category === 'evidence' ||
      media.category === 'document' ||
      media.category === 'agreement-template' ||
      media.category === 'signed-agreement'
    ) {
      return res.status(403).json({ error: 'Access forbidden to private compliance documents.' });
    }
    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(media.originalName)}"`);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(media.buffer);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to retrieve media file.' });
  }
});

function buildNormalizedReleaseFields(body: any, dashboard: UserDashboardData, existingRelease?: StoredRelease) {
  const {
    title,
    version,
    aiContentDeclaration,
    artist,
    featuredArtists,
    isVariousArtists,
    label,
    type,
    language,
    primaryGenre,
    secondaryGenre,
    releaseDate,
    originalReleaseDate,
    digitalReleaseDate,
    preOrderDate,
    timeZone,
    distributionPlatforms,
    productionYear,
    pLine,
    cLine,
    catalogNumber,
    artistDetails,
    tracks,
    artworkUrl,
    copyrightOwner,
    copyrightYear,
    recordingOwner,
    territories,
    rightsConfirmed,
    upc,
    lyrics,
    lyricsFileUrl,
    rightsDeclarations,
    clientSubmissionToken
  } = body || {};

  const safeTitle = typeof title === 'string' && title.trim() ? title.trim() : existingRelease?.title || 'Untitled Draft';
  const safeArtist = typeof artist === 'string' && artist.trim() ? artist.trim() : existingRelease?.artist || '';
  const safeType: 'Single' | 'EP' | 'Album' =
    type === 'EP' || type === 'Album' ? type : type === 'Single' ? 'Single' : existingRelease?.type || 'Single';
  const safeAiDecl: 'No AI' | 'Partially AI' | 'Entirely AI' =
    aiContentDeclaration === 'Partially AI' || aiContentDeclaration === 'Entirely AI'
      ? aiContentDeclaration
      : 'No AI';
  const prodYear = Number(productionYear || copyrightYear || existingRelease?.productionYear || new Date().getFullYear());
  const effectiveReleaseDate =
    (typeof digitalReleaseDate === 'string' && digitalReleaseDate.trim()) ||
    (typeof releaseDate === 'string' && releaseDate.trim()) ||
    existingRelease?.releaseDate ||
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];

  const formattedTracks: ReleaseTrack[] =
    Array.isArray(tracks) && tracks.length > 0
      ? tracks.map((t: any, idx: number) => ({
          trackNumber: idx + 1,
          title: (t.title && String(t.title).trim()) || `${safeTitle} - Track ${idx + 1}`,
          version: t.version ? String(t.version).trim() : 'Original Mix',
          isrc: (t.isrc && String(t.isrc).trim()) || `IN-RUD-26-${Math.floor(1000 + Math.random() * 9000)}`,
          primaryArtist: (t.primaryArtist && String(t.primaryArtist).trim()) || safeArtist,
          featuredArtists: t.featuredArtists ? String(t.featuredArtists).trim() : '',
          composer: (t.composer && String(t.composer).trim()) || safeArtist,
          lyricist: (t.lyricist && String(t.lyricist).trim()) || safeArtist,
          producer: t.producer ? String(t.producer).trim() : '',
          musicDirector: t.musicDirector ? String(t.musicDirector).trim() : '',
          language: (t.language && String(t.language).trim()) || language || 'English',
          duration: t.duration || '03:30',
          audioFileName: t.audioFileName || '',
          audioFileUrl: t.audioFileUrl || '',
          audioFileSize: typeof t.audioFileSize === 'number' ? t.audioFileSize : undefined,
          audioQuality: t.audioQuality,
          explicit: Boolean(t.explicit)
        }))
      : existingRelease?.tracks || [];

  const platformsList: string[] = Array.isArray(distributionPlatforms)
    ? distributionPlatforms.map((p: any) => String(p).trim()).filter(Boolean)
    : existingRelease?.distributionPlatforms || [];

  return {
    title: safeTitle,
    version: typeof version === 'string' ? version.trim() : existingRelease?.version,
    aiContentDeclaration: safeAiDecl,
    artist: safeArtist,
    featuredArtists: typeof featuredArtists === 'string' ? featuredArtists.trim() : existingRelease?.featuredArtists,
    isVariousArtists: Boolean(isVariousArtists),
    label: (typeof label === 'string' && label.trim()) || existingRelease?.label || dashboard.labels[0]?.name || 'Independent / Self-Released',
    upc: (upc && String(upc).trim()) || existingRelease?.upc || '890' + Math.floor(1000000000 + Math.random() * 9000000000),
    catalogNumber: typeof catalogNumber === 'string' ? catalogNumber.trim() : existingRelease?.catalogNumber,
    type: safeType,
    language: (typeof language === 'string' && language.trim()) || existingRelease?.language || 'English',
    primaryGenre: (typeof primaryGenre === 'string' && primaryGenre.trim()) || existingRelease?.primaryGenre || '',
    secondaryGenre: typeof secondaryGenre === 'string' ? secondaryGenre.trim() : existingRelease?.secondaryGenre || '',
    releaseDate: effectiveReleaseDate,
    originalReleaseDate: typeof originalReleaseDate === 'string' ? originalReleaseDate.trim() : existingRelease?.originalReleaseDate || effectiveReleaseDate,
    digitalReleaseDate: typeof digitalReleaseDate === 'string' ? digitalReleaseDate.trim() : existingRelease?.digitalReleaseDate || effectiveReleaseDate,
    preOrderDate: typeof preOrderDate === 'string' ? preOrderDate.trim() : existingRelease?.preOrderDate || '',
    timeZone: typeof timeZone === 'string' && timeZone.trim() ? timeZone.trim() : existingRelease?.timeZone || 'Listener Local Time',
    distributionPlatforms: platformsList,
    productionYear: prodYear,
    pLine: (typeof pLine === 'string' && pLine.trim()) || existingRelease?.pLine || `℗ ${prodYear} ${safeArtist || 'Artist'}`,
    cLine: (typeof cLine === 'string' && cLine.trim()) || existingRelease?.cLine || `© ${prodYear} ${(typeof label === 'string' && label.trim()) || safeArtist || 'Artist'}`,
    artistDetails: artistDetails && typeof artistDetails === 'object' ? artistDetails : existingRelease?.artistDetails,
    tracks: formattedTracks,
    artworkUrl: typeof artworkUrl === 'string' ? artworkUrl : existingRelease?.artworkUrl || '',
    lyrics: typeof lyrics === 'string' ? lyrics : existingRelease?.lyrics,
    lyricsFileUrl: typeof lyricsFileUrl === 'string' ? lyricsFileUrl : existingRelease?.lyricsFileUrl,
    rightsDeclarations: rightsDeclarations || existingRelease?.rightsDeclarations,
    copyrightOwner: (typeof copyrightOwner === 'string' && copyrightOwner.trim()) || (typeof cLine === 'string' && cLine.trim()) || existingRelease?.copyrightOwner || safeArtist || 'Artist',
    copyrightYear: prodYear,
    recordingOwner: (typeof recordingOwner === 'string' && recordingOwner.trim()) || (typeof pLine === 'string' && pLine.trim()) || existingRelease?.recordingOwner || safeArtist || 'Artist',
    territories: (typeof territories === 'string' && territories.trim()) || existingRelease?.territories || 'Worldwide',
    rightsConfirmed: Boolean(rightsConfirmed),
    clientSubmissionToken: typeof clientSubmissionToken === 'string' ? clientSubmissionToken : existingRelease?.clientSubmissionToken
  };
}

function validateReleaseSubmission(normalized: ReturnType<typeof buildNormalizedReleaseFields>): string[] {
  const missing: string[] = [];
  if (!normalized.artworkUrl) missing.push('Cover Artwork');
  if (!normalized.title || normalized.title === 'Untitled Draft') missing.push('Release Title');
  if (!normalized.artist) missing.push('Primary Artist');
  if (!normalized.primaryGenre) missing.push('Genre');
  if (!normalized.pLine || !normalized.cLine || !normalized.productionYear) missing.push('Copyright / P-Line & C-Line');
  if (!normalized.digitalReleaseDate && !normalized.releaseDate) missing.push('Release Date');
  if (!Array.isArray(normalized.distributionPlatforms) || normalized.distributionPlatforms.length === 0) {
    missing.push('Distribution Platforms (at least 1)');
  }
  if (!Array.isArray(normalized.tracks) || normalized.tracks.length === 0) {
    missing.push('At least 1 Audio Track');
  } else {
    normalized.tracks.forEach((tr, idx) => {
      if (!tr.audioFileUrl) missing.push(`Track ${idx + 1} Audio File`);
      if (!tr.title || !tr.composer || !tr.lyricist) missing.push(`Track ${idx + 1} Credits & Title`);
    });
  }
  if (!normalized.rightsConfirmed) missing.push('Rights Ownership Confirmation');
  return missing;
}

function validateExpressPlanReleaseConstraints(
  userRole: string | undefined,
  planId: string | undefined,
  releaseType: 'Single' | 'EP' | 'Album',
  tracks: ReleaseTrack[]
): { error: string; code: string; upgradeRequired?: boolean } | null {
  if (userRole === 'SUPER_ADMIN' || userRole === 'admin') return null;
  if (!planId) return null;
  const quotaSpec = getPlanSubmissionQuota(planId);
  if (quotaSpec.maxTracksPerRelease === 1 && (tracks.length !== 1 || releaseType !== 'Single')) {
    return {
      error:
        'Your One-Time plan covers only 1 single song release (1 track maximum). Upgrade to a Monthly or Yearly plan for unlimited singles, EPs, and albums.',
      code: 'ONE_TIME_SINGLE_TRACK_ONLY',
      upgradeRequired: true
    };
  }
  if (quotaSpec.maxTracksPerRelease !== null && quotaSpec.maxTracksPerRelease > 0 && tracks.length > quotaSpec.maxTracksPerRelease) {
    return {
      error: `Your current plan allows up to ${quotaSpec.maxTracksPerRelease} tracks per release. Upgrade to a Monthly or Yearly plan for unlimited releases.`,
      code: 'PLAN_TRACK_LIMIT_EXCEEDED',
      upgradeRequired: true
    };
  }
  return null;
}

function markExpressOneTimePlanUsed(
  dashboard: UserDashboardData,
  userRole: string | undefined,
  releaseId: string,
  nowIso: string
) {
  if (userRole === 'SUPER_ADMIN' || userRole === 'admin') return;
  if (!dashboard.subscription) return;
  const quotaSpec = getPlanSubmissionQuota(dashboard.subscription.planId);
  if (quotaSpec.isOneTime) {
    dashboard.subscription.oneTimeUsed = true;
    dashboard.subscription.oneTimeUsedAt = nowIso;
    dashboard.subscription.consumedReleaseId = releaseId;
  }
}

// Create Release (Draft save or Final Submission -> Under Review)
app.post('/api/dashboard/releases', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { status, saveAsDraft, draftId, clientSubmissionToken } = req.body || {};
  const roleUpper = String(user.role || '').toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const rawReqStatus = String(status || '').trim();
  const forbiddenStatuses = ['Approved', 'Distributed', 'Delivered', 'Live', 'Rejected'];
  if (rawReqStatus && forbiddenStatuses.includes(rawReqStatus) && !isPrivileged) {
    return res.status(403).json({ error: `Status "${rawReqStatus}" cannot be set directly by an artist.`, code: 'FORBIDDEN_STATUS' });
  }
  const targetStatus: 'Draft' | 'Under Review' = saveAsDraft || status === 'Draft' ? 'Draft' : 'Under Review';

  const dashboard = getUserDashboard(user.id);
  const eligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  if (!isPrivileged && String(user.artistProfileStatus || '').toUpperCase() !== 'APPROVED') {
    return res.status(403).json({
      error: 'Access locked: Your Artist Profile must be completed and approved by Super Admin before creating or submitting releases.',
      code: user.artistProfileStatus === 'Submitted' || user.artistProfileStatus === 'Under Review' ? 'PENDING_APPROVAL' : user.artistProfileStatus === 'Rejected' || user.artistProfileStatus === 'Changes Requested' ? 'REJECTED' : 'PROFILE_INCOMPLETE',
      eligibility
    });
  }

  // Prevent duplicate submission if clientSubmissionToken already completed
  if (targetStatus === 'Under Review' && clientSubmissionToken) {
    const duplicate = dashboard.releases.find(
      r => r.clientSubmissionToken === clientSubmissionToken && r.status !== 'Draft'
    );
    if (duplicate) {
      return res.json({
        success: true,
        duplicatePrevented: true,
        release: duplicate
      });
    }
  }

  // If draftId provided, update existing draft cleanly instead of creating a duplicate
  if (draftId) {
    const existingIdx = dashboard.releases.findIndex(r => r.id === draftId);
    if (existingIdx !== -1) {
      const existing = dashboard.releases[existingIdx];
      if (existing.userId !== user.id) {
        return res.status(403).json({ error: 'You do not have permission to update this release.' });
      }
      if (existing.status !== 'Draft' && existing.status !== 'Changes Requested' && existing.status !== 'Action Required') {
        return res.status(409).json({
          error: `Release "${existing.title}" is already ${existing.status} and cannot be resubmitted here.`,
          release: existing
        });
      }

      const canSubmit = eligibility.eligible || ((existing.status === 'Changes Requested' || existing.status === 'Action Required') && eligibility.checks.subscriptionActive);
      if (!canSubmit && targetStatus === 'Under Review') {
        return res.status(403).json({
          error: eligibility.blockingMessage || 'Release submission requires a verified email, 100% approved Artist Profile, and an active distribution plan.',
          code: eligibility.blockingCode,
          upgradeRequired: eligibility.upgradeRequired,
          eligibility
        });
      }

      const normalized = buildNormalizedReleaseFields(req.body, dashboard, existing);
      if (targetStatus === 'Under Review') {
        const missing = validateReleaseSubmission(normalized);
        if (missing.length > 0) {
          return res.status(400).json({
            error: `Cannot submit release. Missing required information: ${missing.join(', ')}`,
            missingFields: missing
          });
        }
        const planConstraint = validateExpressPlanReleaseConstraints(
          user.role,
          dashboard.subscription?.planId || existing.subscriptionPlanId,
          normalized.type,
          normalized.tracks
        );
        if (planConstraint) {
          return res.status(400).json(planConstraint);
        }
      }

      const nowIso = new Date().toISOString();
      const updatedRelease: StoredRelease = {
        ...existing,
        ...normalized,
        status: targetStatus,
        submittedAt: targetStatus === 'Under Review' && existing.status === 'Draft' ? nowIso : existing.submittedAt || nowIso,
        updatedAt: nowIso,
        subscriptionOrderId:
          targetStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
            ? dashboard.subscription?.orderId
            : existing.subscriptionOrderId,
        subscriptionPlanId:
          targetStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
            ? dashboard.subscription?.planId
            : existing.subscriptionPlanId
      };
      dashboard.releases[existingIdx] = updatedRelease;
      if (targetStatus === 'Under Review' && existing.status === 'Draft') {
        markExpressOneTimePlanUsed(dashboard, user.role, updatedRelease.id, nowIso);
      }
      await dbSaveDashboard(user.id, dashboard);

      let aiJob: AiReviewJob | null = null;
      if (targetStatus === 'Under Review') {
        const relAudit: AuditLog = {
          id: 'aud_' + Date.now(),
          actorEmail: user.email,
          actorRole: user.role,
          action: 'RELEASE_SUBMITTED',
          entityType: 'Release',
          entityId: updatedRelease.id,
          details: `Release "${updatedRelease.title}" submitted for review by ${user.fullName}`,
          timestamp: nowIso
        };
        auditLogs.push(relAudit);
        await dbSaveAuditLog(relAudit);
        if (aiSettings.aiReviewEnabled) {
          aiJob = enqueueAiReviewJob(aiContext, user.id, updatedRelease.id);
        }
      }

      return res.json({
        success: true,
        submissionId: 'SUB-' + Date.now().toString().slice(-6),
        release: updatedRelease,
        aiJob,
        message:
          targetStatus === 'Draft'
            ? 'Draft saved successfully.'
            : 'Release submitted successfully and is now Under Review.'
      });
    }
  }

  if (targetStatus === 'Under Review' && !eligibility.eligible) {
    return res.status(403).json({
      error: eligibility.blockingMessage || 'Release submission requires a verified email, 100% approved Artist Profile, and an active distribution plan.',
      code: eligibility.blockingCode,
      upgradeRequired: eligibility.upgradeRequired,
      eligibility
    });
  }

  const normalized = buildNormalizedReleaseFields(req.body, dashboard);
  if (targetStatus === 'Under Review') {
    const missing = validateReleaseSubmission(normalized);
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Cannot submit release. Missing required information: ${missing.join(', ')}`,
        missingFields: missing
      });
    }
    const planConstraint = validateExpressPlanReleaseConstraints(
      user.role,
      dashboard.subscription?.planId,
      normalized.type,
      normalized.tracks
    );
    if (planConstraint) {
      return res.status(400).json(planConstraint);
    }
  }

  const nowIso = new Date().toISOString();
  const releaseId = 'rel-' + (dashboard.releases.length + 301) + '-' + Date.now().toString().slice(-4);
  const newRelease: StoredRelease = {
    id: releaseId,
    userId: user.id,
    ...normalized,
    status: targetStatus,
    submittedAt: nowIso,
    updatedAt: nowIso,
    subscriptionOrderId: targetStatus === 'Under Review' && !isPrivileged ? dashboard.subscription?.orderId : undefined,
    subscriptionPlanId: targetStatus === 'Under Review' && !isPrivileged ? dashboard.subscription?.planId : undefined
  };

  dashboard.releases.unshift(newRelease);
  if (targetStatus === 'Under Review') {
    markExpressOneTimePlanUsed(dashboard, user.role, newRelease.id, nowIso);
  }
  await dbSaveDashboard(user.id, dashboard);

  let aiJob: AiReviewJob | null = null;
  if (targetStatus === 'Under Review') {
    const relAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: 'RELEASE_SUBMITTED',
      entityType: 'Release',
      entityId: releaseId,
      details: `Release "${newRelease.title}" submitted for review by ${user.fullName}`,
      timestamp: nowIso
    };
    auditLogs.push(relAudit);
    await dbSaveAuditLog(relAudit);

    if (aiSettings.aiReviewEnabled) {
      aiJob = enqueueAiReviewJob(aiContext, user.id, newRelease.id);
    }
  }

  const updatedEligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  return res.json({
    success: true,
    submissionId: 'SUB-' + Date.now().toString().slice(-6),
    release: newRelease,
    eligibility: updatedEligibility,
    aiJob,
    message:
      targetStatus === 'Draft'
        ? 'Draft saved successfully.'
        : 'Release submitted successfully. Status is now Under Review.'
  });
});

// Update Draft or Changes Requested Release
app.put('/api/dashboard/releases/:id', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const idx = dashboard.releases.findIndex(r => r.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Release not found or unauthorized.' });
  }

  const existing = dashboard.releases[idx];
  if (existing.userId !== user.id) {
    return res.status(403).json({ error: 'Forbidden. You can only modify your own releases.' });
  }

  const { status, saveAsDraft, clientSubmissionToken } = req.body || {};
  const roleUpperPut = String(user.role || '').toUpperCase();
  const isPrivilegedPut = roleUpperPut === 'SUPER_ADMIN' || roleUpperPut === 'ADMIN';
  const rawReqStatusPut = String(status || '').trim();
  const forbiddenStatusesPut = ['Approved', 'Distributed', 'Delivered', 'Live', 'Rejected'];
  if (rawReqStatusPut && forbiddenStatusesPut.includes(rawReqStatusPut) && !isPrivilegedPut) {
    return res.status(403).json({ error: `Status "${rawReqStatusPut}" cannot be set directly by an artist.`, code: 'FORBIDDEN_STATUS' });
  }
  const targetStatus: 'Draft' | 'Under Review' = saveAsDraft === true || status === 'Draft' ? 'Draft' : 'Under Review';

  if (
    targetStatus === 'Under Review' &&
    existing.status === 'Under Review' &&
    clientSubmissionToken &&
    existing.clientSubmissionToken === clientSubmissionToken
  ) {
    return res.json({ success: true, release: existing, duplicatePrevented: true });
  }

  if (existing.status !== 'Draft' && existing.status !== 'Changes Requested' && existing.status !== 'Action Required') {
    return res.status(409).json({
      error: `Release "${existing.title}" is currently ${existing.status} and locked from artist edits.`
    });
  }

  const eligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  const roleUpper = String(user.role || '').toUpperCase();
  const isPrivileged = roleUpper === 'SUPER_ADMIN' || roleUpper === 'ADMIN';
  const wasResubmission = existing.status === 'Changes Requested' || existing.status === 'Action Required';
  const eligibleToSubmit =
    eligibility.eligible ||
    (wasResubmission &&
      eligibility.checks.authenticated &&
      eligibility.checks.emailVerified &&
      eligibility.checks.profileApproved &&
      eligibility.checks.subscriptionActive);

  if (targetStatus === 'Under Review' && !eligibleToSubmit) {
    return res.status(403).json({
      error: eligibility.blockingMessage || 'Release submission requires verified onboarding and an active distribution plan.',
      code: eligibility.blockingCode,
      upgradeRequired: eligibility.upgradeRequired,
      eligibility
    });
  }

  const normalized = buildNormalizedReleaseFields(req.body, dashboard, existing);
  if (targetStatus === 'Under Review') {
    const missing = validateReleaseSubmission(normalized);
    if (missing.length > 0) {
      return res.status(400).json({
        error: `Cannot submit release. Missing required information: ${missing.join(', ')}`,
        missingFields: missing
      });
    }
    const activePlan =
      dashboard.subscription?.status === 'active'
        ? dashboard.subscription.planId
        : existing.subscriptionPlanId || dashboard.subscription?.planId;
    const planConstraint = validateExpressPlanReleaseConstraints(
      user.role,
      activePlan,
      normalized.type,
      normalized.tracks
    );
    if (planConstraint) {
      return res.status(400).json(planConstraint);
    }
  }

  const nowIso = new Date().toISOString();
  const updatedRelease: StoredRelease = {
    ...existing,
    ...normalized,
    id: existing.id,
    userId: user.id,
    status: targetStatus,
    adminChangesRequired: targetStatus === 'Under Review' ? undefined : existing.adminChangesRequired,
    submittedAt: targetStatus === 'Under Review' && existing.status === 'Draft' ? nowIso : existing.submittedAt,
    updatedAt: nowIso,
    subscriptionOrderId:
      targetStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
        ? dashboard.subscription?.orderId
        : existing.subscriptionOrderId,
    subscriptionPlanId:
      targetStatus === 'Under Review' && existing.status === 'Draft' && !isPrivileged
        ? dashboard.subscription?.planId
        : existing.subscriptionPlanId
  };

  dashboard.releases[idx] = updatedRelease;
  if (targetStatus === 'Under Review' && existing.status === 'Draft') {
    markExpressOneTimePlanUsed(dashboard, user.role, updatedRelease.id, nowIso);
  }
  await dbSaveDashboard(user.id, dashboard);

  let aiJob: AiReviewJob | null = null;
  if (targetStatus === 'Under Review') {
    const relAudit: AuditLog = {
      id: 'aud_' + Date.now(),
      actorEmail: user.email,
      actorRole: user.role,
      action: wasResubmission ? 'RELEASE_RESUBMITTED' : 'RELEASE_SUBMITTED',
      entityType: 'Release',
      entityId: updatedRelease.id,
      details: `Release "${updatedRelease.title}" submitted for review by ${user.fullName}`,
      timestamp: nowIso
    };
    auditLogs.push(relAudit);
    await dbSaveAuditLog(relAudit);

    if (aiSettings.aiReviewEnabled) {
      aiJob = enqueueAiReviewJob(aiContext, user.id, updatedRelease.id);
    }
  }

  const updatedEligibility = evaluateReleaseUploadEligibility(user, dashboard, PLAN_CATALOG);
  return res.json({
    success: true,
    submissionId: 'SUB-' + Date.now().toString().slice(-6),
    release: updatedRelease,
    eligibility: updatedEligibility,
    aiJob,
    message:
      targetStatus === 'Draft'
        ? 'Draft updated successfully.'
        : 'Release submitted successfully. Status is now Under Review.'
  });
});

// Delete Draft Release (only Draft status allowed)
app.delete('/api/dashboard/releases/:id', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  const idx = dashboard.releases.findIndex(r => r.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Release not found.' });
  }
  const existing = dashboard.releases[idx];
  if (existing.userId !== user.id) {
    return res.status(403).json({ error: 'Forbidden.' });
  }
  if (existing.status !== 'Draft') {
    return res.status(403).json({ error: 'Only Draft releases can be deleted.' });
  }

  dashboard.releases.splice(idx, 1);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, message: 'Draft deleted.' });
});

// Add Label
app.post('/api/dashboard/labels', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { name } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Label name is required.' });

  const dashboard = getUserDashboard(user.id);
  const newLabel = {
    id: 'lbl-' + (dashboard.labels.length + 201),
    name: name.trim(),
    code: name.trim().slice(0, 3).toUpperCase() + '-' + (dashboard.labels.length + 1),
    status: 'Pending' as const,
    catalogCount: 0,
    date: new Date().toISOString().split('T')[0]
  };

  dashboard.labels.unshift(newLabel);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, label: newLabel });
});

// Add Artist
app.post('/api/dashboard/artists', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { name, primaryGenre, spotifyId, appleMusicId } = req.body;
  if (!name || !primaryGenre) return res.status(400).json({ error: 'Artist name and primary genre are required.' });

  const dashboard = getUserDashboard(user.id);
  const newArtist = {
    id: 'art-' + (dashboard.artists.length + 401),
    name: name.trim(),
    primaryGenre: primaryGenre.trim(),
    spotifyId: spotifyId?.trim(),
    appleMusicId: appleMusicId?.trim(),
    releasesCount: 0
  };

  dashboard.artists.unshift(newArtist);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, artist: newArtist });
});

// Support Ticket
app.post('/api/dashboard/support', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const autoCfg = getAiAutomationSettings();
  if (!autoCfg.userPermissions.allowArtistSupportTickets) {
    return res.status(403).json({ error: 'Support ticket submissions are currently paused by platform administrator.' });
  }

  const { subject, category, priority, message } = req.body;
  if (!subject || !message) return res.status(400).json({ error: 'Subject and message are required.' });

  const dashboard = getUserDashboard(user.id);
  const newTicket = {
    id: 'TCK-' + Math.floor(1000 + Math.random() * 9000),
    subject: subject.trim(),
    category: category || 'General Inquiry',
    priority: priority || 'Medium',
    status: 'Open' as const,
    updatedAt: new Date().toISOString().split('T')[0],
    messages: [
      { sender: user.fullName, text: message.trim(), time: new Date().toISOString().replace('T', ' ').slice(0, 16) }
    ]
  };

  dashboard.tickets.unshift(newTicket);
  await dbSaveDashboard(user.id, dashboard);

  const aiResult = await processSupportTicketWithAi(superAdminDeps, {
    user,
    dashboard,
    ticket: newTicket
  }).catch(() => ({ processed: false, actionTaken: 'ERROR', ticket: newTicket }));

  return res.json({
    success: true,
    ticket: aiResult.ticket || newTicket,
    aiAutomation: aiResult.actionTaken
  });
});

// Smart Links API Suite
app.get('/api/dashboard/smart-links', (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const dashboard = getUserDashboard(user.id);
  return res.json({ success: true, smartLinks: dashboard.smartLinks || [] });
});

app.post('/api/dashboard/smart-links', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { id, title, artist, slug, stores, coverUrl, previewAudioUrl, releaseDate, description, genre } = req.body;
  if (!title || !slug) return res.status(400).json({ error: 'Release title and link slug are required.' });

  const dashboard = getUserDashboard(user.id);
  const cleanSlug = slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-');

  // If editing an existing link
  if (id) {
    const existingIndex = dashboard.smartLinks.findIndex(l => l.id === id);
    if (existingIndex !== -1) {
      dashboard.smartLinks[existingIndex] = {
        ...dashboard.smartLinks[existingIndex],
        title: title.trim(),
        artist: artist?.trim() || user.fullName,
        slug: cleanSlug,
        stores: stores || {},
        coverUrl: coverUrl || dashboard.smartLinks[existingIndex].coverUrl,
        previewAudioUrl: previewAudioUrl || dashboard.smartLinks[existingIndex].previewAudioUrl,
        releaseDate: releaseDate || dashboard.smartLinks[existingIndex].releaseDate,
        description: description || dashboard.smartLinks[existingIndex].description,
        genre: genre || dashboard.smartLinks[existingIndex].genre
      };
      await dbSaveDashboard(user.id, dashboard);
      return res.json({ success: true, smartLink: dashboard.smartLinks[existingIndex], message: 'Smart Link updated successfully!' });
    }
  }

  // Check slug duplication within user's links
  const existingWithSlug = dashboard.smartLinks.find(l => l.slug === cleanSlug);
  const finalSlug = existingWithSlug ? `${cleanSlug}-${Math.floor(100 + Math.random() * 900)}` : cleanSlug;

  const newLink = {
    id: 'sml-' + (dashboard.smartLinks.length + 601) + '-' + Date.now().toString().slice(-4),
    title: title.trim(),
    artist: artist?.trim() || user.fullName,
    slug: finalSlug,
    clicks: 0,
    coverUrl: coverUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
    previewAudioUrl: previewAudioUrl || '',
    releaseDate: releaseDate || new Date().toISOString().split('T')[0],
    description: description || 'Official release distributed by Naadferry Music Distribution. Stream on your favorite digital platform below.',
    genre: genre || 'Independent Master',
    createdAt: new Date().toISOString().split('T')[0],
    stores: stores || {}
  };

  dashboard.smartLinks.unshift(newLink);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, smartLink: newLink, message: 'Smart Link generated successfully!' });
});

app.put('/api/dashboard/smart-links/:id', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { id } = req.params;
  const { title, artist, slug, stores, coverUrl, previewAudioUrl, releaseDate, description, genre } = req.body;

  const dashboard = getUserDashboard(user.id);
  const index = dashboard.smartLinks.findIndex(l => l.id === id);
  if (index === -1) return res.status(404).json({ error: 'Smart link not found.' });

  const cleanSlug = slug ? slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') : dashboard.smartLinks[index].slug;

  dashboard.smartLinks[index] = {
    ...dashboard.smartLinks[index],
    title: title?.trim() || dashboard.smartLinks[index].title,
    artist: artist?.trim() || dashboard.smartLinks[index].artist,
    slug: cleanSlug,
    stores: stores || dashboard.smartLinks[index].stores,
    coverUrl: coverUrl !== undefined ? coverUrl : dashboard.smartLinks[index].coverUrl,
    previewAudioUrl: previewAudioUrl !== undefined ? previewAudioUrl : dashboard.smartLinks[index].previewAudioUrl,
    releaseDate: releaseDate !== undefined ? releaseDate : dashboard.smartLinks[index].releaseDate,
    description: description !== undefined ? description : dashboard.smartLinks[index].description,
    genre: genre !== undefined ? genre : dashboard.smartLinks[index].genre
  };

  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, smartLink: dashboard.smartLinks[index], message: 'Smart link updated successfully.' });
});

app.delete('/api/dashboard/smart-links/:id', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { id } = req.params;
  const dashboard = getUserDashboard(user.id);
  const index = dashboard.smartLinks.findIndex(l => l.id === id);
  if (index === -1) return res.status(404).json({ error: 'Smart link not found.' });

  dashboard.smartLinks.splice(index, 1);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, message: 'Smart link removed successfully.' });
});

// Public Smart Link Landing Page Resolver
app.get('/api/public/smart-link/:slug', (req, res) => {
  const slug = req.params.slug.trim().toLowerCase();

  // Search across all user dashboards
  for (const dashboard of userDashboards.values()) {
    const found = dashboard.smartLinks.find(l => l.slug.toLowerCase() === slug);
    if (found) {
      return res.json({ success: true, smartLink: found });
    }
  }

  // Fallback demo matching
  if (slug === 'midnight-ragas' || slug === 'demo') {
    return res.json({
      success: true,
      smartLink: {
        id: 'sml-501',
        title: 'Midnight Ragas in Blue',
        artist: 'Aarav Mehta',
        slug: 'midnight-ragas',
        clicks: 342,
        coverUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80',
        genre: 'Contemporary Fusion',
        releaseDate: '2026-03-01',
        description: 'The hypnotic studio single blending Indian classical sitar ragas with modern ambient sub-bass. Out now worldwide on all major platforms.',
        stores: {
          spotify: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
          apple: 'https://music.apple.com/in/album/midnight-ragas/173928190',
          youtube: 'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
          amazon: 'https://music.amazon.in/albums/B09XYZ888',
          jiosaavn: 'https://www.jiosaavn.com/song/midnight-ragas/X12345',
          wynk: 'https://wynk.in/music/song/midnight-ragas/sr_123',
          gaana: 'https://gaana.com/song/midnight-ragas'
        }
      }
    });
  }

  return res.status(404).json({ error: 'Release landing page not found.' });
});

// Public Click Tracker
app.post('/api/public/smart-link/:slug/click', async (req, res) => {
  const slug = req.params.slug.trim().toLowerCase();
  const { platform } = req.body;

  for (const [ownerId, dashboard] of userDashboards.entries()) {
    const found = dashboard.smartLinks.find(l => l.slug.toLowerCase() === slug);
    if (found) {
      found.clicks = (found.clicks || 0) + 1;
      await dbSaveDashboard(ownerId, dashboard);
      return res.json({ success: true, clicks: found.clicks, platform });
    }
  }

  return res.json({ success: true, clicks: 1 });
});

// Other Request
app.post('/api/dashboard/other-requests', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { type, details } = req.body;
  if (!type || !details) return res.status(400).json({ error: 'Request type and details are required.' });

  const dashboard = getUserDashboard(user.id);
  const newReq = {
    id: 'req-' + (dashboard.requests.length + 801),
    type: type,
    details: details.trim(),
    status: 'Pending' as const,
    date: new Date().toISOString().split('T')[0]
  };

  dashboard.requests.unshift(newReq);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, request: newReq });
});

// Payout Request (strictly backed by cleared financial ledger balance; never marks uncompleted payouts as Completed)
app.post('/api/dashboard/payout', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const summary = await computeRealFinancialSummary(user.id);
  if (summary.dataUnavailable) {
    return res.status(503).json({ error: 'Data Unavailable: Financial ledger offline.', dataUnavailable: true });
  }

  const dashboard = getUserDashboard(user.id);
  const { amount, method, details } = req.body;
  const payoutAmount = Math.round(Number(amount) * 100) / 100;
  const cleanDetails = String(details || '').trim();

  if (!Number.isFinite(payoutAmount) || payoutAmount < 100) {
    return res.status(400).json({ error: 'Minimum payout threshold is ₹100.00.' });
  }
  if (!cleanDetails) {
    return res.status(400).json({ error: 'Valid destination payout details (bank account/IFSC or UPI/PayPal) are required.' });
  }
  if (Math.round(payoutAmount * 100) > Math.round(summary.clearedBalance * 100)) {
    return res.status(400).json({ error: 'Requested payout exceeds cleared available balance.' });
  }

  const refCode = 'PAY-' + Math.floor(100000 + Math.random() * 900000);
  const payoutId = 'po_' + Date.now() + '_' + crypto.randomBytes(2).toString('hex');
  const nowIso = new Date().toISOString();

  await dbSavePayoutRequest({
    id: payoutId,
    userId: user.id,
    amountINR: payoutAmount,
    method: String(method || 'Bank Transfer (IMPS)').trim(),
    details: cleanDetails,
    reference: refCode,
    status: 'Pending',
    createdAt: nowIso
  });

  await dbSaveLedgerEntry({
    id: `led_po_${payoutId}`,
    userId: user.id,
    entryType: 'PAYOUT_PENDING',
    amountINR: payoutAmount,
    status: 'PENDING',
    referenceId: refCode,
    description: `Payout Request (${method || 'Bank Transfer'}) - ${cleanDetails}`,
    source: 'artist_payout_request',
    createdBy: user.email,
    createdAt: nowIso
  });

  const updatedSummary = await computeRealFinancialSummary(user.id);
  dashboard.balance = updatedSummary.clearedBalance;
  dashboard.lastPayout = updatedSummary.lastPayout;
  dashboard.transactions = updatedSummary.transactions;
  await dbSaveDashboard(user.id, dashboard);

  return res.json({
    success: true,
    transaction: {
      id: payoutId,
      type: 'Payout' as const,
      amount: payoutAmount,
      description: `Payout Request (${method || 'Bank Transfer'}) - ${cleanDetails}`,
      status: 'Processing' as const,
      reference: refCode,
      date: nowIso.split('T')[0]
    },
    newBalance: updatedSummary.clearedBalance,
    lastPayout: updatedSummary.lastPayout
  });
});

// Export Royalty Statement Summary (CSV or PDF)
app.get('/api/dashboard/royalties/export', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const rawFormat = String(req.query.format || 'csv').trim().toLowerCase();
  if (rawFormat !== 'csv' && rawFormat !== 'pdf') {
    return res.status(400).json({ error: 'Unsupported export format. Allowed formats: csv, pdf.' });
  }

  const realFinance = await computeRealFinancialSummary(user.id);
  if (realFinance.dataUnavailable) {
    return res.status(503).json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true });
  }
  const sourceRoyalties = realFinance.monthlyRoyalties || [];
  const targetMonth = typeof req.query.month === 'string' ? req.query.month.trim() : '';
  const fromMonth = typeof req.query.fromMonth === 'string' ? req.query.fromMonth.trim() : '';
  const toMonth = typeof req.query.toMonth === 'string' ? req.query.toMonth.trim() : '';
  const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : 'All';

  const records = filterMonthlyRoyalties(sourceRoyalties, {
    month: targetMonth || undefined,
    fromMonth: fromMonth || undefined,
    toMonth: toMonth || undefined,
    status: statusFilter || undefined
  });

  const scopeSlug = targetMonth
    ? targetMonth
    : fromMonth || toMonth
      ? `${fromMonth || 'Start'}_to_${toMonth || 'Latest'}`
      : 'All_Time';
  const safeScopeSlug = scopeSlug.replace(/[^a-zA-Z0-9_-]/g, '_');

  if (rawFormat === 'pdf') {
    try {
      const scopeLabel = targetMonth
        ? targetMonth
        : fromMonth || toMonth
          ? `${fromMonth || 'Start'} to ${toMonth || 'Latest'}`
          : 'All Available Cycles';
      const pdfBuffer = await generateRoyaltyPdfBuffer(records, realFinance.topTracks || [], {
        artistName: user.fullName || 'Artist Account',
        artistEmail: user.email,
        scopeLabel,
        statusFilter: statusFilter || 'All',
        generatedAtIso: new Date().toISOString()
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="Naadferry_Royalty_Summary_${safeScopeSlug}.pdf"`
      );
      return res.send(pdfBuffer);
    } catch (err: any) {
      return res.status(500).json({ error: err?.message || 'Failed to generate PDF royalty summary.' });
    }
  }

  const csvContent = generateRoyaltyCsv(records);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="Naadferry_Royalty_Statement_${safeScopeSlug}.csv"`
  );
  return res.send(csvContent);
});

// Machine Learning Revenue Forecast Endpoint
app.get('/api/dashboard/royalties/forecast', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const realFinance = await computeRealFinancialSummary(user.id);
  if (realFinance.dataUnavailable) {
    return res.status(503).json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true });
  }
  const sourceRoyalties = realFinance.monthlyRoyalties || [];

  const rawModel = req.query.model as string;
  const modelType: ForecastModelType =
    rawModel === 'holt_winters' || rawModel === 'linear_regression' || rawModel === 'polynomial'
      ? rawModel
      : 'ensemble';

  const rawScenario = req.query.scenario as string;
  const scenario: ForecastScenario =
    rawScenario === 'conservative' || rawScenario === 'optimistic' ? rawScenario : 'baseline';

  const confidenceLevel = req.query.confidenceLevel
    ? (Number(req.query.confidenceLevel) === 80 ? 80 : Number(req.query.confidenceLevel) === 95 ? 95 : 90)
    : 90;

  const plannedReleases = req.query.plannedReleases ? Math.max(0, Math.min(4, Number(req.query.plannedReleases))) : 0;
  const playlistTraction = req.query.playlistTraction === 'true' || req.query.playlistPlacements === '1';

  try {
    const forecast = generateRoyaltyForecast(sourceRoyalties, {
      modelType,
      scenario,
      confidenceLevel,
      plannedReleases,
      playlistTraction
    });

    return res.json({
      success: true,
      available: forecast.available,
      reason: forecast.unavailableReason,
      forecast
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to compute forecast.' });
  }
});

// Download Machine Learning Forecast CSV
app.get('/api/dashboard/royalties/forecast/export', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const realFinance = await computeRealFinancialSummary(user.id);
  if (realFinance.dataUnavailable) {
    return res.status(503).json({ error: 'Data Unavailable: Unable to query verified royalty statements.', dataUnavailable: true });
  }

  const rawModel = req.query.model as string;
  const modelType: ForecastModelType =
    rawModel === 'holt_winters' || rawModel === 'linear_regression' || rawModel === 'polynomial'
      ? rawModel
      : 'ensemble';

  const rawScenario = req.query.scenario as string;
  const scenario: ForecastScenario =
    rawScenario === 'conservative' || rawScenario === 'optimistic' ? rawScenario : 'baseline';

  try {
    const forecast = generateRoyaltyForecast(realFinance.monthlyRoyalties || [], {
      modelType,
      scenario,
      confidenceLevel: 95
    });

    if (!forecast.available) {
      return res.status(409).json({
        error: forecast.unavailableReason || 'Forecast Unavailable – Waiting for Verified Historical Data.',
        available: false
      });
    }

    const headers = [
      'Month',
      'Cycle Label',
      'Record Type',
      'Status / Model',
      'Projected / Actual Net Royalty (INR)',
      'Lower Bound (95% CI)',
      'Upper Bound (95% CI)',
      'Projected Streams',
      'Spotify Share (INR)',
      'Apple Music Share (INR)',
      'YouTube Music Share (INR)',
      'JioSaavn Share (INR)',
      'Amazon Music Share (INR)',
      'Other DSPs Share (INR)'
    ];

    const rows = forecast.combinedChartData.map((pt: CombinedChartPoint) => [
      pt.month,
      pt.monthLabel,
      pt.isForecast ? 'Forecast (ML Projections)' : 'Historical Actuals',
      pt.isForecast ? `${modelType.toUpperCase()} (${scenario})` : (pt.status || 'Verified'),
      (pt.isForecast ? pt.forecastNet : pt.actualNet || 0)?.toFixed(2),
      pt.lowerBound !== undefined ? pt.lowerBound.toFixed(2) : 'N/A',
      pt.upperBound !== undefined ? pt.upperBound.toFixed(2) : 'N/A',
      (pt.isForecast ? pt.forecastStreams : pt.actualStreams || 0)?.toString(),
      (pt.spotify || 0).toFixed(2),
      (pt.appleMusic || 0).toFixed(2),
      (pt.youtubeMusic || 0).toFixed(2),
      (pt.jioSaavn || 0).toFixed(2),
      (pt.amazonMusic || 0).toFixed(2),
      (pt.otherDSPs || 0).toFixed(2)
    ]);

    const csvContent = [headers.join(','), ...rows.map((row: (string | undefined)[]) => row.map(val => `"${val || ''}"`).join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="Naadferry_ML_Royalty_Forecast_${forecast.quarterLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.csv"`);
    return res.send(csvContent);
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Failed to export forecast CSV.' });
  }
});

// Invite Team Member
app.post('/api/dashboard/users', async (req, res) => {
  const user = getAuthenticatedUser(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized.' });

  const { name, email, role } = req.body;
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required.' });

  const dashboard = getUserDashboard(user.id);
  const newMember = {
    id: 'tm-' + (dashboard.teamMembers.length + 1),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    role: role || 'Viewer',
    status: 'Invited'
  };

  dashboard.teamMembers.push(newMember);
  await dbSaveDashboard(user.id, dashboard);
  return res.json({ success: true, member: newMember });
});

// ======================== CONTACT & FEEDBACK ========================

app.post('/api/contact', (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !subject || !message) return res.status(400).json({ error: 'All fields are required.' });

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return res.status(400).json({ error: 'Please enter a valid email address.' });

  const submission = {
    id: 'cnt_' + Date.now(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    subject: subject.trim(),
    message: message.trim(),
    date: new Date().toISOString()
  };
  contactSubmissions.push(submission);
  void dbSavePlatformSetting('contact_submissions', contactSubmissions);

  return res.json({
    success: true,
    ticketNumber: `RAD-${Date.now().toString().slice(-6)}`,
    message: 'Thank you for contacting Naadferry Music Distribution. Our artist relations desk will review your inquiry and respond within 24 to 48 business hours.'
  });
});

app.post('/api/feedback', (req, res) => {
  const { name, email, role, feedback, rating } = req.body;
  if (!name || !feedback) return res.status(400).json({ error: 'Name and feedback description are required.' });

  artistFeedbacks.push({
    id: 'fdb_' + Date.now(),
    name: name.trim(),
    email: (email || '').trim(),
    role: role || 'Independent Artist',
    feedback: feedback.trim(),
    rating: Number(rating) || 5,
    date: new Date().toISOString()
  });
  void dbSavePlatformSetting('artist_feedbacks', artistFeedbacks);

  return res.json({
    success: true,
    message: 'Thank you for your feedback! The Naadferry Music Distribution team directly reviews all suggestions to enhance our artist tools.'
  });
});

// ======================== DATABASE HYDRATION & SERVER STARTUP ========================

async function hydrateFromDatabase() {
  if (!isDatabaseEnabled()) return;
  const pool = getDbPool();

  // Preserve any local dev-only test accounts in memory cleanly without writing fake seeds into production PostgreSQL
  const devSeedBackup = process.env.NODE_ENV !== 'production' ? Array.from(users.entries()) : [];

  // 2. Load all users
  const userRows = await pool.query('SELECT * FROM users');
  users.clear();
  for (const row of userRows.rows) {
    users.set(row.email, {
      id: row.id,
      fullName: row.full_name,
      email: row.email,
      country: row.country,
      passwordHash: row.password_hash,
      role: row.role,
      isActive: Boolean(row.is_active),
      accountStatus: row.account_status || 'active',
      statusReason: row.status_reason || undefined,
      kyc: row.kyc_data || undefined,
      artistProfile: row.artist_profile_data || undefined,
      artistProfileStatus: row.artist_profile_status || 'Incomplete',
      promoOptOut: Boolean(row.promo_opt_out),
      promoOptOutAt: row.promo_opt_out_at ? new Date(row.promo_opt_out_at).toISOString() : undefined,
      promoOptOutToken: row.promo_opt_out_token || undefined,
      selectedPlanId: row.selected_plan_id || undefined,
      createdAt: new Date(row.created_at).toISOString()
    });
  }
  for (const [email, seedUser] of devSeedBackup) {
    if (!users.has(email)) {
      users.set(email, seedUser);
    }
  }

  // 3. Load non-expired OTP codes
  const now = Date.now();
  const otpRows = await pool.query('SELECT * FROM otp_codes WHERE expires_at > $1', [now]);
  signupOtps.clear();
  loginOtps.clear();
  resetOtps.clear();
  for (const row of otpRows.rows) {
    const otp: StoredOtp = {
      email: row.email,
      codeHash: row.code_hash,
      expiresAt: Number(row.expires_at),
      attempts: Number(row.attempts),
      lastSentAt: Number(row.last_sent_at),
      purpose: row.purpose
    };
    if (otp.purpose === 'signup') signupOtps.set(otp.email, otp);
    else if (otp.purpose === 'login') loginOtps.set(otp.email, otp);
    else if (otp.purpose === 'reset') resetOtps.set(otp.email, otp);
  }

  // 4. Clear all old persistent sessions so every new visit / server boot requires fresh authentication
  await pool.query('DELETE FROM sessions');
  sessions.clear();

  // 5. Load user dashboards (releases, labels, artists, smart links, subscriptions, transactions)
  const dashRows = await pool.query('SELECT user_id, data FROM user_dashboards');
  for (const row of dashRows.rows) {
    userDashboards.set(row.user_id, row.data as UserDashboardData);
  }

  // 6. Load Razorpay orders
  const orderRows = await pool.query('SELECT order_id, data FROM razorpay_orders');
  razorpayOrders.clear();
  for (const row of orderRows.rows) {
    razorpayOrders.set(row.order_id, row.data as RazorpayOrderRecord);
  }

  // 7. Load notifications
  const notifRows = await pool.query('SELECT id, data FROM notifications');
  notifications.clear();
  for (const row of notifRows.rows) {
    notifications.set(row.id, row.data as StoredNotification);
  }

  // 8. Load audit logs (latest 500)
  const auditRows = await pool.query('SELECT data FROM audit_logs ORDER BY created_at ASC LIMIT 500');
  auditLogs.length = 0;
  for (const row of auditRows.rows) {
    auditLogs.push(row.data as AuditLog);
  }

  // Legacy Google Drive/Sheets/Gmail OAuth connections intentionally no longer loaded into runtime memory.

  // 11. Load platform settings, contact submissions, feedback & plan overrides
  const allPlatformSettings = await dbGetAllPlatformSettings();
  if (allPlatformSettings.platform_settings) {
    Object.assign(platformSettings, allPlatformSettings.platform_settings);
  }
  if (allPlatformSettings.plan_catalog_overrides) {
    for (const [k, v] of Object.entries(allPlatformSettings.plan_catalog_overrides)) {
      if (PLAN_CATALOG[k] && v && typeof v === 'object') {
        Object.assign(PLAN_CATALOG[k], v);
      }
    }
  }
  if (Array.isArray(allPlatformSettings.contact_submissions)) {
    contactSubmissions.length = 0;
    contactSubmissions.push(...allPlatformSettings.contact_submissions);
  }
  if (Array.isArray(allPlatformSettings.artist_feedbacks)) {
    artistFeedbacks.length = 0;
    artistFeedbacks.push(...allPlatformSettings.artist_feedbacks);
  }
  await hydrateAiAutomationState();

  // 12. Hydrate Naadferry AI tables
  const aiSettingRows = await pool.query('SELECT key, value FROM ai_service_settings');
  for (const row of aiSettingRows.rows) {
    if (row.key === 'ai_service_settings' && row.value) {
      Object.assign(aiSettings, row.value);
    }
  }
  const aiJobRows = await pool.query('SELECT * FROM ai_review_jobs');
  aiJobs.clear();
  for (const row of aiJobRows.rows) {
    aiJobs.set(row.id, {
      id: row.id,
      userId: row.user_id,
      releaseId: row.release_id,
      status: row.status,
      stage: row.stage,
      progress: Number(row.progress || 0),
      attempts: Number(row.attempts || 0),
      maxAttempts: Number(row.max_attempts || 3),
      errorDetails: row.error_details || undefined,
      createdAt: new Date(row.created_at).toISOString(),
      startedAt: row.started_at ? new Date(row.started_at).toISOString() : undefined,
      completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : undefined
    });
  }
  const aiResultRows = await pool.query('SELECT * FROM ai_review_results');
  aiResults.clear();
  for (const row of aiResultRows.rows) {
    aiResults.set(row.release_id, {
      id: row.id,
      jobId: row.job_id,
      releaseId: row.release_id,
      userId: row.user_id,
      riskLevel: row.risk_level,
      recommendedDecision: row.recommended_decision,
      finalDecision: row.final_decision,
      reviewerId: row.reviewer_id || undefined,
      confidenceScore: Number(row.confidence_score || 0),
      durationSec: Number(row.audio_quality?.durationSec || 0),
      fingerprintStatus: 'GENERATED',
      acoustIdStatus: 'NO_MATCH_FOUND',
      acoustIdMatches: [],
      geminiReport: row.gemini_report,
      audioQuality: row.audio_quality,
      duplicateCheck: row.duplicate_check,
      internalNotes: row.internal_notes || undefined,
      createdAt: new Date(row.created_at).toISOString(),
      updatedAt: new Date(row.updated_at).toISOString()
    });
  }
  const fpRows = await pool.query('SELECT * FROM audio_fingerprints');
  audioFingerprints.length = 0;
  for (const row of fpRows.rows) {
    audioFingerprints.push({
      id: row.id,
      releaseId: row.release_id,
      userId: row.user_id,
      trackIndex: Number(row.track_index || 0),
      durationSec: Number(row.duration_sec || 0),
      fingerprint: row.fingerprint,
      fingerprintHash: row.fingerprint_hash,
      fileId: row.file_id || undefined,
      createdAt: new Date(row.created_at).toISOString()
    });
  }
  const repRows = await pool.query('SELECT release_id, report_data FROM release_compliance_reports');
  complianceReports.clear();
  for (const row of repRows.rows) {
    complianceReports.set(row.release_id, row.report_data);
  }
  const histRows = await pool.query('SELECT * FROM release_review_history ORDER BY created_at ASC');
  reviewHistory.length = 0;
  for (const row of histRows.rows) {
    reviewHistory.push({
      id: row.id,
      releaseId: row.release_id,
      actorEmail: row.actor_email,
      actorRole: row.actor_role,
      action: row.action,
      previousStatus: row.previous_status,
      newStatus: row.new_status,
      notes: row.notes,
      createdAt: new Date(row.created_at).toISOString()
    });
  }
  const appealRows = await pool.query('SELECT * FROM release_appeals ORDER BY created_at ASC');
  releaseAppeals.length = 0;
  for (const row of appealRows.rows) {
    releaseAppeals.push({
      id: row.id,
      releaseId: row.release_id,
      userId: row.user_id,
      explanation: row.explanation,
      correctedMetadata: row.corrected_metadata,
      evidenceFiles: row.evidence_files || [],
      status: row.status,
      adminNotes: row.admin_notes,
      reviewedBy: row.reviewed_by,
      createdAt: new Date(row.created_at).toISOString(),
      reviewedAt: row.reviewed_at ? new Date(row.reviewed_at).toISOString() : undefined
    });
  }

  console.log(
    `[Naadferry DB] Hydrated ${users.size} users, ${sessions.size} active sessions, ${userDashboards.size} dashboards, ${razorpayOrders.size} payment orders.`
  );
}

const platformSettings: PlatformSettings = JSON.parse(JSON.stringify(DEFAULT_PLATFORM_SETTINGS));
const aiSettings: AiServiceSettings = JSON.parse(JSON.stringify(DEFAULT_AI_SETTINGS));
const aiJobs = new Map<string, AiReviewJob>();
const aiResults = new Map<string, AiReviewResult>();
const audioFingerprints: any[] = [];
const complianceReports = new Map<string, any>();
const reviewHistory: any[] = [];
const aiAuditLogs: any[] = [];
const releaseAppeals: any[] = [];

const aiContext = {
  aiSettings,
  aiJobs,
  aiResults,
  audioFingerprints,
  complianceReports,
  reviewHistory,
  aiAuditLogs,
  releaseAppeals,
  userDashboards,
  users,
  audioUploadDir,
  artworkUploadDir,
  dbSaveDashboard
};

async function recordAudit(
  actorEmail: string,
  actorRole: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string
) {
  const entry: AuditLog = {
    id: 'aud_' + Date.now() + '_' + crypto.randomBytes(3).toString('hex'),
    actorEmail,
    actorRole,
    action,
    entityType,
    entityId,
    details,
    timestamp: new Date().toISOString()
  };
  auditLogs.push(entry);
  await dbSaveAuditLog(entry);
}

// Register direct platform document & spreadsheet management routes (replaces Drive/Sheets/Gmail)
registerDocumentRoutes(app, {
  getAuthenticatedUser,
  requireApprovedArtist: (req, res, next) => {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: 'Authentication required.' });
    const role = String(user.role || '').toUpperCase();
    const profileStatus = String(user.artistProfileStatus || '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'ADMIN' || profileStatus === 'APPROVED') {
      return next();
    }
    return res.status(403).json({
      error: 'Artist profile approval is required to access Naadferry Documents & Resources.',
      code: 'ARTIST_PROFILE_NOT_APPROVED'
    });
  },
  requireSuperAdmin: (req, res, next) => {
    const user = getAuthenticatedUser(req);
    if (!user) return res.status(401).json({ error: 'Super Admin authentication required.' });
    if (String(user.role || '').toUpperCase() !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Forbidden: Super Admin access required.' });
    }
    return next();
  },
  recordAuditLog: recordAudit
});

// Register official YouTube OAuth 2.0 & YouTube Data API v3 routes
registerYoutubeRoutes(app, {
  getAuthenticatedUser,
  isOriginAllowed
});

// Register Super Admin & KYC/Profile routes
const superAdminDeps = {
  users,
  sessions,
  failedLoginAttempts,
  userDashboards,
  razorpayOrders,
  notifications,
  auditLogs,
  contactSubmissions,
  artistFeedbacks,
  PLAN_CATALOG,
  platformSettings,
  authRateLimiter,
  getAuthenticatedUser,
  getUserDashboard,
  recordAudit,
  dbUpsertUser,
  dbSaveSession,
  dbDeleteSession,
  dbSaveDashboard,
  dbSaveOrder,
  dbSaveNotification,
  dbSavePlatformSetting,
  signupOtps,
  loginOtps,
  resetOtps,
  dbSaveOtp,
  dbDeleteOtp,
  sendEmailOtp,
  localKycDir,
  getRecentServerLogs: () => recentServerLogs.slice(0, 120)
};
registerSuperAdminRoutes(app, superAdminDeps);

// Register Super Admin Command Center 2.0 routes (Intelligence, Owner Approvals, AI Assistant, Reports, Session)
registerCommandCenterRoutes(app, superAdminDeps, aiContext);

// Register Artist Onboarding, First-10 Promotional Program, Release Gating & Real Financial Ledger routes
registerArtistOnboardingAndFinanceRoutes(app, {
  users,
  userDashboards,
  PLAN_CATALOG,
  notifications,
  auditLogs,
  getAuthenticatedUser,
  getUserDashboard,
  dbUpsertUser,
  dbSaveDashboard,
  dbSaveNotification,
  recordAudit,
  localProfileDir
});

// Register Naadferry AI Music Intelligence & Copyright Risk Detection routes
registerAiRoutes(app, {
  ...aiContext,
  getAuthenticatedUser,
  notifications,
  localLyricsDir,
  localEvidenceDir
});

// Register AI Automation, Permissions, Promotional Email & Settings Management routes
registerAiAutomationRoutes(app, superAdminDeps);

// Explicit SEO endpoints & private route X-Robots-Tag protection (works in dev, Cloud Run full-stack, and Render)
const PRIVATE_SEO_PREFIXES = [
  '/login',
  '/signup',
  '/verify-otp',
  '/forgot-password',
  '/checkout',
  '/dashboard',
  '/admin',
  '/super-admin',
  '/api'
];

app.use((req, res, next) => {
  const cleanPath = (req.path || '/').toLowerCase();
  const isPrivateRoute = PRIVATE_SEO_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
  );
  if (isPrivateRoute) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  }
  next();
});

function resolvePublicOrDistFile(filename: string): string | null {
  const distCandidate = path.join(__dirname, 'dist', filename);
  if (fs.existsSync(distCandidate)) return distCandidate;
  const publicCandidate = path.join(__dirname, 'public', filename);
  if (fs.existsSync(publicCandidate)) return publicCandidate;
  return null;
}

app.get('/sitemap.xml', (_req, res) => {
  const filePath = resolvePublicOrDistFile('sitemap.xml');
  if (!filePath) {
    return res.status(404).type('text/plain').send('sitemap.xml not found');
  }
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).sendFile(filePath);
});

app.get('/robots.txt', (_req, res) => {
  const filePath = resolvePublicOrDistFile('robots.txt');
  if (!filePath) {
    return res.status(404).type('text/plain').send('robots.txt not found');
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).sendFile(filePath);
});

async function startServer() {
  await initDatabase();
  await hydrateFromDatabase();
  logEmailStartupDiagnostics();

  const isProduction = process.env.NODE_ENV === 'production';
  const isRender = Boolean(
    process.env.RENDER || process.env.RENDER_SERVICE_ID || process.env.RENDER_EXTERNAL_URL
  );
  const distDir = path.join(__dirname, 'dist');
  const hasBuiltFrontend = fs.existsSync(path.join(distDir, 'index.html'));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (!isRender && hasBuiltFrontend) {
    // Cloud Run / unified deployment: serve built Vite SPA alongside API routes
    app.use('/api/*', (_req, res) => {
      return res.status(404).json({ error: 'API endpoint not found.' });
    });
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      return res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // API-only mode in production (Render): frontend is hosted separately on Netlify
    app.get('/', (_req, res) => {
      return res.json({
        status: 'ok',
        service: 'rudraatma-music-api',
        message: 'Naadferry Music Distribution API Server.',
        health: '/api/health'
      });
    });

    app.use('/api/*', (_req, res) => {
      return res.status(404).json({ error: 'API endpoint not found.' });
    });
  }

  // Global JSON error handler (prevents Express HTML error pages on CORS/API errors)
  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = Number(err?.status || err?.statusCode || 500);
    const message = err?.message || 'Internal server error.';
    if (status >= 500) {
      pushServerLog({
        level: 'error',
        source: 'express-middleware',
        method: req.method,
        path: req.path,
        statusCode: status,
        message
      });
    }
    if (res.headersSent) return;
    return res.status(status).json({ error: message });
  });

  app.listen(PORT, '0.0.0.0', () => {
    const modeLabel = !isProduction
      ? 'Full-Stack Dev'
      : !isRender && hasBuiltFrontend
        ? 'Cloud Run Full-Stack Production'
        : 'API-Only Production';
    console.log(
      `[Naadferry Music] ${modeLabel} server running on http://0.0.0.0:${PORT}`
    );
  });
}

export { app, users, sessions, signupOtps, loginOtps, resetOtps };

if (process.env.RUDRAATMA_SKIP_AUTO_START !== '1') {
  startServer().catch((err) => {
    console.error('[FATAL] Failed to start Naadferry Music server:', err);
    process.exit(1);
  });
}
