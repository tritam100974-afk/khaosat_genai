import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  KeyRound,
  Loader2,
  Send,
  Star,
} from 'lucide-react';
import {
  BrandSettings,
  LIKERT_LABELS,
  QUESTION_GROUPS,
  QuestionGroup,
  SurveyAnswers,
  SurveyQuestion,
  SurveySettings,
} from '../types/survey';
import {
  generateSubmissionCode,
  isQuestionVisible,
  validateGroup,
} from '../utils/surveyLogic';
import { submitSurveyResponse } from '../services/firestoreService';
import { BrandMark } from './BrandMark';
import { HumanCheckOverlay } from './HumanCheckOverlay';

const DRAFT_STORAGE_KEY = 'aile_survey_draft_v1';
const SUBMISSION_KEY = 'aile_survey_pending_submission_v1';

interface SurveyWizardProps {
  brand: BrandSettings;
  surveySettings: SurveySettings;
  questions: SurveyQuestion[];
  onBackHome: () => void;
  onComplete: (result: { responseId: string; submissionCode: string }) => void;
}

export const SurveyWizard: React.FC<SurveyWizardProps> = ({
  brand,
  surveySettings,
  questions,
  onBackHome,
  onComplete,
}) => {
  const [answers, setAnswers] = useState<SurveyAnswers>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return parsed.answers || {};
      }
    } catch {
      // ignore
    }
    return {};
  });

  const [stepIndex, setStepIndex] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return typeof parsed.stepIndex === 'number' ? parsed.stepIndex : 0;
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const [inviteInput, setInviteInput] = useState('');
  const [inviteVerified, setInviteVerified] = useState(!surveySettings.requireInviteCode);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [missingCodes, setMissingCodes] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showHumanCheck, setShowHumanCheck] = useState(false);

  const startedAtRef = useRef<number>(Date.now());
  const topRef = useRef<HTMLDivElement | null>(null);

  const activeGroups = useMemo(() => {
    return QUESTION_GROUPS.filter((g) => questions.some((q) => q.group === g.id && q.active));
  }, [questions]);

  const safeStepIndex = Math.min(stepIndex, Math.max(0, activeGroups.length - 1));
  const currentGroupMeta = activeGroups[safeStepIndex];
  const currentGroup: QuestionGroup = currentGroupMeta?.id || 'A';

  const visibleGroupQuestions = useMemo(() => {
    return questions
      .filter((q) => q.group === currentGroup && isQuestionVisible(q, answers))
      .sort((a, b) => a.order - b.order);
  }, [questions, currentGroup, answers]);

  // Persist draft in sessionStorage
  useEffect(() => {
    try {
      sessionStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({ answers, stepIndex: safeStepIndex })
      );
    } catch {
      // ignore quota
    }
  }, [answers, safeStepIndex]);

  useEffect(() => {
    if (!surveySettings.requireInviteCode) {
      setInviteVerified(true);
    }
  }, [surveySettings.requireInviteCode]);

  const setAnswer = (code: string, value: SurveyAnswers[string]) => {
    setAnswers((prev) => ({ ...prev, [code]: value }));
    if (missingCodes.includes(code)) {
      setMissingCodes((prev) => prev.filter((c) => c !== code));
    }
    setSubmitError(null);
  };

  const toggleMultiOption = (code: string, opt: string) => {
    const current = Array.isArray(answers[code]) ? (answers[code] as string[]) : [];
    const next = current.includes(opt)
      ? current.filter((item) => item !== opt)
      : [...current, opt];
    setAnswer(code, next);
  };

  const setMatrixCell = (code: string, rowLabel: string, colVal: string) => {
    const current =
      answers[code] && typeof answers[code] === 'object' && !Array.isArray(answers[code])
        ? ({ ...(answers[code] as Record<string, string | number>) })
        : {};
    current[rowLabel] = colVal;
    setAnswer(code, current);
  };

  const scrollToTop = () => {
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleNext = () => {
    const result = validateGroup(questions, currentGroup, answers);
    if (!result.valid) {
      setMissingCodes(result.missingCodes);
      topRef.current?.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }
    setMissingCodes([]);
    if (safeStepIndex < activeGroups.length - 1) {
      setStepIndex(safeStepIndex + 1);
      scrollToTop();
    }
  };

  const handlePrev = () => {
    setMissingCodes([]);
    setSubmitError(null);
    if (safeStepIndex > 0) {
      setStepIndex(safeStepIndex - 1);
      scrollToTop();
    }
  };

  const handleVerifyInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = (surveySettings.inviteCode || '').trim().toLowerCase();
    const provided = inviteInput.trim().toLowerCase();
    if (!expected || provided === expected) {
      setInviteVerified(true);
      setInviteError(null);
    } else {
      setInviteError('Mã mời chưa chính xác. Vui lòng kiểm tra lại với người gửi khảo sát.');
    }
  };

  const handleSubmit = async () => {
    const check = validateGroup(questions, currentGroup, answers);
    if (!check.valid) {
      setMissingCodes(check.missingCodes);
      return;
    }

    // Also double-check earlier visible required groups (except G)
    for (let i = 0; i < activeGroups.length; i++) {
      const g = activeGroups[i];
      if (g.id === 'G') continue;
      const gCheck = validateGroup(questions, g.id, answers);
      if (!gCheck.valid) {
        setStepIndex(i);
        setMissingCodes(gCheck.missingCodes);
        setSubmitError(
          `Vui lòng hoàn thành các câu bắt buộc còn thiếu ở ${g.title}: ${gCheck.missingCodes.join(', ')}.`
        );
        scrollToTop();
        return;
      }
    }

    setSubmitError(null);
    setShowHumanCheck(true);
  };

  const performSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    // Deterministic idempotency ID so retries never duplicate the record in Firestore
    let pendingId: string;
    let pendingCode: string;
    try {
      const savedPending = sessionStorage.getItem(SUBMISSION_KEY);
      if (savedPending) {
        const parsed = JSON.parse(savedPending);
        pendingId = parsed.responseId;
        pendingCode = parsed.submissionCode;
      } else {
        pendingId = `resp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        pendingCode = generateSubmissionCode();
        sessionStorage.setItem(
          SUBMISSION_KEY,
          JSON.stringify({ responseId: pendingId, submissionCode: pendingCode })
        );
      }
    } catch {
      pendingId = `resp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      pendingCode = generateSubmissionCode();
    }

    try {
      const durationSeconds = Math.round((Date.now() - startedAtRef.current) / 1000);
      const result = await submitSurveyResponse({
        responseId: pendingId,
        submissionCode: pendingCode,
        questions,
        answers,
        durationSeconds,
        inviteCodeUsed: surveySettings.requireInviteCode ? inviteInput.trim() : undefined,
        isTest: false,
      });

      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      sessionStorage.removeItem(SUBMISSION_KEY);
      setShowHumanCheck(false);
      onComplete({ responseId: result.id, submissionCode: result.submissionCode });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('already exists')) {
        // Idempotent retry succeeded earlier
        sessionStorage.removeItem(DRAFT_STORAGE_KEY);
        sessionStorage.removeItem(SUBMISSION_KEY);
        setShowHumanCheck(false);
        onComplete({ responseId: pendingId, submissionCode: pendingCode });
        return;
      }
      setSubmitError(
        'Không thể gửi khảo sát do lỗi kết nối hoặc máy chủ. Toàn bộ câu trả lời của thầy/cô vẫn được giữ nguyên — vui lòng thử gửi lại.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (surveySettings.requireInviteCode && !inviteVerified) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Quay về</span>
            </button>
            <BrandMark brand={brand} height={28} />
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-4">
          <form
            onSubmit={handleVerifyInvite}
            className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8"
          >
            <div className="w-11 h-11 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="font-display text-xl font-bold text-slate-900 mb-2">
              Nhập mã tham gia khảo sát
            </h1>
            <p className="text-sm text-slate-600 mb-5">
              Khảo sát hiện yêu cầu mã mời riêng nhằm đảm bảo đúng nhóm giáo viên đã sử dụng hệ thống.
            </p>
            <label htmlFor="invite-code-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Mã mời
            </label>
            <input
              id="invite-code-input"
              type="text"
              value={inviteInput}
              onChange={(e) => {
                setInviteInput(e.target.value);
                setInviteError(null);
              }}
              placeholder="Ví dụ: GENAI2026"
              className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 mb-3"
              required
            />
            {inviteError && (
              <p className="text-sm text-red-700 mb-3">{inviteError}</p>
            )}
            <button
              type="submit"
              className="w-full py-3 text-sm font-semibold text-white rounded-lg cursor-pointer"
              style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
            >
              Xác nhận và bắt đầu
            </button>
          </form>
        </main>
      </div>
    );
  }

  const progressPct =
    activeGroups.length > 0 ? Math.round(((safeStepIndex + 1) / activeGroups.length) * 100) : 0;

  return (
    <div ref={topRef} className="min-h-screen bg-slate-50 flex flex-col">
      {/* Slim sticky progress header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Trang chủ</span>
          </button>

          <div className="flex-1 min-w-0 text-center">
            <p className="text-xs font-medium text-slate-500 truncate">
              Bước {safeStepIndex + 1}/{activeGroups.length} · {currentGroupMeta?.shortTitle}
            </p>
          </div>

          <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums shrink-0">
            {progressPct}%
          </span>
        </div>
        <div className="h-1 bg-slate-100 w-full">
          <div
            className="h-full transition-all duration-300"
            style={{
              width: `${progressPct}%`,
              backgroundColor: brand.primaryColor || '#1d4ed8',
            }}
          />
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {/* Stepper chips — desktop quick overview */}
        <div className="hidden sm:flex items-center justify-between gap-2 mb-8 pb-4 border-b border-slate-200">
          {activeGroups.map((g, idx) => {
            const isCurrent = idx === safeStepIndex;
            const isDone = idx < safeStepIndex;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  if (idx <= safeStepIndex) {
                    setStepIndex(idx);
                    setMissingCodes([]);
                    scrollToTop();
                  }
                }}
                disabled={idx > safeStepIndex}
                className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap ${
                  isCurrent
                    ? 'bg-blue-50 text-blue-800'
                    : isDone
                    ? 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                    : 'text-slate-400 cursor-not-allowed'
                }`}
              >
                <span className="font-mono tabular-nums">{g.id}</span>
                <span>{g.shortTitle}</span>
              </button>
            );
          })}
        </div>

        {/* Section Heading */}
        <div className="mb-8 animate-fade-up" key={currentGroup}>
          <p className="font-mono text-xs font-semibold text-blue-700 mb-1.5">
            Phần {safeStepIndex + 1} / {activeGroups.length}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-2">
            {currentGroupMeta?.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            {currentGroupMeta?.description}
          </p>
          {currentGroup === 'B' || currentGroup === 'C' || currentGroup === 'D' ? (
            <p className="text-xs text-slate-500 mt-3">
              Thang Likert: 1 = Hoàn toàn không đồng ý · 2 = Không đồng ý · 3 = Bình thường · 4 = Đồng ý · 5 = Hoàn toàn đồng ý
            </p>
          ) : null}
        </div>

        {/* Error Alerts */}
        {missingCodes.length > 0 && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-sm text-amber-900"
          >
            <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Vui lòng trả lời các câu hỏi bắt buộc</p>
              <p className="text-amber-800 mt-0.5">
                Còn thiếu: <span className="font-mono font-medium">{missingCodes.join(', ')}</span>
              </p>
            </div>
          </div>
        )}

        {submitError && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3 text-sm text-red-900"
          >
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Gửi phản hồi chưa thành công</p>
              <p className="text-red-800 mt-0.5">{submitError}</p>
            </div>
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-5">
          {visibleGroupQuestions.map((q) => {
            const isMissing = missingCodes.includes(q.code);
            const value = answers[q.code];

            return (
              <div
                key={q.id}
                id={`question-${q.code}`}
                className={`bg-white rounded-xl p-5 sm:p-6 border transition-colors ${
                  isMissing ? 'border-amber-400 ring-1 ring-amber-200' : 'border-slate-200'
                }`}
              >
                <div className="mb-4">
                  <div className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded mt-0.5 shrink-0">
                      {q.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <label className="block text-base font-medium text-slate-900 leading-snug">
                        {q.title}
                        {q.required && currentGroup !== 'G' && (
                          <span className="text-red-600 ml-1" title="Bắt buộc">*</span>
                        )}
                      </label>
                      {q.description && (
                        <p className="text-sm text-slate-500 mt-1">{q.description}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Single choice */}
                {q.type === 'single' && (
                  <div className="space-y-2">
                    {(q.options || []).map((opt) => {
                      const selected = value === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswer(q.code, opt)}
                          className={`w-full text-left px-4 py-3 rounded-lg border text-sm sm:text-[15px] transition-colors flex items-center gap-3 min-h-[44px] cursor-pointer ${
                            selected
                              ? 'border-blue-600 bg-blue-50/70 text-slate-900 font-medium'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                              selected ? 'border-blue-700 bg-blue-700' : 'border-slate-300'
                            }`}
                          >
                            {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Multiple choice */}
                {q.type === 'multiple' && (
                  <div className="space-y-2">
                    {(q.options || []).map((opt) => {
                      const selectedList = Array.isArray(value) ? (value as string[]) : [];
                      const selected = selectedList.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleMultiOption(q.code, opt)}
                          className={`w-full text-left px-4 py-3 rounded-lg border text-sm sm:text-[15px] transition-colors flex items-center gap-3 min-h-[44px] cursor-pointer ${
                            selected
                              ? 'border-blue-600 bg-blue-50/70 text-slate-900 font-medium'
                              : 'border-slate-200 hover:border-slate-300 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                              selected ? 'border-blue-700 bg-blue-700 text-white' : 'border-slate-300'
                            }`}
                          >
                            {selected && <Check className="w-3 h-3" strokeWidth={3} />}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Dropdown */}
                {q.type === 'dropdown' && (
                  <select
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(q.code, e.target.value)}
                    aria-label={q.title}
                    className="w-full px-3.5 py-3 text-base border border-slate-300 rounded-lg bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                  >
                    <option value="">-- Chọn một đáp án --</option>
                    {(q.options || []).map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                )}

                {/* Likert 1-5 */}
                {q.type === 'likert' && (
                  <div className="grid grid-cols-5 gap-2 sm:gap-3">
                    {[1, 2, 3, 4, 5].map((num) => {
                      const label = `${num} = ${LIKERT_LABELS[num]}`;
                      const selected =
                        value === label || value === num || (typeof value === 'string' && value.startsWith(`${num} `));
                      return (
                        <button
                          key={num}
                          type="button"
                          onClick={() => setAnswer(q.code, label)}
                          className={`py-3 px-1.5 sm:px-3 rounded-lg border text-center transition-colors min-h-[56px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                            selected
                              ? 'border-blue-700 bg-blue-700 text-white font-semibold'
                              : 'border-slate-200 hover:border-blue-300 text-slate-800 hover:bg-blue-50/40'
                          }`}
                        >
                          <span className="font-mono text-base sm:text-lg tabular-nums">{num}</span>
                          <span
                            className={`hidden sm:block text-[11px] leading-tight ${
                              selected ? 'text-blue-100' : 'text-slate-500'
                            }`}
                          >
                            {LIKERT_LABELS[num]}
                          </span>
                        </button>
                      );
                    })}
                    <div className="col-span-5 flex sm:hidden justify-between text-[11px] text-slate-500 px-0.5 mt-0.5">
                      <span>Hoàn toàn không đồng ý</span>
                      <span>Hoàn toàn đồng ý</span>
                    </div>
                  </div>
                )}

                {/* Star Rating 1-5 */}
                {q.type === 'rating' && (
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const numVal = Number(value) || 0;
                      const active = star <= numVal;
                      return (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setAnswer(q.code, star)}
                          aria-label={`${star} sao`}
                          className={`p-2.5 rounded-lg border transition-colors min-w-[48px] min-h-[48px] flex items-center justify-center cursor-pointer ${
                            active
                              ? 'border-amber-300 bg-amber-50 text-amber-500'
                              : 'border-slate-200 text-slate-300 hover:border-slate-300'
                          }`}
                        >
                          <Star className="w-6 h-6" fill={active ? 'currentColor' : 'none'} />
                        </button>
                      );
                    })}
                    {Number(value) > 0 && (
                      <span className="text-sm font-medium text-slate-700 ml-2 tabular-nums">
                        {String(value)} / 5 sao
                      </span>
                    )}
                  </div>
                )}

                {/* NPS / 0-10 scale */}
                {q.type === 'nps' && (
                  <div>
                    <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5 sm:gap-2">
                      {Array.from({ length: 11 }, (_, n) => {
                        const selected = value !== undefined && value !== '' && Number(value) === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setAnswer(q.code, n)}
                            className={`h-11 rounded-lg border font-mono text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                              selected
                                ? 'border-blue-700 bg-blue-700 text-white'
                                : 'border-slate-200 text-slate-700 hover:border-blue-300 hover:bg-blue-50/50'
                            }`}
                          >
                            {n}
                          </button>
                        );
                      })}
                    </div>
                    <div className="flex justify-between text-xs text-slate-500 mt-2">
                      <span>0 — Thấp nhất</span>
                      <span>10 — Cao nhất</span>
                    </div>
                  </div>
                )}

                {/* Short text */}
                {q.type === 'text' && (
                  <input
                    type={q.code === 'G3' ? 'email' : 'text'}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(q.code, e.target.value)}
                    placeholder="Nhập câu trả lời của thầy/cô..."
                    aria-label={q.title}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 min-h-[44px]"
                  />
                )}

                {/* Long textarea */}
                {q.type === 'textarea' && (
                  <textarea
                    rows={3}
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(q.code, e.target.value)}
                    placeholder="Chia sẻ ngắn gọn ý kiến của thầy/cô..."
                    aria-label={q.title}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 resize-y"
                  />
                )}

                {/* Number */}
                {q.type === 'number' && (
                  <input
                    type="number"
                    value={value !== undefined ? String(value) : ''}
                    onChange={(e) => setAnswer(q.code, e.target.value === '' ? '' : Number(e.target.value))}
                    aria-label={q.title}
                    className="w-full sm:w-56 px-3.5 py-2.5 text-base font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                  />
                )}

                {/* Date */}
                {q.type === 'date' && (
                  <input
                    type="date"
                    value={typeof value === 'string' ? value : ''}
                    onChange={(e) => setAnswer(q.code, e.target.value)}
                    aria-label={q.title}
                    className="w-full sm:w-64 px-3.5 py-2.5 text-base border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                  />
                )}

                {/* Matrix */}
                {q.type === 'matrix' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse min-w-[460px]">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="text-left py-2 pr-4 font-medium">Tiêu chí</th>
                          {(q.options || ['1', '2', '3', '4', '5']).map((col) => (
                            <th key={col} className="text-center py-2 px-2 font-medium whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(q.matrixRows || []).map((rowLabel) => {
                          const rowMap =
                            value && typeof value === 'object' && !Array.isArray(value)
                              ? (value as Record<string, string | number>)
                              : {};
                          return (
                            <tr key={rowLabel}>
                              <td className="py-3 pr-4 text-slate-800">{rowLabel}</td>
                              {(q.options || ['1', '2', '3', '4', '5']).map((col) => (
                                <td key={col} className="text-center py-3 px-2">
                                  <input
                                    type="radio"
                                    name={`${q.code}-${rowLabel}`}
                                    checked={String(rowMap[rowLabel] ?? '') === col}
                                    onChange={() => setMatrixCell(q.code, rowLabel, col)}
                                    className="w-4 h-4 accent-blue-700 cursor-pointer"
                                    aria-label={`${rowLabel}: ${col}`}
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Special helper note when E1 = not taken */}
        {currentGroup === 'E' && answers['E1'] === 'Chưa tham gia kỳ thi' && (
          <div className="mt-4 p-4 rounded-xl bg-blue-50 border border-blue-200 text-sm text-blue-900">
            Các câu hỏi đánh giá sau kỳ thi (E2–E7) đã được tự động ẩn vì thầy/cô chưa tham gia kỳ thi. Vui lòng nhấn <strong>Tiếp tục</strong>.
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-8 pt-6 border-t border-slate-200 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handlePrev}
            disabled={safeStepIndex === 0 || isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[44px]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay lại</span>
          </button>

          {safeStepIndex < activeGroups.length - 1 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer min-h-[44px]"
              style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
            >
              <span>Tiếp tục</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer disabled:opacity-60 min-h-[44px]"
              style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang gửi...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Gửi khảo sát</span>
                </>
              )}
            </button>
          )}
        </div>
      </main>

      <HumanCheckOverlay
        open={showHumanCheck}
        isSubmitting={isSubmitting}
        submitError={submitError}
        onCancel={() => {
          if (!isSubmitting) setShowHumanCheck(false);
        }}
        onConfirmSubmit={performSubmit}
      />
    </div>
  );
};
