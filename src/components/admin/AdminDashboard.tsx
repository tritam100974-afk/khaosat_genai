import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Home,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Palette,
  RefreshCw,
  Settings,
  ShieldCheck,
  Table2,
  X,
} from 'lucide-react';
import {
  BrandSettings,
  SurveyQuestion,
  SurveyResponseRecord,
  SurveySettings,
} from '../../types/survey';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAllResponsesAdmin } from '../../services/firestoreService';
import { computeAnalytics, filterResponses } from '../../utils/surveyLogic';
import { BrandMark } from '../BrandMark';
import { AdminChartsSection } from './AdminChartsSection';
import { ResponsesTable } from './ResponsesTable';
import { FeedbackInsights } from './FeedbackInsights';
import { QuestionManager } from './QuestionManager';
import { BrandSettingsPanel } from './BrandSettingsPanel';
import { SystemSettingsPanel } from './SystemSettingsPanel';
import { ExportReportsPanel } from './ExportReportsPanel';
import { AdminAccessPanel } from './AdminAccessPanel';

type AdminTab =
  | 'overview'
  | 'charts'
  | 'responses'
  | 'feedback'
  | 'questions'
  | 'brand'
  | 'settings'
  | 'access'
  | 'export';

interface AdminDashboardProps {
  brand: BrandSettings;
  surveySettings: SurveySettings;
  questions: SurveyQuestion[];
  questionSource: 'firestore' | 'default';
  onBrandUpdated: (next: BrandSettings) => void;
  onSettingsUpdated: (next: SurveySettings) => void;
  onRefreshQuestions: () => Promise<void>;
  onGoHome: () => void;
}

const NAV_ITEMS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'charts', label: 'Biểu đồ & Phân tích', icon: BarChart3 },
  { id: 'responses', label: 'Danh sách phản hồi', icon: Table2 },
  { id: 'feedback', label: 'Phân tích ý kiến', icon: MessageSquareText },
  { id: 'questions', label: 'Quản lý câu hỏi', icon: ListChecks },
  { id: 'brand', label: 'Thương hiệu & Logo', icon: Palette },
  { id: 'settings', label: 'Cấu hình hệ thống', icon: Settings },
  { id: 'access', label: 'Phân quyền Admin', icon: ShieldCheck },
  { id: 'export', label: 'Xuất báo cáo', icon: Download },
];

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  brand,
  surveySettings,
  questions,
  questionSource,
  onBrandUpdated,
  onSettingsUpdated,
  onRefreshQuestions,
  onGoHome,
}) => {
  const { user, signOutAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rawResponses, setRawResponses] = useState<SurveyResponseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Strict default: exclude test records so reports stay accurate
  const [includeTest, setIncludeTest] = useState(false);
  const [daysWindow, setDaysWindow] = useState<number | null>(null);

  const loadResponses = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await fetchAllResponsesAdmin();
      setRawResponses(list);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể tải phản hồi từ Firestore.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadResponses();
  }, [loadResponses]);

  const filteredResponses = useMemo(
    () => filterResponses(rawResponses, { includeTest, daysWindow }),
    [rawResponses, includeTest, daysWindow]
  );

  const testRecordsCount = useMemo(
    () => rawResponses.filter((r) => r.isTest).length,
    [rawResponses]
  );

  const analytics = useMemo(
    () => computeAnalytics(filteredResponses, questions, surveySettings.targetParticipants),
    [filteredResponses, questions, surveySettings.targetParticipants]
  );

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between">
        <BrandMark brand={brand} height={28} />
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
          aria-label="Đóng menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1">
        <p className="px-3.5 py-1 text-[11px] text-slate-500 truncate">
          {user?.email}
        </p>
        <button
          type="button"
          onClick={onGoHome}
          className="w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-lg cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Xem trang khảo sát</span>
        </button>
        <button
          type="button"
          onClick={async () => {
            await signOutAdmin();
            onGoHome();
          }}
          className="w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full z-10 border-r border-slate-200">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu quản trị"
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display font-bold text-lg text-slate-900 truncate">
              {activeNav.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <select
              value={daysWindow === null ? 'all' : String(daysWindow)}
              onChange={(e) => setDaysWindow(e.target.value === 'all' ? null : Number(e.target.value))}
              aria-label="Khoảng thời gian thống kê"
              className="hidden sm:block px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-700"
            >
              <option value="all">Toàn thời gian</option>
              <option value="7">7 ngày qua</option>
              <option value="30">30 ngày qua</option>
              <option value="90">90 ngày qua</option>
            </select>

            <button
              type="button"
              onClick={loadResponses}
              disabled={loading}
              aria-label="Làm mới dữ liệu"
              className="p-2 text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* Global filter bar for test-record isolation */}
          {(activeTab === 'overview' || activeTab === 'charts' || activeTab === 'responses' || activeTab === 'feedback' || activeTab === 'export') &&
            testRecordsCount > 0 && (
              <div className="px-4 py-2.5 bg-white border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <span>
                  Có <strong className="font-mono text-slate-900">{testRecordsCount}</strong> bản ghi thử nghiệm (`isTest = true`) đang tách biệt khỏi báo cáo chính thức.
                </span>
                <label className="inline-flex items-center gap-2 font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeTest}
                    onChange={(e) => setIncludeTest(e.target.checked)}
                    className="w-3.5 h-3.5 accent-blue-700"
                  />
                  Hiển thị dữ liệu thử nghiệm
                </label>
              </div>
            )}

          {loadError && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900">
              {loadError}
            </div>
          )}

          {/* Overview Tab */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Đối tượng mục tiêu', value: `${analytics.targetParticipants}`, sub: 'Giáo viên đã thi đậu' },
                  { label: 'Tổng phản hồi', value: `${analytics.totalResponses}`, sub: `${includeTest ? 'Gồm dữ liệu thử' : 'Chính thức từ Firestore'}` },
                  { label: 'Tỷ lệ phản hồi', value: `${analytics.responseRate}%`, sub: `Trên tổng ${analytics.targetParticipants} GV` },
                  { label: 'Chỉ số NPS (F2)', value: analytics.npsScore !== null ? String(analytics.npsScore) : '—', sub: `${analytics.npsPromoters} ủng hộ · ${analytics.npsDetractors} chưa` },
                  { label: 'Hài lòng chung (F1)', value: analytics.avgSatisfaction !== null ? `${analytics.avgSatisfaction}/5` : '—', sub: 'Trung bình đánh giá sao' },
                  { label: 'Điểm giao diện (B)', value: analytics.avgUi !== null ? `${analytics.avgUi}/5` : '—', sub: 'Trung bình thang Likert' },
                  { label: 'Điểm nội dung (C)', value: analytics.avgContent !== null ? `${analytics.avgContent}/5` : '—', sub: 'Trung bình thang Likert' },
                  { label: 'Hiệu quả ôn luyện (D)', value: analytics.avgEffectiveness !== null ? `${analytics.avgEffectiveness}/5` : '—', sub: 'Trung bình thang Likert' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums mt-2">
                      {kpi.value}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <AdminChartsSection analytics={analytics} mode="overview" />
            </div>
          )}

          {activeTab === 'charts' && <AdminChartsSection analytics={analytics} mode="full" />}

          {activeTab === 'responses' && (
            <ResponsesTable
              responses={filteredResponses}
              questions={questions}
              onDeleted={loadResponses}
            />
          )}

          {activeTab === 'feedback' && <FeedbackInsights analytics={analytics} />}

          {activeTab === 'questions' && (
            <QuestionManager
              questions={questions}
              questionSource={questionSource}
              onRefresh={onRefreshQuestions}
            />
          )}

          {activeTab === 'brand' && (
            <BrandSettingsPanel brand={brand} onSaved={onBrandUpdated} />
          )}

          {activeTab === 'settings' && (
            <SystemSettingsPanel
              settings={surveySettings}
              questions={questions}
              onSaved={onSettingsUpdated}
              onDataChanged={loadResponses}
            />
          )}

          {activeTab === 'access' && <AdminAccessPanel />}

          {activeTab === 'export' && (
            <ExportReportsPanel
              brand={brand}
              responses={filteredResponses}
              questions={questions}
              analytics={analytics}
              includeTest={includeTest}
              daysWindow={daysWindow}
            />
          )}
        </main>
      </div>
    </div>
  );
};
