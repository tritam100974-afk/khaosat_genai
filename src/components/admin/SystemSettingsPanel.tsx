import React, { useState } from 'react';
import { CheckCircle2, Loader2, Save, ShieldCheck, FlaskConical } from 'lucide-react';
import { SurveyQuestion, SurveySettings } from '../../types/survey';
import {
  createSingleTestResponseAdmin,
  saveSurveySettings,
  testAdminFirestoreHealth,
} from '../../services/firestoreService';
import { FIREBASE_CONFIG, isAppCheckConfigured } from '../../lib/firebase';

interface SystemSettingsPanelProps {
  settings: SurveySettings;
  questions: SurveyQuestion[];
  onSaved: (next: SurveySettings) => void;
  onDataChanged: () => Promise<void>;
}

export const SystemSettingsPanel: React.FC<SystemSettingsPanelProps> = ({
  settings,
  questions,
  onSaved,
  onDataChanged,
}) => {
  const [form, setForm] = useState<SurveySettings>({ ...settings });
  const [saving, setSaving] = useState(false);
  const [creatingTest, setCreatingTest] = useState(false);
  const [healthLoading, setHealthLoading] = useState(false);
  const [healthResult, setHealthResult] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await saveSurveySettings(form);
      onSaved(form);
      setMessage({ type: 'ok', text: 'Đã lưu cấu hình khảo sát lên Cloud Firestore.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu cấu hình.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRunHealthCheck = async () => {
    setHealthLoading(true);
    try {
      const res = await testAdminFirestoreHealth();
      setHealthResult(
        res.firestoreConnected
          ? `Kết nối thành công · Quyền Admin hợp lệ · ${res.responseCount} bản ghi phản hồi · ${res.questionCount} câu hỏi.`
          : `Lỗi kết nối: ${res.message}`
      );
    } finally {
      setHealthLoading(false);
    }
  };

  const handleCreateTestRecord = async () => {
    setCreatingTest(true);
    setMessage(null);
    try {
      const code = await createSingleTestResponseAdmin(questions);
      await onDataChanged();
      setMessage({
        type: 'ok',
        text: `Đã tạo 1 phản hồi thử nghiệm (${code}) được gắn nhãn isTest = true. Dữ liệu này tách biệt hoàn toàn khỏi báo cáo chính thức.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tạo dữ liệu thử nghiệm.',
      });
    } finally {
      setCreatingTest(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {message && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <h3 className="font-display font-semibold text-slate-900">Cấu hình vận hành khảo sát</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tổng số đối tượng khảo sát mục tiêu
            </label>
            <input
              type="number"
              min={1}
              max={100000}
              value={form.targetParticipants}
              onChange={(e) => setForm({ ...form, targetParticipants: Number(e.target.value) })}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Thời gian thực hiện dự kiến
            </label>
            <input
              type="text"
              value={form.estimatedMinutes}
              onChange={(e) => setForm({ ...form, estimatedMinutes: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Mô tả ngắn trên Hero Section
          </label>
          <textarea
            rows={2}
            value={form.heroDescription || ''}
            onChange={(e) => setForm({ ...form, heroDescription: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Tiêu đề trang cảm ơn
          </label>
          <input
            type="text"
            value={form.thankYouTitle || ''}
            onChange={(e) => setForm({ ...form, thankYouTitle: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Lời nhắn trang cảm ơn
          </label>
          <textarea
            rows={2}
            value={form.thankYouMessage || ''}
            onChange={(e) => setForm({ ...form, thankYouMessage: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="pt-2 space-y-3 border-t border-slate-100">
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={form.isOpen}
              onChange={(e) => setForm({ ...form, isOpen: e.target.checked })}
              className="w-4 h-4 accent-blue-700"
            />
            Đang mở tiếp nhận phản hồi khảo sát
          </label>

          <div className="block">
            <label className="inline-flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.requireInviteCode}
                onChange={(e) => setForm({ ...form, requireInviteCode: e.target.checked })}
                className="w-4 h-4 accent-blue-700"
              />
              Yêu cầu mã mời riêng trước khi bắt đầu khảo sát
            </label>
          </div>

          {form.requireInviteCode && (
            <div className="max-w-xs pl-6">
              <label className="block text-xs font-medium text-slate-700 mb-1">Mã mời</label>
              <input
                type="text"
                value={form.inviteCode || ''}
                onChange={(e) => setForm({ ...form, inviteCode: e.target.value })}
                placeholder="VD: GENAI81"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>

        <div className="pt-3 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>Lưu cấu hình</span>
          </button>
        </div>
      </form>

      {/* Firebase Verification & Isolated Test Data */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-700" />
          <h3 className="font-display font-semibold text-slate-900">
            Kiểm tra kết nối Firebase & dữ liệu thử nghiệm
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-4">
          <p>Project ID: <span className="font-mono text-slate-900">{FIREBASE_CONFIG.projectId}</span></p>
          <p>Database: <span className="font-mono text-slate-900">{FIREBASE_CONFIG.firestoreDatabaseId}</span></p>
          <p>Storage Bucket: <span className="font-mono text-slate-900">{FIREBASE_CONFIG.storageBucket}</span></p>
          <p>App Check: <span className="font-medium text-slate-900">{isAppCheckConfigured ? 'Đã kích hoạt' : 'Chưa gắn reCAPTCHA Site Key'}</span></p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={handleRunHealthCheck}
            disabled={healthLoading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60"
          >
            {healthLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            <span>Kiểm tra kết nối Firestore</span>
          </button>
          <button
            type="button"
            onClick={handleCreateTestRecord}
            disabled={creatingTest}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer disabled:opacity-60"
          >
            {creatingTest ? <Loader2 className="w-4 h-4 animate-spin" /> : <FlaskConical className="w-4 h-4" />}
            <span>Tạo 1 bản ghi thử nghiệm (isTest)</span>
          </button>
        </div>

        {healthResult && (
          <p className="text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            {healthResult}
          </p>
        )}
      </div>
    </div>
  );
};
