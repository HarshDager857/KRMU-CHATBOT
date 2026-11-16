export type ClientDailyStatEventName =
  | 'chat_started'
  | 'message_sent'
  | 'mode_used'
  | 'language_used'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'answer_not_available'
  | 'escalation_created'
  | 'voice_callback_requested'
  | 'voice_callback_result'
  | 'eligibility_check_run'
  | 'matchmaker_completed'
  | 'resolver_situation_chosen'
  | 'resolver_resolved'
  | 'resolver_escalated'
  | 'document_check_started'
  | 'document_check_completed'
  | 'checklist_tracker_created'
  | 'assessment_started'
  | 'assessment_section_reached'
  | 'assessment_completed'
  | 'assessment_abandoned'
  | 'programmes_recommended'
  | 'report_downloaded'
  | 'report_shared'
  | 'student_login_attempt'
  | 'student_login_failure'
  | 'community_joined'
  | 'community_post_created'
  | 'community_report_submitted'
  | 'community_moderation_action'
  | 'delete_my_data_requested';

export interface ClientDailyStatDimensions {
  mode?: string;
  language?: string;
  topic?: string;
  category?: string;
  result?: string;
  programme?: string;
  programmes?: string[];
  outcome?: string;
  situation?: string;
  trackerType?: string;
  section?: string;
  stage?: string;
  level?: string;
  action?: string;
  postType?: string;
  reason?: string;
  scope?: string;
}

export function trackDailyStat(
  event: ClientDailyStatEventName,
  dimensions: ClientDailyStatDimensions = {},
  options: { beacon?: boolean } = {},
): void {
  if (typeof window === 'undefined') return;
  try {
    const body = JSON.stringify({ event, ...dimensions });
    if (options.beacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const queued = navigator.sendBeacon('/api/analytics/event', blob);
      if (queued) return;
    }

    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // Never block UI or surface telemetry errors
    });
  } catch {
    // Ignore client telemetry failure
  }
}
