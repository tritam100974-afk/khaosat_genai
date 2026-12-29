import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAnalytics,
  computeResponseMetrics,
  filterResponses,
  isQuestionVisible,
  sanitizeSvgContent,
  validateGroup,
} from './surveyLogic';
import { DEFAULT_QUESTIONS } from '../data/defaultQuestions';
import { SurveyResponseRecord } from '../types/survey';

test('Group E conditional branching hides E2-E7 when E1 is not taken', () => {
  const e2 = DEFAULT_QUESTIONS.find((q) => q.code === 'E2')!;
  assert.equal(isQuestionVisible(e2, {}), false);
  assert.equal(isQuestionVisible(e2, { E1: 'Chưa tham gia kỳ thi' }), false);
  assert.equal(isQuestionVisible(e2, { E1: 'Đã tham gia và đã thi đậu' }), true);
});

test('validateGroup allows empty Group G and enforces required fields in Group A', () => {
  const emptyG = validateGroup(DEFAULT_QUESTIONS, 'G', {});
  assert.equal(emptyG.valid, true);
  assert.equal(emptyG.missingCodes.length, 0);

  const emptyA = validateGroup(DEFAULT_QUESTIONS, 'A', {});
  assert.equal(emptyA.valid, false);
  assert.ok(emptyA.missingCodes.includes('A1'));
});

test('computeResponseMetrics calculates Likert averages, satisfaction, and NPS cleanly', () => {
  const answers = {
    B1: '5 = Hoàn toàn đồng ý',
    B2: '3 = Bình thường',
    C1: '4 = Đồng ý',
    D1: '5 = Hoàn toàn đồng ý',
    D2: '4 = Đồng ý',
    F1: 5,
    F2: 9,
  };
  const metrics = computeResponseMetrics(DEFAULT_QUESTIONS, answers);
  assert.equal(metrics.uiAvg, 4);
  assert.equal(metrics.contentAvg, 4);
  assert.equal(metrics.effectivenessAvg, 4.5);
  assert.equal(metrics.overallSatisfaction, 5);
  assert.equal(metrics.npsScore, 9);
});

test('filterResponses strictly excludes test records by default', () => {
  const sample: SurveyResponseRecord[] = [
    {
      id: 'real-1',
      submissionCode: 'AILE-2026-REAL01',
      answers: { F1: 5, F2: 10 },
      status: 'completed',
      isTest: false,
      hasContactInfo: false,
      submittedAt: new Date(),
    },
    {
      id: 'test-1',
      submissionCode: 'AILE-2026-TEST01',
      answers: { F1: 1, F2: 0 },
      status: 'completed',
      isTest: true,
      hasContactInfo: false,
      submittedAt: new Date(),
    },
  ];
  const officialOnly = filterResponses(sample, { includeTest: false });
  assert.equal(officialOnly.length, 1);
  assert.equal(officialOnly[0].id, 'real-1');

  const withTest = filterResponses(sample, { includeTest: true });
  assert.equal(withTest.length, 2);
});

test('computeAnalytics handles empty datasets and exact NPS calculation', () => {
  const empty = computeAnalytics([], DEFAULT_QUESTIONS, 81);
  assert.equal(empty.totalResponses, 0);
  assert.equal(empty.responseRate, 0);
  assert.equal(empty.npsScore, null);

  const records: SurveyResponseRecord[] = [
    {
      id: '1',
      submissionCode: 'A1',
      answers: { B1: '5 = Hoàn toàn đồng ý', F1: 5, F2: 10, F6: 'Giải thích đáp án rõ ràng' },
      status: 'completed',
      isTest: false,
      hasContactInfo: false,
      npsScore: 10,
      overallSatisfaction: 5,
      uiAvg: 5,
      submittedAt: new Date('2026-12-20T10:00:00Z'),
    },
    {
      id: '2',
      submissionCode: 'A2',
      answers: { B1: '4 = Đồng ý', F1: 4, F2: 8 },
      status: 'completed',
      isTest: false,
      hasContactInfo: false,
      npsScore: 8,
      overallSatisfaction: 4,
      uiAvg: 4,
      submittedAt: new Date('2026-12-21T10:00:00Z'),
    },
    {
      id: '3',
      submissionCode: 'A3',
      answers: { B1: '3 = Bình thường', F1: 3, F2: 5 },
      status: 'completed',
      isTest: false,
      hasContactInfo: false,
      npsScore: 5,
      overallSatisfaction: 3,
      uiAvg: 3,
      submittedAt: new Date('2026-12-21T11:00:00Z'),
    },
    {
      id: '4',
      submissionCode: 'A4',
      answers: { B1: '5 = Hoàn toàn đồng ý', F1: 5, F2: 9 },
      status: 'completed',
      isTest: false,
      hasContactInfo: false,
      npsScore: 9,
      overallSatisfaction: 5,
      uiAvg: 5,
      submittedAt: new Date('2026-12-22T11:00:00Z'),
    },
  ];
  const analytics = computeAnalytics(records, DEFAULT_QUESTIONS, 81);
  // 2 promoters (9,10), 1 passive (8), 1 detractor (5) => (2-1)/4*100 = 25
  assert.equal(analytics.npsScore, 25);
  assert.equal(analytics.npsPromoters, 2);
  assert.equal(analytics.npsPassives, 1);
  assert.equal(analytics.npsDetractors, 1);
  assert.equal(analytics.totalResponses, 4);
  assert.equal(analytics.responseRate, 4.9);
  assert.equal(analytics.avgSatisfaction, 4.25);
  assert.ok(analytics.topStrengthKeywords.some((k) => k.keyword === 'giải thích đáp án'));
});

test('sanitizeSvgContent blocks script and inline event handlers', () => {
  assert.equal(sanitizeSvgContent('<svg><script>alert(1)</script></svg>'), null);
  assert.equal(sanitizeSvgContent('<svg onload="alert(1)"></svg>'), null);
  assert.ok(sanitizeSvgContent('<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>'));
});
