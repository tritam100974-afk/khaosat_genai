import React from 'react';
import { ArrowRight, Settings, CheckCircle2, Clock, ShieldCheck, Layers } from 'lucide-react';
import { BrandSettings, QUESTION_GROUPS, SurveyQuestion, SurveySettings } from '../types/survey';
import { BrandMark } from './BrandMark';

interface LandingPageProps {
  brand: BrandSettings;
  surveySettings: SurveySettings;
  questions: SurveyQuestion[];
  hasDraft: boolean;
  onStartSurvey: () => void;
  onOpenAdminLogin: () => void;
}

const RESEARCH_OBJECTIVES = [
  'Cách thức, tần suất và thiết bị thầy/cô sử dụng khi ôn luyện.',
  'Mức độ thuận tiện của giao diện trên điện thoại và máy tính.',
  'Độ phù hợp, dễ hiểu và tính hệ thống của nội dung câu hỏi.',
  'Vai trò hỗ trợ thực tế bên cạnh các nguồn học liệu khác.',
  'Các chức năng được đánh giá cao và điểm cần cải thiện.',
  'Mức độ hài lòng tổng thể và mong muốn phát triển mở rộng.',
];

export const LandingPage: React.FC<LandingPageProps> = ({
  brand,
  surveySettings,
  questions,
  hasDraft,
  onStartSurvey,
  onOpenAdminLogin,
}) => {
  const activeQuestions = questions.filter((q) => q.active);
  const activeGroupsCount = new Set(activeQuestions.map((q) => q.group)).size;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
          <a href="#top" className="min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md">
            <BrandMark brand={brand} height={30} className="max-w-full" />
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#gioi-thieu"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Giới thiệu
            </a>
            <a
              href="#thong-tin"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Mục đích khảo sát
            </a>
            <a
              href="#nhom-cau-hoi"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Cấu trúc câu hỏi
            </a>
          </nav>

          <button
            type="button"
            onClick={onStartSurvey}
            disabled={!surveySettings.isOpen}
            className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
            style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
          >
            {hasDraft ? (
              <>
                <span className="sm:hidden">Tiếp tục</span>
                <span className="hidden sm:inline">Tiếp tục khảo sát</span>
              </>
            ) : (
              <>
                <span className="sm:hidden">Bắt đầu</span>
                <span className="hidden sm:inline">Bắt đầu khảo sát</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center animate-fade-up">
                <p className="text-sm font-medium text-blue-700 mb-3">
                  Generative AI Foundation · Dành cho giáo viên
                </p>
                <h1
                  className="font-display font-bold tracking-tight text-slate-900 leading-[1.12] mb-5"
                  style={{ fontSize: 'clamp(2.1rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  Khảo sát trải nghiệm ôn luyện Generative AI
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-7">
                  {surveySettings.heroDescription ||
                    'Ý kiến của thầy/cô là cơ sở quan trọng để đánh giá hiệu quả, cải tiến và phát triển hệ thống ôn luyện Generative AI Foundation.'}
                </p>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600 mb-8">
                  <span className="tabular-nums font-medium text-slate-900">
                    {surveySettings.targetParticipants} giáo viên đã thi đậu
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>Tự nguyện, ẩn danh mặc định</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span>Dự kiến {surveySettings.estimatedMinutes}</span>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onStartSurvey}
                    disabled={!surveySettings.isOpen}
                    className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm sm:text-base font-semibold text-white rounded-lg transition-transform active:scale-[0.99] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600"
                    style={{ backgroundColor: brand.primaryColor || '#1d4ed8' }}
                  >
                    <span>
                      {!surveySettings.isOpen
                        ? 'Khảo sát hiện đang tạm đóng'
                        : hasDraft
                        ? 'TIẾP TỤC KHẢO SÁT'
                        : 'BẮT ĐẦU KHẢO SÁT'}
                    </span>
                    {surveySettings.isOpen && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                  </button>
                  <a
                    href="#gioi-thieu"
                    className="px-4 py-3 text-sm font-medium text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap"
                  >
                    Tìm hiểu bối cảnh
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[260px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src="/src/assets/images/hero_ai_education_1798512174510.jpg"
                    alt="Biểu tượng hình học minh họa hệ thống hóa kiến thức Generative AI cho giáo viên"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-900/20 via-transparent to-transparent pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Full-width 4-column summary strip directly below hero split */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                  {surveySettings.targetParticipants}
                </p>
                <p className="text-sm text-slate-600 mt-1">Giáo viên đã thi đậu mục tiêu</p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                  {activeGroupsCount} nhóm · {activeQuestions.length} câu
                </p>
                <p className="text-sm text-slate-600 mt-1">Hiển thị linh hoạt theo từng bước</p>
              </div>
              <div>
                <p className="font-mono text-2xl sm:text-3xl font-semibold text-slate-900 tabular-nums">
                  {surveySettings.estimatedMinutes}
                </p>
                <p className="text-sm text-slate-600 mt-1">Thời gian hoàn thành dự kiến</p>
              </div>
              <div>
                <p className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
                  Tự nguyện
                </p>
                <p className="text-sm text-slate-600 mt-1">Thông tin cá nhân không bắt buộc</p>
              </div>
            </div>
          </div>
        </section>

        {/* Intro & Context Section */}
        <section id="gioi-thieu" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-5">
                <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                  <img
                    src="/src/assets/images/about_learning_context_1798512176437.jpg"
                    alt="Không gian nghiên cứu và tổng hợp dữ liệu giáo dục"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover aspect-[4/3]"
                  />
                </div>
              </div>

              <div className="lg:col-span-7">
                <p className="text-sm font-medium text-blue-700 mb-2">Bối cảnh kỳ thi</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-5">
                  Đánh giá khách quan từ trải nghiệm thực tế của giáo viên
                </h2>
                <div className="space-y-4 text-base text-slate-600 leading-relaxed max-w-2xl">
                  <p>
                    Vừa qua, IIG đã tổ chức kỳ thi <strong className="font-semibold text-slate-900">Generative AI Foundation</strong> dành cho giáo viên. Để đồng hành cùng quá trình chuẩn bị kiến thức và luyện tập trước kỳ thi, {brand.developerName} đã xây dựng một hệ thống ôn luyện tự động.
                  </p>
                  <p>
                    Hiện có <strong className="font-semibold text-slate-900 tabular-nums">{surveySettings.targetParticipants} giáo viên</strong> đã hoàn thành và thi đậu kỳ thi. Khảo sát này không mặc định hệ thống là nguyên nhân duy nhất dẫn đến kết quả đó, mà hướng đến việc thu thập góc nhìn khách quan về mức độ hỗ trợ thực tế bên cạnh sự nỗ lực cá nhân và các nguồn học liệu khác.
                  </p>
                </div>

                <div id="thong-tin" className="mt-8 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
                  {RESEARCH_OBJECTIVES.map((item) => (
                    <div key={item} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Survey Structure Section */}
        <section id="nhom-cau-hoi" className="py-16 lg:py-24 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mb-12">
              <p className="text-sm font-medium text-blue-700 mb-2">Cấu trúc khảo sát</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mb-3">
                Chia theo 7 bước ngắn gọn, dễ thao tác
              </h2>
              <p className="text-base text-slate-600">
                Tiến độ được tự động lưu tạm trong phiên làm việc để thầy/cô hoàn thành thoải mái trên điện thoại hoặc laptop.
              </p>
            </div>

            <div className="border-t border-slate-200 divide-y divide-slate-200">
              {QUESTION_GROUPS.map((group, idx) => {
                const count = activeQuestions.filter((q) => q.group === group.id).length;
                return (
                  <div
                    key={group.id}
                    className="py-5 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-6 items-baseline"
                  >
                    <div className="md:col-span-4 flex items-baseline gap-3">
                      <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                        0{idx + 1}.
                      </span>
                      <h3 className="font-display font-semibold text-slate-900">
                        {group.title.replace(/^Nhóm [A-G]:\s*/, '')}
                      </h3>
                    </div>
                    <p className="md:col-span-6 text-sm text-slate-600 leading-relaxed">
                      {group.description}
                    </p>
                    <div className="md:col-span-2 md:text-right text-xs font-mono text-slate-500 tabular-nums">
                      {count} câu hỏi
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-12 p-6 sm:p-8 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <h3 className="font-display text-xl font-semibold">
                  Sẵn sàng chia sẻ trải nghiệm của thầy/cô?
                </h3>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4" aria-hidden="true" />
                    {surveySettings.estimatedMinutes}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    Không yêu cầu đăng nhập
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-4 h-4" aria-hidden="true" />
                    Thông tin cá nhân tùy chọn
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onStartSurvey}
                disabled={!surveySettings.isOpen}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-slate-900 bg-white hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <span>{hasDraft ? 'Tiếp tục khảo sát' : 'Bắt đầu khảo sát'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer with discreet Admin trigger */}
      <footer className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-200">
            <div className="space-y-2">
              <BrandMark brand={brand} height={32} />
              <p className="text-sm text-slate-600 max-w-md">
                {brand.vietnameseTitle}
              </p>
            </div>
            <div className="text-sm text-slate-600 space-y-1 md:text-right">
              <p>
                Người phát triển hệ thống ôn luyện:{' '}
                <span className="font-medium text-slate-900">{brand.developerName}</span>
              </p>
              {brand.organizationName && <p>{brand.organizationName}</p>}
              {(brand.contactEmail || brand.contactPhone) && (
                <p className="text-slate-500">
                  {[brand.contactEmail, brand.contactPhone].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>

          <div className="pt-6 flex items-center justify-between gap-4 text-xs text-slate-500">
            <p>
              © {new Date().getFullYear()} {brand.projectName}. Mọi dữ liệu phản hồi được bảo mật và chỉ sử dụng cho mục đích nghiên cứu, cải tiến chất lượng học tập.
            </p>
            <button
              type="button"
              onClick={onOpenAdminLogin}
              aria-label="Quản trị hệ thống"
              title="Quản trị"
              className="p-1.5 text-slate-400 opacity-40 hover:opacity-100 hover:text-slate-700 rounded transition-opacity cursor-pointer shrink-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <Settings className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
