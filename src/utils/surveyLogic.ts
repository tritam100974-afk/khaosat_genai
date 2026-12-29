import {
  DistributionItem,
  LikertBreakdownItem,
  QUESTION_GROUPS,
  QuestionGroup,
  SurveyAnalytics,
  SurveyAnswers,
  SurveyQuestion,
  SurveyResponseRecord,
} from '../types/survey';

/**
 * Evaluate conditional visibility for a single question based on current answers.
 */
export function isQuestionVisible(question: SurveyQuestion, answers: SurveyAnswers): boolean {
  if (!question.active) return false;
  if (!question.condition) return true;

  const { questionCode, operator, value } = question.condition;
  const raw = answers[questionCode];
  if (raw === undefined || raw === null || raw === '') {
    return operator === 'notEquals' ? false : false;
  }

  if (operator === 'equals') {
    return String(raw) === value;
  }
  if (operator === 'notEquals') {
    return String(raw) !== value;
  }
  if (operator === 'includes') {
    if (Array.isArray(raw)) {
      return raw.includes(value);
    }
    return String(raw).includes(value);
  }
  return true;
}

/**
 * Check whether an answer value is considered populated.
 */
export function isAnswerFilled(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value);
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object') return Object.keys(value).length > 0;
  return false;
}

/**
 * Validate required visible questions in a given group.
 * Group G is always optional regardless of question flags.
 */
export function validateGroup(
  questions: SurveyQuestion[],
  group: QuestionGroup,
  answers: SurveyAnswers
): { valid: boolean; missingCodes: string[] } {
  if (group === 'G') {
    return { valid: true, missingCodes: [] };
  }
  const missingCodes: string[] = [];
  for (const q of questions) {
    if (q.group !== group) continue;
    if (!isQuestionVisible(q, answers)) continue;
    if (q.required && !isAnswerFilled(answers[q.code])) {
      missingCodes.push(q.code);
    }
  }
  return { valid: missingCodes.length === 0, missingCodes };
}

/**
 * Compute mean of numeric answers matching a predicate.
 */
function meanOf(values: number[]): number | null {
  if (values.length === 0) return null;
  const sum = values.reduce((acc, v) => acc + v, 0);
  return Number((sum / values.length).toFixed(2));
}

function toNumericLikert(value: unknown): number | null {
  if (typeof value === 'number' && value >= 1 && value <= 5) return value;
  if (typeof value === 'string') {
    const match = value.match(/^([1-5])/);
    if (match) return Number(match[1]);
  }
  return null;
}

/**
 * Compute derived summary scores for a single survey submission.
 */
export function computeResponseMetrics(
  questions: SurveyQuestion[],
  answers: SurveyAnswers
): {
  overallSatisfaction?: number;
  npsScore?: number;
  uiAvg?: number;
  contentAvg?: number;
  effectivenessAvg?: number;
} {
  const uiScores: number[] = [];
  const contentScores: number[] = [];
  const effScores: number[] = [];

  for (const q of questions) {
    if (q.type !== 'likert') continue;
    const score = toNumericLikert(answers[q.code]);
    if (score === null) continue;
    if (q.group === 'B') uiScores.push(score);
    if (q.group === 'C') contentScores.push(score);
    if (q.group === 'D') effScores.push(score);
  }

  const f1 = Number(answers['F1']);
  const f2 = Number(answers['F2']);

  return {
    overallSatisfaction: Number.isFinite(f1) && f1 >= 1 && f1 <= 5 ? f1 : undefined,
    npsScore: answers['F2'] !== undefined && answers['F2'] !== '' && Number.isFinite(f2) && f2 >= 0 && f2 <= 10 ? f2 : undefined,
    uiAvg: meanOf(uiScores) ?? undefined,
    contentAvg: meanOf(contentScores) ?? undefined,
    effectivenessAvg: meanOf(effScores) ?? undefined,
  };
}

/**
 * Generate a safe unique submission code (e.g., AILE-2026-K9F2M).
 */
export function generateSubmissionCode(seed = Math.random()): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  let val = Math.floor(seed * 1_000_000_000);
  for (let i = 0; i < 6; i++) {
    suffix += chars[val % chars.length];
    val = Math.floor(val / chars.length) + i * 7;
  }
  const year = new Date().getFullYear();
  return `AILE-${year}-${suffix}`;
}

/**
 * Extract clean keyword frequencies from Vietnamese open-ended feedback.
 */
const VIETNAMESE_STOPWORDS = new Set([
  'và', 'của', 'là', 'có', 'các', 'cho', 'được', 'trong', 'với', 'những',
  'này', 'khi', 'rất', 'hơn', 'nhiều', 'thêm', 'đã', 'để', 'về', 'tốt',
  'không', 'cần', 'thầy', 'cô', 'hệ', 'thống', 'mình', 'tôi', 'em', 'như',
  'cũng', 'nên', 'có', 'thể', 'bạn', 'hay', 'hoặc', 'một', 'nhưng', 'vì',
  'từ', 'đến', 'làm', 'lại', 'ra', 'vào', 'đó', 'thì', 'mà', 'còn', 'đều',
]);

function extractTopicKeywords(texts: string[], limit = 8): { keyword: string; count: number }[] {
  const counts = new Map<string, number>();
  const phraseBank = [
    'giải thích đáp án',
    'câu hỏi',
    'đề thi thử',
    'giao diện',
    'điện thoại',
    'laptop',
    'tiến độ',
    'ví dụ minh họa',
    'tốc độ',
    'chủ đề',
    'tài liệu',
    'tự học',
    'hệ thống hóa',
    'bấm giờ',
    'phần yếu',
    'dễ hiểu',
    'rõ ràng',
    'ổn định',
    'tìm kiếm',
    'cập nhật',
    'ai có trách nhiệm',
    'prompt',
    'tình huống thực tế',
    'kết quả',
  ];

  for (const raw of texts) {
    const normalized = raw.toLowerCase().trim();
    if (!normalized) continue;
    let matchedAnyPhrase = false;
    for (const phrase of phraseBank) {
      if (normalized.includes(phrase)) {
        counts.set(phrase, (counts.get(phrase) || 0) + 1);
        matchedAnyPhrase = true;
      }
    }
    if (!matchedAnyPhrase) {
      const words = normalized
        .replace(/[.,!?;:"'()[\]{}/\\-]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !VIETNAMESE_STOPWORDS.has(w));
      const seen = new Set<string>();
      for (const word of words) {
        if (seen.has(word)) continue;
        seen.add(word);
        counts.set(word, (counts.get(word) || 0) + 1);
      }
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([keyword, count]) => ({ keyword, count }));
}

function buildDistribution(values: string[], total: number): DistributionItem[] {
  const map = new Map<string, number>();
  for (const v of values) {
    if (!v) continue;
    map.set(v, (map.get(v) || 0) + 1);
  }
  return Array.from(map.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, count]) => ({
      label,
      count,
      percentage: total > 0 ? Number(((count / total) * 100).toFixed(1)) : 0,
    }));
}

/**
 * Filter responses by test flag and optional date window.
 */
export function filterResponses(
  responses: SurveyResponseRecord[],
  options: { includeTest: boolean; daysWindow?: number | null; search?: string }
): SurveyResponseRecord[] {
  const now = Date.now();
  const minTime = options.daysWindow ? now - options.daysWindow * 86_400_000 : null;
  const term = options.search?.trim().toLowerCase() || '';

  return responses.filter((r) => {
    if (!options.includeTest && r.isTest) return false;
    if (minTime !== null && r.submittedAt && r.submittedAt.getTime() < minTime) return false;
    if (term) {
      const codeMatch = r.submissionCode.toLowerCase().includes(term);
      const answerMatch = Object.values(r.answers).some((v) =>
        typeof v === 'string' && v.toLowerCase().includes(term)
      );
      if (!codeMatch && !answerMatch) return false;
    }
    return true;
  });
}

/**
 * Compute full research analytics from filtered Firestore response records.
 */
export function computeAnalytics(
  responses: SurveyResponseRecord[],
  questions: SurveyQuestion[],
  targetParticipants: number
): SurveyAnalytics {
  const total = responses.length;
  const responseRate =
    targetParticipants > 0 ? Number(((total / targetParticipants) * 100).toFixed(1)) : 0;

  const satValues: number[] = [];
  const uiValues: number[] = [];
  const contentValues: number[] = [];
  const effValues: number[] = [];
  const postExamValues: number[] = [];
  const contributionValues: number[] = [];
  const npsRaw: number[] = [];

  const usageRaw: string[] = [];
  const deviceRaw: string[] = [];
  const satisfactionLabels: string[] = [];

  const npsBuckets = Array.from({ length: 11 }, (_, score) => ({
    score: String(score),
    count: 0,
    zone: (score <= 6 ? 'detractor' : score <= 8 ? 'passive' : 'promoter') as
      | 'detractor'
      | 'passive'
      | 'promoter',
  }));

  const dateMap = new Map<string, number>();

  for (const r of responses) {
    const f1 = Number(r.overallSatisfaction ?? r.answers['F1']);
    if (Number.isFinite(f1) && f1 >= 1 && f1 <= 5) {
      satValues.push(f1);
      const label =
        f1 === 5
          ? '5 sao — Rất hài lòng'
          : f1 === 4
          ? '4 sao — Hài lòng'
          : f1 === 3
          ? '3 sao — Bình thường'
          : f1 === 2
          ? '2 sao — Chưa hài lòng'
          : '1 sao — Rất không hài lòng';
      satisfactionLabels.push(label);
    }

    const ui = r.uiAvg ?? meanOf(questions.filter((q) => q.group === 'B' && q.type === 'likert').map((q) => toNumericLikert(r.answers[q.code])).filter((v): v is number => v !== null));
    if (ui !== null && ui !== undefined) uiValues.push(ui);

    const content = r.contentAvg ?? meanOf(questions.filter((q) => q.group === 'C' && q.type === 'likert').map((q) => toNumericLikert(r.answers[q.code])).filter((v): v is number => v !== null));
    if (content !== null && content !== undefined) contentValues.push(content);

    const eff = r.effectivenessAvg ?? meanOf(questions.filter((q) => q.group === 'D' && q.type === 'likert').map((q) => toNumericLikert(r.answers[q.code])).filter((v): v is number => v !== null));
    if (eff !== null && eff !== undefined) effValues.push(eff);

    const e4 = toNumericLikert(r.answers['E4']);
    const e6 = toNumericLikert(r.answers['E6']);
    if (e4 !== null) postExamValues.push(e4);
    if (e6 !== null) postExamValues.push(e6);

    const d13 = Number(r.answers['D13']);
    if (r.answers['D13'] !== undefined && r.answers['D13'] !== '' && Number.isFinite(d13)) {
      contributionValues.push(d13);
    }

    const nps = r.npsScore ?? (r.answers['F2'] !== undefined && r.answers['F2'] !== '' ? Number(r.answers['F2']) : NaN);
    if (Number.isFinite(nps) && nps >= 0 && nps <= 10) {
      const rounded = Math.round(nps);
      npsRaw.push(rounded);
      npsBuckets[rounded].count += 1;
    }

    if (typeof r.answers['A4'] === 'string' && r.answers['A4']) {
      usageRaw.push(r.answers['A4']);
    }

    const a3 = r.answers['A3'];
    if (Array.isArray(a3)) {
      for (const dev of a3) {
        if (typeof dev === 'string') deviceRaw.push(dev);
      }
    } else if (typeof a3 === 'string' && a3) {
      deviceRaw.push(a3);
    }

    if (r.submittedAt) {
      const dayKey = r.submittedAt.toISOString().slice(0, 10);
      dateMap.set(dayKey, (dateMap.get(dayKey) || 0) + 1);
    }
  }

  let npsPromoters = 0;
  let npsPassives = 0;
  let npsDetractors = 0;
  for (const score of npsRaw) {
    if (score >= 9) npsPromoters += 1;
    else if (score >= 7) npsPassives += 1;
    else npsDetractors += 1;
  }
  const npsScore =
    npsRaw.length > 0
      ? Math.round(((npsPromoters - npsDetractors) / npsRaw.length) * 100)
      : null;

  // Likert breakdown per question
  const likertQuestions = questions.filter((q) => q.type === 'likert' && q.active);
  const likertDistribution: LikertBreakdownItem[] = [];
  for (const q of likertQuestions) {
    const counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    const scores: number[] = [];
    for (const r of responses) {
      const val = toNumericLikert(r.answers[q.code]);
      if (val !== null) {
        counts[val - 1] += 1;
        scores.push(val);
      }
    }
    if (scores.length > 0 || total === 0) {
      likertDistribution.push({
        code: q.code,
        title: q.title,
        average: meanOf(scores) ?? 0,
        sampleCount: scores.length,
        counts,
      });
    }
  }

  const criteriaBars = likertDistribution
    .filter((item) => item.sampleCount > 0)
    .sort((a, b) => b.average - a.average)
    .slice(0, 12)
    .map((item) => ({
      code: item.code,
      label: `${item.code}: ${item.title.length > 34 ? item.title.slice(0, 34) + '…' : item.title}`,
      score: item.average,
      group: item.code[0],
    }));

  // Timeline sorted chronologically
  const sortedDates = Array.from(dateMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  let cumulative = 0;
  const timelineTrend = sortedDates.map(([date, count]) => {
    cumulative += count;
    const [, m, d] = date.split('-');
    return { date: `${d}/${m}`, count, cumulative };
  });

  // Open feedback collection
  const textQuestions = questions.filter((q) => (q.type === 'textarea' || q.type === 'text') && q.group !== 'G');
  const openFeedback = textQuestions
    .map((q) => {
      const entries = responses
        .map((r) => ({
          responseId: r.id,
          submissionCode: r.submissionCode,
          text: typeof r.answers[q.code] === 'string' ? (r.answers[q.code] as string).trim() : '',
          submittedAt: r.submittedAt,
        }))
        .filter((e) => e.text.length > 0);
      return {
        questionCode: q.code,
        questionTitle: q.title,
        entries,
      };
    })
    .filter((item) => item.entries.length > 0);

  const strengthTexts = responses.flatMap((r) =>
    [r.answers['F6'], r.answers['D11'], r.answers['E7']].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    )
  );
  const issueTexts = responses.flatMap((r) =>
    [r.answers['F7'], r.answers['B15'], r.answers['C16'], r.answers['E5']].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    )
  );
  const featureTexts = responses.flatMap((r) =>
    [r.answers['F5'], r.answers['F8'], r.answers['C15'], r.answers['F10']].filter(
      (v): v is string => typeof v === 'string' && v.trim().length > 0
    )
  );

  const avgSat = meanOf(satValues);
  const avgUi = meanOf(uiValues);
  const avgContent = meanOf(contentValues);
  const avgEff = meanOf(effValues);
  const avgPostExam = meanOf(postExamValues);

  return {
    totalResponses: total,
    targetParticipants,
    responseRate,
    avgSatisfaction: avgSat,
    avgUi,
    avgContent,
    avgEffectiveness: avgEff,
    npsScore,
    npsPromoters,
    npsPassives,
    npsDetractors,
    satisfactionPie: buildDistribution(satisfactionLabels, satValues.length),
    groupRadar: [
      { subject: 'Giao diện (B)', score: avgUi ?? 0, fullMark: 5 },
      { subject: 'Nội dung (C)', score: avgContent ?? 0, fullMark: 5 },
      { subject: 'Hiệu quả (D)', score: avgEff ?? 0, fullMark: 5 },
      { subject: 'Sau kỳ thi (E)', score: avgPostExam ?? 0, fullMark: 5 },
      { subject: 'Hài lòng (F1)', score: avgSat ?? 0, fullMark: 5 },
    ],
    criteriaBars,
    usageFrequency: buildDistribution(usageRaw, usageRaw.length),
    deviceDistribution: buildDistribution(deviceRaw, responses.length),
    likertDistribution,
    npsDistribution: npsBuckets,
    timelineTrend,
    openFeedback,
    topStrengthKeywords: extractTopicKeywords(strengthTexts),
    topIssueKeywords: extractTopicKeywords(issueTexts),
    topFeatureKeywords: extractTopicKeywords(featureTexts),
    avgContributionScore: meanOf(contributionValues),
  };
}

/**
 * Strip unsafe script/event handler content from SVG files before storing or previewing.
 */
export function sanitizeSvgContent(rawSvg: string): string | null {
  const trimmed = rawSvg.trim();
  if (!trimmed.toLowerCase().includes('<svg')) return null;
  if (/<script[\s>]/i.test(trimmed) || /javascript:/i.test(trimmed) || /\son\w+\s*=/i.test(trimmed) || /<foreignobject/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/**
 * Helper to look up readable Vietnamese label for a group.
 */
export function getGroupMeta(group: QuestionGroup) {
  return QUESTION_GROUPS.find((g) => g.id === group) || QUESTION_GROUPS[0];
}
