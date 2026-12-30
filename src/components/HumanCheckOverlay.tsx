import React, { useEffect, useState } from 'react';
import {
  Check,
  HelpCircle,
  Loader2,
  Puzzle,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  createHumanCheckSession,
  HumanCheckSession,
  PuzzleQuadrant,
  PuzzleThemeId,
  verifyMcqAnswer,
  verifyPuzzlePiece,
  verifyTrueFalseAnswer,
} from '../utils/captcha';

export type HumanCheckStatus = 'pending' | 'error' | 'success';
export type HumanCheckStep = 'mcq' | 'truefalse' | 'puzzle';

interface HumanCheckOverlayProps {
  open: boolean;
  isSubmitting: boolean;
  submitError?: string | null;
  onCancel: () => void;
  onConfirmSubmit: () => Promise<void>;
}

const QUADRANT_VIEWBOX: Record<PuzzleQuadrant, string> = {
  tl: '0 0 100 100',
  tr: '100 0 100 100',
  bl: '0 100 100 100',
  br: '100 100 100 100',
};

const QUADRANT_CENTER: Record<PuzzleQuadrant, [number, number]> = {
  tl: [50, 50],
  tr: [150, 50],
  bl: [50, 150],
  br: [150, 150],
};

const PuzzleArtwork: React.FC<{ themeId: PuzzleThemeId; colorShift?: boolean }> = ({
  themeId,
  colorShift = false,
}) => {
  const c1 = colorShift ? '#db2777' : '#1d4ed8';
  const c2 = colorShift ? '#9333ea' : '#f59e0b';
  const c3 = colorShift ? '#f97316' : '#10b981';
  const bg = colorShift ? '#fdf2f8' : '#eff6ff';

  if (themeId === 'rings') {
    return (
      <>
        <rect x="0" y="0" width="200" height="200" fill={bg} />
        <circle cx="100" cy="100" r="82" fill={c1} />
        <circle cx="100" cy="100" r="58" fill="#ffffff" />
        <circle cx="100" cy="100" r="44" fill={c2} />
        <circle cx="100" cy="100" r="22" fill={c3} />
        <line x1="100" y1="0" x2="100" y2="200" stroke="#ffffff" strokeWidth="4" />
        <line x1="0" y1="100" x2="200" y2="100" stroke="#ffffff" strokeWidth="4" />
      </>
    );
  }

  if (themeId === 'compass') {
    return (
      <>
        <rect x="0" y="0" width="200" height="200" fill={bg} />
        <circle cx="100" cy="100" r="82" fill="none" stroke={c1} strokeWidth="10" />
        <polygon points="100,16 126,74 184,100 126,126 100,184 74,126 16,100 74,74" fill={c2} />
        <polygon points="100,50 116,84 150,100 116,116 100,150 84,116 50,100 84,84" fill={c1} />
        <circle cx="100" cy="100" r="18" fill={c3} />
        <line x1="100" y1="0" x2="100" y2="200" stroke="#ffffff" strokeWidth="4" />
        <line x1="0" y1="100" x2="200" y2="100" stroke="#ffffff" strokeWidth="4" />
      </>
    );
  }

  return (
    <>
      <rect x="0" y="0" width="200" height="200" fill={bg} />
      <rect x="20" y="20" width="160" height="160" rx="28" fill="none" stroke={c1} strokeWidth="18" />
      <rect x="52" y="52" width="96" height="96" rx="18" fill={c2} />
      <polygon points="100,34 166,100 100,166 34,100" fill="none" stroke={c3} strokeWidth="10" />
      <circle cx="100" cy="100" r="24" fill={c1} />
      <line x1="100" y1="0" x2="100" y2="200" stroke="#ffffff" strokeWidth="4" />
      <line x1="0" y1="100" x2="200" y2="100" stroke="#ffffff" strokeWidth="4" />
    </>
  );
};

const PuzzleTileSvg: React.FC<{
  themeId: PuzzleThemeId;
  quadrant: PuzzleQuadrant;
  rotation?: 0 | 90 | 180 | 270;
  colorShift?: boolean;
  className?: string;
}> = ({ themeId, quadrant, rotation = 0, colorShift = false, className = 'w-full h-full' }) => {
  const [cx, cy] = QUADRANT_CENTER[quadrant];
  return (
    <svg
      viewBox={QUADRANT_VIEWBOX[quadrant]}
      className={className}
      aria-hidden="true"
    >
      <g transform={rotation !== 0 ? `rotate(${rotation} ${cx} ${cy})` : undefined}>
        <PuzzleArtwork themeId={themeId} colorShift={colorShift} />
      </g>
    </svg>
  );
};

export const HumanCheckOverlay: React.FC<HumanCheckOverlayProps> = ({
  open,
  isSubmitting,
  submitError,
  onCancel,
  onConfirmSubmit,
}) => {
  const [session, setSession] = useState<HumanCheckSession>(() => createHumanCheckSession());
  const [step, setStep] = useState<HumanCheckStep>('mcq');
  const [status, setStatus] = useState<HumanCheckStatus>('pending');
  const [errorDetail, setErrorDetail] = useState<string>('');

  const [selectedMcq, setSelectedMcq] = useState<string | null>(null);
  const [selectedTf, setSelectedTf] = useState<boolean | null>(null);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);

  const resetAll = () => {
    setSession(createHumanCheckSession());
    setStep('mcq');
    setStatus('pending');
    setErrorDetail('');
    setSelectedMcq(null);
    setSelectedTf(null);
    setSelectedPieceId(null);
  };

  useEffect(() => {
    if (open) {
      resetAll();
    }
  }, [open]);

  if (!open) return null;

  const stepIndex = step === 'mcq' ? 1 : step === 'truefalse' ? 2 : 3;
  const selectedPieceObj = session.puzzle.options.find((opt) => opt.id === selectedPieceId) || null;

  const handleSubmitStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'success') {
      onConfirmSubmit();
      return;
    }

    if (step === 'mcq') {
      if (verifyMcqAnswer(session.mcq, selectedMcq)) {
        setStep('truefalse');
      } else {
        setErrorDetail(
          `Câu trả lời "${selectedMcq || 'chưa chọn'}" cho câu trắc nghiệm chưa chính xác.`
        );
        setStatus('error');
      }
      return;
    }

    if (step === 'truefalse') {
      if (verifyTrueFalseAnswer(session.trueFalse, selectedTf)) {
        setStep('puzzle');
      } else {
        setErrorDetail(
          `Nhận định "${session.trueFalse.statement}" chưa đúng với lựa chọn của thầy/cô. (${session.trueFalse.explanation})`
        );
        setStatus('error');
      }
      return;
    }

    if (verifyPuzzlePiece(session.puzzle, selectedPieceId)) {
      setStatus('success');
    } else {
      setErrorDetail('Mảnh hình thầy/cô chọn chưa khớp đúng vị trí và màu sắc trên hình.');
      setStatus('error');
    }
  };

  const bgClass =
    status === 'error'
      ? 'bg-red-600'
      : status === 'success'
      ? 'bg-emerald-600'
      : 'bg-amber-400';

  const canProceedCurrent =
    step === 'mcq'
      ? selectedMcq !== null
      : step === 'truefalse'
      ? selectedTf !== null
      : selectedPieceId !== null;

  const ORDERED_QUADRANTS: PuzzleQuadrant[] = ['tl', 'tr', 'bl', 'br'];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="human-check-heading"
      data-status={status}
      data-step={step}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 overflow-y-auto transition-colors duration-300 ${bgClass}`}
    >
      {/* Top right cancel button */}
      {!isSubmitting && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Đóng xác minh và quay lại khảo sát"
          className={`fixed top-4 right-4 sm:top-6 sm:right-6 z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            status === 'pending'
              ? 'text-slate-900 bg-white/70 hover:bg-white'
              : 'text-white bg-black/15 hover:bg-black/25'
          }`}
        >
          <X className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
      )}

      {/* Center Verification Card */}
      <div className="w-full max-w-lg bg-white rounded-2xl p-6 sm:p-8 text-center shadow-2xl border border-black/5 my-auto">
        {status === 'pending' && (
          <form onSubmit={handleSubmitStep} className="space-y-5">
            {/* Step bar */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-full whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>
                  <span className="hidden sm:inline">Xác minh người thật · </span>
                  Bước {stepIndex}/3
                </span>
              </div>

              <button
                type="button"
                onClick={resetAll}
                aria-label="Đổi bộ câu hỏi khác"
                title="Đổi bộ câu hỏi khác"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2.5 py-1 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>Đổi câu</span>
              </button>
            </div>

            {/* 3 progress segments */}
            <div className="grid grid-cols-3 gap-2" aria-hidden="true">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className={`h-1.5 rounded-full transition-colors ${
                    idx <= stepIndex ? 'bg-amber-500' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>

            {/* STEP 1: MCQ */}
            {step === 'mcq' && (
              <div className="space-y-4 text-left">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Câu 1 · Trắc nghiệm
                    </p>
                    <h2
                      id="human-check-heading"
                      className="font-display text-lg sm:text-xl font-bold text-slate-900 mt-0.5 leading-snug"
                    >
                      {session.mcq.question}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {session.mcq.options.map((option) => {
                    const active = selectedMcq === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSelectedMcq(option)}
                        className={`px-4 py-3.5 rounded-xl border-2 text-left text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-50 text-slate-900 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/40'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 2: TRUE / FALSE */}
            {step === 'truefalse' && (
              <div className="space-y-4 text-left">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Câu 2 · Đúng hay Sai
                    </p>
                    <h2
                      id="human-check-heading"
                      className="font-display text-lg sm:text-xl font-bold text-slate-900 mt-0.5 leading-snug"
                    >
                      {session.trueFalse.statement}
                    </h2>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  {[
                    { label: 'Đúng', value: true },
                    { label: 'Sai', value: false },
                  ].map((choice) => {
                    const active = selectedTf === choice.value;
                    return (
                      <button
                        key={choice.label}
                        type="button"
                        onClick={() => setSelectedTf(choice.value)}
                        className={`py-4 px-5 rounded-xl border-2 text-base font-bold transition-all cursor-pointer ${
                          active
                            ? 'border-amber-500 bg-amber-50 text-slate-900 shadow-sm'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-amber-300 hover:bg-amber-50/40'
                        }`}
                      >
                        {choice.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* STEP 3: SIMPLE 2x2 SVG PUZZLE */}
            {step === 'puzzle' && (
              <div className="space-y-4 text-left">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <Puzzle className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Câu 3 · Ghép mảnh hình đơn giản
                    </p>
                    <h2
                      id="human-check-heading"
                      className="font-display text-base sm:text-lg font-bold text-slate-900 mt-0.5 leading-snug"
                    >
                      {session.puzzle.title}
                    </h2>
                  </div>
                </div>

                {/* Main 2x2 Board */}
                <div className="mx-auto w-44 h-44 sm:w-48 sm:h-48 grid grid-cols-2 grid-rows-2 gap-1 p-1.5 bg-slate-100 rounded-xl border border-slate-200">
                  {ORDERED_QUADRANTS.map((q) => {
                    const isMissing = q === session.puzzle.missingQuadrant;
                    if (!isMissing) {
                      return (
                        <div key={q} className="overflow-hidden rounded-md bg-white">
                          <PuzzleTileSvg themeId={session.puzzle.themeId} quadrant={q} />
                        </div>
                      );
                    }
                    return (
                      <div
                        key={q}
                        className={`overflow-hidden rounded-md flex items-center justify-center border-2 ${
                          selectedPieceObj
                            ? 'border-solid border-amber-500 bg-white'
                            : 'border-dashed border-amber-500 bg-amber-50'
                        }`}
                      >
                        {selectedPieceObj ? (
                          <PuzzleTileSvg
                            themeId={session.puzzle.themeId}
                            quadrant={session.puzzle.missingQuadrant}
                            rotation={selectedPieceObj.rotation}
                            colorShift={selectedPieceObj.colorShift}
                          />
                        ) : (
                          <span className="font-display text-2xl font-bold text-amber-700">?</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* 4 Selectable Pieces */}
                <div className="grid grid-cols-4 gap-2.5">
                  {session.puzzle.options.map((opt, idx) => {
                    const active = selectedPieceId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedPieceId(opt.id)}
                        aria-label={`Chọn mảnh ghép ${idx + 1}`}
                        className={`aspect-square p-1 rounded-xl border-2 transition-all cursor-pointer overflow-hidden bg-white ${
                          active
                            ? 'border-amber-500 ring-2 ring-amber-300 scale-[1.03]'
                            : 'border-slate-200 hover:border-amber-400'
                        }`}
                      >
                        <PuzzleTileSvg
                          themeId={session.puzzle.themeId}
                          quadrant={session.puzzle.missingQuadrant}
                          rotation={opt.rotation}
                          colorShift={opt.colorShift}
                          className="w-full h-full rounded-md"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!canProceedCurrent}
              className="w-full py-3.5 px-6 text-base font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-xl transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              {step === 'puzzle' ? 'Hoàn tất xác minh' : 'Tiếp tục'}
            </button>
          </form>
        )}

        {status === 'error' && (
          <div className="space-y-5 py-2">
            <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 flex items-center justify-center mx-auto">
              <X className="w-9 h-9" strokeWidth={2.5} />
            </div>

            <div>
              <h2
                id="human-check-heading"
                className="font-display text-2xl font-bold text-red-700"
              >
                Chưa chính xác!
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                {errorDetail} Câu trả lời khảo sát của thầy/cô vẫn được giữ nguyên an toàn.
              </p>
            </div>

            <button
              type="button"
              onClick={resetAll}
              className="w-full py-3.5 px-6 text-base font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors cursor-pointer"
            >
              Thử lại từ đầu
            </button>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5 py-2">
            <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto animate-fade-up">
              <Check className="w-11 h-11" strokeWidth={3} />
            </div>

            <div>
              <h2
                id="human-check-heading"
                className="font-display text-2xl font-bold text-emerald-700"
              >
                Xác minh thành công!
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Thầy/cô đã hoàn tất cả 3 bước kiểm tra người thật. Bấm nút bên dưới để gửi khảo sát.
              </p>
            </div>

            {submitError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {submitError}
              </p>
            )}

            <button
              type="button"
              onClick={onConfirmSubmit}
              disabled={isSubmitting}
              className="w-full py-3.5 px-6 inline-flex items-center justify-center gap-2 text-base font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Đang nộp khảo sát...</span>
                </>
              ) : (
                <>
                  <Check className="w-5 h-5" />
                  <span>Nộp khảo sát</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
