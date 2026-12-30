import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  generateHumanChallenge,
  HumanChallenge,
  verifyHumanChallenge,
} from '../utils/captcha';

export type HumanCheckStatus = 'pending' | 'error' | 'success';

interface HumanCheckOverlayProps {
  open: boolean;
  isSubmitting: boolean;
  submitError?: string | null;
  onCancel: () => void;
  onConfirmSubmit: () => Promise<void>;
}

export const HumanCheckOverlay: React.FC<HumanCheckOverlayProps> = ({
  open,
  isSubmitting,
  submitError,
  onCancel,
  onConfirmSubmit,
}) => {
  const [challenge, setChallenge] = useState<HumanChallenge>(() => generateHumanChallenge());
  const [input, setInput] = useState('');
  const [status, setStatus] = useState<HumanCheckStatus>('pending');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setChallenge(generateHumanChallenge());
      setInput('');
      setStatus('pending');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 60);
    }
  }, [open]);

  if (!open) return null;

  const refreshChallenge = () => {
    setChallenge(generateHumanChallenge());
    setInput('');
    setStatus('pending');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'success') {
      onConfirmSubmit();
      return;
    }
    if (verifyHumanChallenge(challenge, input)) {
      setStatus('success');
    } else {
      setStatus('error');
    }
  };

  const bgClass =
    status === 'error'
      ? 'bg-red-600'
      : status === 'success'
      ? 'bg-emerald-600'
      : 'bg-amber-400';

  const overlayLabel =
    status === 'error'
      ? 'Xác minh chưa chính xác'
      : status === 'success'
      ? 'Xác minh thành công'
      : 'Xác minh bạn không phải người máy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="human-check-heading"
      data-status={status}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-4 sm:p-6 transition-colors duration-300 ${bgClass}`}
    >
      {/* Top right cancel button */}
      {!isSubmitting && (
        <button
          type="button"
          onClick={onCancel}
          aria-label="Đóng xác minh và quay lại khảo sát"
          className={`absolute top-4 right-4 sm:top-6 sm:right-6 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
            status === 'pending'
              ? 'text-slate-900 bg-white/60 hover:bg-white/90'
              : 'text-white bg-black/15 hover:bg-black/25'
          }`}
        >
          <X className="w-4 h-4" />
          <span>Quay lại</span>
        </button>
      )}

      {/* Center Verification Card */}
      <div className="w-full max-w-md bg-white rounded-2xl p-7 sm:p-9 text-center shadow-2xl border border-black/5">
        {status === 'pending' && (
          <form onSubmit={handleVerify} className="space-y-5">
            <div className="w-14 h-14 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" strokeWidth={2.2} />
            </div>

            <div>
              <h2
                id="human-check-heading"
                className="font-display text-xl sm:text-2xl font-bold text-slate-900"
              >
                {overlayLabel}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5">
                Vui lòng tính phép toán đơn giản dưới đây để tiếp tục nộp bài khảo sát.
              </p>
            </div>

            <div className="py-5 px-4 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center gap-3">
              <span className="font-mono text-3xl sm:text-4xl font-bold text-slate-900 tabular-nums tracking-tight">
                {challenge.prompt}
              </span>
              <button
                type="button"
                onClick={refreshChallenge}
                aria-label="Đổi câu hỏi khác"
                title="Đổi câu hỏi khác"
                className="p-2 text-amber-800 hover:bg-amber-200/60 rounded-lg transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="human-check-input" className="sr-only">
                Nhập kết quả phép toán
              </label>
              <input
                ref={inputRef}
                id="human-check-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhập kết quả..."
                className="w-full text-center font-mono text-2xl font-semibold px-4 py-3.5 border-2 border-slate-300 rounded-xl text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-300 tabular-nums"
              />
            </div>

            <button
              type="submit"
              disabled={input.trim().length === 0}
              className="w-full py-3.5 px-6 text-base font-bold text-slate-900 bg-amber-400 hover:bg-amber-500 rounded-xl transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              Xác minh
            </button>
          </form>
        )}

        {status === 'error' && (
          <div className="space-y-5">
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
                Kết quả bạn nhập (<strong className="font-mono">{input || 'trống'}</strong>) chưa đúng cho phép tính <strong className="font-mono">{challenge.prompt}</strong>. Câu trả lời khảo sát của thầy/cô vẫn được giữ nguyên.
              </p>
            </div>

            <button
              type="button"
              onClick={refreshChallenge}
              className="w-full py-3.5 px-6 text-base font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors cursor-pointer"
            >
              Thử lại câu hỏi mới
            </button>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-5">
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
                Bạn đã hoàn tất bước kiểm tra người thật. Thầy/cô có thể nộp bài khảo sát ngay bây giờ.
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
