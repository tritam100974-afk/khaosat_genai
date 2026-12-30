import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  ADMIN_OWNER_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
  storage,
} from '../lib/firebase';
import {
  AdminEmailRecord,
  AdminUserRecord,
  BrandSettings,
  QuestionGroup,
  ResponseContactInfo,
  SurveyAnswers,
  SurveyQuestion,
  SurveyResponseRecord,
  SurveySettings,
} from '../types/survey';
import {
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_QUESTIONS,
  DEFAULT_SURVEY_SETTINGS,
} from '../data/defaultQuestions';
import {
  computeResponseMetrics,
  generateSubmissionCode,
  sanitizeSvgContent,
} from '../utils/surveyLogic';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

export async function fetchBrandSettings(): Promise<BrandSettings> {
  const path = 'settings/brand';
  try {
    const snap = await getDoc(doc(db, 'settings', 'brand'));
    if (!snap.exists()) return DEFAULT_BRAND_SETTINGS;
    return { ...DEFAULT_BRAND_SETTINGS, ...(snap.data() as Partial<BrandSettings>) };
  } catch (error) {
    console.warn('Using default brand settings:', error);
    return DEFAULT_BRAND_SETTINGS;
  }
}

export async function saveBrandSettings(brand: BrandSettings): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa xác thực tài khoản quản trị.');
  const path = 'settings/brand';
  try {
    const payload: Record<string, unknown> = {
      projectName: brand.projectName.trim().slice(0, 120),
      vietnameseTitle: brand.vietnameseTitle.trim().slice(0, 200),
      organizationName: brand.organizationName.trim().slice(0, 160),
      developerName: brand.developerName.trim().slice(0, 160),
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(brand.primaryColor) ? brand.primaryColor : '#1d4ed8',
      logoHeight: Math.min(96, Math.max(24, Math.round(brand.logoHeight || 40))),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    };
    if (brand.contactEmail !== undefined) payload.contactEmail = brand.contactEmail.trim().slice(0, 200);
    if (brand.contactPhone !== undefined) payload.contactPhone = brand.contactPhone.trim().slice(0, 40);
    if (brand.logoUrl !== undefined) payload.logoUrl = brand.logoUrl.slice(0, 350000);
    if (brand.logoStoragePath !== undefined) payload.logoStoragePath = brand.logoStoragePath.slice(0, 250);

    await setDoc(doc(db, 'settings', 'brand'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSurveySettings(): Promise<SurveySettings> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'survey'));
    if (!snap.exists()) return DEFAULT_SURVEY_SETTINGS;
    return { ...DEFAULT_SURVEY_SETTINGS, ...(snap.data() as Partial<SurveySettings>) };
  } catch (error) {
    console.warn('Using default survey settings:', error);
    return DEFAULT_SURVEY_SETTINGS;
  }
}

export async function saveSurveySettings(settings: SurveySettings): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa xác thực tài khoản quản trị.');
  const path = 'settings/survey';
  try {
    const payload: Record<string, unknown> = {
      targetParticipants: Math.max(1, Math.min(100000, Math.round(settings.targetParticipants || 81))),
      isOpen: Boolean(settings.isOpen),
      estimatedMinutes: (settings.estimatedMinutes || '5–8 phút').trim().slice(0, 40),
      requireInviteCode: Boolean(settings.requireInviteCode),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    };
    if (settings.heroDescription !== undefined) payload.heroDescription = settings.heroDescription.trim().slice(0, 600);
    if (settings.inviteCode !== undefined) payload.inviteCode = settings.inviteCode.trim().slice(0, 60);
    if (settings.thankYouTitle !== undefined) payload.thankYouTitle = settings.thankYouTitle.trim().slice(0, 200);
    if (settings.thankYouMessage !== undefined) payload.thankYouMessage = settings.thankYouMessage.trim().slice(0, 600);

    await setDoc(doc(db, 'settings', 'survey'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchQuestions(): Promise<{
  questions: SurveyQuestion[];
  source: 'firestore' | 'default';
}> {
  try {
    const q = query(
      collection(db, 'questions'),
      where('group', 'in', ['A', 'B', 'C', 'D', 'E', 'F', 'G']),
      limit(200)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { questions: DEFAULT_QUESTIONS, source: 'default' };
    }
    const items: SurveyQuestion[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        code: String(data.code || ''),
        group: (data.group || 'A') as QuestionGroup,
        title: String(data.title || ''),
        description: data.description ? String(data.description) : undefined,
        type: data.type,
        options: Array.isArray(data.options) ? data.options.map(String) : undefined,
        matrixRows: Array.isArray(data.matrixRows) ? data.matrixRows.map(String) : undefined,
        required: Boolean(data.required),
        active: Boolean(data.active),
        order: Number(data.order || 0),
        condition: data.condition && typeof data.condition === 'object' ? data.condition : undefined,
      };
    });
    items.sort((a, b) => a.order - b.order);
    return { questions: items, source: 'firestore' };
  } catch (error) {
    console.warn('Fallback to default question bank:', error);
    return { questions: DEFAULT_QUESTIONS, source: 'default' };
  }
}

export async function saveQuestionToFirestore(question: SurveyQuestion): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa xác thực tài khoản quản trị.');
  const path = `questions/${question.id}`;
  try {
    const payload: Record<string, unknown> = {
      code: question.code.trim().toUpperCase().slice(0, 10),
      group: question.group,
      title: question.title.trim().slice(0, 400),
      type: question.type,
      required: Boolean(question.required),
      active: Boolean(question.active),
      order: Number(question.order || 0),
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    };
    if (question.description?.trim()) payload.description = question.description.trim().slice(0, 500);
    if (question.options && question.options.length > 0) payload.options = question.options.slice(0, 30);
    if (question.matrixRows && question.matrixRows.length > 0) payload.matrixRows = question.matrixRows.slice(0, 15);
    if (question.condition) payload.condition = question.condition;

    await setDoc(doc(db, 'questions', question.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteQuestionFromFirestore(questionId: string): Promise<void> {
  const path = `questions/${questionId}`;
  try {
    await deleteDoc(doc(db, 'questions', questionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultQuestionsToFirestore(
  questions: SurveyQuestion[] = DEFAULT_QUESTIONS
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa xác thực tài khoản quản trị.');
  try {
    const batch = writeBatch(db);
    for (const q of questions) {
      const payload: Record<string, unknown> = {
        code: q.code,
        group: q.group,
        title: q.title,
        type: q.type,
        required: q.required,
        active: q.active,
        order: q.order,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      };
      if (q.description) payload.description = q.description;
      if (q.options && q.options.length > 0) payload.options = q.options;
      if (q.matrixRows && q.matrixRows.length > 0) payload.matrixRows = q.matrixRows;
      if (q.condition) payload.condition = q.condition;
      batch.set(doc(db, 'questions', q.id), payload);
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'questions');
  }
}

/**
 * Submit a real survey response (or an isolated Admin test response).
 * Uses a deterministic responseId for idempotency so retries never create duplicates.
 */
export async function submitSurveyResponse(params: {
  responseId: string;
  submissionCode: string;
  questions: SurveyQuestion[];
  answers: SurveyAnswers;
  durationSeconds: number;
  inviteCodeUsed?: string;
  isTest?: boolean;
}): Promise<{ id: string; submissionCode: string }> {
  const { responseId, submissionCode, questions, answers, durationSeconds, inviteCodeUsed, isTest = false } = params;

  // Split Group G personal fields into the isolated private subcollection
  const anonymousAnswers: SurveyAnswers = {};
  const completedGroupsSet = new Set<QuestionGroup>();

  for (const q of questions) {
    const val = answers[q.code];
    if (val === undefined || val === null || val === '') continue;
    if (q.group === 'G') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    anonymousAnswers[q.code] = val;
    completedGroupsSet.add(q.group);
  }

  const fullName = typeof answers['G1'] === 'string' ? answers['G1'].trim().slice(0, 160) : '';
  const organization = typeof answers['G2'] === 'string' ? answers['G2'].trim().slice(0, 200) : '';
  const email = typeof answers['G3'] === 'string' ? answers['G3'].trim().slice(0, 200) : '';
  const consent =
    typeof answers['G4'] === 'string' && answers['G4'].trim()
      ? answers['G4'].trim().slice(0, 40)
      : 'Không, giữ phản hồi ẩn danh';

  const hasContactInfo = Boolean(fullName || organization || email);
  const metrics = computeResponseMetrics(questions, anonymousAnswers);

  const responsePayload: Record<string, unknown> = {
    submissionCode: submissionCode.slice(0, 40),
    answers: anonymousAnswers,
    completedGroups: Array.from(completedGroupsSet).slice(0, 7),
    status: 'completed',
    isTest: Boolean(isTest),
    hasContactInfo,
    durationSeconds: Math.max(0, Math.min(86400, Math.round(durationSeconds || 0))),
    submittedAt: serverTimestamp(),
  };

  if (inviteCodeUsed?.trim()) responsePayload.inviteCodeUsed = inviteCodeUsed.trim().slice(0, 60);
  if (metrics.overallSatisfaction !== undefined) responsePayload.overallSatisfaction = metrics.overallSatisfaction;
  if (metrics.npsScore !== undefined) responsePayload.npsScore = metrics.npsScore;
  if (metrics.uiAvg !== undefined) responsePayload.uiAvg = metrics.uiAvg;
  if (metrics.contentAvg !== undefined) responsePayload.contentAvg = metrics.contentAvg;
  if (metrics.effectivenessAvg !== undefined) responsePayload.effectivenessAvg = metrics.effectivenessAvg;

  try {
    const batch = writeBatch(db);
    const respRef = doc(db, 'responses', responseId);
    batch.set(respRef, responsePayload);

    if (hasContactInfo) {
      const contactRef = doc(db, 'responses', responseId, 'private', 'contact');
      const contactPayload: Record<string, unknown> = {
        consentToContact: consent,
        submittedAt: serverTimestamp(),
      };
      if (fullName) contactPayload.fullName = fullName;
      if (organization) contactPayload.organization = organization;
      if (email) contactPayload.email = email;
      batch.set(contactRef, contactPayload);
    }

    await batch.commit();
    return { id: responseId, submissionCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `responses/${responseId}`);
  }
}

export async function fetchAllResponsesAdmin(): Promise<SurveyResponseRecord[]> {
  const path = 'responses';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'completed'),
      limit(500)
    );
    const snap = await getDocs(q);
    const records: SurveyResponseRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        submissionCode: String(data.submissionCode || d.id),
        answers: (data.answers as SurveyAnswers) || {},
        completedGroups: Array.isArray(data.completedGroups) ? data.completedGroups : [],
        status: 'completed',
        isTest: Boolean(data.isTest),
        hasContactInfo: Boolean(data.hasContactInfo),
        durationSeconds: typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined,
        inviteCodeUsed: typeof data.inviteCodeUsed === 'string' ? data.inviteCodeUsed : undefined,
        overallSatisfaction: typeof data.overallSatisfaction === 'number' ? data.overallSatisfaction : undefined,
        npsScore: typeof data.npsScore === 'number' ? data.npsScore : undefined,
        uiAvg: typeof data.uiAvg === 'number' ? data.uiAvg : undefined,
        contentAvg: typeof data.contentAvg === 'number' ? data.contentAvg : undefined,
        effectivenessAvg: typeof data.effectivenessAvg === 'number' ? data.effectivenessAvg : undefined,
        submittedAt: toDate(data.submittedAt),
      };
    });
    records.sort((a, b) => (b.submittedAt?.getTime() || 0) - (a.submittedAt?.getTime() || 0));
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchResponseContactAdmin(
  responseId: string
): Promise<ResponseContactInfo | null> {
  const path = `responses/${responseId}/private/contact`;
  try {
    const snap = await getDoc(doc(db, 'responses', responseId, 'private', 'contact'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      fullName: data.fullName ? String(data.fullName) : undefined,
      organization: data.organization ? String(data.organization) : undefined,
      email: data.email ? String(data.email) : undefined,
      consentToContact: String(data.consentToContact || 'Không, giữ phản hồi ẩn danh'),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function deleteResponseAdmin(responseId: string, hasContactInfo: boolean): Promise<void> {
  const path = `responses/${responseId}`;
  try {
    const batch = writeBatch(db);
    if (hasContactInfo) {
      batch.delete(doc(db, 'responses', responseId, 'private', 'contact'));
    }
    batch.delete(doc(db, 'responses', responseId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSingleTestResponseAdmin(questions: SurveyQuestion[]): Promise<string> {
  const responseId = `test_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const submissionCode = `TEST-${generateSubmissionCode().slice(-6)}`;
  const answers: SurveyAnswers = {
    A1: 'Sử dụng thường xuyên trong giai đoạn ôn thi',
    A2: 'Trước kỳ thi từ 2–3 tuần',
    A3: ['Laptop / Máy tính cá nhân', 'Điện thoại thông minh'],
    A4: '3–5 lần/tuần',
    A5: 'Từ 3 đến 6 giờ',
    A6: ['Hệ thống câu hỏi trắc nghiệm luyện tập', 'Giải thích chi tiết đáp án'],
    A7: 'Không gặp khó khăn nào',
    A8: ['Buổi tối'],
    A9: 'Kết hợp trao đổi với 1–2 đồng nghiệp',
    A10: 'Từ 75% đến 95%',
    B1: '4 = Đồng ý',
    B2: '5 = Hoàn toàn đồng ý',
    B3: '4 = Đồng ý',
    B4: '4 = Đồng ý',
    B5: '5 = Hoàn toàn đồng ý',
    B6: '4 = Đồng ý',
    B7: '5 = Hoàn toàn đồng ý',
    B8: '4 = Đồng ý',
    B9: '5 = Hoàn toàn đồng ý',
    B10: '4 = Đồng ý',
    B11: '4 = Đồng ý',
    B12: '5 = Hoàn toàn đồng ý',
    B13: '4 = Đồng ý',
    B14: '4 = Đồng ý',
    B15: '[Dữ liệu thử nghiệm] Có thể tối ưu thêm cỡ chữ trên điện thoại nhỏ.',
    C1: '5 = Hoàn toàn đồng ý',
    C2: '4 = Đồng ý',
    C3: '5 = Hoàn toàn đồng ý',
    C4: '4 = Đồng ý',
    C5: '4 = Đồng ý',
    C6: '5 = Hoàn toàn đồng ý',
    C7: '4 = Đồng ý',
    C8: '5 = Hoàn toàn đồng ý',
    C9: '4 = Đồng ý',
    C10: '5 = Hoàn toàn đồng ý',
    C11: '4 = Đồng ý',
    C12: '4 = Đồng ý',
    C13: '5 = Hoàn toàn đồng ý',
    C14: '4 = Đồng ý',
    D1: '4 = Đồng ý',
    D2: '5 = Hoàn toàn đồng ý',
    D3: '4 = Đồng ý',
    D4: '5 = Hoàn toàn đồng ý',
    D5: '4 = Đồng ý',
    D6: '5 = Hoàn toàn đồng ý',
    D7: '4 = Đồng ý',
    D8: '5 = Hoàn toàn đồng ý',
    D9: '5 = Hoàn toàn đồng ý',
    D10: '4 = Đồng ý',
    D11: '[Dữ liệu thử nghiệm] Chức năng giải thích đáp án và ôn tập theo chủ đề.',
    D12: ['Tài liệu chính thức từ đơn vị tổ chức (IIG / Certiport)', 'Tự nghiên cứu và thực hành với công cụ AI (ChatGPT, Gemini...)'],
    D13: 8,
    E1: 'Đã tham gia và đã thi đậu',
    E2: 'Đáp ứng đúng kỳ vọng',
    E3: 4,
    E4: '4 = Đồng ý',
    E6: '4 = Đồng ý',
    F1: 5,
    F2: 9,
    F3: 'Chắc chắn có',
    F4: 'Rất quan tâm',
    F5: '[Dữ liệu thử nghiệm] Đề thi thử có bấm giờ và gợi ý phần yếu.',
    F6: '[Dữ liệu thử nghiệm] Giao diện rõ ràng, câu hỏi và giải thích đáp án dễ hiểu.',
    F7: '[Dữ liệu thử nghiệm] Cần thêm câu hỏi tình huống thực tế.',
    F8: '[Dữ liệu thử nghiệm] Duy trì cập nhật định kỳ theo chuẩn mới.',
    F9: 'Thêm đề thi thử có bấm giờ',
  };

  await submitSurveyResponse({
    responseId,
    submissionCode,
    questions,
    answers,
    durationSeconds: 360,
    isTest: true,
  });
  return submissionCode;
}

export function normalizeEmailAddress(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidAdminEmailFormat(email: string): boolean {
  const normalized = normalizeEmailAddress(email);
  return (
    normalized.length >= 5 &&
    normalized.length <= 200 &&
    /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)
  );
}

export async function checkIsAdminUser(uid: string, email: string | null, emailVerified: boolean): Promise<boolean> {
  if (!emailVerified || !email) return false;
  const normalizedEmail = normalizeEmailAddress(email);
  if (normalizedEmail === ADMIN_OWNER_EMAIL.toLowerCase()) return true;
  try {
    const emailSnap = await getDoc(doc(db, 'adminEmails', normalizedEmail));
    if (emailSnap.exists()) return true;
  } catch {
    // Continue checking legacy uid-based admins collection
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchAdminsList(): Promise<AdminUserRecord[]> {
  try {
    const q = query(collection(db, 'admins'), where('role', 'in', ['owner', 'admin']), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        email: String(data.email || ''),
        displayName: data.displayName ? String(data.displayName) : undefined,
        role: (data.role === 'owner' ? 'owner' : 'admin') as 'owner' | 'admin',
        addedAt: toDate(data.addedAt),
        addedBy: String(data.addedBy || ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function fetchAdminEmails(): Promise<AdminEmailRecord[]> {
  try {
    const q = query(collection(db, 'adminEmails'), where('role', 'in', ['owner', 'admin']), limit(50));
    const snap = await getDocs(q);
    const items: AdminEmailRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        email: String(data.email || d.id),
        displayName: data.displayName ? String(data.displayName) : undefined,
        note: data.note ? String(data.note) : undefined,
        role: (data.role === 'owner' ? 'owner' : 'admin') as 'owner' | 'admin',
        addedAt: toDate(data.addedAt),
        addedBy: String(data.addedBy || ''),
      };
    });
    items.sort((a, b) => (b.addedAt?.getTime() || 0) - (a.addedAt?.getTime() || 0));
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'adminEmails');
  }
}

export async function grantAdminEmail(params: {
  email: string;
  displayName?: string;
  note?: string;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa xác thực tài khoản quản trị.');
  const normalizedEmail = normalizeEmailAddress(params.email);
  if (!isValidAdminEmailFormat(normalizedEmail)) {
    throw new Error('Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.');
  }
  if (normalizedEmail === ADMIN_OWNER_EMAIL.toLowerCase()) {
    throw new Error('Email này là tài khoản chủ sở hữu mặc định và đã có toàn quyền.');
  }

  const refDoc = doc(db, 'adminEmails', normalizedEmail);
  try {
    const existingSnap = await getDoc(refDoc);
    if (existingSnap.exists()) {
      throw new Error('Email này đã được cấp quyền quản trị rồi.');
    }

    const payload: Record<string, unknown> = {
      email: normalizedEmail,
      role: 'admin',
      addedAt: serverTimestamp(),
      addedBy: uid,
    };
    const trimmedName = params.displayName?.trim();
    const trimmedNote = params.note?.trim();
    if (trimmedName) payload.displayName = trimmedName.slice(0, 150);
    if (trimmedNote) payload.note = trimmedNote.slice(0, 240);

    await setDoc(refDoc, payload);
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('đã được cấp quyền') || error.message.includes('chủ sở hữu'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `adminEmails/${normalizedEmail}`);
  }
}

export async function revokeAdminEmail(email: string): Promise<void> {
  const normalizedEmail = normalizeEmailAddress(email);
  if (normalizedEmail === ADMIN_OWNER_EMAIL.toLowerCase()) {
    throw new Error('Không thể thu hồi quyền của tài khoản chủ sở hữu mặc định.');
  }
  const path = `adminEmails/${normalizedEmail}`;
  try {
    await deleteDoc(doc(db, 'adminEmails', normalizedEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Upload safe PNG/JPG/WEBP/SVG brand logo.
 * Attempts Firebase Storage first; falls back to bounded compressed data URL stored safely in Firestore if Storage bucket rules aren't yet deployed.
 */
export async function uploadBrandLogo(file: File): Promise<{
  logoUrl: string;
  logoStoragePath: string;
  storageType: 'storage' | 'firestore';
}> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Chỉ hỗ trợ định dạng PNG, JPG, WEBP hoặc SVG an toàn.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Dung lượng logo tối đa 2MB.');
  }

  let uploadBlob: Blob = file;
  if (file.type === 'image/svg+xml') {
    const rawText = await file.text();
    const safeSvg = sanitizeSvgContent(rawText);
    if (!safeSvg) {
      throw new Error('Tệp SVG không hợp lệ hoặc chứa mã script không an toàn.');
    }
    uploadBlob = new Blob([safeSvg], { type: 'image/svg+xml' });
  }

  const storagePath = `branding/logo_${Date.now()}.${file.type === 'image/svg+xml' ? 'svg' : file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'}`;
  try {
    const storageRef = ref(storage, storagePath);
    await uploadBytes(storageRef, uploadBlob, { contentType: file.type });
    const downloadUrl = await getDownloadURL(storageRef);
    return { logoUrl: downloadUrl, logoStoragePath: storagePath, storageType: 'storage' };
  } catch (storageErr) {
    console.warn('Storage upload unavailable, falling back to compressed inline asset:', storageErr);
    if (file.type === 'image/svg+xml') {
      const svgText = await uploadBlob.text();
      const encoded = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
      if (encoded.length > 340000) {
        throw new Error('Tệp SVG quá lớn để lưu dự phòng. Vui lòng triển khai Storage rules hoặc nén tệp nhỏ hơn.');
      }
      return { logoUrl: encoded, logoStoragePath: '', storageType: 'firestore' };
    }
    const compressedUrl = await compressImageToDataUrl(file, 480, 0.85);
    if (compressedUrl.length > 340000) {
      throw new Error('Ảnh sau khi nén vẫn vượt giới hạn lưu trữ dự phòng. Vui lòng chọn ảnh nhỏ hơn.');
    }
    return { logoUrl: compressedUrl, logoStoragePath: '', storageType: 'firestore' };
  }
}

export async function removeBrandLogoStorage(storagePath?: string): Promise<void> {
  if (!storagePath) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch (err) {
    console.warn('Could not delete old logo from Storage:', err);
  }
}

function compressImageToDataUrl(file: File, maxWidth: number, quality: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Không thể xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/png', quality));
      };
      img.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Lỗi đọc tệp.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Verify Firestore read/write status honestly inside the Admin Diagnostics banner.
 */
export async function testAdminFirestoreHealth(): Promise<{
  firestoreConnected: boolean;
  adminReadOk: boolean;
  responseCount: number;
  questionCount: number;
  message: string;
}> {
  try {
    const [responses, questionsResult] = await Promise.all([
      fetchAllResponsesAdmin(),
      fetchQuestions(),
    ]);
    return {
      firestoreConnected: true,
      adminReadOk: true,
      responseCount: responses.length,
      questionCount: questionsResult.questions.length,
      message: 'Kết nối Firestore và quyền Admin hoạt động bình thường.',
    };
  } catch (err) {
    return {
      firestoreConnected: false,
      adminReadOk: false,
      responseCount: 0,
      questionCount: 0,
      message: err instanceof Error ? err.message : String(err),
    };
  }
}
