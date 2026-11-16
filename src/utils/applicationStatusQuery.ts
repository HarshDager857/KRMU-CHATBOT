/**
 * Deterministic detector and response builder for personal application-status queries.
 * Ensures the assistant never invents or simulates an application status and always
 * offers the official portal link and the escalation form.
 */

const APPLICATION_STATUS_PATTERNS: RegExp[] = [
  /\bwhat\s+(?:is|'s)\s+(?:my|the)\s+(?:application|admission)\s+status\b/i,
  /\b(?:check|track|know|tell|see|show)\s+(?:me\s+)?(?:my\s+)?(?:application|admission)\s+status\b/i,
  /\bstatus\s+of\s+my\s+(?:application|admission)\b/i,
  /\bwhere\s+is\s+my\s+application\b/i,
  /\bmy\s+(?:application|admission)\s+(?:status|update)\b/i,
  /\b(?:mera|mere)\s+(?:application|admission)\s+(?:ka\s+)?status\b/i,
  /मेरा\s*(?:आवेदन|एप्लीकेशन|प्रवेश)\s*(?:का\s*)?(?:स्टेटस|स्थिति)/,
];

export function isApplicationStatusQuery(input: string): boolean {
  const trimmed = input.trim();
  if (!trimmed) return false;
  return APPLICATION_STATUS_PATTERNS.some((pattern) => pattern.test(trimmed));
}

export function buildApplicationStatusReply(userQuery: string): string {
  const isHindi = /[\u0900-\u097F]/.test(userQuery);
  if (isHindi) {
    return [
      'मैं आपका व्यक्तिगत आवेदन स्टेटस नहीं देख सकती और न ही छात्र रिकॉर्ड तक मेरी पहुँच है।',
      '',
      '- **आधिकारिक पोर्टल पर जांचें:** [admissions.krmangalam.edu.in](https://admissions.krmangalam.edu.in) पर लॉग इन करके अपना लाइव आवेदन स्टेटस देखें।',
      '- **सहायता टीम से जुड़ें:** यदि आपने आवेदन कर दिया है और सहायता चाहिए, तो कृपया नीचे दिया गया **एस्केलेशन फॉर्म** भरें या प्रवेश हेल्पलाइन पर संपर्क करें।',
      '[[ESCALATE]]',
      '[[SOURCE: admissions]]',
      '[[FOLLOWUPS: Admission process | Required documents | Contact helpline]]',
      '[[JOURNEY: admission]]',
    ].join('\n');
  }

  return [
    'I cannot see your application status or access individual student records.',
    '',
    '- **Check the official portal:** Log in to [admissions.krmangalam.edu.in](https://admissions.krmangalam.edu.in) to view your official application status.',
    '- **Get help from admissions:** If you have already applied and need assistance, please submit the **escalation form** below so our admissions team can check and get back to you.',
    '[[ESCALATE]]',
    '[[SOURCE: admissions]]',
    '[[FOLLOWUPS: Admission process | Required documents | Contact helpline]]',
    '[[JOURNEY: admission]]',
  ].join('\n');
}
