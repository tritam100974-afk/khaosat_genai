import React from 'react';
import { CheckCircle2, Home } from 'lucide-react';
import { BrandSettings, SurveySettings } from '../types/survey';
import { BrandMark } from './BrandMark';

interface ThankYouScreenProps {
  brand: BrandSettings;
  surveySettings: SurveySettings;
  submissionCode: string;
  onGoHome: () => void;
}

export const ThankYouScreen: React.FC<ThankYouScreenProps> = ({
  brand,
  surveySettings,
  submissionCode,
  onGoHome,
}) => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-center">
          <BrandMark brand={brand} height={32} />
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center animate-fade-up">
          <div className="w-16 h-16 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto mb-6">
            <CheckCircle2 className="w-8 h-8" strokeWidth={2} />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-4">
            {surveySettings.thankYouTitle || 'CẢM ƠN THẦY/CÔ ĐÃ THAM GIA KHẢO SÁT!'}
          </h1>

          <p className="text-base text-slate-600 leading-relaxed mb-8">
            {surveySettings.thankYouMessage ||
              'Những ý kiến đóng góp của thầy/cô sẽ là cơ sở quan trọng để tiếp tục hoàn thiện và phát triển hệ thống ôn luyện Generative AI Foundation.'}
          </p>

          <div className="py-4 px-5 rounded-xl bg-slate-50 border border-slate-200 inline-block mb-8">
            <p className="text-xs text-slate-500 mb-1">Mã xác nhận phản hồi</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums tracking-wide">
              {submissionCode}
            </p>
          </div>

          <p className="text-xs text-slate-500 mb-8 max-w-sm mx-auto">
            Phản hồi của thầy/cô đã được lưu trữ an toàn và bảo mật. Nội dung cá nhân sẽ không hiển thị công khai.
          </p>

          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white rounded-lg transition-colors cursor-pointer"
            style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
          >
            <Home className="w-4 h-4" />
            <span>Quay về trang chủ</span>
          </button>
        </div>
      </main>
    </div>
  );
};
