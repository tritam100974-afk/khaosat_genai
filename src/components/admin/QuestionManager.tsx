import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Database,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  QUESTION_GROUPS,
  QUESTION_TYPE_LABELS,
  QuestionGroup,
  QuestionType,
  SurveyQuestion,
} from '../../types/survey';
import {
  deleteQuestionFromFirestore,
  saveQuestionToFirestore,
  seedDefaultQuestionsToFirestore,
} from '../../services/firestoreService';

interface QuestionManagerProps {
  questions: SurveyQuestion[];
  questionSource: 'firestore' | 'default';
  onRefresh: () => Promise<void>;
}

export const QuestionManager: React.FC<QuestionManagerProps> = ({
  questions,
  questionSource,
  onRefresh,
}) => {
  const [groupFilter, setGroupFilter] = useState<'ALL' | QuestionGroup>('ALL');
  const [editing, setEditing] = useState<SurveyQuestion | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [optionsText, setOptionsText] = useState('');
  const [matrixRowsText, setMatrixRowsText] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const list =
      groupFilter === 'ALL' ? questions : questions.filter((q) => q.group === groupFilter);
    return [...list].sort((a, b) => a.order - b.order);
  }, [questions, groupFilter]);

  const activeCount = questions.filter((q) => q.active).length;

  const ensureSeededThenRun = async () => {
    if (questionSource === 'default') {
      await seedDefaultQuestionsToFirestore(questions);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      await seedDefaultQuestionsToFirestore(questions);
      await onRefresh();
      setStatusMsg('Đã đồng bộ toàn bộ ngân hàng câu hỏi lên Cloud Firestore thành công.');
    } catch (err) {
      setStatusMsg(`Lỗi đồng bộ: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleActive = async (q: SurveyQuestion) => {
    setBusyId(q.id);
    setStatusMsg(null);
    try {
      await ensureSeededThenRun();
      await saveQuestionToFirestore({ ...q, active: !q.active });
      await onRefresh();
    } catch (err) {
      setStatusMsg(`Lỗi cập nhật: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleGroupActive = async (group: QuestionGroup, nextActive: boolean) => {
    setSeeding(true);
    setStatusMsg(null);
    try {
      await ensureSeededThenRun();
      const targets = questions.filter((q) => q.group === group);
      for (const q of targets) {
        if (q.active !== nextActive) {
          await saveQuestionToFirestore({ ...q, active: nextActive });
        }
      }
      await onRefresh();
      setStatusMsg(
        `Đã ${nextActive ? 'bật hiển thị' : 'ẩn'} toàn bộ câu hỏi Nhóm ${group}.`
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleMove = async (q: SurveyQuestion, dir: -1 | 1) => {
    const idx = filtered.findIndex((item) => item.id === q.id);
    const swap = filtered[idx + dir];
    if (!swap) return;
    setBusyId(q.id);
    try {
      await ensureSeededThenRun();
      await saveQuestionToFirestore({ ...q, order: swap.order });
      await saveQuestionToFirestore({ ...swap, order: q.order });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const openCreateModal = () => {
    const targetGroup: QuestionGroup = groupFilter === 'ALL' ? 'F' : groupFilter;
    const sameGroupCount = questions.filter((q) => q.group === targetGroup).length;
    const nextOrder = Math.max(0, ...questions.map((q) => q.order)) + 1;
    setIsNew(true);
    setEditing({
      id: `q_${targetGroup}${sameGroupCount + 1}_${Date.now().toString(36).slice(-3)}`,
      code: `${targetGroup}${sameGroupCount + 1}`,
      group: targetGroup,
      title: '',
      description: '',
      type: 'single',
      options: ['Lựa chọn 1', 'Lựa chọn 2'],
      matrixRows: [],
      required: false,
      active: true,
      order: nextOrder,
    });
    setOptionsText('Lựa chọn 1\nLựa chọn 2');
    setMatrixRowsText('');
  };

  const openEditModal = (q: SurveyQuestion) => {
    setIsNew(false);
    setEditing({ ...q });
    setOptionsText((q.options || []).join('\n'));
    setMatrixRowsText((q.matrixRows || []).join('\n'));
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    setBusyId(editing.id);
    setStatusMsg(null);
    try {
      await ensureSeededThenRun();
      const parsedOptions = optionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const parsedRows = matrixRowsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      await saveQuestionToFirestore({
        ...editing,
        code: editing.code.trim().toUpperCase(),
        options:
          editing.type === 'single' ||
          editing.type === 'multiple' ||
          editing.type === 'dropdown' ||
          editing.type === 'matrix' ||
          editing.type === 'likert'
            ? parsedOptions
            : undefined,
        matrixRows: editing.type === 'matrix' ? parsedRows : undefined,
      });
      await onRefresh();
      setEditing(null);
      setStatusMsg(`Đã lưu câu hỏi ${editing.code}.`);
    } catch (err) {
      setStatusMsg(`Lỗi lưu câu hỏi: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (q: SurveyQuestion) => {
    setBusyId(q.id);
    try {
      await ensureSeededThenRun();
      await deleteQuestionFromFirestore(q.id);
      await onRefresh();
      setStatusMsg(`Đã xóa câu hỏi ${q.code}.`);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Info & Seed Action */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="font-display font-semibold text-slate-900">
            Tùy chỉnh hiển thị & nội dung câu hỏi
          </h3>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            Đang hiển thị <strong className="text-slate-900">{activeCount}</strong> / {questions.length} câu hỏi trong khảo sát công khai · Nguồn dữ liệu:{' '}
            <span className="font-medium text-blue-700">
              {questionSource === 'firestore' ? 'Cloud Firestore' : 'Bộ mẫu mặc định (chưa đồng bộ)'}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {questionSource === 'default' && (
            <button
              type="button"
              onClick={handleSeedDefaults}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 cursor-pointer disabled:opacity-50"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Database className="w-4 h-4" />}
              <span>Đồng bộ {questions.length} câu lên Firestore</span>
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm câu hỏi</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-900">
          {statusMsg}
        </div>
      )}

      {/* Group Tabs + Bulk toggle */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
          <button
            type="button"
            onClick={() => setGroupFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
              groupFilter === 'ALL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Tất cả ({questions.length})
          </button>
          {QUESTION_GROUPS.map((g) => {
            const gItems = questions.filter((q) => q.group === g.id);
            const gActive = gItems.filter((q) => q.active).length;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGroupFilter(g.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer tabular-nums ${
                  groupFilter === g.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {g.id} ({gActive}/{gItems.length})
              </button>
            );
          })}
        </div>

        {groupFilter !== 'ALL' && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={() => handleToggleGroupActive(groupFilter, true)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Hiện cả nhóm {groupFilter}
            </button>
            <button
              type="button"
              disabled={seeding}
              onClick={() => handleToggleGroupActive(groupFilter, false)}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Ẩn cả nhóm {groupFilter}
            </button>
          </div>
        )}
      </div>

      {/* Question List */}
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {filtered.map((q, idx) => (
          <div
            key={q.id}
            className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
              q.active ? '' : 'bg-slate-50/70 opacity-70'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-0.5">
                <span className="font-mono font-semibold text-blue-700">{q.code}</span>
                <span aria-hidden="true">·</span>
                <span>{QUESTION_TYPE_LABELS[q.type]}</span>
                {q.required && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-red-700 font-medium">Bắt buộc</span>
                  </>
                )}
                {q.condition && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Có điều kiện</span>
                  </>
                )}
              </div>
              <p className="text-sm font-medium text-slate-900 leading-snug">{q.title}</p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => handleToggleActive(q)}
                disabled={busyId === q.id}
                aria-label={q.active ? `Ẩn câu ${q.code}` : `Hiện câu ${q.code}`}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer transition-colors ${
                  q.active
                    ? 'border-blue-200 bg-blue-50 text-blue-800 hover:bg-blue-100'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                }`}
              >
                {q.active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{q.active ? 'Đang hiện' : 'Đang ẩn'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleMove(q, -1)}
                disabled={idx === 0 || busyId === q.id}
                aria-label={`Đưa câu ${q.code} lên`}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleMove(q, 1)}
                disabled={idx === filtered.length - 1 || busyId === q.id}
                aria-label={`Đưa câu ${q.code} xuống`}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded disabled:opacity-30 cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => openEditModal(q)}
                aria-label={`Chỉnh sửa câu ${q.code}`}
                className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDelete(q)}
                disabled={busyId === q.id}
                aria-label={`Xóa câu ${q.code}`}
                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit/Create Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-xl bg-white rounded-2xl border border-slate-200 max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {isNew ? 'Thêm câu hỏi mới' : `Chỉnh sửa câu hỏi ${editing.code}`}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Mã câu hỏi</label>
                <input
                  type="text"
                  required
                  pattern="^[A-Za-z][0-9]{1,3}$"
                  value={editing.code}
                  onChange={(e) => setEditing({ ...editing, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nhóm</label>
                <select
                  value={editing.group}
                  onChange={(e) => setEditing({ ...editing, group: e.target.value as QuestionGroup })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {QUESTION_GROUPS.map((g) => (
                    <option key={g.id} value={g.id}>
                      Nhóm {g.id} — {g.shortTitle}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-xs font-medium text-slate-700 mb-1">Thứ tự</label>
                <input
                  type="number"
                  value={editing.order}
                  onChange={(e) => setEditing({ ...editing, order: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Loại câu hỏi</label>
              <select
                value={editing.type}
                onChange={(e) => setEditing({ ...editing, type: e.target.value as QuestionType })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {Object.entries(QUESTION_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nội dung câu hỏi</label>
              <textarea
                rows={2}
                required
                value={editing.title}
                onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Mô tả / Gợi ý (không bắt buộc)</label>
              <input
                type="text"
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            {(editing.type === 'single' ||
              editing.type === 'multiple' ||
              editing.type === 'dropdown' ||
              editing.type === 'matrix') && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Danh sách đáp án / cột (mỗi dòng một lựa chọn)
                </label>
                <textarea
                  rows={4}
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
            )}

            {editing.type === 'matrix' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Các tiêu chí hàng (mỗi dòng một tiêu chí)
                </label>
                <textarea
                  rows={3}
                  value={matrixRowsText}
                  onChange={(e) => setMatrixRowsText(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.active}
                  onChange={(e) => setEditing({ ...editing, active: e.target.checked })}
                  className="w-4 h-4 accent-blue-700"
                />
                Hiển thị câu hỏi này trong khảo sát
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.required}
                  onChange={(e) => setEditing({ ...editing, required: e.target.checked })}
                  className="w-4 h-4 accent-blue-700"
                />
                Bắt buộc trả lời
              </label>
            </div>

            <div className="pt-4 border-t border-slate-200 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={busyId === editing.id}
                className="px-5 py-2 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
              >
                Lưu câu hỏi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
