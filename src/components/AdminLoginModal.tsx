import React, { useState } from 'react';
import { Lock, X, Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandSettings } from '../types/survey';
import { BrandMark } from './BrandMark';

interface AdminLoginModalProps {
  open: boolean;
  brand: BrandSettings;
  onClose: () => void;
  onAuthenticated: () => void;
}

export const AdminLoginModal: React.FC<AdminLoginModalProps> = ({
  open,
  brand,
  onClose,
  onAuthenticated,
}) => {
  const { signInAdmin, signInError, clearSignInError, user, isAdmin, signOutAdmin } = useAuth();
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const ok = await signInAdmin();
      if (ok) onAuthenticated();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 relative animate-fade-up">
        <button
          type="button"
          onClick={() => {
            clearSignInError();
            onClose();
          }}
          aria-label="Đóng hộp thoại đăng nhập"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-6">
          <BrandMark brand={brand} height={28} />
        </div>

        <div className="flex items-center gap-2.5 mb-2">
          <Lock className="w-5 h-5 text-slate-800" />
          <h2 id="admin-login-title" className="font-display text-xl font-bold text-slate-900">
            Đăng nhập Quản trị
          </h2>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Khu vực phân tích và quản lý khảo sát được bảo vệ bằng <strong>Firebase Authentication</strong>. Chỉ tài khoản quản trị được ủy quyền mới có quyền truy cập.
        </p>

        {signInError && (
          <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-800">
            <ShieldAlert className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{signInError}</span>
          </div>
        )}

        {user && !isAdmin ? (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              Đang đăng nhập: <span className="font-medium text-slate-700">{user.email}</span>
            </p>
            <button
              type="button"
              onClick={async () => {
                await signOutAdmin();
              }}
              className="w-full py-2.5 px-4 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Đăng xuất và đổi tài khoản
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full py-3 px-4 flex items-center justify-center gap-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.8H12z"
                  />
                </svg>
                <span>Đăng nhập bằng Google</span>
              </>
            )}
          </button>
        )}

        <p className="text-[11px] text-slate-500 mt-5 text-center leading-relaxed">
          Không hỗ trợ đăng ký tài khoản Admin công khai. Người tham gia khảo sát không cần đăng nhập.
        </p>
      </div>
    </div>
  );
};
