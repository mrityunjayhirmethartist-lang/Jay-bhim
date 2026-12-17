import { AiServiceSettings, SqlDriver, StoredUser, WorkerEnv } from '../types';
import {
  dbGetPlatformSetting,
  dbGetUserByEmail,
  dbSavePlatformSetting
} from '../db/neon';
import { hmacSha256Hex, timingSafeEqualStr } from './crypto';
import { OFFICIAL_COMPANY_EMAIL } from './email';

export interface AiAutomationSettings {
  general: {
    brandName: string;
    supportEmail: string;
    defaultLanguage: string;
    timezone: string;
  };
  chatHistory: {
    allowChatHistoryAccess: boolean;
    retentionDays: number;
    autoSummarizeSessions: boolean;
    allowExport: boolean;
  };
  userPermissions: {
    allowAiUserDataAccess: boolean;
    allowUserPromoOptOut: boolean;
    allowArtistSupportTickets: boolean;
    requireVerifiedEmailForTickets: boolean;
  };
  privacySecurity: {
    redactPiiInPrompts: boolean;
    allowExternalAiContext: boolean;
    auditRetentionDays: number;
    requireReasonOnRevoke: boolean;
  };
  aiBehaviour: {
    aiMasterPaused: boolean;
    aiEnabled: boolean;
    activeModel: 'gemini-4-hydrogen' | 'gemini-3.8-flash' | 'gemini-2.5-flash';
    temperature: number;
    responseTone: 'professional' | 'concise' | 'warm';
    systemGuidance: string;
    confidenceThreshold: number;
  };
  emailNotifications: {
    allowAutomaticEmailSending: boolean;
    allowAiPromotionalEmailAutomation: boolean;
    promoRequireSuperAdminApproval: boolean;
    dailyPromoSendCap: number;
    enableTicketEmailNotifications: boolean;
  };
  supportManagement: {
    allowAiReadSupportTickets: boolean;
    allowAiGenerateSupportReplies: boolean;
    allowAiAutoReplyTickets: boolean;
    allowAiEscalateTickets: boolean;
    allowAiSendTicketNotifications: boolean;
    escalationKeywords: string[];
  };
  automationApprovals: {
    requireApprovalForBulkPromo: boolean;
    requireApprovalForTicketAutoReply: boolean;
    autoPauseEmailOnHighFailureRate: boolean;
    failureRatePauseThresholdPct: number;
  };
  apiIntegrations: {
    geminiPreferredModel: string;
    appsScriptRelayTimeoutMs: number;
  };
  accountManagement: {
    emergencyContactEmail: string;
    sessionTimeoutMinutes: number;
    pauseNote: string;
    lastPausedAt: string | null;
    lastPausedBy: string | null;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_AI_AUTOMATION_SETTINGS: AiAutomationSettings = {
  general: {
    brandName: 'Rudraatma Music Distribution',
    supportEmail: OFFICIAL_COMPANY_EMAIL,
    defaultLanguage: 'English',
    timezone: 'Asia/Kolkata'
  },
  chatHistory: {
    allowChatHistoryAccess: true,
    retentionDays: 90,
    autoSummarizeSessions: true,
    allowExport: true
  },
  userPermissions: {
    allowAiUserDataAccess: true,
    allowUserPromoOptOut: true,
    allowArtistSupportTickets: true,
    requireVerifiedEmailForTickets: true
  },
  privacySecurity: {
    redactPiiInPrompts: true,
    allowExternalAiContext: true,
    auditRetentionDays: 365,
    requireReasonOnRevoke: true
  },
  aiBehaviour: {
    aiMasterPaused: false,
    aiEnabled: true,
    activeModel: 'gemini-2.5-flash',
    temperature: 0.3,
    responseTone: 'professional',
    systemGuidance:
      'Assist artists and administrators accurately with music distribution, releases, royalties, and support without fabricating account balances or policy exceptions.',
    confidenceThreshold: 78
  },
  emailNotifications: {
    allowAutomaticEmailSending: true,
    allowAiPromotionalEmailAutomation: false,
    promoRequireSuperAdminApproval: true,
    dailyPromoSendCap: 1000,
    enableTicketEmailNotifications: true
  },
  supportManagement: {
    allowAiReadSupportTickets: true,
    allowAiGenerateSupportReplies: true,
    allowAiAutoReplyTickets: false,
    allowAiEscalateTickets: true,
    allowAiSendTicketNotifications: false,
    escalationKeywords: [
      'refund',
      'legal',
      'dmca',
      'copyright',
      'fraud',
      'chargeback',
      'urgent',
      'payout failed',
      'takedown dispute',
      'suspend'
    ]
  },
  automationApprovals: {
    requireApprovalForBulkPromo: true,
    requireApprovalForTicketAutoReply: true,
    autoPauseEmailOnHighFailureRate: true,
    failureRatePauseThresholdPct: 40
  },
  apiIntegrations: {
    geminiPreferredModel: 'gemini-2.5-flash',
    appsScriptRelayTimeoutMs: 15000
  },
  accountManagement: {
    emergencyContactEmail: OFFICIAL_COMPANY_EMAIL,
    sessionTimeoutMinutes: 60,
    pauseNote: '',
    lastPausedAt: null,
    lastPausedBy: null
  }
};

export interface ExtendedAiSettings extends AiServiceSettings {
  aiReviewEnabled: boolean;
  geminiAnalysisEnabled: boolean;
  audioFingerprintingEnabled: boolean;
  acoustIdMatchingEnabled: boolean;
  duplicateDetectionEnabled: boolean;
  artworkReviewEnabled: boolean;
  metadataReviewEnabled: boolean;
  autoApprovalEnabled: boolean;
  autoRejectionEnabled: boolean;
  confidenceThreshold: number;
  maxAudioFileSizeMB: number;
  jobConcurrency: number;
  activeModel: string;
}

export function mergeAiServiceSettings(stored?: Partial<ExtendedAiSettings> | null): ExtendedAiSettings {
  return {
    aiAutoReviewEnabled: stored?.aiAutoReviewEnabled ?? stored?.aiReviewEnabled ?? true,
    autoApproveThreshold: stored?.autoApproveThreshold ?? 22,
    autoRejectThreshold: stored?.autoRejectThreshold ?? 80,
    acoustIdThreshold: stored?.acoustIdThreshold ?? 0.72,
    geminiModel: stored?.geminiModel || stored?.activeModel || 'gemini-2.5-flash',
    maxRetries: stored?.maxRetries ?? 3,
    aiReviewEnabled: stored?.aiReviewEnabled ?? stored?.aiAutoReviewEnabled ?? true,
    geminiAnalysisEnabled: stored?.geminiAnalysisEnabled ?? true,
    audioFingerprintingEnabled: stored?.audioFingerprintingEnabled ?? true,
    acoustIdMatchingEnabled: stored?.acoustIdMatchingEnabled ?? true,
    duplicateDetectionEnabled: stored?.duplicateDetectionEnabled ?? true,
    artworkReviewEnabled: stored?.artworkReviewEnabled ?? true,
    metadataReviewEnabled: stored?.metadataReviewEnabled ?? true,
    autoApprovalEnabled: stored?.autoApprovalEnabled ?? false,
    autoRejectionEnabled: stored?.autoRejectionEnabled ?? false,
    confidenceThreshold: stored?.confidenceThreshold ?? 78,
    maxAudioFileSizeMB: stored?.maxAudioFileSizeMB ?? 150,
    jobConcurrency: stored?.jobConcurrency ?? 2,
    activeModel: stored?.activeModel || stored?.geminiModel || 'gemini-2.5-flash'
  };
}

export function mergeDeep<T extends Record<string, any>>(target: T, patch: Record<string, any>): T {
  const out: Record<string, any> = { ...target };
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return out as T;
  for (const key of Object.keys(patch)) {
    const val = patch[key];
    if (val === undefined) continue;
    if (
      val &&
      typeof val === 'object' &&
      !Array.isArray(val) &&
      out[key] &&
      typeof out[key] === 'object' &&
      !Array.isArray(out[key])
    ) {
      out[key] = mergeDeep(out[key], val);
    } else {
      out[key] = val;
    }
  }
  return out as T;
}

export async function loadAiAutomationSettings(sql: SqlDriver): Promise<AiAutomationSettings> {
  const stored = await dbGetPlatformSetting<Partial<AiAutomationSettings>>(sql, 'ai_automation_settings');
  const base = JSON.parse(JSON.stringify(DEFAULT_AI_AUTOMATION_SETTINGS)) as AiAutomationSettings;
  return stored ? mergeDeep(base, stored) : base;
}

export function isAiMasterActive(settings: AiAutomationSettings): { allowed: boolean; reason?: string } {
  if (settings.aiBehaviour.aiMasterPaused) {
    return { allowed: false, reason: 'AI Automation is paused via Super Admin Emergency Kill Switch.' };
  }
  if (!settings.aiBehaviour.aiEnabled) {
    return { allowed: false, reason: 'Master AI Engine is disabled in Settings -> AI Behaviour.' };
  }
  return { allowed: true };
}

export async function appendAutomationLog(
  sql: SqlDriver,
  entry: {
    actorEmail: string;
    actorRole: string;
    permissionKey: string;
    action: string;
    targetType: string;
    targetId: string;
    status: 'SUCCESS' | 'FAILED' | 'BLOCKED';
    details: string;
  }
) {
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'ai_automation_logs')) || [];
  const row = {
    id: `aiaud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    ...entry
  };
  const next = [row, ...existing].slice(0, 500);
  await dbSavePlatformSetting(sql, 'ai_automation_logs', next).catch(() => {});
  return row;
}

export async function recordAiChatTurn(
  sql: SqlDriver,
  settings: AiAutomationSettings,
  turn: {
    sessionId: string;
    actorEmail: string;
    role: 'user' | 'assistant';
    content: string;
    activeTab?: string;
    activeSubmenu?: string;
    model?: string;
    aiStatus?: string;
  }
) {
  if (!settings.chatHistory.allowChatHistoryAccess) return;
  const existing = (await dbGetPlatformSetting<any[]>(sql, 'ai_chat_sessions')) || [];
  const entry = {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    ...turn,
    content: String(turn.content || '').slice(0, 4000)
  };
  const next = [entry, ...existing].slice(0, 400);
  await dbSavePlatformSetting(sql, 'ai_chat_sessions', next).catch(() => {});
}

// ======================== UNSUBSCRIBE TOKEN ========================

function getUnsubscribeSecret(env: WorkerEnv): string {
  return (
    env.UNSUBSCRIBE_SECRET?.trim() ||
    env.SUPER_ADMIN_BOOTSTRAP_SECRET?.trim() ||
    env.GOOGLE_SCRIPT_SECRET?.trim() ||
    'rudraatma-promo-unsubscribe-hmac-key'
  );
}

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  let b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4) b64 += '=';
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export async function ensureUserUnsubscribeToken(env: WorkerEnv, user: StoredUser): Promise<string> {
  const email = user.email.trim().toLowerCase();
  const payload = `${user.id}:${email}`;
  const sig = (await hmacSha256Hex(getUnsubscribeSecret(env), payload)).slice(0, 24);
  return toBase64Url(`${email}|${sig}`);
}

export async function verifyUnsubscribeToken(
  env: WorkerEnv,
  sql: SqlDriver,
  token: string
): Promise<StoredUser | null> {
  try {
    const decoded = fromBase64Url(token);
    const [email, sig] = decoded.split('|');
    if (!email || !sig) return null;
    const user = await dbGetUserByEmail(sql, email);
    if (!user) return null;
    const expectedToken = await ensureUserUnsubscribeToken(env, user);
    const expectedSig = fromBase64Url(expectedToken).split('|')[1];
    if (!expectedSig || !timingSafeEqualStr(sig, expectedSig)) return null;
    return user;
  } catch {
    return null;
  }
}

// ======================== TEST / DEMO ISOLATION ========================

const TEST_USER_IDS = new Set(['usr_demo_8821', 'usr_admin_001']);
const TEST_EMAILS = new Set(['demo@rudraatmamusic.com', 'admin@rudraatmamusic.com']);

export function isTestOrDemoEmail(email?: string): boolean {
  if (!email) return false;
  const norm = email.trim().toLowerCase();
  if (TEST_EMAILS.has(norm)) return true;
  if (/^(demo|test|sandbox)[+._-]?.*@/i.test(norm)) return true;
  if (/@(example\.com|test\.local|mailinator\.com)$/i.test(norm)) return true;
  return false;
}

export function isTestOrDemoUser(u: Partial<StoredUser> & { isDemo?: boolean }): boolean {
  if (!u) return false;
  if (u.isTestUser === true || u.isDemo === true) return true;
  if (u.id && TEST_USER_IDS.has(u.id)) return true;
  if (isTestOrDemoEmail(u.email)) return true;
  return false;
}

export function isTestOrDemoOrder(o: any, testUserIds: Set<string>): boolean {
  if (!o) return false;
  if (o.isTestMode === true && /^order_(demo|test|sim)_/i.test(String(o.orderId || ''))) return true;
  const oid = String(o.orderId || '');
  const pid = String(o.paymentId || '');
  if (/^order_(demo|test|sim)_/i.test(oid) || /^pay_(demo|test)_/i.test(pid)) return true;
  if (testUserIds.has(o.userId)) return true;
  if (isTestOrDemoEmail(o.userEmail)) return true;
  return false;
}

export function sanitizeArtistProfileInput(raw: any, user: StoredUser, existing?: any) {
  const prev = existing || {};
  return {
    ...(prev || {}),
    stageName: String(raw?.stageName || raw?.displayName || prev.stageName || user.fullName || '').trim(),
    displayName: String(raw?.displayName || raw?.stageName || prev.displayName || user.fullName || '').trim(),
    legalName: String(raw?.legalName || prev.legalName || user.fullName || '').trim(),
    bio: String(raw?.bio || prev.bio || '').trim(),
    primaryGenre: String(raw?.primaryGenre || prev.primaryGenre || '').trim(),
    secondaryGenre: String(raw?.secondaryGenre || prev.secondaryGenre || '').trim(),
    country: String(raw?.country || prev.country || user.country || 'India').trim(),
    city: String(raw?.city || prev.city || '').trim(),
    language: String(raw?.language || prev.language || 'Hindi').trim(),
    profileImageUrl: String(raw?.profileImageUrl || prev.profileImageUrl || '').trim(),
    instagramUrl: String(raw?.instagramUrl || prev.instagramUrl || '').trim(),
    youtubeUrl: String(raw?.youtubeUrl || prev.youtubeUrl || '').trim(),
    spotifyUrl: String(raw?.spotifyUrl || prev.spotifyUrl || '').trim(),
    appleMusicUrl: String(raw?.appleMusicUrl || prev.appleMusicUrl || '').trim(),
    websiteUrl: String(raw?.websiteUrl || prev.websiteUrl || '').trim(),
    otherDspUrls: String(raw?.otherDspUrls || prev.otherDspUrls || '').trim(),
    upiId: String(raw?.upiId || prev.upiId || '').trim(),
    bankAccountHolder: String(raw?.bankAccountHolder || prev.bankAccountHolder || '').trim(),
    bankAccountNumberMasked: String(raw?.bankAccountNumberMasked || prev.bankAccountNumberMasked || '').trim(),
    bankIfsc: String(raw?.bankIfsc || prev.bankIfsc || '').trim(),
    updatedAt: new Date().toISOString()
  };
}
