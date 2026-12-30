import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Lock,
  MailPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ADMIN_OWNER_EMAIL } from '../../lib/firebase';
import {
  fetchAdminEmails,
  grantAdminEmail,
  isValidAdminEmailFormat,
  revokeAdminEmail,
} from '../../services/firestoreService';
import { AdminEmailRecord } from '../../types/survey';
import { useAuth } from '../../contexts/AuthContext';

function formatDateVi(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const AdminAccessPanel: React.FC = () => {
  const { user } = useAuth();
  const [adminEmails, setAdminEmails] = useState<AdminEmailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [confirmRevokeEmail, setConfirmRevokeEmail] = useState<string | null>(null);
  const [revokingEmail, setRevokingEmail] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const items = await fetchAdminEmails();
      setAdminEmails(items);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải danh sách email quản trị từ Firestore.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedEmail = emailInput.trim().toLowerCase();
    if (!isValidAdminEmailFormat(trimmedEmail)) {
      setFeedback({
        type: 'error',
        text: 'Vui lòng nhập đúng định dạng email Google (ví dụ: ten@gmail.com).',
      });
      return;
    }

    setSubmitting(true);
    try {
      await grantAdminEmail({
        email: trimmedEmail,
        displayName: nameInput,
        note: noteInput,
      });
      setEmailInput('');
      setNameInput('');
      setNoteInput('');
      setFeedback({
        type: 'success',
        text: `Đã cấp quyền Admin cho ${trimmedEmail}. Người dùng có thể đăng nhập ngay bằng tài khoản Google này.`,
      });
      await loadList();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể cấp quyền Admin. Vui lòng thử lại.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (email: string) => {
    setFeedback(null);
    setRevokingEmail(email);
    try {
      await revokeAdminEmail(email);
      setConfirmRevokeEmail(null);
      setFeedback({
        type: 'success',
        text: `Đã thu hồi quyền Admin của ${email}.`,
      });
      await loadList();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể thu hồi quyền. Vui lòng thử lại.',
      });
    } finally {
      setRevokingEmail(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Grant form */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex items-start gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
            <MailPlus className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display font-bold text-base text-slate-900">
              Cấp quyền Admin cho email Google khác
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Chỉ tài khoản Google đã xác minh email trong danh sách dưới đây mới có thể truy cập trang quản trị và xem phản hồi khảo sát.
            </p>
          </div>
        </div>

        <form onSubmit={handleGrant} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="admin-email-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Google cần cấp quyền *
              </label>
              <input
                id="admin-email-input"
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="example@gmail.com"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="admin-name-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Họ và tên (tùy chọn)
              </label>
              <input
                id="admin-name-input"
                type="text"
                maxLength={150}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="Ví dụ: Cô Nguyễn Văn A"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="admin-note-input"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Ghi chú (tùy chọn)
              </label>
              <input
                id="admin-note-input"
                type="text"
                maxLength={240}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ví dụ: Hỗ trợ tổng hợp báo cáo"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          {feedback && (
            <div
              className={`px-4 py-3 rounded-lg border text-sm flex items-start gap-2.5 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.type === 'success' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-slate-500">
              Người được cấp quyền chỉ cần bấm biểu tượng bánh răng ở cuối trang khảo sát và đăng nhập Google bằng đúng email này.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Đang cấp quyền...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Cấp quyền Admin</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Admin list */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              Danh sách tài khoản quản trị ({adminEmails.length + 1})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Bao gồm chủ sở hữu mặc định và các email được cấp thêm trên Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={loadList}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
        </div>

        {loadError && (
          <div className="m-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
            {loadError}
          </div>
        )}

        <div className="divide-y divide-slate-200">
          {/* Default Owner row */}
          <div className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-sm font-semibold text-slate-900 break-all">
                  {ADMIN_OWNER_EMAIL}
                </p>
                <span className="text-[11px] font-semibold text-blue-800 bg-blue-100 px-2 py-0.5 rounded">
                  Chủ sở hữu
                </span>
                {user?.email?.toLowerCase() === ADMIN_OWNER_EMAIL.toLowerCase() && (
                  <span className="text-[11px] font-medium text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    Đang đăng nhập
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Tài khoản quản trị gốc được bảo vệ cố định, không thể bị thu hồi quyền.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              <span>Cố định</span>
            </div>
          </div>

          {loading ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang tải danh sách quản trị viên...</span>
            </div>
          ) : adminEmails.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              Chưa có email nào được cấp thêm quyền Admin.
            </div>
          ) : (
            adminEmails.map((item) => {
              const isSelf = user?.email?.toLowerCase() === item.email.toLowerCase();
              const isConfirming = confirmRevokeEmail === item.email;
              const isBusy = revokingEmail === item.email;

              return (
                <div
                  key={item.email}
                  className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-sm font-semibold text-slate-900 break-all">
                        {item.email}
                      </p>
                      <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        Admin
                      </span>
                      {isSelf && (
                        <span className="text-[11px] font-medium text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                          Đang đăng nhập
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {[
                        item.displayName,
                        item.note,
                        `Cấp ngày ${formatDateVi(item.addedAt)}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isConfirming ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRevoke(item.email)}
                          disabled={isBusy}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer disabled:opacity-60"
                        >
                          {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          <span>Xác nhận thu hồi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRevokeEmail(null)}
                          disabled={isBusy}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                        >
                          Hủy
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmRevokeEmail(item.email)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Thu hồi</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};
