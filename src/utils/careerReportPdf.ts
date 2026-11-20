import { jsPDF } from 'jspdf';
import {
  ASSESSMENT_REPORT_SOURCES,
  GROUNDED_SCHOLARSHIP_NOTE,
  REPORT_RESULT_DISCLAIMER,
  type AssessmentNarrativePayload,
} from '../assessment/narrativeValidation';
import {
  ASSESSMENT_GUIDANCE_DISCLAIMER,
  QUICK_INDICATIVE_LABEL,
  QUICK_UPGRADE_BANNER,
} from '../assessment/questions';
import type { CareerFitAssessmentResult } from '../assessment/scoring';
import { HELPLINE_NUMBER } from '../config/helpdeskConfig';
import type {
  AssessmentBudgetTier,
  AssessmentFuturePlan,
  AssessmentType,
} from '../types/platform';

export interface CareerReportExportInput {
  firstName: string;
  futurePlan: AssessmentFuturePlan;
  result: CareerFitAssessmentResult;
  narrative: AssessmentNarrativePayload | null;
  generatedAt?: Date;
}

const BUDGET_LABELS_PDF: Record<AssessmentBudgetTier, string> = {
  under_1_5_lakh: 'Under Rs. 1.5 lakh / year',
  '1_5_to_2_5_lakh': 'Rs. 1.5 - 2.5 lakh / year',
  above_2_5_lakh: 'Above Rs. 2.5 lakh / year',
  flexible: 'Flexible budget',
};

/**
 * Built-in jsPDF standard fonts (Helvetica) use WinAnsi encoding.
 * Normalise rupee signs, typographic dashes, smart quotes, and bullets to crisp ASCII
 * so the English PDF never renders mojibake or missing glyph boxes.
 */
export function toPdfAscii(raw: string): string {
  return String(raw || '')
    .replace(/₹\s*/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[•·]/g, '|')
    .replace(/…/g, '...')
    .replace(/\u00a0/g, ' ')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function formatLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatEnglishDisplayDate(date = new Date()): string {
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function sanitiseStudentFirstName(rawFirstName: string): string {
  const trimmed = toPdfAscii(rawFirstName).replace(/\s+/g, '-');
  const cleaned = trimmed
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || 'Student';
}

export function buildCareerFitPdfFileName(
  firstName: string,
  assessmentTypeOrDate: AssessmentType | Date = 'detailed',
  maybeDate?: Date,
): string {
  const assessmentType: AssessmentType =
    typeof assessmentTypeOrDate === 'string' ? assessmentTypeOrDate : 'detailed';
  const date =
    assessmentTypeOrDate instanceof Date
      ? assessmentTypeOrDate
      : maybeDate ?? new Date();
  const safeName = sanitiseStudentFirstName(firstName);
  const yyyyMmDd = formatLocalIsoDate(date);
  const typeSegment = assessmentType === 'quick' ? 'Quick' : 'Detailed';
  return `KRMU-Career-Fit-${typeSegment}-${safeName}-${yyyyMmDd}.pdf`;
}

function getFallbackNextSteps(
  result: CareerFitAssessmentResult,
  futurePlan: AssessmentFuturePlan,
): string[] {
  const topProg = result.topRecommendations[0]?.programmeName || 'your top matched programme';
  const steps = [
    `Confirm current 2026-27 eligibility criteria, seats, and fee structure for ${topProg} with the KRMU Admissions Office (Helpline: ${HELPLINE_NUMBER}).`,
    'Keep scanned copies of Class 10, Class 12 / Graduation marksheets, ID proof, and any entrance scorecards (CUET / JEE / CLAT / CAT / MAT) ready for verification.',
    'Submit an enquiry or application through the official KRMU Admissions Portal (https://admissions.krmangalam.edu.in) or request a human counsellor review.',
  ];
  if (futurePlan.scholarshipNeed) {
    steps.push(
      'Ask the admissions counsellor to verify 2026-27 merit or special scholarship applicability based on your confirmed marks.',
    );
  }
  return steps;
}

function getWorkStyleLevelColors(level: 'high' | 'medium' | 'low'): {
  fill: [number, number, number];
  text: [number, number, number];
} {
  if (level === 'high') {
    return { fill: [209, 250, 229], text: [6, 95, 70] };
  }
  if (level === 'medium') {
    return { fill: [224, 242, 254], text: [7, 89, 133] };
  }
  return { fill: [226, 232, 240], text: [51, 65, 85] };
}

function getEligibilityColors(status: string): {
  fill: [number, number, number];
  text: [number, number, number];
} {
  if (status === 'Eligible') {
    return { fill: [209, 250, 229], text: [6, 95, 70] };
  }
  if (status === 'Potentially eligible, additional verification required') {
    return { fill: [254, 243, 199], text: [146, 64, 14] };
  }
  if (status === 'More information required') {
    return { fill: [224, 242, 254], text: [7, 89, 133] };
  }
  return { fill: [255, 228, 230], text: [159, 18, 57] };
}

function getRuleBasedStrengths(result: CareerFitAssessmentResult): string[] {
  const sortedAptitudes = [...result.aptitudeByArea].sort((a, b) => b.percent - a.percent);
  const sortedInterests = [...result.interestProfile].sort((a, b) => b.percent - a.percent);
  const highWorkStyles = result.workStyleIndicators.filter((w) => w.level !== 'low');
  return [
    sortedAptitudes[0]
      ? `Top aptitude area: ${sortedAptitudes[0].label} (${sortedAptitudes[0].percent}%).`
      : 'Completed multi-area aptitude reflection.',
    sortedInterests[0]
      ? `Strongest interest themes: ${result.topInterestDimensions.join(' & ')} (${sortedInterests[0].percent}%).`
      : 'Explored People, Data, Things, and Ideas interest pairs.',
    highWorkStyles.length > 0
      ? `Notable campus work-style strengths: ${highWorkStyles.map((w) => `${w.label} (${w.level})`).join(', ')}.`
      : 'Balanced campus situational judgement approach across all work styles.',
  ];
}

export function buildCareerFitReportPdf(input: CareerReportExportInput): {
  blob: Blob;
  fileName: string;
} {
  const { firstName, futurePlan, result, narrative, generatedAt = new Date() } = input;
  const isQuick = result.assessmentType === 'quick';
  const typeHeaderLabel = isQuick ? 'Quick Assessment (Indicative)' : 'Detailed Assessment';
  const displayFirstName = toPdfAscii(firstName) || 'Student';
  const fileName = buildCareerFitPdfFileName(firstName, result.assessmentType, generatedAt);
  const displayDate = formatEnglishDisplayDate(generatedAt);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2; // 180mm
  const topMargin = isQuick ? 12 : 16;
  const maxContentY = pageHeight - 20; // Reserve space for page footer

  const NAVY: [number, number, number] = [18, 43, 89];
  const GOLD: [number, number, number] = [201, 151, 44];
  const SLATE_900: [number, number, number] = [15, 23, 42];
  const SLATE_700: [number, number, number] = [51, 65, 85];
  const SLATE_500: [number, number, number] = [100, 116, 139];
  const SLATE_200: [number, number, number] = [226, 232, 240];
  const SLATE_50: [number, number, number] = [248, 250, 252];

  let y = topMargin;

  const ensureSpace = (neededMm: number) => {
    if (!isQuick && y + neededMm > maxContentY) {
      doc.addPage();
      y = topMargin;
    }
  };

  const drawSectionHeading = (title: string) => {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(toPdfAscii(title).toUpperCase(), marginX, y);
    y += 1.8;
    doc.setDrawColor(...GOLD);
    doc.setLineWidth(0.6);
    doc.line(marginX, y, marginX + contentWidth, y);
    y += 5;
  };

  // 1. Header Banner (KRMU Name + Assessment Type + Date)
  doc.setFillColor(...NAVY);
  doc.rect(marginX, y, contentWidth, 23, 'F');
  doc.setFillColor(...GOLD);
  doc.rect(marginX, y + 21.8, contentWidth, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(246, 212, 122);
  doc.text('K.R. MANGALAM UNIVERSITY (KRMU) | SOHNA ROAD, GURUGRAM', marginX + 4, y + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(
    isQuick
      ? 'Career-Fit Quick Assessment Summary'
      : 'Career-Fit Detailed Assessment Report',
    marginX + 4,
    y + 13.5,
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(226, 232, 240);
  doc.text(`Date: ${displayDate}`, marginX + contentWidth - 4, y + 6, { align: 'right' });
  doc.text(`Track: ${result.level} | ${typeHeaderLabel}`, marginX + contentWidth - 4, y + 13.5, {
    align: 'right',
  });

  y += isQuick ? 26 : 27;

  // 2. Mandatory Guidance Disclaimer Box
  const disclaimerText = toPdfAscii(ASSESSMENT_GUIDANCE_DISCLAIMER);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const disclaimerLines = doc.splitTextToSize(disclaimerText, contentWidth - 8);
  const disclaimerHeight = disclaimerLines.length * 4 + 4.5;
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.35);
  doc.rect(marginX, y, contentWidth, disclaimerHeight, 'FD');
  doc.setTextColor(146, 64, 14);
  doc.text(disclaimerLines, marginX + 4, y + 4.6);
  y += disclaimerHeight + (isQuick ? 3 : 4);

  if (isQuick) {
    // Quick Indicative Status Strip
    doc.setFillColor(224, 242, 254);
    doc.setDrawColor(14, 116, 144);
    doc.setLineWidth(0.3);
    doc.rect(marginX, y, contentWidth, 8.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(12, 74, 110);
    doc.text(toPdfAscii(`Indicative Summary: ${QUICK_INDICATIVE_LABEL}`), marginX + 4, y + 5.6);
    y += 11.5;
  }

  // 3. Student First Name & Profile Box
  const cityLabel = toPdfAscii(futurePlan.preferredCity || 'Any');
  const budgetLabel = BUDGET_LABELS_PDF[futurePlan.budget] || 'Flexible budget';
  const metaLine = `Preferred City: ${cityLabel}  |  Budget: ${budgetLabel}  |  Scholarship: ${
    futurePlan.scholarshipNeed ? 'Yes' : 'No'
  }  |  Hostel: ${futurePlan.hostelNeed ? 'Yes' : 'No'}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.3);
  const metaLines = doc.splitTextToSize(metaLine, contentWidth - 8);
  const profileBoxHeight = 9.5 + metaLines.length * 3.8;

  doc.setFillColor(...SLATE_50);
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, profileBoxHeight, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...SLATE_900);
  doc.text(`Student First Name: ${displayFirstName}  (${typeHeaderLabel})`, marginX + 4, y + 5.6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_700);
  doc.text(metaLines, marginX + 4, y + 10.6);

  y += profileBoxHeight + (isQuick ? 5 : 6);

  if (isQuick) {
    // STRICT ONE-PAGE QUICK SUMMARY LAYOUT (ZERO EXACT PERCENTAGES)
    drawSectionHeading('Top 3 Recommended Programmes (Indicative)');
    const top3 = result.topRecommendations.slice(0, 3);

    top3.forEach((rec, idx) => {
      const titleText = `#${idx + 1} ${toPdfAscii(rec.programmeName)}`;
      const metaText = toPdfAscii(
        `School of ${rec.school} | ${rec.degreeLevel} | Duration: ${rec.duration}`,
      );
      const feeText = toPdfAscii(
        `2026-27 Fee: ${rec.feePerYearDisplay} (confirm with admissions)`,
      );
      const eligBadgeText = `Eligibility: ${toPdfAscii(rec.eligibilityStatus)}`;
      const eligReasonText = rec.eligibilityReasons.length
        ? toPdfAscii(rec.eligibilityReasons[0])
        : '';
      const reasonText = toPdfAscii(`Why it fits: ${rec.oneLineReason}`);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      const titleLines = doc.splitTextToSize(titleText, contentWidth - 38).slice(0, 2);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      const metaLinesRec = doc.splitTextToSize(metaText, contentWidth - 38).slice(0, 1);
      const feeLinesRec = doc.splitTextToSize(feeText, contentWidth - 10).slice(0, 1);
      const eligLinesRec = doc.splitTextToSize(eligBadgeText, contentWidth - 12).slice(0, 1);
      const eligReasonLinesRec = eligReasonText
        ? doc.splitTextToSize(eligReasonText, contentWidth - 10).slice(0, 2)
        : [];
      const reasonLinesRec = doc.splitTextToSize(reasonText, contentWidth - 10).slice(0, 2);

      const cardHeight =
        5.5 +
        titleLines.length * 4.4 +
        metaLinesRec.length * 3.8 +
        feeLinesRec.length * 3.8 +
        1.5 +
        6.5 +
        (eligReasonLinesRec.length ? eligReasonLinesRec.length * 3.6 + 1 : 0) +
        reasonLinesRec.length * 3.8 +
        4.5;

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.35);
      doc.rect(marginX, y, contentWidth, cardHeight, 'FD');

      doc.setFillColor(...NAVY);
      doc.rect(marginX, y, 2, cardHeight, 'F');

      // Fit level pill box (NO %)
      const fitBoxFill: [number, number, number] =
        rec.fitLevel === 'Strong fit'
          ? [209, 250, 229]
          : rec.fitLevel === 'Good fit'
            ? [224, 242, 254]
            : [241, 245, 249];
      const fitBoxText: [number, number, number] =
        rec.fitLevel === 'Strong fit'
          ? [6, 95, 70]
          : rec.fitLevel === 'Good fit'
            ? [7, 89, 133]
            : [51, 65, 85];
      doc.setFillColor(...fitBoxFill);
      doc.setDrawColor(...GOLD);
      doc.rect(marginX + contentWidth - 31, y + 3, 27, 9.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...fitBoxText);
      doc.text(toPdfAscii(rec.fitLevel), marginX + contentWidth - 17.5, y + 8.8, {
        align: 'center',
      });

      let cy = y + 5.5;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...SLATE_900);
      doc.text(titleLines, marginX + 5, cy);
      cy += titleLines.length * 4.4;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_700);
      doc.text(metaLinesRec, marginX + 5, cy);
      cy += metaLinesRec.length * 3.8;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_900);
      doc.text(feeLinesRec, marginX + 5, cy);
      cy += feeLinesRec.length * 3.8 + 1.5;

      const eligColors = getEligibilityColors(rec.eligibilityStatus);
      doc.setFillColor(...eligColors.fill);
      doc.rect(marginX + 5, cy - 2.8, contentWidth - 10, 6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...eligColors.text);
      doc.text(eligLinesRec, marginX + 7, cy + 1);
      cy += 6.5;

      if (eligReasonLinesRec.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.7);
        doc.setTextColor(...SLATE_500);
        doc.text(eligReasonLinesRec, marginX + 5, cy);
        cy += eligReasonLinesRec.length * 3.6 + 1;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...SLATE_900);
      doc.text(reasonLinesRec, marginX + 5, cy);

      y += cardHeight + 3;
    });

    if (result.flaggedIneligibleProgrammes.length > 0) {
      const excludedNames = result.flaggedIneligibleProgrammes
        .slice(0, 4)
        .map((p) => p.programmeName)
        .join(', ');
      const excludedNote = toPdfAscii(
        `Excluded by eligibility criteria (${result.flaggedIneligibleProgrammes.length}): ${excludedNames}${
          result.flaggedIneligibleProgrammes.length > 4 ? '...' : ''
        }`,
      );
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      const exLines = doc.splitTextToSize(excludedNote, contentWidth - 8).slice(0, 2);
      const exH = 4 + exLines.length * 3.6;
      if (y + exH + 22 < pageHeight - 16) {
        doc.setFillColor(255, 241, 242);
        doc.setDrawColor(244, 63, 94);
        doc.rect(marginX, y, contentWidth, exH, 'FD');
        doc.setTextColor(159, 18, 57);
        doc.text(exLines, marginX + 4, y + 4.4);
        y += exH + 3;
      }
    }

    // Upgrade Recommendation Banner
    const upgradeBannerLines = doc.splitTextToSize(
      toPdfAscii(`${QUICK_UPGRADE_BANNER}. Confirm all fees & eligibility with KRMU Admissions (${HELPLINE_NUMBER}).`),
      contentWidth - 8,
    );
    const upH = 5 + upgradeBannerLines.length * 4;
    doc.setFillColor(239, 246, 255);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentWidth, upH, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...NAVY);
    doc.text(upgradeBannerLines, marginX + 4, y + 5);

    // Single-page Footer
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, marginX + contentWidth, pageHeight - 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.text('Guidance tool, not a clinical or official test.', marginX, pageHeight - 9.5);
    doc.text('K.R. Mangalam University | Page 1 of 1', marginX + contentWidth, pageHeight - 9.5, {
      align: 'right',
    });

    const blob = doc.output('blob');
    return { blob, fileName };
  }

  // 4. Key Strengths
  const strengths = (narrative?.strengths?.length ? narrative.strengths : getRuleBasedStrengths(result)).map(
    toPdfAscii,
  );
  drawSectionHeading('1. Key Strengths');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...SLATE_700);
  for (const strength of strengths) {
    const wrapped = doc.splitTextToSize(`- ${strength}`, contentWidth - 2);
    ensureSpace(wrapped.length * 4.2 + 2);
    doc.text(wrapped, marginX + 1, y);
    y += wrapped.length * 4.2 + 1.5;
  }
  y += 3;

  // 5. Aptitude Bars by Area
  drawSectionHeading('2. Aptitude by Area');
  for (const area of result.aptitudeByArea) {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_900);
    doc.text(toPdfAscii(area.label), marginX, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(`${area.percent}% (${area.correct}/${area.total})`, marginX + contentWidth, y, {
      align: 'right',
    });
    y += 2;

    doc.setFillColor(...SLATE_200);
    doc.rect(marginX, y, contentWidth, 3.6, 'F');

    const fillWidth = Math.max(2, (Math.min(100, Math.max(0, area.percent)) / 100) * contentWidth);
    doc.setFillColor(...NAVY);
    doc.rect(marginX, y, fillWidth, 3.6, 'F');
    y += 8.2;
  }
  y += 2;

  // 6. Interest Profile Bars
  drawSectionHeading('3. Interest Profile');
  for (const item of result.interestProfile) {
    ensureSpace(12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_900);
    doc.text(toPdfAscii(item.dimension), marginX, y);

    doc.setTextColor(146, 64, 14);
    doc.text(
      `${item.percent}% (${item.rawCount}/${item.appearances})`,
      marginX + contentWidth,
      y,
      { align: 'right' },
    );
    y += 2;

    doc.setFillColor(...SLATE_200);
    doc.rect(marginX, y, contentWidth, 3.6, 'F');

    const fillWidth = Math.max(2, (Math.min(100, Math.max(0, item.percent)) / 100) * contentWidth);
    doc.setFillColor(...GOLD);
    doc.rect(marginX, y, fillWidth, 3.6, 'F');
    y += 8.2;
  }

  ensureSpace(8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_500);
  doc.text(
    toPdfAscii(
      `Work preferences: ${result.preferenceProfile.creativeVsStructured} | ${result.preferenceProfile.leaderVsSpecialist}`,
    ),
    marginX,
    y,
  );
  y += 7;

  // 7. Work-Style Indicators (High, Medium, Low)
  drawSectionHeading('4. Work-Style Indicators (Qualitative - No Total Score)');
  for (const ws of result.workStyleIndicators) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const descLines = doc.splitTextToSize(toPdfAscii(ws.description), contentWidth - 8);
    const cardHeight = 9 + descLines.length * 3.8;
    ensureSpace(cardHeight + 3);

    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.rect(marginX, y, contentWidth, cardHeight, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...SLATE_900);
    doc.text(toPdfAscii(ws.label), marginX + 4, y + 5.5);

    const badgeColors = getWorkStyleLevelColors(ws.level);
    const badgeLabel = ws.level.toUpperCase();
    const badgeW = 20;
    const badgeX = marginX + contentWidth - badgeW - 4;
    doc.setFillColor(...badgeColors.fill);
    doc.rect(badgeX, y + 2, badgeW, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...badgeColors.text);
    doc.text(badgeLabel, badgeX + badgeW / 2, y + 5.4, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_700);
    doc.text(descLines, marginX + 4, y + 10.5);

    y += cardHeight + 3;
  }
  y += 3;

  // 8. Top 3 Eligible Programme Recommendations
  const top3 = result.topRecommendations.slice(0, 3);
  const narrativeMap = new Map(
    (narrative?.programmeNarratives ?? []).map((item) => [item.programmeId, item]),
  );

  // Ensure heading + at least part of top card don't sit orphaned at page bottom
  ensureSpace(48);
  drawSectionHeading('5. Top 3 Programme Recommendations');

  top3.forEach((rec, idx) => {
    const progNar = narrativeMap.get(rec.programmeId);
    const titleText = `#${idx + 1} ${toPdfAscii(rec.programmeName)}`;
    const metaText = toPdfAscii(
      `School of ${rec.school}  |  ${rec.degreeLevel}  |  Duration: ${rec.duration}`,
    );
    const feeText = toPdfAscii(
      `2026-27 Fee: ${rec.feePerYearDisplay} (Confirm with admissions; fees subject to revision)`,
    );
    const eligBadgeText = `Eligibility: ${toPdfAscii(rec.eligibilityStatus)}`;
    const eligReasonsText = rec.eligibilityReasons.length
      ? toPdfAscii(rec.eligibilityReasons.join(' '))
      : '';

    const reasonBullets: string[] = [];
    if (progNar) {
      reasonBullets.push(`Why it fits: ${toPdfAscii(progNar.whyItFits)}`);
      reasonBullets.push(`What to work on: ${toPdfAscii(progNar.whatToWorkOn)}`);
    } else {
      for (const factor of rec.breakdown.contributingFactors.slice(0, 4)) {
        reasonBullets.push(`- ${toPdfAscii(factor)}`);
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    const titleLines = doc.splitTextToSize(titleText, contentWidth - 36);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const metaLines = doc.splitTextToSize(metaText, contentWidth - 36);
    const feeLines = doc.splitTextToSize(feeText, contentWidth - 8);
    const eligLines = doc.splitTextToSize(eligBadgeText, contentWidth - 12);
    const eligReasonLines = eligReasonsText
      ? doc.splitTextToSize(eligReasonsText, contentWidth - 8)
      : [];

    const wrappedReasons: string[][] = reasonBullets.map((item) =>
      doc.splitTextToSize(item, contentWidth - 12),
    );
    const reasonsLineCount = wrappedReasons.reduce((sum, lines) => sum + lines.length, 0);

    const cardHeight =
      6 + // top pad
      titleLines.length * 4.6 +
      metaLines.length * 4 +
      feeLines.length * 4 +
      2 +
      (eligLines.length * 4 + 3) + // eligibility strip
      (eligReasonLines.length ? eligReasonLines.length * 3.8 + 1.5 : 0) +
      4 + // reasons heading
      reasonsLineCount * 3.9 +
      wrappedReasons.length * 1 +
      6; // bottom pad

    ensureSpace(cardHeight + 4);

    // Card outline
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.35);
    doc.rect(marginX, y, contentWidth, cardHeight, 'FD');

    // Left accent strip
    doc.setFillColor(...NAVY);
    doc.rect(marginX, y, 2, cardHeight, 'F');

    // Right Match Score badge
    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...GOLD);
    doc.rect(marginX + contentWidth - 28, y + 3.5, 24, 12, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(`${rec.matchPercentage ?? 0}%`, marginX + contentWidth - 16, y + 9.5, { align: 'center' });
    doc.setFontSize(7);
    doc.setTextColor(...SLATE_500);
    doc.text('MATCH', marginX + contentWidth - 16, y + 13.5, { align: 'center' });

    let cy = y + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...SLATE_900);
    doc.text(titleLines, marginX + 5, cy);
    cy += titleLines.length * 4.6;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_700);
    doc.text(metaLines, marginX + 5, cy);
    cy += metaLines.length * 4;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text(feeLines, marginX + 5, cy);
    cy += feeLines.length * 4 + 2;

    // Eligibility strip
    const eligColors = getEligibilityColors(rec.eligibilityStatus);
    const eligBoxH = eligLines.length * 4 + 3;
    doc.setFillColor(...eligColors.fill);
    doc.rect(marginX + 5, cy - 3, contentWidth - 10, eligBoxH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...eligColors.text);
    doc.text(eligLines, marginX + 7, cy + 0.5);
    cy += eligBoxH + 1;

    if (eligReasonLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...SLATE_700);
      doc.text(eligReasonLines, marginX + 5, cy);
      cy += eligReasonLines.length * 3.8 + 1.5;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...NAVY);
    doc.text('Match Reasons:', marginX + 5, cy + 1);
    cy += 4.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...SLATE_700);
    for (const lines of wrappedReasons) {
      doc.text(lines, marginX + 6, cy);
      cy += lines.length * 3.9 + 1;
    }

    y += cardHeight + 4;
  });

  // 9. Recommended Next Steps & Scholarship Note
  const nextSteps = (
    narrative?.nextSteps?.length ? narrative.nextSteps : getFallbackNextSteps(result, futurePlan)
  ).map(toPdfAscii);

  drawSectionHeading('6. Next Steps & Scholarship Note');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...SLATE_700);
  nextSteps.forEach((step, idx) => {
    const wrapped = doc.splitTextToSize(`${idx + 1}. ${step}`, contentWidth - 2);
    ensureSpace(wrapped.length * 4.2 + 2);
    doc.text(wrapped, marginX + 1, y);
    y += wrapped.length * 4.2 + 1.8;
  });
  y += 2;

  // Scholarship Box
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  const scholTitle = toPdfAscii(GROUNDED_SCHOLARSHIP_NOTE.title);
  const scholBody = toPdfAscii(
    `${GROUNDED_SCHOLARSHIP_NOTE.summary} ${GROUNDED_SCHOLARSHIP_NOTE.disclaimer}`,
  );
  const scholLines = doc.splitTextToSize(scholBody, contentWidth - 8);
  const scholHeight = 9 + scholLines.length * 3.8;
  ensureSpace(scholHeight + 4);
  doc.setFillColor(253, 247, 232);
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.3);
  doc.rect(marginX, y, contentWidth, scholHeight, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(scholTitle, marginX + 4, y + 5.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_700);
  doc.text(scholLines, marginX + 4, y + 9.8);
  y += scholHeight + 5;

  // 10. Official Sources & Final Disclaimer
  drawSectionHeading('7. Official Sources & Verification');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_700);
  for (const src of ASSESSMENT_REPORT_SOURCES) {
    const line = toPdfAscii(`- ${src.label}: ${src.url}`);
    const wrapped = doc.splitTextToSize(line, contentWidth - 2);
    ensureSpace(wrapped.length * 4 + 1.5);
    doc.text(wrapped, marginX + 1, y);
    y += wrapped.length * 4 + 1.5;
  }
  ensureSpace(8);
  doc.text(`- KRMU Admissions Helpline: ${HELPLINE_NUMBER}`, marginX + 1, y);
  y += 7;

  // Closing Disclaimer
  ensureSpace(14);
  doc.setFillColor(254, 243, 199);
  doc.setDrawColor(217, 119, 6);
  doc.rect(marginX, y, contentWidth, 11, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(146, 64, 14);
  doc.text(disclaimerLines, marginX + 4, y + 4.8);

  // Page Footers on every page
  const totalPages = doc.getNumberOfPages();
  for (let pageNum = 1; pageNum <= totalPages; pageNum += 1) {
    doc.setPage(pageNum);
    doc.setDrawColor(...SLATE_200);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 14, marginX + contentWidth, pageHeight - 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_500);
    doc.text('Guidance tool, not a clinical or official test.', marginX, pageHeight - 9.5);
    doc.text(
      `K.R. Mangalam University | Page ${pageNum} of ${totalPages}`,
      marginX + contentWidth,
      pageHeight - 9.5,
      { align: 'right' },
    );
  }

  const blob = doc.output('blob');
  return { blob, fileName };
}

export function detectSandboxDownloadRestriction(): string | null {
  try {
    const frame = window.frameElement;
    if (frame && frame.hasAttribute('sandbox')) {
      const tokens = (frame.getAttribute('sandbox') || '').toLowerCase().split(/\s+/);
      if (!tokens.includes('allow-downloads')) {
        return 'Embedded frame sandbox does not include allow-downloads.';
      }
    }
  } catch {
    // Cross-origin frame: frameElement access is blocked by browser SOP
  }
  return null;
}

export function triggerPdfBlobDownload(blob: Blob, fileName: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error('Download is only supported in a browser context.');
  }
  if (!blob || blob.size === 0) {
    throw new Error('Generated PDF Blob is empty.');
  }
  const sandboxError = detectSandboxDownloadRestriction();
  if (sandboxError) {
    throw new Error(sandboxError);
  }
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    throw new Error('Object URL creation is unavailable.');
  }

  const anchor = document.createElement('a');
  if (typeof anchor.download !== 'string') {
    throw new Error('Anchor download attribute is not supported by this browser.');
  }

  const objectUrl = URL.createObjectURL(blob);
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  try {
    anchor.click();
  } finally {
    document.body.removeChild(anchor);
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1500);
  }
}

export function buildPlainTextReportSummary(input: CareerReportExportInput): string {
  const { firstName, futurePlan, result, narrative, generatedAt = new Date() } = input;
  const isQuick = result.assessmentType === 'quick';
  const displayFirstName = (firstName || '').trim() || 'Student';
  const displayDate = formatEnglishDisplayDate(generatedAt);
  const top3 = result.topRecommendations.slice(0, 3);
  const narrativeMap = new Map(
    (narrative?.programmeNarratives ?? []).map((item) => [item.programmeId, item]),
  );
  const nextSteps = narrative?.nextSteps?.length
    ? narrative.nextSteps
    : getFallbackNextSteps(result, futurePlan);

  if (isQuick) {
    return [
      'K.R. MANGALAM UNIVERSITY (KRMU) - QUICK ASSESSMENT SUMMARY (INDICATIVE)',
      `Date: ${displayDate} | Student: ${displayFirstName} | Track: ${result.level} | Type: Quick Assessment (Indicative)`,
      `Notice: ${QUICK_INDICATIVE_LABEL}`,
      `Disclaimer: ${ASSESSMENT_GUIDANCE_DISCLAIMER}`,
      '',
      'TOP 3 PROGRAMME RECOMMENDATIONS:',
      ...top3.flatMap((rec, idx) => [
        `${idx + 1}. ${rec.programmeName} (${rec.fitLevel})`,
        `   School of ${rec.school} | Duration: ${rec.duration}`,
        `   2026-27 Fee: ${rec.feePerYearDisplay} (confirm with admissions)`,
        `   Eligibility: ${rec.eligibilityStatus}`,
        `   Reason: ${rec.oneLineReason}`,
      ]),
      '',
      `Recommendation: ${QUICK_UPGRADE_BANNER}.`,
      `Admissions Helpline: ${HELPLINE_NUMBER}`,
    ].join('\n');
  }

  const lines: string[] = [
    'K.R. MANGALAM UNIVERSITY (KRMU) - DETAILED CAREER-FIT ASSESSMENT REPORT',
    `Date: ${displayDate} | Student: ${displayFirstName} | Track: ${result.level} | Type: Detailed Assessment`,
    `Disclaimer: ${ASSESSMENT_GUIDANCE_DISCLAIMER}`,
    '',
    'APTITUDE BY AREA:',
    ...result.aptitudeByArea.map(
      (a) => `- ${a.label}: ${a.percent}% (${a.correct}/${a.total})`,
    ),
    '',
    'INTEREST PROFILE:',
    ...result.interestProfile.map(
      (i) => `- ${i.dimension}: ${i.percent}% (${i.rawCount}/${i.appearances})`,
    ),
    '',
    'WORK-STYLE INDICATORS (Qualitative - No Total Score):',
    ...result.workStyleIndicators.map(
      (w) => `- ${w.label}: ${w.level.toUpperCase()} - ${w.description}`,
    ),
    '',
    'TOP 3 PROGRAMME RECOMMENDATIONS:',
    ...top3.flatMap((rec, idx) => {
      const progNar = narrativeMap.get(rec.programmeId);
      const reasons = progNar
        ? [`Why it fits: ${progNar.whyItFits}`, `What to work on: ${progNar.whatToWorkOn}`]
        : rec.breakdown.contributingFactors;
      return [
        `${idx + 1}. ${rec.programmeName} (${rec.matchPercentage ?? 0}% Match)`,
        `   School of ${rec.school} | Duration: ${rec.duration}`,
        `   2026-27 Fee: ${rec.feePerYearDisplay} (Confirm with admissions; fees subject to revision)`,
        `   Eligibility: ${rec.eligibilityStatus}`,
        ...reasons.map((r) => `   - ${r}`),
      ];
    }),
    '',
    'NEXT STEPS:',
    ...nextSteps.map((s, i) => `${i + 1}. ${s}`),
    '',
    'SOURCES:',
    ...ASSESSMENT_REPORT_SOURCES.map((s) => `- ${s.label}: ${s.url}`),
    `- Admissions Helpline: ${HELPLINE_NUMBER}`,
  ];

  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableReportHtml(input: CareerReportExportInput): string {
  const { firstName, futurePlan, result, narrative, generatedAt = new Date() } = input;
  const isQuick = result.assessmentType === 'quick';
  const displayFirstName = escapeHtml((firstName || '').trim() || 'Student');
  const displayDate = escapeHtml(formatEnglishDisplayDate(generatedAt));
  const top3 = result.topRecommendations.slice(0, 3);
  const narrativeMap = new Map(
    (narrative?.programmeNarratives ?? []).map((item) => [item.programmeId, item]),
  );
  const nextSteps = narrative?.nextSteps?.length
    ? narrative.nextSteps
    : getFallbackNextSteps(result, futurePlan);

  const aptitudeHtml = result.aptitudeByArea
    .map(
      (a) => `
        <div class="bar-row">
          <div class="bar-meta"><span>${escapeHtml(a.label)}</span><strong>${a.percent}% (${a.correct}/${a.total})</strong></div>
          <div class="bar-track"><div class="bar-fill-navy" style="width:${Math.max(3, a.percent)}%"></div></div>
        </div>`,
    )
    .join('');

  const interestHtml = result.interestProfile
    .map(
      (i) => `
        <div class="bar-row">
          <div class="bar-meta"><span>${escapeHtml(i.dimension)}</span><strong>${i.percent}% (${i.rawCount}/${i.appearances})</strong></div>
          <div class="bar-track"><div class="bar-fill-gold" style="width:${Math.max(3, i.percent)}%"></div></div>
        </div>`,
    )
    .join('');

  const workStyleHtml = result.workStyleIndicators
    .map(
      (w) => `
        <div class="ws-card">
          <div class="ws-head"><strong>${escapeHtml(w.label)}</strong><span class="badge badge-${w.level}">${escapeHtml(w.level.toUpperCase())}</span></div>
          <p>${escapeHtml(w.description)}</p>
        </div>`,
    )
    .join('');

  const top3Html = top3
    .map((rec, idx) => {
      if (isQuick) {
        return `
        <div class="prog-card">
          <div class="prog-head">
            <div>
              <h3>#${idx + 1} ${escapeHtml(rec.programmeName)}</h3>
              <p class="muted">School of ${escapeHtml(rec.school)} · ${escapeHtml(rec.degreeLevel)} · Duration: ${escapeHtml(rec.duration)}</p>
              <p><strong>2026-27 Fee:</strong> ${escapeHtml(rec.feePerYearDisplay)} <span class="muted">(confirm with admissions)</span></p>
            </div>
            <div class="match-box"><strong>${escapeHtml(rec.fitLevel)}</strong><span>Fit Level</span></div>
          </div>
          <p class="elig"><strong>Eligibility:</strong> ${escapeHtml(rec.eligibilityStatus)}</p>
          ${rec.eligibilityReasons.length ? `<p class="muted">${escapeHtml(rec.eligibilityReasons[0])}</p>` : ''}
          <div class="reasons"><p><strong>Reason:</strong> ${escapeHtml(rec.oneLineReason)}</p></div>
        </div>`;
      }

      const progNar = narrativeMap.get(rec.programmeId);
      const reasonsHtml = progNar
        ? `<p><strong>Why it fits:</strong> ${escapeHtml(progNar.whyItFits)}</p><p><strong>What to work on:</strong> ${escapeHtml(progNar.whatToWorkOn)}</p>`
        : `<ul>${rec.breakdown.contributingFactors.map((f) => `<li>${escapeHtml(f)}</li>`).join('')}</ul>`;
      return `
        <div class="prog-card">
          <div class="prog-head">
            <div>
              <h3>#${idx + 1} ${escapeHtml(rec.programmeName)}</h3>
              <p class="muted">School of ${escapeHtml(rec.school)} · ${escapeHtml(rec.degreeLevel)} · Duration: ${escapeHtml(rec.duration)}</p>
              <p><strong>2026-27 Fee:</strong> ${escapeHtml(rec.feePerYearDisplay)} <span class="muted">(Confirm with admissions; fees subject to revision)</span></p>
            </div>
            <div class="match-box"><strong>${rec.matchPercentage ?? 0}%</strong><span>Match</span></div>
          </div>
          <p class="elig"><strong>Eligibility:</strong> ${escapeHtml(rec.eligibilityStatus)}</p>
          ${rec.eligibilityReasons.length ? `<p class="muted">${escapeHtml(rec.eligibilityReasons.join(' '))}</p>` : ''}
          <div class="reasons">${reasonsHtml}</div>
        </div>`;
    })
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KRMU Career-Fit ${isQuick ? 'Quick' : 'Detailed'} Report — ${displayFirstName}</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: #0f172a; margin: 0; padding: 24px; background: #f8fafc; line-height: 1.5; }
    .container { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 12px; padding: 24px; }
    .print-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; padding: 12px 16px; background: #122b59; color: #fff; border-radius: 8px; }
    .print-btn { background: #c9972c; color: #0f172a; border: 0; border-radius: 6px; padding: 8px 14px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .header { background: #122b59; color: #fff; padding: 18px; border-radius: 8px; border-bottom: 4px solid #c9972c; margin-bottom: 14px; }
    .header small { color: #f6d47a; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; }
    .header h1 { margin: 4px 0 0; font-size: 20px; }
    .disclaimer { background: #fef3c7; border: 1px solid #d97706; color: #92400e; padding: 10px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; margin-bottom: 14px; }
    .indicative { background: #e0f2fe; border: 1px solid #0284c7; color: #075985; padding: 10px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; margin-bottom: 14px; }
    .meta-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; font-size: 13px; margin-bottom: 18px; }
    h2 { color: #122b59; font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 2px solid #c9972c; padding-bottom: 4px; margin: 20px 0 10px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    @media (max-width: 640px) { .grid { grid-template-columns: 1fr; } }
    .bar-row { margin-bottom: 10px; }
    .bar-meta { display: flex; justify-content: space-between; font-size: 12px; margin-bottom: 4px; }
    .bar-track { height: 10px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
    .bar-fill-navy { height: 100%; background: #122b59; }
    .bar-fill-gold { height: 100%; background: #c9972c; }
    .ws-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; font-size: 12px; background: #f8fafc; }
    .ws-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
    .badge { padding: 2px 7px; border-radius: 4px; font-size: 10px; font-weight: 700; }
    .badge-high { background: #d1fae5; color: #065f46; }
    .badge-medium { background: #e0f2fe; color: #075985; }
    .badge-low { background: #e2e8f0; color: #334155; }
    .prog-card { border: 1px solid #cbd5e1; border-left: 4px solid #122b59; border-radius: 8px; padding: 14px; margin-bottom: 12px; break-inside: avoid; font-size: 13px; }
    .prog-head { display: flex; justify-content: space-between; gap: 12px; align-items: flex-start; }
    .prog-head h3 { margin: 0 0 4px; font-size: 15px; }
    .match-box { text-align: center; border: 1px solid #c9972c; background: #fdf7e8; padding: 6px 10px; border-radius: 6px; min-width: 72px; }
    .match-box strong { display: block; font-size: 14px; color: #122b59; }
    .match-box span { font-size: 10px; text-transform: uppercase; color: #64748b; }
    .muted { color: #475569; font-size: 12px; }
    .elig { margin: 6px 0; font-size: 12px; }
    .reasons { background: #f8fafc; border-radius: 6px; padding: 8px 10px; font-size: 12px; }
    ul, ol { margin: 6px 0; padding-left: 18px; font-size: 12px; }
    @media print {
      body { background: #fff; padding: 0; }
      .container { border: 0; padding: 0; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="print-bar">
      <span>Printable Career-Fit ${isQuick ? 'Quick Summary' : 'Detailed Report'}</span>
      <button type="button" class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    </div>

    <div class="header">
      <small>K.R. Mangalam University (KRMU) · Sohna Road, Gurugram</small>
      <h1>${isQuick ? 'Quick Assessment Summary (Indicative)' : 'Detailed Career-Fit Guidance Report'}</h1>
      <div style="font-size:12px;margin-top:4px;color:#e2e8f0;">Date: ${displayDate} · Track: ${escapeHtml(result.level)} · Type: ${isQuick ? 'Quick Assessment (Indicative)' : 'Detailed Assessment'}</div>
    </div>

    <div class="disclaimer">${escapeHtml(ASSESSMENT_GUIDANCE_DISCLAIMER)}</div>
    ${isQuick ? `<div class="indicative">${escapeHtml(QUICK_INDICATIVE_LABEL)}</div>` : ''}

    <div class="meta-box">
      <strong>Student First Name:</strong> ${displayFirstName} &nbsp;|&nbsp;
      <strong>Preferred City:</strong> ${escapeHtml(futurePlan.preferredCity || 'Any')} &nbsp;|&nbsp;
      <strong>Budget:</strong> ${escapeHtml(BUDGET_LABELS_PDF[futurePlan.budget] || 'Flexible')}
    </div>

    ${
      isQuick
        ? `<h2>Top 3 Programme Recommendations (Indicative)</h2>
           ${top3Html}
           <div class="indicative">${escapeHtml(QUICK_UPGRADE_BANNER)}. Admissions Helpline: ${escapeHtml(HELPLINE_NUMBER)}</div>`
        : `<div class="grid">
            <div>
              <h2>Aptitude by Area</h2>
              ${aptitudeHtml}
            </div>
            <div>
              <h2>Interest Profile</h2>
              ${interestHtml}
            </div>
          </div>

          <h2>Work-Style Indicators (Qualitative — No Total Score)</h2>
          <div class="grid">${workStyleHtml}</div>

          <h2>Top 3 Programme Recommendations</h2>
          ${top3Html}

          <h2>Next Steps &amp; Sources</h2>
          <ol>${nextSteps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
          <p class="muted"><strong>${escapeHtml(GROUNDED_SCHOLARSHIP_NOTE.title)}:</strong> ${escapeHtml(GROUNDED_SCHOLARSHIP_NOTE.summary)} ${escapeHtml(GROUNDED_SCHOLARSHIP_NOTE.disclaimer)}</p>
          <ul>
            ${ASSESSMENT_REPORT_SOURCES.map((s) => `<li>${escapeHtml(s.label)}: ${escapeHtml(s.url)}</li>`).join('')}
            <li>Admissions Helpline: ${escapeHtml(HELPLINE_NUMBER)}</li>
          </ul>`
    }

    <div class="disclaimer" style="margin-top:16px;">${escapeHtml(ASSESSMENT_GUIDANCE_DISCLAIMER)}</div>
  </div>
</body>
</html>`;
}
