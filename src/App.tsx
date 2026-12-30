import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { SurveyWizard } from './components/SurveyWizard';
import { ThankYouScreen } from './components/ThankYouScreen';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import {
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_QUESTIONS,
  DEFAULT_SURVEY_SETTINGS,
} from './data/defaultQuestions';
import {
  fetchBrandSettings,
  fetchQuestions,
  fetchSurveySettings,
} from './services/firestoreService';
import { BrandSettings, SurveyQuestion, SurveySettings } from './types/survey';

type AppView = 'landing' | 'survey' | 'thankyou' | 'admin';

function AppShell() {
  const { authReady, isAdmin } = useAuth();
  const [view, setView] = useState<AppView>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('autostart=1')) {
      return 'survey';
    }
    return 'landing';
  });

  const [brand, setBrand] = useState<BrandSettings>(DEFAULT_BRAND_SETTINGS);
  const [surveySettings, setSurveySettings] = useState<SurveySettings>(DEFAULT_SURVEY_SETTINGS);
  const [questions, setQuestions] = useState<SurveyQuestion[]>(DEFAULT_QUESTIONS);
  const [questionSource, setQuestionSource] = useState<'firestore' | 'default'>('default');
  const [initialLoaded, setInitialLoaded] = useState(false);

  const [submissionCode, setSubmissionCode] = useState('');
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  const loadPublicConfig = useCallback(async () => {
    const [b, s, qRes] = await Promise.all([
      fetchBrandSettings(),
      fetchSurveySettings(),
      fetchQuestions(),
    ]);
    setBrand(b);
    setSurveySettings(s);
    setQuestions(qRes.questions);
    setQuestionSource(qRes.source);
    setInitialLoaded(true);
  }, []);

  const refreshQuestionsOnly = useCallback(async () => {
    const qRes = await fetchQuestions();
    setQuestions(qRes.questions);
    setQuestionSource(qRes.source);
  }, []);

  useEffect(() => {
    let active = true;
    const fallbackTimer = window.setTimeout(() => {
      if (active) setInitialLoaded(true);
    }, 3000);
    loadPublicConfig().finally(() => {
      window.clearTimeout(fallbackTimer);
    });
    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
    };
  }, [loadPublicConfig]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('aile_survey_draft_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        setHasDraft(Boolean(parsed?.answers && Object.keys(parsed.answers).length > 0));
      } else {
        setHasDraft(false);
      }
    } catch {
      setHasDraft(false);
    }
  }, [view]);

  // Apply dynamic brand color token
  useEffect(() => {
    if (brand.primaryColor) {
      document.documentElement.style.setProperty('--brand-primary', brand.primaryColor);
    }
  }, [brand.primaryColor]);

  // Protect admin view strictly on verified Firebase Admin auth state
  useEffect(() => {
    if (view === 'admin' && authReady && !isAdmin) {
      setView('landing');
    }
  }, [view, authReady, isAdmin]);

  if (!initialLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
          <p className="text-sm">Đang tải hệ thống khảo sát...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {view === 'landing' && (
        <LandingPage
          brand={brand}
          surveySettings={surveySettings}
          questions={questions}
          hasDraft={hasDraft}
          onStartSurvey={() => setView('survey')}
          onOpenAdminLogin={() => {
            if (isAdmin) {
              setView('admin');
            } else {
              setLoginModalOpen(true);
            }
          }}
        />
      )}

      {view === 'survey' && (
        <SurveyWizard
          brand={brand}
          surveySettings={surveySettings}
          questions={questions}
          onBackHome={() => setView('landing')}
          onComplete={({ submissionCode: code }) => {
            setSubmissionCode(code);
            setHasDraft(false);
            setView('thankyou');
          }}
        />
      )}

      {view === 'thankyou' && (
        <ThankYouScreen
          brand={brand}
          surveySettings={surveySettings}
          submissionCode={submissionCode}
          onGoHome={() => setView('landing')}
        />
      )}

      {view === 'admin' && isAdmin && (
        <AdminDashboard
          brand={brand}
          surveySettings={surveySettings}
          questions={questions}
          questionSource={questionSource}
          onBrandUpdated={setBrand}
          onSettingsUpdated={setSurveySettings}
          onRefreshQuestions={refreshQuestionsOnly}
          onGoHome={() => setView('landing')}
        />
      )}

      <AdminLoginModal
        open={loginModalOpen}
        brand={brand}
        onClose={() => setLoginModalOpen(false)}
        onAuthenticated={() => {
          setLoginModalOpen(false);
          setView('admin');
        }}
      />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
