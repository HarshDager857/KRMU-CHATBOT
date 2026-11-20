import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DAILY_STAT_EVENTS,
  DailyStatsStore,
  sanitizeAnalyticsPayload,
} from './dailyStats.server.ts';

function createTempStore(): { store: DailyStatsStore; cleanup: () => void } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'krmu-stats-test-'));
  const filePath = path.join(dir, 'stats_daily.json');
  const store = new DailyStatsStore({
    filePath,
    enableFirestoreSync: false,
  });
  return {
    store,
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('DailyStatsStore increments totals and keyed counters for every required event', () => {
  const { store, cleanup } = createTempStore();
  try {
    const dateKey = '2026-11-16';

    store.record('chat_started', {}, dateKey);
    store.record('message_sent', {}, dateKey);
    store.record('mode_used', { mode: 'admission' }, dateKey);
    store.record('mode_used', { mode: 'new_student' }, dateKey);
    store.record('language_used', { language: 'EN' }, dateKey);
    store.record('language_used', { language: 'HI' }, dateKey);
    store.record('thumbs_up', {}, dateKey);
    store.record('thumbs_down', {}, dateKey);
    store.record('answer_not_available', { topic: 'Fees' }, dateKey);
    store.record('escalation_created', { category: 'Scholarships & Financial Aid' }, dateKey);
    store.record('voice_callback_requested', {}, dateKey);
    store.record('voice_callback_result', { result: 'queued' }, dateKey);
    store.record(
      'eligibility_check_run',
      { programme: 'btech', outcome: 'Eligible' },
      dateKey,
    );
    store.record('matchmaker_completed', { mode: 'pcm' }, dateKey);
    store.record('resolver_situation_chosen', { situation: 'document_confusion' }, dateKey);
    store.record('resolver_resolved', { situation: 'document_confusion' }, dateKey);
    store.record(
      'resolver_escalated',
      { situation: 'application_stuck', category: 'Admissions' },
      dateKey,
    );
    store.record('document_check_started', {}, dateKey);
    store.record('document_check_completed', { outcome: 'success' }, dateKey);
    store.record(
      'checklist_tracker_created',
      { trackerType: 'admission_checklist_tracker' },
      dateKey,
    );
    store.record('assessment_started', { level: 'UG' }, dateKey);
    store.record('assessment_section_reached', { section: 'aptitude' }, dateKey);
    store.record('assessment_completed', { level: 'UG' }, dateKey);
    store.record('assessment_abandoned', { stage: 'work_style' }, dateKey);
    store.record(
      'programmes_recommended',
      { programmes: ['btech_cse', 'bca_ai', 'bba_analytics', 'extra_ignored'] },
      dateKey,
    );
    store.record('report_downloaded', { action: 'pdf' }, dateKey);
    store.record('report_shared', { action: 'parent_share' }, dateKey);
    store.record('student_login_attempt', { stage: 'request_otp' }, dateKey);
    store.record('student_login_failure', { reason: 'invalid_otp' }, dateKey);
    store.record('community_joined', { action: 'profile_created' }, dateKey);
    store.record('community_post_created', { postType: 'find_teammates' }, dateKey);
    store.record('community_report_submitted', { reason: 'spam' }, dateKey);
    store.record('community_moderation_action', { action: 'resolve_report' }, dateKey);
    store.record('delete_my_data_requested', { scope: 'authenticated' }, dateKey);

    const doc = store.getDate(dateKey);

    assert.equal(doc.date, dateKey);
    assert.equal(doc.totals.chat_started, 1);
    assert.equal(doc.totals.message_sent, 1);
    assert.equal(doc.byMode.admission, 1);
    assert.equal(doc.byMode.new_student, 1);
    assert.equal(doc.byLanguage.EN, 1);
    assert.equal(doc.byLanguage.HI, 1);
    assert.equal(doc.totals.thumbs_up, 1);
    assert.equal(doc.totals.thumbs_down, 1);
    assert.equal(doc.totals.answer_not_available, 1);
    assert.equal(doc.byUnansweredTopic.fees, 1);
    assert.equal(doc.totals.escalation_created, 1);
    assert.equal(doc.byEscalationCategory.scholarships_financial_aid, 1);
    assert.equal(doc.totals.voice_callback_requested, 1);
    assert.equal(doc.totals.voice_callback_result, 1);
    assert.equal(doc.byCallbackResult.queued, 1);
    assert.equal(doc.totals.eligibility_check_run, 1);
    assert.equal(doc.byEligibilityProgramme.btech, 1);
    assert.equal(doc.byEligibilityOutcome.eligible, 1);
    assert.equal(doc.byEligibilityProgrammeOutcome.btech__eligible, 1);
    assert.equal(doc.totals.matchmaker_completed, 1);
    assert.equal(doc.byMatchmakerStream.pcm, 1);
    assert.equal(doc.totals.resolver_situation_chosen, 1);
    assert.equal(doc.totals.resolver_resolved, 1);
    assert.equal(doc.totals.resolver_escalated, 1);
    assert.equal(doc.byResolverSituation.document_confusion, 2);
    assert.equal(doc.byResolverOutcome.resolved, 1);
    assert.equal(doc.byResolverOutcome.escalated, 1);
    assert.equal(doc.totals.document_check_started, 1);
    assert.equal(doc.totals.document_check_completed, 1);
    assert.equal(doc.byDocumentCheckOutcome.success, 1);
    assert.equal(doc.totals.checklist_tracker_created, 1);
    assert.equal(doc.byTrackerType.admission_checklist_tracker, 1);
    assert.equal(doc.totals.assessment_started, 1);
    assert.equal(doc.totals.assessment_section_reached, 1);
    assert.equal(doc.byAssessmentSection.aptitude, 1);
    assert.equal(doc.totals.assessment_completed, 1);
    assert.equal(doc.totals.assessment_abandoned, 1);
    assert.equal(doc.byAssessmentAbandonedStage.work_style, 1);
    assert.equal(doc.totals.programmes_recommended, 1);
    assert.equal(doc.byRecommendedProgramme.btech_cse, 1);
    assert.equal(doc.byRecommendedProgramme.bca_ai, 1);
    assert.equal(doc.byRecommendedProgramme.bba_analytics, 1);
    assert.equal(doc.byRecommendedProgramme.extra_ignored, undefined);
    assert.equal(doc.totals.report_downloaded, 1);
    assert.equal(doc.totals.report_shared, 1);
    assert.equal(doc.byReportAction.pdf, 1);
    assert.equal(doc.byReportAction.parent_share, 1);
    assert.equal(doc.totals.student_login_attempts, 1);
    assert.equal(doc.totals.student_login_failures, 1);
    assert.equal(doc.byStudentLoginStage.request_otp, 1);
    assert.equal(doc.byStudentLoginFailure.invalid_otp, 1);
    assert.equal(doc.totals.community_joined, 1);
    assert.equal(doc.totals.community_posts, 1);
    assert.equal(doc.totals.community_reports, 1);
    assert.equal(doc.totals.community_moderation_actions, 1);
    assert.equal(doc.totals.delete_my_data_requests, 1);
  } finally {
    cleanup();
  }
});

test('sanitizeAnalyticsPayload strips chat text, file content, and PII from events and keys', () => {
  const { store, cleanup } = createTempStore();
  try {
    const parsed = sanitizeAnalyticsPayload({
      event: 'answer_not_available',
      topic: 'Fees',
      query: 'What is my hostel refund for 9876543210 student@example.com?',
      message: 'secret chat text',
      fileContent: 'JVBERi0xLjQK...',
      name: 'Rohan Sharma',
      email: 'rohan@example.com',
      phone: '9876543210',
      rollNumber: '240101001',
    });

    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.deepEqual(Object.keys(parsed.dimensions), ['topic']);
      store.record(parsed.event, parsed.dimensions, '2026-11-16');
    }

    // Even if someone forces an identifier into a dimension key, it gets redacted
    const badCategory = sanitizeAnalyticsPayload({
      event: 'escalation_created',
      category: '9876543210 user@example.com',
    });
    assert.equal(badCategory.ok, true);
    if (badCategory.ok) {
      store.record(badCategory.event, badCategory.dimensions, '2026-11-16');
    }

    const rawSerialized = JSON.stringify(store.getDate('2026-11-16'));
    assert.equal(rawSerialized.includes('9876543210'), false);
    assert.equal(rawSerialized.includes('rohan@example.com'), false);
    assert.equal(rawSerialized.includes('user@example.com'), false);
    assert.equal(rawSerialized.includes('secret chat text'), false);
    assert.equal(rawSerialized.includes('JVBERi0xLjQK'), false);
    assert.equal(rawSerialized.includes('Rohan Sharma'), false);
    assert.equal(rawSerialized.includes('240101001'), false);

    // Reject unknown event names
    const invalid = sanitizeAnalyticsPayload({ event: 'arbitrary_custom_event' });
    assert.equal(invalid.ok, false);
    assert.ok(DAILY_STAT_EVENTS.length >= 30);
  } finally {
    cleanup();
  }
});

test('DailyStatsStore tracks separate Quick and Detailed assessment counts, durations, drop-off stages, upgrades, and recommendations without PII', () => {
  const { store, cleanup } = createTempStore();
  try {
    const dateKey = '2026-11-20';

    const quickStart = sanitizeAnalyticsPayload({
      event: 'assessment_started',
      assessmentType: 'quick',
      level: 'UG',
    });
    assert.equal(quickStart.ok, true);
    if (quickStart.ok) store.record(quickStart.event, quickStart.dimensions, dateKey);

    const quickComplete = sanitizeAnalyticsPayload({
      event: 'assessment_completed',
      assessmentType: 'quick',
      level: 'UG',
      durationSeconds: 295,
    });
    assert.equal(quickComplete.ok, true);
    if (quickComplete.ok) store.record(quickComplete.event, quickComplete.dimensions, dateKey);

    const quickRecs = sanitizeAnalyticsPayload({
      event: 'programmes_recommended',
      assessmentType: 'quick',
      programmes: ['bba', 'bcom_hons'],
    });
    assert.equal(quickRecs.ok, true);
    if (quickRecs.ok) store.record(quickRecs.event, quickRecs.dimensions, dateKey);

    const detailedStartUpgrade = sanitizeAnalyticsPayload({
      event: 'assessment_started',
      assessmentType: 'detailed',
      level: 'UG',
      upgradedFromQuick: true,
    });
    assert.equal(detailedStartUpgrade.ok, true);
    if (detailedStartUpgrade.ok) {
      store.record(detailedStartUpgrade.event, detailedStartUpgrade.dimensions, dateKey);
    }

    const detailedAbandon = sanitizeAnalyticsPayload({
      event: 'assessment_abandoned',
      assessmentType: 'detailed',
      stage: 'aptitude',
    });
    assert.equal(detailedAbandon.ok, true);
    if (detailedAbandon.ok) {
      store.record(detailedAbandon.event, detailedAbandon.dimensions, dateKey);
    }

    const detailedStart2 = sanitizeAnalyticsPayload({
      event: 'assessment_started',
      assessmentType: 'detailed',
      level: 'PG',
    });
    if (detailedStart2.ok) store.record(detailedStart2.event, detailedStart2.dimensions, dateKey);

    const detailedComplete = sanitizeAnalyticsPayload({
      event: 'assessment_completed',
      assessmentType: 'detailed',
      level: 'PG',
      durationSeconds: 1320,
    });
    if (detailedComplete.ok) {
      store.record(detailedComplete.event, detailedComplete.dimensions, dateKey);
    }

    const detailedRecs = sanitizeAnalyticsPayload({
      event: 'programmes_recommended',
      assessmentType: 'detailed',
      programmes: ['mba', 'mca'],
    });
    if (detailedRecs.ok) store.record(detailedRecs.event, detailedRecs.dimensions, dateKey);

    const doc = store.getDate(dateKey);
    assert.equal(doc.totals.assessment_started, 3);
    assert.equal(doc.totals.assessment_completed, 2);
    assert.equal(doc.totals.assessment_abandoned, 1);
    assert.equal(doc.totals.assessment_upgraded_from_quick, 1);

    assert.equal(doc.byAssessmentTypeStarted.quick, 1);
    assert.equal(doc.byAssessmentTypeStarted.detailed, 2);
    assert.equal(doc.byAssessmentTypeCompleted.quick, 1);
    assert.equal(doc.byAssessmentTypeCompleted.detailed, 1);

    assert.equal(doc.byAssessmentDurationSecondsSum.quick, 295);
    assert.equal(doc.byAssessmentDurationCount.quick, 1);
    assert.equal(doc.byAssessmentDurationSecondsSum.detailed, 1320);
    assert.equal(doc.byAssessmentDurationCount.detailed, 1);

    assert.equal(doc.byAssessmentTypeAbandonedStage.detailed__aptitude, 1);
    assert.equal(doc.byRecommendedProgrammeByType.quick__bba, 1);
    assert.equal(doc.byRecommendedProgrammeByType.quick__bcom_hons, 1);
    assert.equal(doc.byRecommendedProgrammeByType.detailed__mba, 1);
    assert.equal(doc.byRecommendedProgrammeByType.detailed__mca, 1);
  } finally {
    cleanup();
  }
});

