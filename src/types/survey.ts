export type QuestionGroup = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

export type QuestionType =
  | 'single'
  | 'multiple'
  | 'dropdown'
  | 'likert'
  | 'rating'
  | 'nps'
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'matrix';

export interface QuestionCondition {
  questionCode: string;
  operator: 'equals' | 'notEquals' | 'includes';
  value: string;
}

export interface SurveyQuestion {
  id: string;
  code: string;
  group: QuestionGroup;
  title: string;
  description?: string;
  type: QuestionType;
  options?: string[];
  matrixRows?: string[];
  required: boolean;
  active: boolean;
  order: number;
  condition?: QuestionCondition;
}

export type AnswerValue =
  | string
  | number
  | string[]
  | Record<string, string | number>
  | undefined;

export type SurveyAnswers = Record<string, AnswerValue>;

export interface BrandSettings {
  projectName: string;
  vietnameseTitle: string;
  organizationName: string;
  developerName: string;
  contactEmail?: string;
  contactPhone?: string;
  primaryColor: string;
  logoUrl?: string;
  logoStoragePath?: string;
  logoHeight: number;
}

export interface SurveySettings {
  targetParticipants: number;
  isOpen: boolean;
  estimatedMinutes: string;
  heroDescription?: string;
  requireInviteCode: boolean;
  inviteCode?: string;
  thankYouTitle?: string;
  thankYouMessage?: string;
}

export interface SurveyResponseRecord {
  id: string;
  submissionCode: string;
  answers: SurveyAnswers;
  completedGroups?: QuestionGroup[];
  status: 'completed';
  isTest: boolean;
  hasContactInfo: boolean;
  durationSeconds?: number;
  inviteCodeUsed?: string;
  overallSatisfaction?: number;
  npsScore?: number;
  uiAvg?: number;
  contentAvg?: number;
  effectivenessAvg?: number;
  submittedAt: Date | null;
}

export interface ResponseContactInfo {
  fullName?: string;
  organization?: string;
  email?: string;
  consentToContact: string;
}

export interface AdminUserRecord {
  id: string;
  email: string;
  displayName?: string;
  role: 'owner' | 'admin';
  addedAt: Date | null;
  addedBy: string;
}

export interface AdminEmailRecord {
  email: string;
  displayName?: string;
  note?: string;
  role: 'owner' | 'admin';
  addedAt: Date | null;
  addedBy: string;
}

export interface QuestionGroupMeta {
  id: QuestionGroup;
  shortTitle: string;
  title: string;
  description: string;
}

export interface GroupSummary {
  group: QuestionGroup;
  label: string;
  average: number | null;
  sampleCount: number;
}

export interface DistributionItem {
  label: string;
  count: number;
  percentage: number;
}

export interface LikertBreakdownItem {
  code: string;
  title: string;
  average: number;
  sampleCount: number;
  counts: [number, number, number, number, number]; // 1..5
}

export interface SurveyAnalytics {
  totalResponses: number;
  targetParticipants: number;
  responseRate: number;
  avgSatisfaction: number | null;
  avgUi: number | null;
  avgContent: number | null;
  avgEffectiveness: number | null;
  npsScore: number | null;
  npsPromoters: number;
  npsPassives: number;
  npsDetractors: number;
  satisfactionPie: DistributionItem[];
  groupRadar: { subject: string; score: number; fullMark: number }[];
  criteriaBars: { code: string; label: string; score: number; group: string }[];
  usageFrequency: DistributionItem[];
  deviceDistribution: DistributionItem[];
  likertDistribution: LikertBreakdownItem[];
  npsDistribution: { score: string; count: number; zone: 'detractor' | 'passive' | 'promoter' }[];
  timelineTrend: { date: string; count: number; cumulative: number }[];
  openFeedback: {
    questionCode: string;
    questionTitle: string;
    entries: { responseId: string; submissionCode: string; text: string; submittedAt: Date | null }[];
  }[];
  topStrengthKeywords: { keyword: string; count: number }[];
  topIssueKeywords: { keyword: string; count: number }[];
  topFeatureKeywords: { keyword: string; count: number }[];
  avgContributionScore: number | null;
}

export const QUESTION_GROUPS: QuestionGroupMeta[] = [
  {
    id: 'A',
    shortTitle: 'Sử dụng',
    title: 'Nhóm A: Thông tin sử dụng hệ thống',
    description: 'Mức độ, tần suất, thiết bị và thói quen ôn luyện của thầy/cô.',
  },
  {
    id: 'B',
    shortTitle: 'Giao diện',
    title: 'Nhóm B: Giao diện và trải nghiệm sử dụng',
    description: 'Đánh giá mức độ dễ dùng, ổn định và khả năng hiển thị trên thiết bị.',
  },
  {
    id: 'C',
    shortTitle: 'Nội dung',
    title: 'Nhóm C: Chất lượng nội dung ôn luyện',
    description: 'Mức độ phù hợp, rõ ràng, đầy đủ và tính hệ thống của câu hỏi, tài liệu.',
  },
  {
    id: 'D',
    shortTitle: 'Hiệu quả',
    title: 'Nhóm D: Hiệu quả hỗ trợ ôn luyện',
    description: 'Đánh giá khách quan vai trò hỗ trợ của hệ thống cùng các nguồn học liệu khác.',
  },
  {
    id: 'E',
    shortTitle: 'Sau kỳ thi',
    title: 'Nhóm E: Đánh giá sau kỳ thi',
    description: 'Liên hệ giữa quá trình chuẩn bị và trải nghiệm thực tế tại kỳ thi.',
  },
  {
    id: 'F',
    shortTitle: 'Hài lòng',
    title: 'Nhóm F: Mức độ hài lòng và đề xuất',
    description: 'Chỉ số hài lòng chung, khả năng giới thiệu (NPS) và định hướng cải tiến.',
  },
  {
    id: 'G',
    shortTitle: 'Cá nhân',
    title: 'Nhóm G: Thông tin cá nhân (Không bắt buộc)',
    description: 'Hoàn toàn tùy chọn — thầy/cô có thể bỏ trống và gửi khảo sát ẩn danh.',
  },
];

export const LIKERT_LABELS: Record<number, string> = {
  1: 'Hoàn toàn không đồng ý',
  2: 'Không đồng ý',
  3: 'Bình thường',
  4: 'Đồng ý',
  5: 'Hoàn toàn đồng ý',
};

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single: 'Chọn một đáp án',
  multiple: 'Chọn nhiều đáp án',
  dropdown: 'Danh sách thả xuống',
  likert: 'Thang Likert 1–5',
  rating: 'Đánh giá sao (1–5)',
  nps: 'Thang NPS (0–10)',
  text: 'Văn bản ngắn',
  textarea: 'Văn bản dài',
  number: 'Số',
  date: 'Ngày tháng',
  matrix: 'Ma trận nhiều tiêu chí',
};
