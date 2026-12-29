import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { checkIsAdminUser } from '../services/firestoreService';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminCheckLoading: boolean;
  signInError: string | null;
  signInAdmin: () => Promise<boolean>;
  signOutAdmin: () => Promise<void>;
  clearSignInError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminCheckLoading, setAdminCheckLoading] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setIsAdmin(false);
        setAdminCheckLoading(false);
        setAuthReady(true);
        return;
      }
      setAdminCheckLoading(true);
      try {
        const ok = await checkIsAdminUser(nextUser.uid, nextUser.email, nextUser.emailVerified);
        setIsAdmin(ok);
        if (!ok) {
          setSignInError(
            `Tài khoản ${nextUser.email || ''} không có quyền quản trị hệ thống khảo sát này.`
          );
        } else {
          setSignInError(null);
        }
      } catch {
        setIsAdmin(false);
      } finally {
        setAdminCheckLoading(false);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const signInAdmin = async (): Promise<boolean> => {
    setSignInError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const ok = await checkIsAdminUser(
        cred.user.uid,
        cred.user.email,
        cred.user.emailVerified
      );
      if (!ok) {
        await signOut(auth);
        setIsAdmin(false);
        setSignInError(
          `Tài khoản ${cred.user.email || ''} chưa được cấp quyền quản trị. Vui lòng đăng nhập bằng tài khoản Admin được ủy quyền.`
        );
        return false;
      }
      setIsAdmin(true);
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('popup-closed-by-user')) {
        setSignInError('Bạn đã đóng cửa sổ đăng nhập Google trước khi hoàn tất.');
      } else if (msg.includes('popup-blocked')) {
        setSignInError('Trình duyệt đã chặn cửa sổ bật lên. Vui lòng cho phép popup và thử lại.');
      } else {
        setSignInError(`Không thể đăng nhập: ${msg}`);
      }
      return false;
    }
  };

  const signOutAdmin = async (): Promise<void> => {
    await signOut(auth);
    setIsAdmin(false);
    setSignInError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        adminCheckLoading,
        signInError,
        signInAdmin,
        signOutAdmin,
        clearSignInError: () => setSignInError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
