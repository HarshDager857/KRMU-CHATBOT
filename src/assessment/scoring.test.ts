import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { PROGRAMME_CATALOG } from '../utils/programmeCatalog.ts';
import {
  APTITUDE_ANSWER_KEY,
  INTEREST_OPTION_MAPPINGS,
  PREFERENCE_OPTION_MAPPINGS,
  SJT_OPTION_MAPPINGS,
} from './aptitudeAnswerKey.server.ts';
import {
  ServerAssessmentAttemptStore,
  createAssessmentAttempt,
  getAllQuestionIdsInAttempt,
  getAttemptScope,
  serializeClientAssessmentAttempt,
} from './attemptAssembler.server.ts';
import {
  APTITUDE_AREAS,
  DRAFT_PROGRAMME_FAMILIES,
  INTEREST_DIMENSIONS,
  PROGRAMME_ASSESSMENT_PROFILES,
} from './programmeProfiles.ts';
import {
  QUICK_INDICATIVE_LABEL,
  APTITUDE_QUESTIONS,
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  ASSESSMENT_PARTS,
  ASSESSMENT_TITLE,
  INTEREST_FORCED_CHOICE_QUESTIONS,
  MIN_CATEGORY_QUESTION_THRESHOLD,
  PREFERENCE_QUESTIONS,
  QUESTION_BANK_DRAFT_STATUS,
  SJT_QUESTIONS,
  getQuestionBankSummary,
  type OptionLetter,
} from './questions.ts';
import {
  computeFitLevel,
  pickPrimaryAssessmentResult,
  scoreCareerFitAssessment,
} from './scoring.ts';
import { validateNarrativeJson } from './narrativeValidation.ts';

function buildAllCorrectAptitudeAnswers(): Record<string, OptionLetter> {
  const out: Record<string, OptionLetter> = {};
  for (const q of APTITUDE_QUESTIONS) {
    out[q.id] = APTITUDE_ANSWER_KEY[q.id].correctOption;
  }
  return out;
}

function buildWrongAptitudeAnswers(): Record<string, OptionLetter> {
  const out: Record<string, OptionLetter> = {};
  for (const q of APTITUDE_QUESTIONS) {
    const correct = APTITUDE_ANSWER_KEY[q.id].correctOption;
    const wrong = q.options.find((o) => o.id !== correct)!.id;
    out[q.id] = wrong;
  }
  return out;
}

test('question bank matches exact counts, timing, spread, and server-only mapping isolation', () => {
  assert.equal(ASSESSMENT_TITLE, 'Career-Fit Assessment');
  assert.deepEqual([...ASSESSMENT_PARTS], [
    'Aptitude',
    'Work-style (situational judgement)',
    'Interests',
  ]);
  assert.equal(
    ASSESSMENT_GUIDANCE_DISCLAIMER,
    'Guidance tool, not a clinical or official test.',
  );

  // 48 aptitude: 12 logical, 12 numerical, 12 verbal, 12 pattern
  assert.equal(APTITUDE_QUESTIONS.length, 48);
  for (const area of APTITUDE_AREAS) {
    assert.equal(APTITUDE_QUESTIONS.filter((q) => q.area === area).length, 12);
  }

  // Difficulty mix: ~40% easy (19), ~40% medium (19), ~20% hard (10)
  const diffCounts = { easy: 0, medium: 0, hard: 0 };
  for (const q of APTITUDE_QUESTIONS) {
    diffCounts[q.difficulty] += 1;
  }
  assert.deepEqual(diffCounts, { easy: 19, medium: 19, hard: 10 });

  // Correct options evenly spread A-D (12 each overall, 3 each per area) + 1-line explanations
  const letterCounts: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
  for (const area of APTITUDE_AREAS) {
    const areaLetters: Record<OptionLetter, number> = { A: 0, B: 0, C: 0, D: 0 };
    for (const q of APTITUDE_QUESTIONS.filter((item) => item.area === area)) {
      assert.equal(q.timeLimitSeconds, 45);
      assert.equal(q.options.length, 4);
      assert.ok(q.id && q.category);
      assert.equal(q.status, QUESTION_BANK_DRAFT_STATUS);
      assert.equal((q as unknown as Record<string, unknown>).correctOption, undefined);
      const keyEntry = APTITUDE_ANSWER_KEY[q.id];
      assert.ok(keyEntry, `Missing server answer key for ${q.id}`);
      assert.ok(keyEntry.explanation.trim().length > 10, `Missing explanation for ${q.id}`);
      assert.ok(q.options.some((o) => o.id === keyEntry.correctOption));
      areaLetters[keyEntry.correctOption] += 1;
      letterCounts[keyEntry.correctOption] += 1;
    }
    assert.deepEqual(areaLetters, { A: 3, B: 3, C: 3, D: 3 });
  }
  assert.deepEqual(letterCounts, { A: 12, B: 12, C: 12, D: 12 });

  // 24 situational judgement items with 4 options mapped on server to the 4 styles
  assert.equal(SJT_QUESTIONS.length, 24);
  for (const item of SJT_QUESTIONS) {
    assert.equal(item.options.length, 4);
    assert.ok(item.id && item.category);
    assert.equal(item.status, QUESTION_BANK_DRAFT_STATUS);
    assert.equal((item as unknown as Record<string, unknown>).correctOption, undefined);
    const serverMap = SJT_OPTION_MAPPINGS[item.id];
    assert.ok(serverMap, `Missing server SJT mapping for ${item.id}`);
    const styles = new Set(item.options.map((o) => serverMap[o.id]));
    assert.deepEqual(
      [...styles].sort(),
      ['empathy', 'initiative', 'self_control', 'teamwork'],
    );
    // Hydrated on server memory for scoring.ts compatibility
    assert.deepEqual(
      item.options.map((o) => o.style).sort(),
      ['empathy', 'initiative', 'self_control', 'teamwork'],
    );
  }

  // 30 forced-choice interest items balanced across People, Data, Things, Ideas (15 each)
  assert.equal(INTEREST_FORCED_CHOICE_QUESTIONS.length, 30);
  const dimAppearances: Record<string, number> = { People: 0, Data: 0, Things: 0, Ideas: 0 };
  for (const iq of INTEREST_FORCED_CHOICE_QUESTIONS) {
    assert.equal(iq.options.length, 2);
    assert.ok(iq.id && iq.category);
    assert.equal(iq.status, QUESTION_BANK_DRAFT_STATUS);
    const serverMap = INTEREST_OPTION_MAPPINGS[iq.id];
    assert.ok(serverMap, `Missing server interest mapping for ${iq.id}`);
    dimAppearances[serverMap.A] += 1;
    dimAppearances[serverMap.B] += 1;
    assert.equal(iq.options[0].dimension, serverMap.A);
    assert.equal(iq.options[1].dimension, serverMap.B);
  }
  assert.deepEqual(dimAppearances, { People: 15, Data: 15, Things: 15, Ideas: 15 });

  // 8 creative/structured (4) & leader/specialist (4) questions
  assert.equal(PREFERENCE_QUESTIONS.length, 8);
  const poleCounts: Record<string, number> = { creative: 0, structured: 0, leader: 0, specialist: 0 };
  for (const pq of PREFERENCE_QUESTIONS) {
    assert.ok(pq.id && pq.category);
    assert.equal(pq.status, QUESTION_BANK_DRAFT_STATUS);
    const serverMap = PREFERENCE_OPTION_MAPPINGS[pq.id];
    assert.ok(serverMap, `Missing server preference mapping for ${pq.id}`);
    poleCounts[serverMap.A] += 1;
    poleCounts[serverMap.B] += 1;
  }
  assert.deepEqual(poleCounts, { creative: 4, structured: 4, leader: 4, specialist: 4 });

  // Client source file `questions.ts` must never embed correctOption, explanation, or option mappings
  const questionsSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/assessment/questions.ts'),
    'utf8',
  );
  assert.equal(/\bcorrectOption\s*:/.test(questionsSource), false);
  assert.equal(/\bexplanation\s*:/.test(questionsSource), false);
  assert.equal(/\bstyle\s*:\s*['"]/.test(questionsSource), false);
  assert.equal(/\bdimension\s*:\s*['"]/.test(questionsSource), false);
  assert.equal(/\bpole\s*:\s*['"]/.test(questionsSource), false);

  // Staff Question Bank summary
  const summary = getQuestionBankSummary();
  assert.equal(summary.totalQuestions, 110);
  assert.equal(summary.minCategoryThreshold, MIN_CATEGORY_QUESTION_THRESHOLD);
  assert.equal(summary.lowCategories.length, 0);
  assert.equal(new Set(summary.items.map((i) => i.id)).size, 110);
});

test('programme profiles cover full catalog with draft flags and exact family weights', () => {
  assert.equal(PROGRAMME_ASSESSMENT_PROFILES.length, PROGRAMME_CATALOG.length);
  for (const cat of PROGRAMME_CATALOG) {
    const profile = PROGRAMME_ASSESSMENT_PROFILES.find((p) => p.programmeId === cat.id);
    assert.ok(profile, `Missing assessment profile for catalog item ${cat.id}`);
    assert.equal(profile.draft, true);
    assert.equal(profile.reviewedBy, 'pending counsellor review');

    const aptSum = APTITUDE_AREAS.reduce((sum, a) => sum + profile.aptitudeWeights[a], 0);
    assert.equal(aptSum, 100, `Aptitude weights must sum to 100 for ${cat.id}`);

    for (const dim of INTEREST_DIMENSIONS) {
      const w = profile.interestWeights[dim];
      assert.ok(w >= 0 && w <= 3, `Interest weight out of bounds for ${cat.id}.${dim}`);
    }
  }

  assert.deepEqual(DRAFT_PROGRAMME_FAMILIES.engineering_computing.aptitudeWeights, {
    logical: 30,
    numerical: 25,
    pattern: 25,
    verbal: 20,
  });
  assert.deepEqual(DRAFT_PROGRAMME_FAMILIES.data_business_analytics.aptitudeWeights, {
    numerical: 35,
    logical: 25,
    pattern: 20,
    verbal: 20,
  });
  assert.deepEqual(DRAFT_PROGRAMME_FAMILIES.law.aptitudeWeights, {
    verbal: 40,
    logical: 30,
    pattern: 15,
    numerical: 15,
  });
});

test('computes aptitude percentages, work-style indicators (no total score), and interest profile', () => {
  const allCorrect = buildAllCorrectAptitudeAnswers();
  // Make half of logical (6/12) and all numerical (12/12) correct, 0/12 verbal, 4/12 pattern (33%)
  const mixedAptitude: Record<string, OptionLetter> = {
    ...buildWrongAptitudeAnswers(),
    'apt-log-1': allCorrect['apt-log-1'],
    'apt-log-2': allCorrect['apt-log-2'],
    'apt-log-3': allCorrect['apt-log-3'],
    'apt-log-4': allCorrect['apt-log-4'],
    'apt-log-5': allCorrect['apt-log-5'],
    'apt-log-6': allCorrect['apt-log-6'],
    'apt-num-1': allCorrect['apt-num-1'],
    'apt-num-2': allCorrect['apt-num-2'],
    'apt-num-3': allCorrect['apt-num-3'],
    'apt-num-4': allCorrect['apt-num-4'],
    'apt-num-5': allCorrect['apt-num-5'],
    'apt-num-6': allCorrect['apt-num-6'],
    'apt-num-7': allCorrect['apt-num-7'],
    'apt-num-8': allCorrect['apt-num-8'],
    'apt-num-9': allCorrect['apt-num-9'],
    'apt-num-10': allCorrect['apt-num-10'],
    'apt-num-11': allCorrect['apt-num-11'],
    'apt-num-12': allCorrect['apt-num-12'],
    'apt-pat-1': allCorrect['apt-pat-1'],
    'apt-pat-2': allCorrect['apt-pat-2'],
    'apt-pat-3': allCorrect['apt-pat-3'],
    'apt-pat-4': allCorrect['apt-pat-4'],
  };

  // Pick 15 teamwork (63% -> high), 5 self_control (21% -> medium), 2 empathy (8% -> low), 2 initiative (8% -> low)
  const sjtAnswers: Record<string, OptionLetter> = {};
  SJT_QUESTIONS.forEach((item, idx) => {
    const targetStyle =
      idx < 15
        ? 'teamwork'
        : idx < 20
          ? 'self_control'
          : idx < 22
            ? 'empathy'
            : 'initiative';
    sjtAnswers[item.id] = item.options.find((o) => o.style === targetStyle)!.id;
  });

  // Always pick Things when available, else Data
  const interestAnswers: Record<string, 'A' | 'B'> = {};
  for (const q of INTEREST_FORCED_CHOICE_QUESTIONS) {
    const thingsOpt = q.options.find((o) => o.dimension === 'Things');
    const dataOpt = q.options.find((o) => o.dimension === 'Data');
    interestAnswers[q.id] = (thingsOpt ?? dataOpt ?? q.options[0]).id;
  }

  const preferenceAnswers: Record<string, 'A' | 'B'> = {};
  for (const pq of PREFERENCE_QUESTIONS) {
    // B on all items selects 'structured' (odd items) and 'specialist' (even items)
    preferenceAnswers[pq.id] = 'B';
  }

  const result = scoreCareerFitAssessment(
    {
      level: 'UG',
      eligibilityInput: {
        class12Percent: 85,
        class12Stream: 'pcm',
        subjects: ['physics', 'chemistry', 'mathematics'],
        subjectsExplicitlySpecified: true,
      },
      aptitudeAnswers: mixedAptitude,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers,
    },
    APTITUDE_ANSWER_KEY,
  );

  const byArea = Object.fromEntries(result.aptitudeByArea.map((a) => [a.area, a.percent]));
  assert.equal(byArea.logical, 50);
  assert.equal(byArea.numerical, 100);
  assert.equal(byArea.verbal, 0);
  assert.equal(byArea.pattern, 33);

  const wsMap = Object.fromEntries(
    result.workStyleIndicators.map((w) => [w.style, w.level]),
  );
  assert.equal(wsMap.teamwork, 'high');
  assert.equal(wsMap.self_control, 'medium');
  assert.equal(wsMap.empathy, 'low');
  assert.equal(wsMap.initiative, 'low');
  assert.equal((result as unknown as Record<string, unknown>).workStyleTotalScore, undefined);

  assert.equal(result.preferenceProfile.creativeVsStructured, 'structured');
  assert.equal(result.preferenceProfile.leaderVsSpecialist, 'specialist');
  assert.equal(result.topRecommendations.length, 3);
  for (const rec of result.topRecommendations) {
    assert.ok(rec.breakdown.contributingFactors.length >= 4);
    assert.ok(typeof rec.breakdown.aptitudeFitPercent === 'number');
    assert.ok(typeof rec.breakdown.interestFitPercent === 'number');
    assert.ok(typeof rec.breakdown.goalPreferenceFitPercent === 'number');
    assert.equal(
      rec.matchPercentage,
      Math.round(
        rec.breakdown.aptitudeFitPercent * 0.5 +
          rec.breakdown.interestFitPercent * 0.3 +
          rec.breakdown.goalPreferenceFitPercent * 0.2,
      ),
    );
  }
});

test('applies eligibility checker: excludes Not eligible with reason and flags More information required', () => {
  const allCorrect = buildAllCorrectAptitudeAnswers();
  const sjtAnswers: Record<string, OptionLetter> = {};
  for (const item of SJT_QUESTIONS) sjtAnswers[item.id] = item.options[0].id;

  // Favour Things & Ideas so Engineering / Tech would otherwise score very high
  const interestAnswers: Record<string, 'A' | 'B'> = {};
  for (const q of INTEREST_FORCED_CHOICE_QUESTIONS) {
    const opt =
      q.options.find((o) => o.dimension === 'Things') ??
      q.options.find((o) => o.dimension === 'Ideas') ??
      q.options[0];
    interestAnswers[q.id] = opt.id;
  }

  // Commerce student WITHOUT Maths/Physics/Chemistry (72% in Class 12)
  const result = scoreCareerFitAssessment(
    {
      level: 'UG',
      eligibilityInput: {
        class12Percent: 72,
        class12Stream: 'commerce',
        subjects: ['commerce'],
        subjectsExplicitlySpecified: true,
      },
      aptitudeAnswers: allCorrect,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers: {
        'pref-1': 'B',
        'pref-2': 'B',
        'pref-3': 'B',
      },
    },
    APTITUDE_ANSWER_KEY,
  );

  // B.Tech, BCA, B.Arch, BPT must be flagged as Not eligible and excluded from topRecommendations
  const flaggedIds = new Set(result.flaggedIneligibleProgrammes.map((p) => p.programmeId));
  assert.ok(flaggedIds.has('btech-cse'));
  assert.ok(flaggedIds.has('bca'));
  assert.ok(flaggedIds.has('barch'));
  assert.ok(flaggedIds.has('bpt'));

  const btechFlagged = result.flaggedIneligibleProgrammes.find(
    (p) => p.programmeId === 'btech-cse',
  )!;
  assert.equal(btechFlagged.eligibilityStatus, 'Not eligible under the published criteria');
  assert.ok(
    btechFlagged.eligibilityReasons.some((r) => /Physics.*not selected|Mathematics.*not selected/i.test(r)),
  );

  const topIds = new Set(result.topRecommendations.map((r) => r.programmeId));
  assert.equal(topIds.has('btech-cse'), false);
  assert.equal(topIds.has('bca'), false);
  assert.equal(result.topRecommendations.length, 3);

  // Unruled programmes must carry "More information required"
  const bcomInfo = result.moreInformationRequiredProgrammes.find(
    (p) => p.programmeId === 'bcom-hons',
  );
  assert.ok(bcomInfo, 'B.Com (Hons) should appear with More information required');
  assert.equal(bcomInfo.eligibilityStatus, 'More information required');
});

test('handles PG level filtering and flags ineligible MBA when graduation percentage is below 50%', () => {
  const result = scoreCareerFitAssessment(
    {
      level: 'PG',
      eligibilityInput: {
        graduationQualification: 'bachelor',
        graduationPercent: 44,
        graduationMaths: true,
      },
      aptitudeAnswers: buildAllCorrectAptitudeAnswers(),
      sjtAnswers: {},
      interestAnswers: {},
      preferenceAnswers: {},
    },
    APTITUDE_ANSWER_KEY,
  );

  const mbaFlagged = result.flaggedIneligibleProgrammes.find((p) => p.programmeId === 'mba');
  assert.ok(mbaFlagged);
  assert.equal(mbaFlagged.eligibilityStatus, 'Not eligible under the published criteria');
  assert.ok(mbaFlagged.eligibilityReasons.some((r) => /below the 50% minimum/i.test(r)));

  // Eligible PG programmes (MCA & MCA AI/ML) still appear cleanly
  assert.ok(result.topRecommendations.some((r) => r.programmeId === 'mca'));
});

test('does not contain banned clinical/IQ/EQ/personality/diagnosis terminology outside disclaimer', () => {
  const bannedPattern = /\b(iq|eq score|personality type|diagnosis|clinical)\b/i;

  for (const q of APTITUDE_QUESTIONS) {
    assert.equal(bannedPattern.test(q.prompt), false, `Banned term in ${q.id}`);
    for (const o of q.options) {
      assert.equal(bannedPattern.test(o.text), false, `Banned term in ${q.id}:${o.id}`);
    }
  }
  for (const q of SJT_QUESTIONS) {
    assert.equal(bannedPattern.test(q.scenario), false, `Banned term in ${q.id}`);
    for (const o of q.options) {
      assert.equal(bannedPattern.test(o.text), false, `Banned term in ${q.id}:${o.id}`);
    }
  }
  for (const q of INTEREST_FORCED_CHOICE_QUESTIONS) {
    assert.equal(bannedPattern.test(q.prompt), false, `Banned term in ${q.id}`);
    for (const o of q.options) {
      assert.equal(bannedPattern.test(o.text), false, `Banned term in ${q.id}:${o.id}`);
    }
  }
  for (const q of PREFERENCE_QUESTIONS) {
    assert.equal(bannedPattern.test(q.prompt), false, `Banned term in ${q.id}`);
    for (const o of q.options) {
      assert.equal(bannedPattern.test(o.text), false, `Banned term in ${q.id}:${o.id}`);
    }
  }

  const evalRes = scoreCareerFitAssessment(
    {
      level: 'UG',
      aptitudeAnswers: buildAllCorrectAptitudeAnswers(),
      sjtAnswers: {},
      interestAnswers: {},
      preferenceAnswers: {},
    },
    APTITUDE_ANSWER_KEY,
  );
  const explanationsBlob = JSON.stringify({
    workStyleIndicators: evalRes.workStyleIndicators,
    topRecommendations: evalRes.topRecommendations.map((r) => r.breakdown),
  });
  assert.equal(bannedPattern.test(explanationsBlob), false);
});

test('validateNarrativeJson accepts grounded payloads and rejects banned or ungrounded outputs', () => {
  const validPayload = {
    strengths: [
      'Logical Reasoning (75%) and Numerical Reasoning (100%) stand out strongly.',
      'Your interest choices show steady preference for Data and Things.',
    ],
    programmeNarratives: [
      {
        programmeId: 'btech-cse',
        whyItFits:
          'Your quantitative strengths align well with computing fundamentals. General career directions include software or systems engineering, which are general examples rather than guaranteed outcomes.',
        whatToWorkOn:
          'Keep strengthening Verbal Reasoning and confirm your Class 12 PCM documentation with admissions.',
      },
      {
        programmeId: 'bca',
        whyItFits:
          'Applied computing matches your interest in structured technical building. General career directions may include application development as general guidance.',
        whatToWorkOn:
          'Prepare for CUET UG or KREE registration timelines with the admissions office.',
      },
    ],
    nextSteps: [
      'Review official eligibility rules and apply through https://admissions.krmangalam.edu.in.',
      'Confirm 2026-27 annual tuition fees and scholarship criteria with the admissions office.',
    ],
  };

  const ok = validateNarrativeJson(validPayload, ['btech-cse', 'bca']);
  assert.equal(ok.valid, true);
  assert.ok(ok.narrative);

  // Reject IQ / psychology labels
  const withBanned = structuredClone(validPayload);
  withBanned.strengths[0] = 'Your high IQ and MBTI personality type point to engineering.';
  assert.equal(validateNarrativeJson(withBanned, ['btech-cse', 'bca']).valid, false);

  // Reject ungrounded package/ranking claims
  const withFakePlacement = structuredClone(validPayload);
  withFakePlacement.programmeNarratives[0].whyItFits =
    'Guaranteed placement with 45 LPA average package and top 10 NIRF ranking.';
  assert.equal(validateNarrativeJson(withFakePlacement, ['btech-cse', 'bca']).valid, false);

  // Reject missing programmeId
  assert.equal(validateNarrativeJson(validPayload, ['btech-cse', 'bca', 'bba']).valid, false);
});

test('shuffled options still score correctly by option id (not display position)', () => {
  const attempt = createAssessmentAttempt({ seed: 20261116, userKey: 'test-shuffle-user' });
  const clientAttempt = serializeClientAssessmentAttempt(attempt);

  // Confirm zero server-only answer keys/mappings are leaked into serialized attempt
  const serializedJson = JSON.stringify(clientAttempt);
  assert.equal(serializedJson.includes('"correctOption"'), false);
  assert.equal(serializedJson.includes('"explanation"'), false);
  assert.equal(serializedJson.includes('"style"'), false);
  assert.equal(serializedJson.includes('"dimension"'), false);
  assert.equal(serializedJson.includes('"pole"'), false);

  // Confirm options were actually reordered relative to canonical A-B-C-D
  const hasReorderedAptOptions = clientAttempt.sections.aptitude.some(
    (q) => q.options.map((o) => o.id).join(',') !== 'A,B,C,D',
  );
  const hasReorderedBinaryOptions = clientAttempt.sections.interest.some(
    (q) => q.options.map((o) => o.id).join(',') !== 'A,B',
  );
  assert.equal(hasReorderedAptOptions, true);
  assert.equal(hasReorderedBinaryOptions, true);

  // Choose the correct option by its shuffled option.id (regardless of display index 0..3)
  const aptitudeAnswers: Record<string, OptionLetter> = {};
  for (const q of clientAttempt.sections.aptitude) {
    const expectedId = APTITUDE_ANSWER_KEY[q.id].correctOption;
    const displayedMatch = q.options.find((o) => o.id === expectedId);
    assert.ok(displayedMatch, `Missing canonical option ${expectedId} in shuffled options`);
    aptitudeAnswers[q.id] = displayedMatch.id;
  }

  // Choose SJT options using shuffled option.id mapped on server: 5 teamwork (42%), 3 self_control (25%), 2 empathy (17%), 2 initiative (17%)
  const sjtAnswers: Record<string, OptionLetter> = {};
  clientAttempt.sections.sjt.forEach((item, idx) => {
    const targetStyle =
      idx < 5
        ? 'teamwork'
        : idx < 8
          ? 'self_control'
          : idx < 10
            ? 'empathy'
            : 'initiative';
    const mapping = SJT_OPTION_MAPPINGS[item.id];
    const picked = item.options.find((o) => mapping[o.id] === targetStyle);
    assert.ok(picked);
    sjtAnswers[item.id] = picked.id;
  });

  // Choose Things (else Data) on shuffled forced-choice interest pairs via option.id
  const interestAnswers: Record<string, 'A' | 'B'> = {};
  for (const iq of clientAttempt.sections.interest) {
    const mapping = INTEREST_OPTION_MAPPINGS[iq.id];
    const picked =
      iq.options.find((o) => mapping[o.id] === 'Things') ??
      iq.options.find((o) => mapping[o.id] === 'Data') ??
      iq.options[0];
    interestAnswers[iq.id] = picked.id;
  }

  // Choose structured + specialist on shuffled preference items via option.id
  const preferenceAnswers: Record<string, 'A' | 'B'> = {};
  for (const pq of clientAttempt.sections.preference) {
    const mapping = PREFERENCE_OPTION_MAPPINGS[pq.id];
    const picked =
      pq.options.find((o) => mapping[o.id] === 'structured' || mapping[o.id] === 'specialist') ??
      pq.options[0];
    preferenceAnswers[pq.id] = picked.id;
  }

  const scored = scoreCareerFitAssessment(
    {
      attemptId: clientAttempt.attemptId,
      level: 'UG',
      eligibilityInput: {
        class12Percent: 85,
        class12Stream: 'pcm',
        subjects: ['physics', 'chemistry', 'mathematics'],
        subjectsExplicitlySpecified: true,
      },
      aptitudeAnswers,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers,
    },
    APTITUDE_ANSWER_KEY,
    getAttemptScope(attempt),
  );

  // Every aptitude area in the 20-question attempt must have 5/5 (100%)
  for (const areaScore of scored.aptitudeByArea) {
    assert.equal(areaScore.total, 5);
    assert.equal(areaScore.correct, 5);
    assert.equal(areaScore.percent, 100);
  }

  // Percentage-based work-style indicators match across the 12-item attempt
  const wsByStyle = Object.fromEntries(
    scored.workStyleIndicators.map((w) => [w.style, w]),
  );
  assert.equal(wsByStyle.teamwork.level, 'high');
  assert.equal(wsByStyle.teamwork.percent, 42);
  assert.equal(wsByStyle.self_control.level, 'medium');
  assert.equal(wsByStyle.empathy.level, 'medium');
  assert.equal(wsByStyle.initiative.level, 'medium');

  assert.equal(scored.preferenceProfile.creativeVsStructured, 'structured');
  assert.equal(scored.preferenceProfile.leaderVsSpecialist, 'specialist');
  assert.equal(scored.preferenceProfile.structuredCount, 2);
  assert.equal(scored.preferenceProfile.specialistCount, 2);
});

test('each attempt contains exactly 5 questions per aptitude area, zero duplicates, and avoids repeats', () => {
  const aptAreaMap = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q.area]));
  const aptDiffMap = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q.difficulty]));
  const prefDimMap = new Map(PREFERENCE_QUESTIONS.map((q) => [q.id, q.dimensionLabel]));

  for (let seed = 101; seed <= 110; seed += 1) {
    const attempt = createAssessmentAttempt({ seed });

    assert.equal(attempt.aptitudeQuestionIds.length, 20);
    assert.equal(attempt.sjtQuestionIds.length, 12);
    assert.equal(attempt.interestQuestionIds.length, 15);
    assert.equal(attempt.preferenceQuestionIds.length, 4);

    // Zero repeated questions within an attempt
    const allIds = getAllQuestionIdsInAttempt(attempt);
    assert.equal(new Set(allIds).size, 51);

    // Exactly 5 per aptitude area + balanced 2 easy, 2 medium, 1 hard
    const countsByArea: Record<string, number> = {
      logical: 0,
      numerical: 0,
      verbal: 0,
      pattern: 0,
    };
    const diffCounts: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
    for (const qId of attempt.aptitudeQuestionIds) {
      const area = aptAreaMap.get(qId)!;
      const diff = aptDiffMap.get(qId)!;
      countsByArea[area] += 1;
      diffCounts[diff] += 1;
    }
    assert.deepEqual(countsByArea, {
      logical: 5,
      numerical: 5,
      verbal: 5,
      pattern: 5,
    });
    assert.deepEqual(diffCounts, { easy: 8, medium: 8, hard: 4 });

    // Exactly 2 Creative vs Structured + 2 Leader vs Specialist preferences
    const creativePrefs = attempt.preferenceQuestionIds.filter(
      (id) => prefDimMap.get(id) === 'Creative vs Structured',
    );
    const leaderPrefs = attempt.preferenceQuestionIds.filter(
      (id) => prefDimMap.get(id) === 'Leader vs Specialist',
    );
    assert.equal(creativePrefs.length, 2);
    assert.equal(leaderPrefs.length, 2);
  }

  // Server store persists exact paused attempt and avoids repeating on the user's next attempt
  const tmpStorePath = `/tmp/krmu-test-attempts-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;
  try {
    const store = new ServerAssessmentAttemptStore(tmpStorePath);
    const first = store.createNewAttempt({ userKey: 'uid:student-repeat-check' });
    const resumed = store.getAttempt(first.attemptId);
    assert.ok(resumed);
    assert.equal(resumed.seed, first.seed);
    assert.deepEqual(resumed.aptitudeQuestionIds, first.aptitudeQuestionIds);
    assert.deepEqual(resumed.optionOrderByQuestionId, first.optionOrderByQuestionId);

    store.markCompleted(first.attemptId);
    const second = store.createNewAttempt({ userKey: 'uid:student-repeat-check' });

    const firstIds = new Set(getAllQuestionIdsInAttempt(first));
    const overlap = getAllQuestionIdsInAttempt(second).filter((id) => firstIds.has(id));
    assert.equal(overlap.length, 0, `Unexpected repeated question IDs: ${overlap.join(', ')}`);
  } finally {
    if (fs.existsSync(tmpStorePath)) {
      fs.unlinkSync(tmpStorePath);
    }
  }
});

test('Quick assessment draws exactly 2 aptitude questions per area (15 total), Detailed draws 5 (51 total), and neither repeats questions', () => {
  const aptAreaMap = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q.area]));

  for (let seed = 301; seed <= 310; seed += 1) {
    const quickAttempt = createAssessmentAttempt({ assessmentType: 'quick', seed });
    assert.equal(quickAttempt.assessmentType, 'quick');
    assert.equal(quickAttempt.aptitudeQuestionIds.length, 8);
    assert.equal(quickAttempt.sjtQuestionIds.length, 3);
    assert.equal(quickAttempt.interestQuestionIds.length, 4);
    assert.equal(quickAttempt.preferenceQuestionIds.length, 0);

    const quickIds = getAllQuestionIdsInAttempt(quickAttempt);
    assert.equal(quickIds.length, 15);
    assert.equal(new Set(quickIds).size, 15);

    const quickAreaCounts: Record<string, number> = {
      logical: 0,
      numerical: 0,
      verbal: 0,
      pattern: 0,
    };
    for (const qId of quickAttempt.aptitudeQuestionIds) {
      quickAreaCounts[aptAreaMap.get(qId)!] += 1;
    }
    assert.deepEqual(quickAreaCounts, {
      logical: 2,
      numerical: 2,
      verbal: 2,
      pattern: 2,
    });

    const detailedAttempt = createAssessmentAttempt({ assessmentType: 'detailed', seed });
    assert.equal(detailedAttempt.assessmentType, 'detailed');
    assert.equal(detailedAttempt.aptitudeQuestionIds.length, 20);
    assert.equal(detailedAttempt.sjtQuestionIds.length, 12);
    assert.equal(detailedAttempt.interestQuestionIds.length, 15);
    assert.equal(detailedAttempt.preferenceQuestionIds.length, 4);

    const detailedIds = getAllQuestionIdsInAttempt(detailedAttempt);
    assert.equal(detailedIds.length, 51);
    assert.equal(new Set(detailedIds).size, 51);

    const detailedAreaCounts: Record<string, number> = {
      logical: 0,
      numerical: 0,
      verbal: 0,
      pattern: 0,
    };
    for (const qId of detailedAttempt.aptitudeQuestionIds) {
      detailedAreaCounts[aptAreaMap.get(qId)!] += 1;
    }
    assert.deepEqual(detailedAreaCounts, {
      logical: 5,
      numerical: 5,
      verbal: 5,
      pattern: 5,
    });
  }
});

test('Quick-to-Detailed upgrade reuses Quick questions & option orders without duplicates and fills remaining slots', () => {
  const aptAreaMap = new Map(APTITUDE_QUESTIONS.map((q) => [q.id, q.area]));
  const tmpStorePath = `/tmp/krmu-test-upgrade-${Date.now()}-${Math.random().toString(36).slice(2)}.json`;

  try {
    const store = new ServerAssessmentAttemptStore(tmpStorePath);
    const quick = store.createNewAttempt({
      assessmentType: 'quick',
      userKey: 'uid:upgrade-student',
    });
    assert.equal(getAllQuestionIdsInAttempt(quick).length, 15);
    store.markCompleted(quick.attemptId);

    const upgraded = store.createNewAttempt({
      assessmentType: 'detailed',
      userKey: 'uid:upgrade-student',
      upgradeFromAttemptId: quick.attemptId,
    });

    assert.equal(upgraded.assessmentType, 'detailed');
    assert.equal(upgraded.upgradedFromAttemptId, quick.attemptId);
    assert.equal(upgraded.aptitudeQuestionIds.length, 20);
    assert.equal(upgraded.sjtQuestionIds.length, 12);
    assert.equal(upgraded.interestQuestionIds.length, 15);
    assert.equal(upgraded.preferenceQuestionIds.length, 4);

    const allUpgradedIds = getAllQuestionIdsInAttempt(upgraded);
    assert.equal(allUpgradedIds.length, 51);
    assert.equal(new Set(allUpgradedIds).size, 51);

    // Every Quick question must be carried over along with its exact option order
    const quickIds = getAllQuestionIdsInAttempt(quick);
    for (const qId of quickIds) {
      assert.ok(allUpgradedIds.includes(qId), `Missing carried Quick question ${qId}`);
      assert.deepEqual(
        upgraded.optionOrderByQuestionId[qId],
        quick.optionOrderByQuestionId[qId],
      );
    }

    // Carried count equals 15
    assert.equal(upgraded.carriedQuestionIds?.length, 15);

    // Area counts remain 5 per area after carrying 2 per area
    const areaCounts: Record<string, number> = {
      logical: 0,
      numerical: 0,
      verbal: 0,
      pattern: 0,
    };
    for (const qId of upgraded.aptitudeQuestionIds) {
      areaCounts[aptAreaMap.get(qId)!] += 1;
    }
    assert.deepEqual(areaCounts, { logical: 5, numerical: 5, verbal: 5, pattern: 5 });
  } finally {
    if (fs.existsSync(tmpStorePath)) {
      fs.unlinkSync(tmpStorePath);
    }
  }
});

test('Quick scoring works with shuffled options, flags ineligible programmes, and NEVER exposes exact percentages', () => {
  const attempt = createAssessmentAttempt({
    assessmentType: 'quick',
    seed: 987654,
    userKey: 'uid:quick-shuffle-user',
  });
  const clientAttempt = serializeClientAssessmentAttempt(attempt);
  assert.equal(clientAttempt.assessmentType, 'quick');
  assert.equal(clientAttempt.sections.aptitude.length, 8);
  assert.equal(clientAttempt.sections.sjt.length, 3);
  assert.equal(clientAttempt.sections.interest.length, 4);
  assert.equal(clientAttempt.sections.preference.length, 0);

  // Pick all correct aptitude answers using shuffled option.id
  const aptitudeAnswers: Record<string, OptionLetter> = {};
  for (const q of clientAttempt.sections.aptitude) {
    const correctId = APTITUDE_ANSWER_KEY[q.id].correctOption;
    const match = q.options.find((o) => o.id === correctId);
    assert.ok(match);
    aptitudeAnswers[q.id] = match.id;
  }

  const sjtAnswers: Record<string, OptionLetter> = {};
  for (const q of clientAttempt.sections.sjt) {
    const mapping = SJT_OPTION_MAPPINGS[q.id];
    const picked = q.options.find((o) => mapping[o.id] === 'teamwork') ?? q.options[0];
    sjtAnswers[q.id] = picked.id;
  }

  const interestAnswers: Record<string, 'A' | 'B'> = {};
  for (const q of clientAttempt.sections.interest) {
    const mapping = INTEREST_OPTION_MAPPINGS[q.id];
    const picked =
      q.options.find((o) => mapping[o.id] === 'Things') ??
      q.options.find((o) => mapping[o.id] === 'Data') ??
      q.options[0];
    interestAnswers[q.id] = picked.id;
  }

  const quickResult = scoreCareerFitAssessment(
    {
      attemptId: clientAttempt.attemptId,
      assessmentType: 'quick',
      level: 'UG',
      eligibilityInput: {
        class12Percent: 75,
        class12Stream: 'commerce',
        subjects: ['commerce'],
        subjectsExplicitlySpecified: true,
      },
      aptitudeAnswers,
      sjtAnswers,
      interestAnswers,
      preferenceAnswers: {},
    },
    APTITUDE_ANSWER_KEY,
    getAttemptScope(attempt),
  );

  assert.equal(quickResult.assessmentType, 'quick');
  assert.equal(quickResult.isIndicative, true);
  assert.equal(quickResult.statusLabel, 'Indicative');
  assert.equal(quickResult.indicativeLabel, QUICK_INDICATIVE_LABEL);
  assert.equal(quickResult.disclaimer, 'Guidance tool, not a clinical or official test.');

  // Quick must NOT expose aptitude or interest percentage arrays
  assert.deepEqual(quickResult.aptitudeByArea, []);
  assert.deepEqual(quickResult.interestProfile, []);

  // Top 3 produced and ineligible PCM programmes excluded/flagged
  assert.equal(quickResult.topRecommendations.length, 3);
  const topIds = new Set(quickResult.topRecommendations.map((r) => r.programmeId));
  assert.equal(topIds.has('btech-cse'), false);
  assert.ok(
    quickResult.flaggedIneligibleProgrammes.some((p) => p.programmeId === 'btech-cse'),
  );

  // Quick recommendations NEVER contain exact percentages anywhere
  const allReturnedMatches = [
    ...quickResult.topRecommendations,
    ...quickResult.flaggedIneligibleProgrammes,
    ...quickResult.moreInformationRequiredProgrammes,
  ];
  for (const rec of quickResult.topRecommendations) {
    assert.equal(rec.oneLineReason.includes('%'), false);
  }
  for (const rec of allReturnedMatches) {
    assert.equal(rec.matchPercentage, undefined);
    assert.ok(['Strong fit', 'Good fit', 'Possible fit'].includes(rec.fitLevel));
    assert.ok(rec.oneLineReason.length > 0);
    assert.equal(rec.breakdown.aptitudeFitPercent, undefined);
    assert.equal(rec.breakdown.aptitudeWeightedContribution, undefined);
    assert.equal(rec.breakdown.interestFitPercent, undefined);
    assert.equal(rec.breakdown.interestWeightedContribution, undefined);
    assert.equal(rec.breakdown.goalPreferenceFitPercent, undefined);
    assert.equal(rec.breakdown.goalPreferenceWeightedContribution, undefined);
    assert.deepEqual(rec.breakdown.aptitudeAreaAlignment, []);
    assert.deepEqual(rec.breakdown.interestAlignment, []);
    for (const factor of rec.breakdown.contributingFactors) {
      assert.equal(factor.includes('%'), false, `Unexpected % in Quick factor: ${factor}`);
    }
  }
});

test('computeFitLevel and pickPrimaryAssessmentResult prioritize completed Detailed over Quick', () => {
  assert.equal(computeFitLevel(85), 'Strong fit');
  assert.equal(computeFitLevel(70), 'Strong fit');
  assert.equal(computeFitLevel(69), 'Good fit');
  assert.equal(computeFitLevel(50), 'Good fit');
  assert.equal(computeFitLevel(49), 'Possible fit');

  const onlyQuick = pickPrimaryAssessmentResult([
    { id: 'q1', assessmentType: 'quick', createdAtIso: '2026-11-18T10:00:00Z' },
  ]);
  assert.equal(onlyQuick?.id, 'q1');

  // Even when a newer Quick result exists, Detailed remains primary
  const primaryWithDetailed = pickPrimaryAssessmentResult([
    { id: 'q2', assessmentType: 'quick', createdAtIso: '2026-11-19T12:00:00Z' },
    { id: 'd1', assessmentType: 'detailed', createdAtIso: '2026-11-17T09:00:00Z' },
  ]);
  assert.equal(primaryWithDetailed?.id, 'd1');

  // Multiple Detailed results pick the newest Detailed
  const newestDetailed = pickPrimaryAssessmentResult([
    { id: 'd1', assessmentType: 'detailed', createdAtIso: '2026-11-17T09:00:00Z' },
    { id: 'd2', assessmentType: 'detailed', createdAtIso: '2026-11-19T09:00:00Z' },
  ]);
  assert.equal(newestDetailed?.id, 'd2');
});



