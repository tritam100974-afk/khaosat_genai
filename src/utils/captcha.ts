export type PuzzleQuadrant = 'tl' | 'tr' | 'bl' | 'br';
export type PuzzleThemeId = 'rings' | 'compass' | 'blocks';

export interface McqChallenge {
  id: string;
  question: string;
  options: string[];
  correctOption: string;
}

export interface TrueFalseChallenge {
  id: string;
  statement: string;
  correctAnswer: boolean;
  explanation: string;
}

export interface PuzzlePieceOption {
  id: string;
  rotation: 0 | 90 | 180 | 270;
  colorShift: boolean;
}

export interface PuzzleChallenge {
  themeId: PuzzleThemeId;
  title: string;
  missingQuadrant: PuzzleQuadrant;
  options: PuzzlePieceOption[];
  correctOptionId: string;
}

export interface HumanCheckSession {
  mcq: McqChallenge;
  trueFalse: TrueFalseChallenge;
  puzzle: PuzzleChallenge;
}

export const MCQ_POOL: McqChallenge[] = [
  {
    id: 'mcq-nam-quoc-son-ha',
    question: 'Bài thơ "Nam quốc sơn hà" tương truyền là của ai?',
    options: ['Lý Thường Kiệt', 'Nguyễn Trãi', 'Trần Hưng Đạo', 'Nguyễn Du'],
    correctOption: 'Lý Thường Kiệt',
  },
  {
    id: 'mcq-truyen-kieu',
    question: 'Tác giả của kiệt tác "Truyện Kiều" là ai?',
    options: ['Nguyễn Du', 'Hồ Xuân Hương', 'Nguyễn Đình Chiểu', 'Nguyễn Khuyến'],
    correctOption: 'Nguyễn Du',
  },
  {
    id: 'mcq-binh-ngo-dai-cao',
    question: 'Tác phẩm "Bình Ngô đại cáo" do ai soạn thảo?',
    options: ['Nguyễn Trãi', 'Lê Lợi', 'Ngô Quyền', 'Chu Văn An'],
    correctOption: 'Nguyễn Trãi',
  },
  {
    id: 'mcq-thu-do-vn',
    question: 'Thủ đô của Việt Nam là thành phố nào?',
    options: ['Hà Nội', 'Đà Nẵng', 'Huế', 'TP. Hồ Chí Minh'],
    correctOption: 'Hà Nội',
  },
];

export const TRUE_FALSE_POOL: TrueFalseChallenge[] = [
  {
    id: 'tf-2xy-nhan-tu',
    statement: 'Trong biểu thức 2xy(a + b), 2xy có phải là nhân tử không?',
    correctAnswer: true,
    explanation: 'Đúng vì 2xy là thừa số nhân với (a + b).',
  },
  {
    id: 'tf-so-0-chan',
    statement: 'Trong toán học, số 0 là số chẵn.',
    correctAnswer: true,
    explanation: 'Đúng vì 0 chia hết cho 2.',
  },
  {
    id: 'tf-tam-giac-deu',
    statement: 'Một tam giác đều có ba góc đều bằng 60°.',
    correctAnswer: true,
    explanation: 'Đúng vì tổng ba góc là 180° và chia đều cho 3.',
  },
  {
    id: 'tf-nhan-voi-0',
    statement: 'Trong phép nhân, 5 × 0 bằng 5.',
    correctAnswer: false,
    explanation: 'Sai vì bất kỳ số nào nhân với 0 đều bằng 0.',
  },
];

export const PUZZLE_THEMES: { id: PuzzleThemeId; title: string }[] = [
  { id: 'rings', title: 'Chọn mảnh hình tròn còn thiếu để ghép đúng vào ô có dấu ?' },
  { id: 'compass', title: 'Chọn mảnh ngôi sao còn thiếu để hoàn thiện hình' },
  { id: 'blocks', title: 'Chọn mảnh góc còn thiếu khớp với đường viền màu' },
];

const QUADRANTS: PuzzleQuadrant[] = ['tl', 'tr', 'bl', 'br'];

function shuffleArray<T>(items: T[], randomFn: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Create a friendly 3-step human verification session:
 * 1) Easy Vietnamese general-knowledge MCQ (always includes Nam Quốc Sơn Hà in pool)
 * 2) Easy True/False check (includes 2xy factor question in pool)
 * 3) Simple 2x2 missing-piece SVG puzzle with 4 large choices
 */
export function createHumanCheckSession(
  randomFn: () => number = Math.random
): HumanCheckSession {
  const mcqRaw = MCQ_POOL[Math.floor(randomFn() * MCQ_POOL.length)];
  const mcq: McqChallenge = {
    ...mcqRaw,
    options: shuffleArray(mcqRaw.options, randomFn),
  };

  const trueFalse = TRUE_FALSE_POOL[Math.floor(randomFn() * TRUE_FALSE_POOL.length)];

  const theme = PUZZLE_THEMES[Math.floor(randomFn() * PUZZLE_THEMES.length)];
  const missingQuadrant = QUADRANTS[Math.floor(randomFn() * QUADRANTS.length)];

  const correctOptionId = 'piece-correct';
  const rawOptions: PuzzlePieceOption[] = [
    { id: correctOptionId, rotation: 0, colorShift: false },
    { id: 'piece-rot-90', rotation: 90, colorShift: false },
    { id: 'piece-rot-180', rotation: 180, colorShift: false },
    { id: 'piece-color', rotation: 0, colorShift: true },
  ];

  const puzzle: PuzzleChallenge = {
    themeId: theme.id,
    title: theme.title,
    missingQuadrant,
    options: shuffleArray(rawOptions, randomFn),
    correctOptionId,
  };

  return { mcq, trueFalse, puzzle };
}

export function verifyMcqAnswer(challenge: McqChallenge, selectedOption: string | null): boolean {
  if (!selectedOption) return false;
  return selectedOption === challenge.correctOption;
}

export function verifyTrueFalseAnswer(
  challenge: TrueFalseChallenge,
  selectedAnswer: boolean | null
): boolean {
  if (selectedAnswer === null) return false;
  return selectedAnswer === challenge.correctAnswer;
}

export function verifyPuzzlePiece(
  challenge: PuzzleChallenge,
  selectedOptionId: string | null
): boolean {
  if (!selectedOptionId) return false;
  return selectedOptionId === challenge.correctOptionId;
}
