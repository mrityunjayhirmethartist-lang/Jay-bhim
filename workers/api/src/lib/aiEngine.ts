import {
  AiReviewFinding,
  AiReviewJob,
  AiReviewResult,
  AiServiceSettings,
  SqlDriver,
  StoredNotification,
  StoredRelease,
  UserDashboardData,
  WorkerEnv
} from '../types';
import {
  dbGetAiSettings,
  dbGetDashboard,
  dbGetUserById,
  dbListAudioFingerprints,
  dbListDashboards,
  dbSaveAcoustIdMatch,
  dbSaveAiAuditLog,
  dbSaveAiJob,
  dbSaveAiResult,
  dbSaveAudioFingerprint,
  dbSaveComplianceReport,
  dbSaveDashboard,
  dbSaveNotification,
  dbSaveReviewHistory,
  dbLogAiUsage
} from '../db/neon';
import { randomHex, sha256Hex } from './crypto';

export async function callGeminiJson(
  env: WorkerEnv,
  sql: SqlDriver | null,
  params: {
    model?: string;
    prompt: string;
    systemInstruction?: string;
    feature: string;
    actorEmail?: string;
    entityId?: string;
  },
  fetcher: typeof fetch = fetch
): Promise<{ text: string; parsedJson?: any; model: string; tokens?: number }> {
  const apiKey = (env.GEMINI_API_KEY || '').trim();
  const model = (params.model || 'gemini-3.5-flash-lite').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body: Record<string, any> = {
    contents: [{ role: 'user', parts: [{ text: params.prompt }] }],
    generationConfig: { temperature: 0.2 }
  };
  if (params.systemInstruction) {
    body.systemInstruction = { parts: [{ text: params.systemInstruction }] };
  }

  const res = await fetcher(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    if (sql) {
      await dbLogAiUsage(sql, {
        feature: params.feature,
        model,
        actorEmail: params.actorEmail,
        entityId: params.entityId,
        success: false
      }).catch(() => {});
    }
    throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = (await res.json()) as any;
  const text = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
  const usage = data?.usageMetadata || {};
  const totalTokens = Number(usage.totalTokenCount || 0);
  const promptTokens = Number(usage.promptTokenCount || 0);
  const completionTokens = Number(usage.candidatesTokenCount || 0);
  const estimatedCostUsd = (promptTokens * 0.00000015) + (completionTokens * 0.0000006);

  if (sql) {
    await dbLogAiUsage(sql, {
      feature: params.feature,
      model,
      promptTokens,
      completionTokens,
      totalTokens,
      estimatedCostUsd,
      actorEmail: params.actorEmail,
      entityId: params.entityId,
      success: true
    }).catch(() => {});
  }

  let parsedJson: any;
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  try {
    parsedJson = JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsedJson = JSON.parse(match[0]);
      } catch {
        parsedJson = undefined;
      }
    }
  }

  return { text, parsedJson, model, tokens: totalTokens };
}

function deterministicComplianceEvaluation(
  release: StoredRelease,
  duplicateMatches: Array<{ trackNumber: number; matchedReleaseId: string; title: string }>
): {
  metadataScore: number;
  audioComplianceScore: number;
  artworkComplianceScore: number;
  riskScore: number;
  copyrightStatus: AiReviewResult['copyrightStatus'];
  findings: AiReviewFinding[];
} {
  const findings: AiReviewFinding[] = [];
  let metadataScore = 100;
  let audioScore = 100;
  let artworkScore = 100;
  let riskScore = 8;

  if (!release.title || release.title.trim().length < 2) {
    metadataScore -= 30;
    riskScore += 20;
    findings.push({ category: 'metadata', severity: 'critical', title: 'Missing Release Title', description: 'Release title is empty or invalid.', field: 'title' });
  }
  if (!release.artist || release.artist.trim().length < 2) {
    metadataScore -= 25;
    riskScore += 18;
    findings.push({ category: 'metadata', severity: 'critical', title: 'Missing Primary Artist', description: 'Primary artist name is required.', field: 'artist' });
  }
  if (!release.primaryGenre) {
    metadataScore -= 15;
    riskScore += 8;
    findings.push({ category: 'metadata', severity: 'warning', title: 'Primary Genre Missing', description: 'Select a standard DSP primary genre.', field: 'primaryGenre' });
  }
  if (!release.copyrightOwner || !release.recordingOwner) {
    metadataScore -= 15;
    riskScore += 12;
    findings.push({ category: 'copyright', severity: 'warning', title: 'Incomplete C/P Line Ownership', description: 'Copyright and recording owner fields are required.', field: 'copyrightOwner' });
  }
  if (!release.artworkUrl) {
    artworkScore -= 50;
    riskScore += 25;
    findings.push({ category: 'artwork', severity: 'critical', title: 'Missing Cover Artwork', description: 'Upload square 3000x3000px JPG/PNG cover artwork.', field: 'artworkUrl' });
  }
  if (!release.tracks || release.tracks.length === 0) {
    audioScore -= 60;
    riskScore += 35;
    findings.push({ category: 'audio', severity: 'critical', title: 'No Audio Tracks Attached', description: 'At least 1 track with WAV/FLAC audio is required.', field: 'tracks' });
  } else {
    for (const t of release.tracks) {
      if (!t.audioFileUrl) {
        audioScore -= 30;
        riskScore += 20;
        findings.push({
          category: 'audio',
          severity: 'critical',
          title: `Track ${t.trackNumber} Missing Audio File`,
          description: `Track "${t.title}" has no uploaded audio file URL.`
        });
      }
      if (!t.composer || !t.lyricist) {
        metadataScore -= 10;
        riskScore += 6;
        findings.push({
          category: 'metadata',
          severity: 'info',
          title: `Track ${t.trackNumber} Credits Incomplete`,
          description: `Composer/lyricist credit missing on "${t.title}".`
        });
      }
    }
  }

  let copyrightStatus: AiReviewResult['copyrightStatus'] = 'clear';
  if (duplicateMatches.length > 0) {
    riskScore += 42;
    copyrightStatus = 'possible_match';
    for (const dup of duplicateMatches) {
      findings.push({
        category: 'duplicate',
        severity: 'warning',
        title: `Internal Duplicate Detected on Track ${dup.trackNumber}`,
        description: `Matches existing release ${dup.matchedReleaseId} ("${dup.title}").`
      });
    }
  }

  if (release.aiContentDeclaration === 'Entirely AI') {
    riskScore += 12;
    findings.push({
      category: 'policy',
      severity: 'info',
      title: 'AI Content Disclosure Recorded',
      description: 'Release declared as Entirely AI; manual DSP policy check advised.'
    });
  }

  if (!release.rightsConfirmed) {
    riskScore += 35;
    copyrightStatus = 'high_risk';
    findings.push({
      category: 'copyright',
      severity: 'critical',
      title: 'Distribution Rights Not Confirmed',
      description: 'Artist has not confirmed distribution rights ownership.'
    });
  }

  return {
    metadataScore: Math.max(0, Math.min(100, metadataScore)),
    audioComplianceScore: Math.max(0, Math.min(100, audioScore)),
    artworkComplianceScore: Math.max(0, Math.min(100, artworkScore)),
    riskScore: Math.max(0, Math.min(100, riskScore)),
    copyrightStatus,
    findings
  };
}

export async function runAiCompliancePipeline(
  env: WorkerEnv,
  sql: SqlDriver,
  params: { release: StoredRelease; userId: string; triggerType?: string },
  fetcher: typeof fetch = fetch
): Promise<{ job: AiReviewJob; result: AiReviewResult }> {
  const { release, userId, triggerType = 'initial' } = params;
  const settings: AiServiceSettings = await dbGetAiSettings(sql);
  const nowIso = new Date().toISOString();
  const jobId = `aijob_${Date.now()}_${randomHex(3)}`;

  const job: AiReviewJob = {
    id: jobId,
    releaseId: release.id,
    userId,
    status: 'processing',
    triggerType,
    attempts: 1,
    maxAttempts: settings.maxRetries || 3,
    createdAt: nowIso,
    startedAt: nowIso
  };
  await dbSaveAiJob(sql, job);

  // Record metadata/hash fingerprints & detect internal duplicates
  const existingFps = await dbListAudioFingerprints(sql);
  const dupMatches: Array<{ trackNumber: number; matchedReleaseId: string; title: string }> = [];

  for (const track of release.tracks || []) {
    const fpSource = `${track.title.toLowerCase().trim()}|${track.isrc || ''}|${track.audioFileName || ''}|${track.audioFileSize || 0}`;
    const fpHash = await sha256Hex(fpSource);
    const fpId = `fp_${release.id}_${track.trackNumber}_${randomHex(3)}`;
    await dbSaveAudioFingerprint(sql, {
      id: fpId,
      releaseId: release.id,
      trackNumber: track.trackNumber,
      trackTitle: track.title,
      userId,
      durationSeconds: track.audioQuality?.duration || 0,
      fingerprint: fpHash,
      fingerprintHash: fpHash,
      fileSizeBytes: track.audioFileSize || 0
    });

    const match = existingFps.find(
      (f) => f.releaseId !== release.id && f.fingerprintHash === fpHash
    );
    if (match) {
      dupMatches.push({ trackNumber: track.trackNumber, matchedReleaseId: match.releaseId, title: match.trackTitle });
      await dbSaveAcoustIdMatch(sql, {
        id: `acm_${Date.now()}_${track.trackNumber}`,
        releaseId: release.id,
        trackNumber: track.trackNumber,
        fingerprintId: fpId,
        acoustidScore: 1,
        isDuplicateInternal: true,
        matchedInternalReleaseId: match.releaseId,
        matchedTitle: match.trackTitle,
        status: 'duplicate_internal'
      });
    } else {
      await dbSaveAcoustIdMatch(sql, {
        id: `acm_${Date.now()}_${track.trackNumber}`,
        releaseId: release.id,
        trackNumber: track.trackNumber,
        fingerprintId: fpId,
        acoustidScore: 0,
        isDuplicateInternal: false,
        status: 'clear'
      });
    }
  }

  const baseEval = deterministicComplianceEvaluation(release, dupMatches);
  let modelUsed = 'deterministic-policy-engine-v1';
  let summary = `Automated compliance check scored risk ${baseEval.riskScore}/100 (Metadata ${baseEval.metadataScore}%, Audio ${baseEval.audioComplianceScore}%, Artwork ${baseEval.artworkComplianceScore}%).`;
  let rawAiOutput: any = null;

  if (env.GEMINI_API_KEY?.trim() && settings.aiAutoReviewEnabled) {
    try {
      const prompt = `Audit this music distribution release metadata and return strict JSON { "summary": string, "riskDelta": number, "extraFindings": [{"category": "metadata"|"copyright"|"policy", "severity": "info"|"warning"|"critical", "title": string, "description": string}] }:
Title: ${release.title}
Primary Artist: ${release.artist}
Label: ${release.label}
Genre: ${release.primaryGenre}
AI Content: ${release.aiContentDeclaration || 'No AI'}
Tracks: ${JSON.stringify((release.tracks || []).map((t) => ({ title: t.title, isrc: t.isrc, explicit: t.explicit, composer: t.composer, lyricist: t.lyricist })))}`;

      const ai = await callGeminiJson(
        env,
        sql,
        { model: settings.geminiModel, prompt, feature: 'release_compliance_review', entityId: release.id },
        fetcher
      );
      modelUsed = ai.model;
      rawAiOutput = ai.parsedJson || { rawText: ai.text };
      if (ai.parsedJson?.summary) summary = String(ai.parsedJson.summary);
      if (Array.isArray(ai.parsedJson?.extraFindings)) {
        for (const f of ai.parsedJson.extraFindings.slice(0, 5)) {
          if (f?.title && f?.description) {
            baseEval.findings.push({
              category: f.category || 'metadata',
              severity: f.severity || 'info',
              title: String(f.title),
              description: String(f.description)
            });
          }
        }
      }
      if (typeof ai.parsedJson?.riskDelta === 'number') {
        baseEval.riskScore = Math.max(0, Math.min(100, baseEval.riskScore + Math.round(ai.parsedJson.riskDelta)));
      }
    } catch {
      // Keep deterministic baseline cleanly on Gemini transient failure
    }
  }

  let decision: AiReviewResult['decision'] = 'manual_review_required';
  let recommendedAction = 'Manual administrator review required.';
  if (!settings.aiAutoReviewEnabled) {
    decision = 'manual_review_required';
  } else if (baseEval.riskScore <= settings.autoApproveThreshold && baseEval.copyrightStatus === 'clear') {
    decision = 'auto_approved';
    recommendedAction = 'Eligible for automatic approval and distribution.';
  } else if (baseEval.riskScore >= settings.autoRejectThreshold) {
    decision = 'rejected';
    recommendedAction = 'High compliance risk; reject or request substantial corrections.';
  } else {
    decision = 'flagged_for_review';
    recommendedAction = 'Flagged for human compliance officer review.';
  }

  const result: AiReviewResult = {
    id: `aires_${Date.now()}_${randomHex(3)}`,
    jobId,
    releaseId: release.id,
    userId,
    decision,
    riskScore: baseEval.riskScore,
    summary,
    findings: baseEval.findings,
    copyrightStatus: baseEval.copyrightStatus,
    metadataScore: baseEval.metadataScore,
    audioComplianceScore: baseEval.audioComplianceScore,
    artworkComplianceScore: baseEval.artworkComplianceScore,
    recommendedAction,
    modelUsed,
    rawAiOutput,
    createdAt: new Date().toISOString()
  };

  job.status = 'completed';
  job.completedAt = result.createdAt;
  await Promise.all([
    dbSaveAiJob(sql, job),
    dbSaveAiResult(sql, result),
    dbSaveComplianceReport(sql, {
      id: `rep_${Date.now()}`,
      releaseId: release.id,
      userId,
      reportVersion: 1,
      overallStatus: decision,
      metadataAudit: { score: result.metadataScore, title: release.title, artist: release.artist },
      audioAudit: { score: result.audioComplianceScore, trackCount: release.tracks?.length || 0, nativeFfmpegAvailable: false },
      artworkAudit: { score: result.artworkComplianceScore, hasArtwork: Boolean(release.artworkUrl) },
      duplicateAudit: { duplicateMatches: dupMatches },
      copyrightAudit: { status: result.copyrightStatus, rightsConfirmed: release.rightsConfirmed },
      generatedAt: result.createdAt
    }),
    dbSaveAiAuditLog(sql, {
      id: `aiaud_${Date.now()}`,
      releaseId: release.id,
      jobId,
      actor: modelUsed,
      eventType: 'AI_REVIEW_COMPLETED',
      message: `Decision=${decision}, Risk=${result.riskScore}`,
      metadata: { decision, riskScore: result.riskScore }
    })
  ]);

  // Apply automated decision back to release if auto-review enabled and currently under review/submitted
  const owner = await dbGetUserById(sql, userId);
  if (owner && settings.aiAutoReviewEnabled && (decision === 'auto_approved' || decision === 'rejected')) {
    const dash: UserDashboardData = await dbGetDashboard(sql, owner);
    const targetRel = dash.releases.find((r) => r.id === release.id);
    if (targetRel && (targetRel.status === 'Submitted' || targetRel.status === 'Under Review')) {
      const prev = targetRel.status;
      targetRel.status = decision === 'auto_approved' ? 'Approved' : 'Rejected';
      targetRel.lastReviewedAt = result.createdAt;
      targetRel.adminReviewNotes = result.summary;
      if (decision === 'rejected') {
        targetRel.adminRejectReason = result.summary;
        if (dash.subscription && dash.subscription.consumedReleaseId === targetRel.id) {
          const otherActive = (dash.releases || []).some(
            (r) => r.id !== targetRel.id && r.status !== 'Draft' && r.status !== 'Rejected' && (!r.subscriptionOrderId || r.subscriptionOrderId === dash.subscription?.orderId)
          );
          if (!otherActive) {
            dash.subscription.oneTimeUsed = false;
            dash.subscription.oneTimeUsedAt = undefined;
            dash.subscription.consumedReleaseId = undefined;
          }
        }
      }
      await dbSaveDashboard(sql, owner.id, dash);
      await dbSaveReviewHistory(sql, {
        id: `revh_${Date.now()}`,
        releaseId: targetRel.id,
        userId: owner.id,
        actorType: 'ai_engine',
        actorEmail: modelUsed,
        previousStatus: prev,
        newStatus: targetRel.status,
        action: decision === 'auto_approved' ? 'AUTO_APPROVED' : 'AUTO_REJECTED',
        reason: result.summary
      });

      const notif: StoredNotification = {
        id: `notif_${Date.now()}_${randomHex(2)}`,
        recipient_user_id: owner.id,
        release_id: targetRel.id,
        notification_type: decision === 'auto_approved' ? 'approved' : 'rejected',
        title: decision === 'auto_approved' ? `Release Approved: ${targetRel.title}` : `Release Rejected: ${targetRel.title}`,
        message: result.summary,
        admin_reason: decision === 'rejected' ? result.summary : undefined,
        release_title: targetRel.title,
        artist_name: targetRel.artist,
        artwork_url: targetRel.artworkUrl,
        created_at: result.createdAt,
        expires_at: Date.now() + 48 * 3600 * 1000
      };
      await dbSaveNotification(sql, notif);
    }
  }

  return { job, result };
}

export async function findReleaseOwnerAcrossDashboards(
  sql: SqlDriver,
  releaseId: string
): Promise<{ userId: string; dashboard: UserDashboardData; release: StoredRelease } | null> {
  const all = await dbListDashboards(sql);
  for (const row of all) {
    const rel = (row.data?.releases || []).find((r) => r.id === releaseId);
    if (rel) {
      return { userId: row.userId, dashboard: row.data, release: rel };
    }
  }
  return null;
}
