import React, { useState } from 'react';
import { MessageSquareText } from 'lucide-react';
import { SurveyAnalytics } from '../../types/survey';

interface FeedbackInsightsProps {
  analytics: SurveyAnalytics;
}

export const FeedbackInsights: React.FC<FeedbackInsightsProps> = ({ analytics }) => {
  const [activeCode, setActiveCode] = useState<string>('all');

  const visibleGroups =
    activeCode === 'all'
      ? analytics.openFeedback
      : analytics.openFeedback.filter((g) => g.questionCode === activeCode);

  if (analytics.totalResponses === 0 || analytics.openFeedback.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
        <MessageSquareText className="w-8 h-8 text-slate-300 mx-auto mb-3" />
        <h3 className="font-display font-semibold text-slate-900 mb-1">
          Chưa có ý kiến đóng góp mở
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Khi giáo viên gửi các câu trả lời tự luận, hệ thống sẽ tự động thống kê các chủ đề nổi bật và giữ nguyên câu trả lời gốc để kiểm chứng.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Keyword summaries grounded purely in real submissions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display font-semibold text-slate-900 mb-1">
            Chức năng được khen nhiều
          </h3>
          <p className="text-xs text-slate-500 mb-4">Từ khóa thực tế từ D11, E7, F6</p>
          {analytics.topStrengthKeywords.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa đủ dữ liệu</p>
          ) : (
            <ul className="space-y-2">
              {analytics.topStrengthKeywords.map((item) => (
                <li key={item.keyword} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 capitalize">{item.keyword}</span>
                  <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                    {item.count} lượt
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display font-semibold text-slate-900 mb-1">
            Khó khăn được nhắc đến
          </h3>
          <p className="text-xs text-slate-500 mb-4">Từ khóa thực tế từ B15, C16, E5, F7</p>
          {analytics.topIssueKeywords.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa đủ dữ liệu</p>
          ) : (
            <ul className="space-y-2">
              {analytics.topIssueKeywords.map((item) => (
                <li key={item.keyword} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 capitalize">{item.keyword}</span>
                  <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                    {item.count} lượt
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display font-semibold text-slate-900 mb-1">
            Đề xuất bổ sung & cải tiến
          </h3>
          <p className="text-xs text-slate-500 mb-4">Từ khóa thực tế từ C15, F5, F8, F10</p>
          {analytics.topFeatureKeywords.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa đủ dữ liệu</p>
          ) : (
            <ul className="space-y-2">
              {analytics.topFeatureKeywords.map((item) => (
                <li key={item.keyword} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 capitalize">{item.keyword}</span>
                  <span className="font-mono text-xs font-semibold text-violet-700 tabular-nums">
                    {item.count} lượt
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Original verifiably linked entries */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="font-display font-semibold text-slate-900">
              Nguyên văn ý kiến gốc
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Dữ liệu trích xuất trực tiếp từ Firestore để kiểm chứng nhận định
            </p>
          </div>
          <select
            value={activeCode}
            onChange={(e) => setActiveCode(e.target.value)}
            aria-label="Lọc theo câu hỏi mở"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Tất cả câu hỏi mở</option>
            {analytics.openFeedback.map((g) => (
              <option key={g.questionCode} value={g.questionCode}>
                {g.questionCode} ({g.entries.length} ý kiến)
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-6">
          {visibleGroups.map((group) => (
            <div key={group.questionCode}>
              <h4 className="text-sm font-semibold text-slate-900 mb-3">
                <span className="font-mono text-blue-700 mr-2">{group.questionCode}</span>
                {group.questionTitle}
              </h4>
              <div className="space-y-2.5">
                {group.entries.map((entry) => (
                  <div
                    key={`${group.questionCode}-${entry.responseId}`}
                    className="p-3.5 rounded-lg bg-slate-50 border border-slate-200"
                  >
                    <p className="text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
                      “{entry.text}”
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 mt-2 tabular-nums">
                      {entry.submissionCode}
                      {entry.submittedAt
                        ? ` · ${entry.submittedAt.toLocaleDateString('vi-VN')}`
                        : ''}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
