import React, { useRef, useState } from 'react';
import { FileSpreadsheet, FileText, FileDown, Loader2 } from 'lucide-react';
import {
  BrandSettings,
  SurveyAnalytics,
  SurveyQuestion,
  SurveyResponseRecord,
} from '../../types/survey';
import {
  exportReportElementToPDF,
  exportToCSV,
  exportToExcel,
} from '../../utils/exportService';
import { BrandMark } from '../BrandMark';

interface ExportReportsPanelProps {
  brand: BrandSettings;
  responses: SurveyResponseRecord[];
  questions: SurveyQuestion[];
  analytics: SurveyAnalytics;
  includeTest: boolean;
  daysWindow: number | null;
}

export const ExportReportsPanel: React.FC<ExportReportsPanelProps> = ({
  brand,
  responses,
  questions,
  analytics,
  includeTest,
  daysWindow,
}) => {
  const reportRef = useRef<HTMLDivElement | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const scopeLabel = [
    includeTest ? 'Bao gồm dữ liệu thử nghiệm' : 'Chỉ phản hồi chính thức',
    daysWindow ? `Trong ${daysWindow} ngày gần nhất` : 'Toàn bộ thời gian',
  ].join(' · ');

  const handleExcel = () => {
    exportToExcel({
      responses,
      questions,
      analytics,
      brand,
      includeTestLabel: scopeLabel,
    });
    setStatusMsg('Đã xuất tệp Excel (.xlsx) gồm 5 sheet dữ liệu thực tế.');
  };

  const handleCSV = () => {
    exportToCSV(responses, questions);
    setStatusMsg('Đã xuất tệp CSV chuẩn UTF-8 BOM (tương thích Excel & SPSS).');
  };

  const handlePDF = async () => {
    if (!reportRef.current) return;
    setPdfLoading(true);
    setStatusMsg(null);
    try {
      const slug = (brand.projectName || 'AI_Learning_Experience')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const stamp = new Date().toISOString().slice(0, 10);
      await exportReportElementToPDF(
        reportRef.current,
        `Bao_cao_${slug}_${stamp}.pdf`,
        brand.projectName || 'AI Learning Experience'
      );
      setStatusMsg('Đã xuất báo cáo PDF A4 tiếng Việt hoàn chỉnh.');
    } catch (err) {
      setStatusMsg(`Lỗi xuất PDF: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setPdfLoading(false);
    }
  };

  const todayStr = new Date().toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Export Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileSpreadsheet className="w-6 h-6 text-emerald-700 mb-3" />
            <h3 className="font-display font-semibold text-slate-900">Xuất Excel (.xlsx)</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              5 sheet: Tổng quan, Dữ liệu phản hồi, Kết quả câu hỏi, Điểm trung bình Likert, Ý kiến đóng góp.
            </p>
          </div>
          <button
            type="button"
            onClick={handleExcel}
            className="mt-5 w-full py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer"
          >
            Tải xuống Excel
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileText className="w-6 h-6 text-blue-700 mb-3" />
            <h3 className="font-display font-semibold text-slate-900">Xuất Báo cáo PDF</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Báo cáo A4 đầy đủ trang bìa, logo, mục tiêu, phương pháp, số mẫu, biểu đồ điểm, ưu/hạn chế và kết luận.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePDF}
            disabled={pdfLoading}
            className="mt-5 w-full py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {pdfLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{pdfLoading ? 'Đang tạo PDF...' : 'Tải xuống PDF'}</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <FileDown className="w-6 h-6 text-slate-700 mb-3" />
            <h3 className="font-display font-semibold text-slate-900">Xuất dữ liệu CSV</h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Dữ liệu thô chuẩn UTF-8 BOM phục vụ phân tích chuyên sâu bằng Excel, R hoặc SPSS không lỗi tiếng Việt.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCSV}
            className="mt-5 w-full py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
          >
            Tải xuống CSV
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900">
          {statusMsg}
        </div>
      )}

      {/* PDF Report Preview / Print Canvas */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <span className="font-medium">Bản xem trước báo cáo PDF</span>
          <span>{scopeLabel}</span>
        </div>

        <div ref={reportRef} className="p-8 sm:p-12 bg-white text-slate-900 space-y-8 max-w-[820px] mx-auto">
          {/* 1. Cover Header */}
          <div className="pb-8 border-b-2 border-slate-900 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <BrandMark brand={brand} height={42} noTruncate />
              <div className="text-xs text-slate-600 sm:text-right space-y-1 shrink-0 whitespace-nowrap leading-relaxed">
                <p>Ngày xuất: <strong className="text-slate-900">{todayStr}</strong></p>
                <p>Số mẫu thực tế: <strong className="font-mono text-slate-900 tabular-nums">n = {analytics.totalResponses}</strong></p>
                <p>Quy mô mục tiêu: <strong className="font-mono text-slate-900 tabular-nums">{analytics.targetParticipants} GV</strong></p>
              </div>
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug tracking-normal text-slate-900">
                Báo cáo Khảo sát Trải nghiệm Ôn luyện Generative AI Foundation
              </h1>
              {brand.organizationName && (
                <p className="text-sm text-slate-600 mt-2">{brand.organizationName}</p>
              )}
            </div>
          </div>

          {/* 2-5. Metadata, Objective, Methodology */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <h2 className="font-display font-bold text-slate-900 mb-2">1. Thông tin & Mục tiêu</h2>
              <p className="text-slate-600 leading-relaxed">
                Khảo sát được thực hiện đối với nhóm {analytics.targetParticipants} giáo viên đã thi đậu kỳ thi Generative AI Foundation do IIG tổ chức, nhằm đánh giá khách quan trải nghiệm sử dụng hệ thống ôn luyện do {brand.developerName} phát triển.
              </p>
            </div>
            <div>
              <h2 className="font-display font-bold text-slate-900 mb-2">2. Phương pháp & Phạm vi</h2>
              <p className="text-slate-600 leading-relaxed">
                Thu thập trực tuyến ẩn danh (thông tin cá nhân không bắt buộc), gồm 7 nhóm câu hỏi (A–G). Phạm vi xuất báo cáo: {scopeLabel}. Không mặc định hệ thống là nguyên nhân duy nhất dẫn đến kết quả thi.
              </p>
            </div>
          </div>

          {/* 6. KPI Summary */}
          <div>
            <h2 className="font-display font-bold text-slate-900 mb-4">3. Thống kê tổng quan</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Phản hồi / Mục tiêu', value: `${analytics.totalResponses} / ${analytics.targetParticipants}` },
                { label: 'Tỷ lệ phản hồi', value: `${analytics.responseRate}%` },
                { label: 'Hài lòng chung (F1)', value: analytics.avgSatisfaction !== null ? `${analytics.avgSatisfaction} / 5` : '—' },
                { label: 'Chỉ số NPS (F2)', value: analytics.npsScore !== null ? String(analytics.npsScore) : '—' },
                { label: 'Giao diện (Nhóm B)', value: analytics.avgUi !== null ? `${analytics.avgUi} / 5` : '—' },
                { label: 'Nội dung (Nhóm C)', value: analytics.avgContent !== null ? `${analytics.avgContent} / 5` : '—' },
                { label: 'Hiệu quả (Nhóm D)', value: analytics.avgEffectiveness !== null ? `${analytics.avgEffectiveness} / 5` : '—' },
                { label: 'Đóng góp (D13/10)', value: analytics.avgContributionScore !== null ? `${analytics.avgContributionScore} / 10` : '—' },
              ].map((kpi) => (
                <div key={kpi.label} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50">
                  <p className="text-[11px] text-slate-500">{kpi.label}</p>
                  <p className="font-mono text-lg font-bold text-slate-900 tabular-nums mt-1">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 7-8. Group Table */}
          <div>
            <h2 className="font-display font-bold text-slate-900 mb-3">4. Kết quả trung bình từng nhóm tiêu chí</h2>
            <table className="w-full text-sm border-collapse border border-slate-200">
              <thead>
                <tr className="bg-slate-100 text-left">
                  <th className="p-2.5 border border-slate-200">Nhóm đánh giá</th>
                  <th className="p-2.5 border border-slate-200 text-right">Điểm TB (thang 5)</th>
                </tr>
              </thead>
              <tbody>
                {analytics.groupRadar.map((row) => (
                  <tr key={row.subject}>
                    <td className="p-2.5 border border-slate-200">{row.subject}</td>
                    <td className="p-2.5 border border-slate-200 text-right font-mono tabular-nums">
                      {analytics.totalResponses > 0 ? row.score.toFixed(2) : 'Chưa có dữ liệu'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 9-12. Qualitative synthesis grounded in real data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="font-display font-bold text-slate-900 mb-2">5. Điểm mạnh được ghi nhận</h3>
              {analytics.topStrengthKeywords.length === 0 ? (
                <p className="text-slate-500">Chưa có ý kiến mở thực tế để tổng hợp.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  {analytics.topStrengthKeywords.slice(0, 5).map((k) => (
                    <li key={k.keyword}>
                      <span className="capitalize">{k.keyword}</span> ({k.count} lượt nhắc)
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="p-4 rounded-lg border border-slate-200">
              <h3 className="font-display font-bold text-slate-900 mb-2">6. Điểm cần cải thiện & đề xuất</h3>
              {analytics.topIssueKeywords.length === 0 && analytics.topFeatureKeywords.length === 0 ? (
                <p className="text-slate-500">Chưa có góp ý cải tiến thực tế để tổng hợp.</p>
              ) : (
                <ul className="list-disc pl-5 space-y-1 text-slate-700">
                  {[...analytics.topIssueKeywords, ...analytics.topFeatureKeywords]
                    .slice(0, 5)
                    .map((k, idx) => (
                      <li key={`${k.keyword}-${idx}`}>
                        <span className="capitalize">{k.keyword}</span> ({k.count} lượt nhắc)
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>

          {/* 13. Conclusion & Appendix note */}
          <div className="pt-6 border-t border-slate-200 text-xs text-slate-600 space-y-1.5">
            <p className="font-semibold text-slate-900">7. Kết luận & Phụ lục</p>
            <p>
              Báo cáo này được sinh tự động từ dữ liệu thực tế lưu trữ trên Cloud Firestore ({scopeLabel}). Phụ lục dữ liệu thô đầy đủ có thể được xuất qua chức năng Excel (.xlsx) và CSV.
            </p>
            <p className="pt-2 text-slate-400">
              {brand.projectName} · Người phát triển hệ thống: {brand.developerName}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
