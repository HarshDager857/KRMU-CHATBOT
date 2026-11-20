import {
  ELIGIBILITY_LAST_VERIFIED,
  ELIGIBILITY_RULES,
  type Class12Stream,
  type EligibilitySubject,
} from '../data/eligibilityRules';
import type { CounsellorStepKey, StudentProfile, VoiceLang } from '../types/chat';
export type { CounsellorStepKey } from '../types/chat';
import {
  ADVISORY_ELIGIBILITY_DISCLAIMER,
  evaluateMultipleProgrammes,
  profileToEligibilityInput,
  type ProgrammeEligibilityResult,
} from './eligibilityEngine';
import {
  PROGRAMME_CATALOG,
  type BudgetTier,
  type InterestArea,
  type StreamOption,
} from './programmeCatalog';

export const COUNSELLOR_STEPS: CounsellorStepKey[] = [
  'class12Percent',
  'stream',
  'subjects',
  'interests',
  'preferredCourse',
  'budget',
  'hostelNeeded',
];

export interface CounsellorQuestionPayload {
  step: CounsellorStepKey;
  stepNumber: number;
  totalSteps: number;
  text: string;
  chips: string[];
  counsellorStep: CounsellorStepKey;
}

const SUBJECT_PRESET_MAP: Array<{ match: RegExp; subjects: EligibilitySubject[] }> = [
  {
    match: /physics.*chemistry.*math|\bpcm\b/i,
    subjects: ['physics', 'chemistry', 'mathematics'],
  },
  {
    match: /physics.*chemistry.*bio|\bpcb\b/i,
    subjects: ['physics', 'chemistry', 'biology'],
  },
  {
    match: /commerce\s*\+\s*math|commerce\s+with\s+math/i,
    subjects: ['commerce', 'mathematics'],
  },
  {
    match: /commerce\s*\(?\s*without\s+math/i,
    subjects: ['commerce'],
  },
  {
    match: /arts|humanities/i,
    subjects: ['other'],
  },
];

const PREFERRED_COURSE_CHIPS: Record<string, string[]> = {
  tech: ['B.Tech', 'BCA', 'B.Sc (Hons) Computer Science', 'MCA', 'Not sure yet'],
  business: ['BBA', 'B.Com (Hons)', 'MBA', 'Not sure yet'],
  law: ['BA LLB and BBA LLB', 'LL.B (3-Year Law)', 'Not sure yet'],
  design: ['B.Arch', 'B.Des', 'BA Journalism & Mass Communication', 'Not sure yet'],
  health: ['BPT', 'B.Pharm', 'D.Pharm', 'Not sure yet'],
  education: ['BA (Hons)', 'B.Ed / B.El.Ed', 'PhD', 'Not sure yet'],
};

export function getCounsellorPromptForStep(
  step: CounsellorStepKey,
  profile: StudentProfile,
  lang: VoiceLang = 'en-IN',
): CounsellorQuestionPayload {
  const isHi = lang === 'hi-IN';
  const stepNumber = COUNSELLOR_STEPS.indexOf(step) + 1;
  const totalSteps = COUNSELLOR_STEPS.length;

  switch (step) {
    case 'class12Percent':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**प्रवेश सलाहकार (चरण ${stepNumber}/${totalSteps}):** आइए सही कोर्स खोजें! आपका **कक्षा 12 का प्रतिशत (Class 12 percentage)** कितना है? आप नीचे से चुन सकते हैं या सटीक प्रतिशत टाइप कर सकते हैं।`
          : `**Admission Counsellor (Step ${stepNumber}/${totalSteps}):** Let's find your best KRMU fit! What is your **Class 12 percentage**? Choose an option below or type your exact percentage.`,
        chips: isHi
          ? ['90% या अधिक', '75% – 89%', '60% – 74%', '50% – 59%', '50% से कम', 'अभी परीक्षा दे रहे हैं (Appearing)']
          : ['90% or above', '75% – 89%', '60% – 74%', '50% – 59%', 'Below 50%', 'Still appearing'],
      };

    case 'stream':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** आपकी **कक्षा 12 की स्ट्रीम (Stream)** क्या है?`
          : `**Step ${stepNumber}/${totalSteps}:** What is your **Class 12 stream**?`,
        chips: ['Science (PCM)', 'Science (PCB)', 'Commerce', 'Arts / Humanities', 'Other'],
      };

    case 'subjects':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: 'subjects',
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** आपने कक्षा 12 में कौन-कौन से **मुख्य विषय (Subjects)** पढ़े हैं? नीचे विषय चुनकर **Confirm subjects** दबाएं या त्वरित विकल्प चुनें।`
          : `**Step ${stepNumber}/${totalSteps}:** Which **Class 12 subjects** did you take? Select your subjects below and tap **Confirm subjects**, or pick a preset.`,
        chips: [
          'Physics, Chemistry, Mathematics',
          'Physics, Chemistry, Biology',
          'Commerce + Mathematics',
          'Commerce (without Mathematics)',
          'Arts / Humanities Subjects',
        ],
      };

    case 'interests':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** आपकी मुख्य **रुचि किस क्षेत्र (Interest area)** में है?`
          : `**Step ${stepNumber}/${totalSteps}:** Which **area of interest** excites you most?`,
        chips: [
          'Tech & Computing',
          'Business & Management',
          'Law',
          'Design & Architecture',
          'Pharmacy & Health',
          'Arts, Science & Education',
        ],
      };

    case 'preferredCourse': {
      const interestKey = profile.interests || 'tech';
      const chips = PREFERRED_COURSE_CHIPS[interestKey] ?? [
        'B.Tech',
        'BBA',
        'BCA',
        'BA LLB and BBA LLB',
        'B.Arch',
        'BPT',
        'B.Des',
        'Not sure yet',
      ];
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** क्या आपके मन में कोई **पसंदीदा कोर्स (Preferred course)** है?`
          : `**Step ${stepNumber}/${totalSteps}:** Do you have a **preferred course** in mind?`,
        chips,
      };
    }

    case 'budget':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** आपका वार्षिक ट्यूशन फीस **बजट (Budget range)** कितना है?`
          : `**Step ${stepNumber}/${totalSteps}:** What is your preferred annual tuition **budget range**?`,
        chips: [
          'Up to ₹1.50 lakh / year',
          '₹1.50 – ₹2.20 lakh / year',
          '₹2.20 – ₹3.00 lakh / year',
          'Above ₹3.00 lakh / year / Flexible',
        ],
      };

    case 'hostelNeeded':
      return {
        step,
        stepNumber,
        totalSteps,
        counsellorStep: step,
        text: isHi
          ? `**चरण ${stepNumber}/${totalSteps}:** क्या आपको कैंपस में **हॉस्टल (Hostel)** की आवश्यकता होगी?`
          : `**Step ${stepNumber}/${totalSteps}:** Will you need **on-campus hostel accommodation**?`,
        chips: isHi
          ? ['हाँ, हॉस्टल चाहिए', 'नहीं, डे स्कॉलर / ट्रांसपोर्ट', 'अभी तय नहीं है']
          : ['Yes, hostel needed', 'No, day scholar / transport', 'Not sure yet'],
      };
  }
}

export function applyCounsellorAnswer(
  step: CounsellorStepKey,
  rawAnswer: string,
  currentProfile: StudentProfile,
): StudentProfile {
  const answer = rawAnswer.trim();
  const lower = answer.toLowerCase();
  const next: StudentProfile = { ...currentProfile };

  switch (step) {
    case 'class12Percent': {
      if (/\b(appearing|awaited|अभी परीक्षा)\b/i.test(lower)) {
        next.class12Status = 'appearing';
        const num = /(\d{1,3}(?:\.\d+)?)/.exec(lower);
        next.class12Percent = num ? Number.parseFloat(num[1]) : null;
      } else {
        next.class12Status = 'appeared';
        if (/90%|90\s*या/i.test(lower)) {
          next.class12Percent = 90;
        } else if (/75%\s*[–-]\s*89%/i.test(lower)) {
          next.class12Percent = 82;
        } else if (/60%\s*[–-]\s*74%/i.test(lower)) {
          next.class12Percent = 67;
        } else if (/50%\s*[–-]\s*59%/i.test(lower)) {
          next.class12Percent = 55;
        } else if (/below\s*50%|50%\s*से\s*कम/i.test(lower)) {
          next.class12Percent = 45;
        } else {
          const num = /(\d{1,3}(?:\.\d+)?)/.exec(lower);
          if (num) {
            const parsed = Number.parseFloat(num[1]);
            if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100) {
              next.class12Percent = parsed;
            }
          }
        }
      }
      break;
    }

    case 'stream': {
      let stream: Class12Stream = 'other';
      if (/\bpcm\b/i.test(lower)) stream = 'pcm';
      else if (/\bpcb\b/i.test(lower)) stream = 'pcb';
      else if (/\bcommerce\b/i.test(lower)) stream = 'commerce';
      else if (/\b(arts|humanities)\b/i.test(lower)) stream = 'arts';
      next.class12Stream = stream;
      break;
    }

    case 'subjects': {
      let matchedPreset = false;
      for (const preset of SUBJECT_PRESET_MAP) {
        if (preset.match.test(lower)) {
          next.subjects = [...preset.subjects];
          matchedPreset = true;
          break;
        }
      }
      if (!matchedPreset) {
        const picked = new Set<EligibilitySubject>();
        if (/\bphysics\b/i.test(lower)) picked.add('physics');
        if (/\bchemistry\b/i.test(lower)) picked.add('chemistry');
        if (/\b(math|maths|mathematics)\b/i.test(lower) && !/without\s+math/i.test(lower)) {
          picked.add('mathematics');
        }
        if (/\bbiology\b/i.test(lower)) picked.add('biology');
        if (/\bcommerce\b/i.test(lower)) picked.add('commerce');
        if (/\bother\b/i.test(lower) || picked.size === 0) picked.add('other');
        next.subjects = Array.from(picked);
      }
      break;
    }

    case 'interests': {
      let interest: InterestArea = 'tech';
      if (/\b(business|management|commerce|finance|mba|bba)\b/i.test(lower)) interest = 'business';
      else if (/\b(law|legal|llb)\b/i.test(lower)) interest = 'law';
      else if (/\b(design|architecture|media|b\.?des|b\.?arch)\b/i.test(lower)) interest = 'design';
      else if (/\b(health|pharmacy|physio|medical|bpt)\b/i.test(lower)) interest = 'health';
      else if (/\b(arts|science|education|humanities)\b/i.test(lower)) interest = 'education';
      next.interests = interest;
      break;
    }

    case 'preferredCourse': {
      if (/not\s*sure|decide|अभी तय/i.test(lower)) {
        next.preferredCourse = 'Not sure yet';
      } else {
        next.preferredCourse = answer;
      }
      break;
    }

    case 'budget': {
      let budget: BudgetTier = '150_to_220';
      if (/up\s*to\s*₹?1\.50|under/i.test(lower)) budget = 'under_150';
      else if (/1\.50\s*[–-]\s*₹?2\.20/i.test(lower)) budget = '150_to_220';
      else if (/2\.20\s*[–-]\s*₹?3\.00/i.test(lower)) budget = '220_to_300';
      else if (/above|flexible/i.test(lower)) budget = 'above_300';
      next.budget = budget;
      break;
    }

    case 'hostelNeeded': {
      if (/\b(yes|हाँ|hostel needed)\b/i.test(lower) && !/\bno\b/i.test(lower)) {
        next.hostelNeeded = 'yes';
      } else if (/\b(no|नहीं|day scholar|transport)\b/i.test(lower)) {
        next.hostelNeeded = 'no';
      } else {
        next.hostelNeeded = 'unsure';
      }
      break;
    }
  }

  next.updatedAt = new Date().toISOString();
  return next;
}

function mapPreferredCourseToRuleId(preferredCourse: string | undefined): string | null {
  if (!preferredCourse || /not sure/i.test(preferredCourse)) return null;
  const lower = preferredCourse.toLowerCase();
  for (const rule of ELIGIBILITY_RULES) {
    if (
      rule.programmeName.toLowerCase() === lower ||
      rule.aliases.some((a) => lower.includes(a.toLowerCase()))
    ) {
      return rule.id;
    }
  }
  if (lower.includes('b.com')) return 'bcom-hons';
  if (lower.includes('b.sc')) return 'bsc-cs';
  if (lower.includes('b.pharm')) return 'bpharm';
  if (lower.includes('d.pharm')) return 'dpharm';
  if (lower.includes('ll.b') || lower.includes('3-year')) return 'llb-3yr';
  if (lower.includes('journalism')) return 'bajmc';
  if (lower.includes('b.ed')) return 'bed';
  if (lower.includes('ba ')) return 'ba-hons';
  return null;
}

function matchesBudget(fee: number | null, budget?: BudgetTier): boolean {
  if (!budget || fee === null) return true;
  switch (budget) {
    case 'under_150':
      return fee <= 165000;
    case '150_to_220':
      return fee <= 230000;
    case '220_to_300':
      return fee <= 310000;
    case 'above_300':
      return true;
  }
}

export function buildCounsellorSummaryMessage(
  profile: StudentProfile,
  lang: VoiceLang = 'en-IN',
): {
  text: string;
  preselectIds: string[];
  escalationSeed: string;
} {
  const input = profileToEligibilityInput(profile);
  const ugRuleIds = ELIGIBILITY_RULES.filter((r) => r.qualificationLevel === 'class12').map(
    (r) => r.id,
  );
  const preferredId = mapPreferredCourseToRuleId(profile.preferredCourse);
  const targetIds = Array.from(
    new Set([...(preferredId ? [preferredId] : []), ...ugRuleIds]),
  );

  const evaluations = evaluateMultipleProgrammes(targetIds, input);
  const evalById = new Map<string, ProgrammeEligibilityResult>(
    evaluations.map((e) => [e.programmeId, e]),
  );

  // Rank fee catalog programmes based on stream, interest, budget, and deterministic eligibility
  const streamForCatalog: StreamOption =
    profile.class12Stream === 'pcm' ||
    profile.class12Stream === 'pcb' ||
    profile.class12Stream === 'commerce' ||
    profile.class12Stream === 'arts'
      ? profile.class12Stream
      : 'commerce';

  const rankedCatalog = PROGRAMME_CATALOG.filter((item) => item.degreeLevel !== 'PG')
    .map((item) => {
      let score = 0;
      const matchingRule = ELIGIBILITY_RULES.find((r) => r.catalogIds.includes(item.id));
      const evalRes = matchingRule ? evalById.get(matchingRule.id) : undefined;

      if (evalRes?.outcome === 'Not eligible under the published criteria') {
        score -= 50;
      } else if (evalRes?.outcome === 'Eligible') {
        score += 15;
      } else if (
        evalRes?.outcome === 'Potentially eligible, additional verification required'
      ) {
        score += 10;
      }

      if (profile.interests && item.interest === profile.interests) score += 12;
      if (item.streams.includes(streamForCatalog)) score += 6;
      if (matchesBudget(item.feePerYear, profile.budget)) score += 5;
      if (
        preferredId &&
        matchingRule &&
        matchingRule.id === preferredId
      ) {
        score += 10;
      }

      return { item, matchingRule, evalRes, score };
    })
    .sort((a, b) => b.score - a.score);

  const topRecommendations = rankedCatalog.slice(0, 3);
  const preselectIds = Array.from(
    new Set(
      [
        ...(preferredId ? [preferredId] : []),
        ...topRecommendations.map((r) => r.matchingRule?.id).filter((x): x is string => Boolean(x)),
        ...evaluations
          .filter(
            (e) =>
              e.outcome === 'Eligible' ||
              e.outcome === 'Potentially eligible, additional verification required',
          )
          .map((e) => e.programmeId),
      ].slice(0, 5),
    ),
  );

  const lines: string[] = [];
  const isHi = lang === 'hi-IN';

  lines.push(
    isHi
      ? '### आपके प्रोफ़ाइल के आधार पर व्यक्तिगत प्रवेश सलाह'
      : '### Your Personalized KRMU Admission Guidance',
  );
  lines.push('');

  // 1. Recommended Programmes (Eligibility + Fee Catalog)
  lines.push(isHi ? '**1. सुझाए गए कोर्स (Recommended Programmes — 2026-27)**' : '**1. Recommended Programmes (2026-27 Fee Catalog)**');
  for (const rec of topRecommendations) {
    const statusLabel = rec.evalRes
      ? rec.evalRes.outcome
      : 'More information required (no published eligibility rule — confirm with admissions)';
    lines.push(
      `- **${rec.item.name} (${rec.item.degreeLevel}):** **${rec.item.feePerYearDisplay}** | Duration: ${rec.item.duration} | Eligibility status: **${statusLabel}**`,
    );
  }
  lines.push(
    '- *Programme fees are for **2026-27** and are subject to revision.*' +
      (profile.hostelNeeded === 'yes'
        ? ' *Reported hostel fee is roughly **₹1.5 to ₹1.9 lakh per year** (confirm availability and charges with admissions).*'
        : ''),
  );
  lines.push('');

  // 2. Deterministic Eligibility Summary
  lines.push(isHi ? '**2. पात्रता परिणाम (Eligibility)**' : '**2. Eligibility Check**');
  const displayEvals: ProgrammeEligibilityResult[] = [];
  if (preferredId && evalById.has(preferredId)) {
    displayEvals.push(evalById.get(preferredId)!);
  }
  for (const ev of evaluations) {
    if (displayEvals.length >= 3) break;
    if (!displayEvals.some((d) => d.programmeId === ev.programmeId)) {
      displayEvals.push(ev);
    }
  }
  for (const ev of displayEvals) {
    lines.push(`- **${ev.programmeName}:** **${ev.outcome}** — ${ev.reasons[0] ?? ev.keyRequirement}`);
    if (ev.reasons[1]) {
      lines.push(`  - ${ev.reasons[1]}`);
    }
  }
  lines.push(`- *${ADVISORY_ELIGIBILITY_DISCLAIMER}*`);
  lines.push('');

  // 3. Admission Steps (from knowledge.js)
  lines.push(isHi ? '**3. प्रवेश चरण (Admission Steps)**' : '**3. Admission Steps**');
  lines.push('- Register and apply online on the **official admissions portal** (application fee: **₹1,000**, non-refundable).');
  lines.push('- Submit an accepted national entrance score (JEE Main, CUET UG, CLAT, NATA, UCEED, etc.) or appear for **KREE**.');
  lines.push('- Attend the **faculty interaction / personal interview**, receive your offer letter, and confirm your seat by paying the fee and verifying documents.');
  lines.push('');

  // 4. Required Documents (from knowledge.js)
  lines.push(isHi ? '**4. आवश्यक दस्तावेज़ (Required Documents)**' : '**4. Required Documents**');
  lines.push('- Class 10 and Class 12 marksheets (and graduation marksheets for PG), entrance scorecard, photo ID, passport-size photographs, transfer/migration certificate, and category certificate if applicable *(confirm the final list with admissions)*.');
  lines.push('');
  lines.push(
    `*Source: Official Admissions Portal & Official Fee Page (Last verified: **${ELIGIBILITY_LAST_VERIFIED}**)*`,
  );

  const summarySeed = [
    profile.preferredCourse ? `Preferred: ${profile.preferredCourse}` : '',
    typeof profile.class12Percent === 'number' ? `Class 12: ${profile.class12Percent}%` : '',
    profile.class12Stream ? `Stream: ${profile.class12Stream}` : '',
    profile.hostelNeeded ? `Hostel: ${profile.hostelNeeded}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return {
    text: lines.join('\n'),
    preselectIds: preselectIds.length > 0 ? preselectIds : ['btech', 'bba', 'bca'],
    escalationSeed: summarySeed || 'Admission counsellor callback request',
  };
}

export function formatStudentProfileForSystemPrompt(
  profile: StudentProfile | null | undefined,
): string {
  if (!profile) return '';
  const parts: string[] = [];
  if (typeof profile.class12Percent === 'number') {
    parts.push(`Class 12 percentage: ${profile.class12Percent}%`);
  }
  if (profile.class12Status) {
    parts.push(`Class 12 status: ${profile.class12Status}`);
  }
  if (profile.class12Stream) {
    parts.push(`Class 12 stream: ${profile.class12Stream}`);
  }
  if (Array.isArray(profile.subjects) && profile.subjects.length > 0) {
    parts.push(`Class 12 subjects: ${profile.subjects.join(', ')}`);
  }
  if (typeof profile.graduationPercent === 'number') {
    parts.push(`Graduation percentage: ${profile.graduationPercent}%`);
  }
  if (profile.graduationQualification && profile.graduationQualification !== 'none') {
    parts.push(`Qualification: ${profile.graduationQualification}`);
  }
  if (profile.interests) {
    parts.push(`Interest area: ${profile.interests}`);
  }
  if (profile.preferredCourse) {
    parts.push(`Preferred course: ${profile.preferredCourse}`);
  }
  if (profile.budget) {
    parts.push(`Annual tuition budget tier: ${profile.budget}`);
  }
  if (profile.hostelNeeded) {
    parts.push(`Hostel need: ${profile.hostelNeeded}`);
  }
  if (typeof profile.class10Percent === 'number' || profile.class10Board) {
    parts.push(
      `Class 10 (reference only — NOT used in eligibility rules): ${profile.class10Percent ?? 'N/A'}% (${profile.class10Board || 'board unspecified'})`,
    );
  }
  if (profile.careerAssessmentSummary) {
    const summary = profile.careerAssessmentSummary;
    const isQuick = summary.assessmentType === 'quick';
    const typeText = isQuick
      ? 'Quick Assessment (Indicative result based on a short assessment — NEVER quote exact match percentages; mention fit levels and suggest Detailed Assessment if they want a deeper report)'
      : 'Detailed Assessment (full psychometric & eligibility guidance)';
    const progText = summary.topProgrammes
      .slice(0, 3)
      .map((p) => {
        const pct =
          !isQuick && typeof p.matchPercentage === 'number' ? `, ${p.matchPercentage}%` : '';
        return `${p.programmeName} (${p.fitLevel}${pct}; ${p.eligibilityStatus})`;
      })
      .join('; ');
    const intText =
      summary.topInterests.length > 0 ? `; Top interests: ${summary.topInterests.join(', ')}` : '';
    parts.push(`Career-Fit Assessment [${summary.level}, ${typeText}]: Top 3 = ${progText}${intText}`);
  }
  return parts.join(' | ');
}
