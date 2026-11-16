import {
  TRACKER_STAGES,
  getChecklistItemsForLevel,
  getItemStatus,
  getWhatComesNext,
  type AdmissionChecklistTrackerState,
} from '../data/admissionChecklistTracker';

function toPdfSafeAscii(text: string): string {
  return text
    .replace(/₹/g, 'Rs. ')
    .replace(/[–—]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfString(text: string): string {
  return toPdfSafeAscii(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const safe = toPdfSafeAscii(text);
  if (!safe) return [];
  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a single-page valid PDF 1.4 document with Helvetica fonts containing
 * the student's personalised Admission Checklist & Self-Tracker.
 */
export function buildChecklistPdfBytes(
  state: AdmissionChecklistTrackerState,
): Uint8Array {
  const items = getChecklistItemsForLevel(state.programmeLevel);
  const progress = getWhatComesNext(state.completedStages);
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const ops: string[] = [];
  const pageWidth = 595; // A4 width in pt
  const marginX = 42;
  let y = 800; // Start near top of A4 (842pt)

  const addText = (
    text: string,
    x: number,
    yPos: number,
    font: 'F1' | 'F2',
    size: number,
    rgb: [number, number, number] = [0.1, 0.14, 0.2],
  ) => {
    ops.push(
      `BT /${font} ${size} Tf ${rgb[0]} ${rgb[1]} ${rgb[2]} rg 1 0 0 1 ${x} ${yPos} Tm (${escapePdfString(text)}) Tj ET`,
    );
  };

  const addLine = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rgb: [number, number, number] = [0.85, 0.87, 0.9],
    width = 0.75,
  ) => {
    ops.push(
      `q ${width} w ${rgb[0]} ${rgb[1]} ${rgb[2]} RG ${x1} ${y1} m ${x2} ${y2} l S Q`,
    );
  };

  // Top Header Bar
  ops.push(`q 0.047 0.137 0.251 rg ${marginX} ${y - 38} ${pageWidth - marginX * 2} 46 re f Q`);
  addText('K.R. Mangalam University (KRMU)', marginX + 12, y - 12, 'F2', 13, [1, 1, 1]);
  addText(
    'Personalised Admission Checklist & Self-Tracker',
    marginX + 12,
    y - 28,
    'F1',
    9.5,
    [0.95, 0.85, 0.55],
  );
  y -= 56;

  // Profile summary line
  const progPart = state.programmeName.trim()
    ? ` | Programme: ${state.programmeName.trim()}`
    : '';
  addText(
    `Programme Level: ${state.programmeLevel}${progPart} | Saved: ${generatedOn}`,
    marginX,
    y,
    'F2',
    9.5,
    [0.047, 0.137, 0.251],
  );
  y -= 14;
  addText(
    'Official Admissions Portal: https://admissions.krmangalam.edu.in  |  Helpline: 011 4888 4888',
    marginX,
    y,
    'F1',
    8.5,
    [0.35, 0.4, 0.48],
  );
  y -= 10;
  addLine(marginX, y, pageWidth - marginX, y);
  y -= 18;

  // Section 1: Document Checklist
  addText(
    `1. Document Checklist (${state.programmeLevel})`,
    marginX,
    y,
    'F2',
    11.5,
    [0.047, 0.137, 0.251],
  );
  y -= 13;
  addText(
    'Typical documents; confirm the final list with admissions.',
    marginX,
    y,
    'F1',
    8.5,
    [0.55, 0.38, 0.08],
  );
  y -= 14;

  for (const item of items) {
    const status = getItemStatus(state, item.id);
    const marker =
      status === 'Uploaded to the official portal'
        ? '[U]'
        : status === 'Pending verification'
          ? '[P]'
          : '[ ]';
    const statusColor: [number, number, number] =
      status === 'Uploaded to the official portal'
        ? [0.08, 0.45, 0.24]
        : status === 'Pending verification'
          ? [0.65, 0.4, 0.05]
          : [0.45, 0.48, 0.55];

    addText(`${marker} ${item.label}`, marginX + 4, y, 'F1', 9.5, [0.1, 0.14, 0.2]);
    addText(status, 365, y, 'F2', 8.5, statusColor);
    y -= 15;
    addLine(marginX, y + 4, pageWidth - marginX, y + 4, [0.92, 0.93, 0.95], 0.5);
  }

  y -= 12;

  // Section 2: Personal Admission Tracker
  addText(
    `2. Admission Progress Tracker (${progress.completedCount} of ${progress.totalCount} stages marked done - ${progress.percent}%)`,
    marginX,
    y,
    'F2',
    11.5,
    [0.047, 0.137, 0.251],
  );
  y -= 13;
  addText(
    'This is your own tracker, not your official application status.',
    marginX,
    y,
    'F2',
    8.5,
    [0.65, 0.2, 0.2],
  );
  y -= 16;

  for (let idx = 0; idx < TRACKER_STAGES.length; idx += 1) {
    const stage = TRACKER_STAGES[idx];
    const done = Boolean(state.completedStages[stage.id]);
    const box = done ? '[x]' : '[ ]';
    addText(
      `${box} ${idx + 1}. ${stage.label}`,
      marginX + 4,
      y,
      done ? 'F2' : 'F1',
      9.5,
      done ? [0.08, 0.45, 0.24] : [0.15, 0.18, 0.24],
    );
    addText(
      done ? 'Marked done by student' : 'Not marked done',
      385,
      y,
      'F1',
      8.5,
      done ? [0.08, 0.45, 0.24] : [0.45, 0.48, 0.55],
    );
    y -= 15;
  }

  y -= 10;

  // What comes next box
  const nextTitle = progress.allDone
    ? 'What comes next: All personal tracker stages marked done'
    : `What comes next: ${progress.nextStage?.label}`;
  const nextBody = progress.allDone
    ? 'Confirm your final onboarding and reporting instructions directly on admissions.krmangalam.edu.in or with the KRMU admissions office.'
    : progress.nextStage?.nextGuidance || '';
  const wrappedNext = wrapText(nextBody, 92);

  const boxHeight = 26 + wrappedNext.length * 12;
  ops.push(
    `q 0.97 0.975 0.985 rg ${marginX} ${y - boxHeight} ${pageWidth - marginX * 2} ${boxHeight} re f Q`,
  );
  ops.push(
    `q 0.8 0.84 0.89 RG 0.75 w ${marginX} ${y - boxHeight} ${pageWidth - marginX * 2} ${boxHeight} re S Q`,
  );

  addText(nextTitle, marginX + 10, y - 14, 'F2', 9.5, [0.047, 0.137, 0.251]);
  let nextY = y - 28;
  for (const line of wrappedNext) {
    addText(line, marginX + 10, nextY, 'F1', 8.5, [0.22, 0.26, 0.34]);
    nextY -= 12;
  }

  y -= boxHeight + 16;

  // Footer note
  addText(
    'Note: Stored locally in your browser. Check official status at https://admissions.krmangalam.edu.in',
    marginX,
    Math.max(30, y),
    'F1',
    8,
    [0.45, 0.48, 0.55],
  );

  const streamContent = ops.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function downloadAdmissionChecklistPdf(
  state: AdmissionChecklistTrackerState,
): void {
  const bytes = buildChecklistPdfBytes(state);
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const blob = new Blob([buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `krmu-admission-checklist-${state.programmeLevel.toLowerCase()}.pdf`;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadAdmissionChecklistHtml(
  state: AdmissionChecklistTrackerState,
): void {
  const items = getChecklistItemsForLevel(state.programmeLevel);
  const progress = getWhatComesNext(state.completedStages);
  const generatedOn = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const itemRows = items
    .map((item) => {
      const status = getItemStatus(state, item.id);
      return `<tr>
        <td><strong>${escapeHtml(item.label)}</strong>${item.note ? `<div class="note">${escapeHtml(item.note)}</div>` : ''}</td>
        <td><span class="status">${escapeHtml(status)}</span></td>
      </tr>`;
    })
    .join('\n');

  const stageRows = TRACKER_STAGES.map((stage, idx) => {
    const done = Boolean(state.completedStages[stage.id]);
    return `<tr>
      <td>${done ? '&#9745;' : '&#9744;'} ${idx + 1}. ${escapeHtml(stage.label)}</td>
      <td>${done ? 'Marked done' : 'Pending'}</td>
    </tr>`;
  }).join('\n');

  const nextHeading = progress.allDone
    ? 'All personal tracker stages marked done'
    : `Next stage: ${progress.nextStage?.label ?? ''}`;
  const nextText = progress.allDone
    ? 'Confirm your final onboarding and reporting instructions on admissions.krmangalam.edu.in or with the KRMU admissions office.'
    : progress.nextStage?.nextGuidance ?? '';

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>KRMU Admission Checklist &amp; Tracker (${escapeHtml(state.programmeLevel)})</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; max-width: 780px; margin: 24px auto; padding: 0 20px; line-height: 1.5; }
    header { background: #0c2340; color: #fff; padding: 16px 20px; border-radius: 10px; margin-bottom: 18px; }
    header h1 { margin: 0 0 4px; font-size: 19px; }
    header p { margin: 0; font-size: 12px; color: #f3d48b; }
    .meta { font-size: 12px; color: #475569; margin-bottom: 16px; display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    h2 { font-size: 15px; color: #0c2340; margin: 20px 0 4px; }
    .disclaimer { font-size: 12px; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; padding: 8px 12px; border-radius: 8px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 16px; font-size: 13px; }
    th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; color: #64748b; background: #f8fafc; }
    .note { font-size: 11px; color: #64748b; margin-top: 2px; }
    .status { font-weight: 600; font-size: 12px; }
    .next-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px 14px; font-size: 13px; }
    .actions { margin-bottom: 16px; }
    button { background: #0c2340; color: #fff; border: 0; padding: 8px 14px; border-radius: 8px; cursor: pointer; font-size: 13px; font-weight: 600; }
    @media print { .actions { display: none; } body { margin: 0; } }
  </style>
</head>
<body>
  <div class="actions">
    <button onclick="window.print()">Print / Save as PDF</button>
  </div>
  <header>
    <h1>K.R. Mangalam University — Admission Checklist &amp; Self-Tracker</h1>
    <p>Programme Level: ${escapeHtml(state.programmeLevel)}${state.programmeName.trim() ? ` · ${escapeHtml(state.programmeName.trim())}` : ''} · Saved ${escapeHtml(generatedOn)}</p>
  </header>
  <div class="meta">
    <span>Official portal: <a href="https://admissions.krmangalam.edu.in">admissions.krmangalam.edu.in</a></span>
    <span>Admissions Helpline: 011 4888 4888</span>
  </div>
  <h2>1. Document Checklist (${escapeHtml(state.programmeLevel)})</h2>
  <div class="disclaimer">Typical documents; confirm the final list with admissions.</div>
  <table>
    <thead><tr><th>Document</th><th>Status</th></tr></thead>
    <tbody>${itemRows}</tbody>
  </table>
  <h2>2. Personal Admission Tracker (${progress.completedCount} of ${progress.totalCount} marked done · ${progress.percent}%)</h2>
  <div class="disclaimer">This is your own tracker, not your official application status.</div>
  <table>
    <thead><tr><th>Stage</th><th>Your Progress</th></tr></thead>
    <tbody>${stageRows}</tbody>
  </table>
  <div class="next-box">
    <strong>What comes next — ${escapeHtml(nextHeading)}</strong>
    <p style="margin:6px 0 0;">${escapeHtml(nextText)}</p>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `krmu-admission-checklist-${state.programmeLevel.toLowerCase()}.html`;
  link.click();
  URL.revokeObjectURL(url);
}
