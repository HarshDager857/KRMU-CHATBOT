export type ResolverSituationId =
  | 'no_update'
  | 'unclear_documents'
  | 'payment_pending'
  | 'programme_confusion'
  | 'offer_letter'
  | 'refunds'
  | 'something_else';

export interface ResolverFollowUpChoice {
  id: string;
  label: string;
  /** Structured detail appended to the situation string for escalation logging */
  detailLabel: string;
}

export interface DocumentChecklistItem {
  id: string;
  label: string;
  note?: string;
  applicableTo: 'all' | 'ug' | 'pg' | 'conditional';
}

export interface ResolverFlowConfig {
  id: ResolverSituationId;
  /** Exact user-facing chip / situation label */
  label: string;
  shortTag: string;
  /** Question 2 prompt (asked one question at a time after Question 1) */
  clarifyingQuestion: string;
  clarifyingChoices: ResolverFollowUpChoice[];
  /** Clear boundary / safety notice displayed above the steps */
  noticeBanner?: string;
  noticeTone?: 'amber' | 'rose' | 'blue';
  /** Numbered, actionable steps built strictly from verified facts */
  steps: string[];
  /** Typical document list shown inside the Unclear documents flow */
  typicalDocuments?: string[];
  confirmWithAdmissionsNote?: string;
  /** Interactive tool helpers inside resolution */
  offerDocumentChecklist?: boolean;
  offerCompareAndMatchmaker?: boolean;
  /** Official source label + URL + last verified date */
  sourceLabel?: string;
  sourceUrl?: string;
  lastVerified?: string;
  /** Escalation defaults when the user clicks "No" on "Did this help?" or chooses escalation */
  escalationCategory: string;
  escalationButtonLabel: string;
  escalationQueryTemplate: string;
}

export const RESOLVER_VERIFIED_DATE = '2026-11-15';

export const DOCUMENT_CHECKLIST_ITEMS: DocumentChecklistItem[] = [
  {
    id: 'class-10-marksheet',
    label: 'Class 10 marksheet and passing certificate',
    applicableTo: 'all',
  },
  {
    id: 'class-12-marksheet',
    label: 'Class 12 marksheet and passing certificate',
    note: 'If appearing, check provisional submission rules with admissions.',
    applicableTo: 'all',
  },
  {
    id: 'graduation-marksheets',
    label: 'Graduation marksheets and degree / provisional certificate',
    note: 'Required for PG programmes (MBA, MCA, M.Tech, M.Sc, MA, LLM, M.Pharm, etc.).',
    applicableTo: 'pg',
  },
  {
    id: 'entrance-scorecard',
    label: 'Accepted entrance exam scorecard (if applicable)',
    note: 'Such as CUET UG/PG, JEE Main, CLAT, NATA, CAT, MAT, XAT, CMAT, NMAT, GATE, or KREE details.',
    applicableTo: 'conditional',
  },
  {
    id: 'photo-id',
    label: 'Valid government photo ID (e.g., Aadhaar Card / Passport)',
    applicableTo: 'all',
  },
  {
    id: 'photographs',
    label: 'Recent passport-size photographs',
    applicableTo: 'all',
  },
  {
    id: 'tc-migration',
    label: 'Transfer Certificate (TC) or Migration Certificate',
    applicableTo: 'all',
  },
  {
    id: 'category-certificate',
    label: 'Category / reservation certificate (if applicable)',
    applicableTo: 'conditional',
  },
];

export const RESOLVER_FLOWS: ResolverFlowConfig[] = [
  {
    id: 'no_update',
    label: 'Application submitted but no update',
    shortTag: 'Application Status',
    clarifyingQuestion: 'What stage have you completed on admissions.krmangalam.edu.in?',
    clarifyingChoices: [
      {
        id: 'completed_all',
        label: 'Paid ₹1,000 fee & uploaded documents',
        detailLabel: 'Paid ₹1,000 fee and uploaded documents',
      },
      {
        id: 'unsure_complete',
        label: 'Not sure if fee or documents are complete',
        detailLabel: 'Unsure if application fee or documents are complete',
      },
      {
        id: 'after_interaction',
        label: 'Waiting after KREE / faculty interaction',
        detailLabel: 'Waiting for update after KREE or faculty interaction',
      },
    ],
    noticeBanner:
      'I cannot see your application status or access individual student records.',
    noticeTone: 'amber',
    steps: [
      'Log in to the official KRMU application portal (admissions.krmangalam.edu.in) to check your current dashboard status.',
      'Verify that all required documents are uploaded and the ₹1,000 (non-refundable) application fee is marked complete.',
      'If your application is complete and you still have no update, keep your application number ready and call the admissions helpline at 011 4888 4888 or request a callback below.',
    ],
    sourceLabel: 'Official KRMU admissions portal',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Application Status',
    escalationButtonLabel: 'Request an application status callback',
    escalationQueryTemplate:
      'Application submitted on admissions.krmangalam.edu.in with no update yet. Need assistance checking status.',
  },
  {
    id: 'unclear_documents',
    label: 'Unclear document requirements',
    shortTag: 'Documents',
    clarifyingQuestion: 'Which level are you applying for at KRMU?',
    clarifyingChoices: [
      {
        id: 'ug',
        label: 'Undergraduate (after Class 12)',
        detailLabel: 'Undergraduate admission (after Class 12)',
      },
      {
        id: 'pg',
        label: 'Postgraduate (after Graduation)',
        detailLabel: 'Postgraduate admission (after Graduation)',
      },
      {
        id: 'other_level',
        label: 'Diploma / Lateral Entry / PhD / Not sure',
        detailLabel: 'Diploma, Lateral Entry, PhD, or unsure',
      },
    ],
    noticeBanner:
      'Document requirements can vary by programme or admission category. Please confirm the final list with admissions.',
    noticeTone: 'blue',
    typicalDocuments: [
      'Class 10 and Class 12 marksheets',
      'Graduation marksheets (for PG programmes)',
      'Entrance scorecard (if applicable)',
      'Valid photo ID',
      'Recent passport-size photographs',
      'Transfer or Migration Certificate',
      'Category certificate (if applicable)',
    ],
    confirmWithAdmissionsNote: 'Please confirm the final list with admissions.',
    steps: [
      'Review the typical KRMU admission document list below and note which items apply to your level (UG or PG).',
      'Keep clear scans ready for online upload on admissions.krmangalam.edu.in and originals ready for university verification.',
      'Use the interactive Document Checklist below to track what you have, and confirm the final list with admissions (011 4888 4888).',
    ],
    offerDocumentChecklist: true,
    sourceLabel: 'Official KRMU admissions portal',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Documents',
    escalationButtonLabel: 'Ask admissions about documents',
    escalationQueryTemplate:
      'Need confirmation on the final required documents list for my KRMU admission.',
  },
  {
    id: 'payment_pending',
    label: 'Payment made but no confirmation',
    shortTag: 'Payment',
    clarifyingQuestion: 'Which payment did not show a confirmation?',
    clarifyingChoices: [
      {
        id: 'app_fee',
        label: '₹1,000 application fee',
        detailLabel: '₹1,000 application fee payment',
      },
      {
        id: 'seat_tuition_fee',
        label: 'Seat confirmation or tuition fee',
        detailLabel: 'Seat confirmation or tuition fee payment',
      },
      {
        id: 'other_payment',
        label: 'Other / not sure',
        detailLabel: 'Other fee payment',
      },
    ],
    noticeBanner:
      'Do not pay twice. Never share card details, CVV, UPI PIN, OTP, or passwords in chat.',
    noticeTone: 'rose',
    steps: [
      'Save your bank/UPI receipt, payment date, and transaction ID safely.',
      'Log in to the official portal (admissions.krmangalam.edu.in) and check whether the payment status updates.',
      'Do not pay twice while the first transaction is unconfirmed.',
      'Never share card details, CVV, OTP, or portal passwords in chat.',
      'Contact the KRMU admissions team at 011 4888 4888 or submit the escalation form below (category: Payment) with only your contact details and general issue.',
    ],
    sourceLabel: 'Official KRMU admissions portal',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Payment',
    escalationButtonLabel: 'Open Payment escalation form',
    escalationQueryTemplate:
      'Payment made for KRMU admission but confirmation is not showing on the portal (no card/OTP details shared here).',
  },
  {
    id: 'programme_confusion',
    label: 'Confusion between programmes',
    shortTag: 'Programme Choice',
    clarifyingQuestion: 'How would you like to narrow down your programme options?',
    clarifyingChoices: [
      {
        id: 'compare_courses',
        label: 'Compare courses, eligibility & fees side by side',
        detailLabel: 'Comparing specific programmes, eligibility, and fees',
      },
      {
        id: 'match_interests',
        label: 'Match courses to my subjects & career interests',
        detailLabel: 'Finding programmes matching subjects and career interests',
      },
      {
        id: 'both_tools',
        label: 'I need help with both',
        detailLabel: 'Need both Matchmaker and side-by-side comparison',
      },
    ],
    noticeBanner:
      'Kavya can help you discover fitting courses and compare published eligibility and 2026-27 fees side by side.',
    noticeTone: 'blue',
    steps: [
      'Open the Course & Career Matchmaker to get your top 3 suggested KRMU programmes based on your stream, favourite subjects, strengths, and career goals.',
      'Open the Compare view in the Smart Eligibility Checker to inspect eligibility rules, accepted entrance exams, durations, and 2026-27 fees side by side.',
      'If you still want advice on choosing between two programmes, request a callback with an admissions counsellor below.',
    ],
    offerCompareAndMatchmaker: true,
    sourceLabel: 'Official KRMU admissions & fee structure',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Programme Selection',
    escalationButtonLabel: 'Speak with an admissions counsellor',
    escalationQueryTemplate:
      'Confused between KRMU programmes and would like guidance on choosing the right course.',
  },
  {
    id: 'offer_letter',
    label: 'Unsure about my offer letter',
    shortTag: 'Offer Letter',
    clarifyingQuestion: 'What question do you have about your offer letter?',
    clarifyingChoices: [
      {
        id: 'not_received',
        label: 'Waiting to receive my offer letter',
        detailLabel: 'Waiting to receive offer letter',
      },
      {
        id: 'next_steps',
        label: 'Received offer — unsure about next steps',
        detailLabel: 'Received offer letter and unsure about seat confirmation steps',
      },
      {
        id: 'verify_deadline',
        label: 'Need to check offer validity or deadlines',
        detailLabel: 'Checking offer letter details, validity, or deadlines',
      },
    ],
    noticeBanner:
      'I cannot verify an offer letter, check your offer status, or confirm seat availability.',
    noticeTone: 'amber',
    steps: [
      'Understand the usual KRMU admission stages: after applying, submitting an entrance score or KREE, and completing the faculty interaction, selected applicants receive an offer letter.',
      'Seat confirmation comes next by paying the required fee within the timeline mentioned on the offer.',
      'Final enrolment is completed after document verification by the university.',
      'Because I cannot verify an offer letter, please contact KRMU admissions at 011 4888 4888 or request a callback below.',
    ],
    sourceLabel: 'Official KRMU admissions portal',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Offer Letter',
    escalationButtonLabel: 'Contact admissions about offer letter',
    escalationQueryTemplate:
      'Need help verifying or understanding next steps for my KRMU offer letter.',
  },
  {
    id: 'refunds',
    label: 'Refund questions',
    shortTag: 'Refunds',
    clarifyingQuestion: 'What is your refund question about?',
    clarifyingChoices: [
      {
        id: 'withdrawal_tuition',
        label: 'Withdrawal / tuition fee refund rules',
        detailLabel: 'Withdrawal or tuition fee refund policy',
      },
      {
        id: 'app_fee_refund',
        label: 'Application fee (₹1,000)',
        detailLabel: 'Application fee refund question (Note: listed as non-refundable)',
      },
      {
        id: 'hostel_security',
        label: 'Hostel or security deposit refund',
        detailLabel: 'Hostel or security deposit refund question',
      },
    ],
    noticeBanner:
      'I do not have confirmed refund rules. Withdrawal and refund policies are handled directly by the KRMU admissions office.',
    noticeTone: 'rose',
    steps: [
      'Note that the ₹1,000 application fee is listed as non-refundable; all other withdrawal and refund rules are governed directly by official university policy.',
      'Keep your fee payment receipt and application number handy.',
      'Please escalate below or call the admissions helpline (011 4888 4888) so the admissions team can share the applicable refund policy for your case.',
    ],
    sourceLabel: 'Official KRMU admissions portal',
    sourceUrl: 'https://admissions.krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'Refunds',
    escalationButtonLabel: 'Escalate refund query to admissions',
    escalationQueryTemplate:
      'Refund / withdrawal policy enquiry — requesting confirmed details from KRMU admissions.',
  },
  {
    id: 'something_else',
    label: 'Something else',
    shortTag: 'General Help',
    clarifyingQuestion: 'Which area is closest to what you need help with?',
    clarifyingChoices: [
      {
        id: 'deadlines_seats',
        label: 'Exact deadlines or seat availability',
        detailLabel: 'Exact deadlines or seat availability',
      },
      {
        id: 'kree_interview',
        label: 'KREE entrance test or faculty interaction',
        detailLabel: 'KREE entrance test or faculty interaction',
      },
      {
        id: 'other_issue',
        label: 'Another personal admission question',
        detailLabel: 'Other personal admission issue',
      },
    ],
    noticeBanner:
      'Exact deadlines, remaining seat counts, and personal student records cannot be confirmed by the assistant.',
    noticeTone: 'amber',
    steps: [
      'Check the official portal (admissions.krmangalam.edu.in) if your question relates to your submitted form.',
      'Call the KRMU admissions helpline at 011 4888 4888 or request a callback below so an admissions counsellor can assist you directly.',
    ],
    sourceLabel: 'Official KRMU website',
    sourceUrl: 'https://krmangalam.edu.in',
    lastVerified: RESOLVER_VERIFIED_DATE,
    escalationCategory: 'General',
    escalationButtonLabel: 'Connect with admissions team',
    escalationQueryTemplate:
      'Need personal assistance with my KRMU admission query.',
  },
];

export function getResolverFlowById(
  id: ResolverSituationId,
): ResolverFlowConfig | undefined {
  return RESOLVER_FLOWS.find((flow) => flow.id === id);
}

export function formatStructuredSituation(
  flow: ResolverFlowConfig,
  choice?: ResolverFollowUpChoice | null,
): string {
  if (choice) {
    return `${flow.label} — ${choice.detailLabel}`;
  }
  return flow.label;
}
