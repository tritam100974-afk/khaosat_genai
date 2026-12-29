import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  Trash2,
  X,
  ArrowUpDown,
  Lock,
} from 'lucide-react';
import {
  ResponseContactInfo,
  SurveyQuestion,
  SurveyResponseRecord,
} from '../../types/survey';
import {
  deleteResponseAdmin,
  fetchResponseContactAdmin,
} from '../../services/firestoreService';

interface ResponsesTableProps {
  responses: SurveyResponseRecord[];
  questions: SurveyQuestion[];
  onDeleted: () => Promise<void>;
}

const PAGE_SIZE = 12;

export const ResponsesTable: React.FC<ResponsesTableProps> = ({
  responses,
  questions,
  onDeleted,
}) => {
  const [search, setSearch] = useState('');
  const [minSat, setMinSat] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date' | 'sat' | 'eff' | 'nps'>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SurveyResponseRecord | null>(null);
  const [contactInfo, setContactInfo] = useState<ResponseContactInfo | null>(null);
  const [loadingContact, setLoadingContact] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = responses.filter((r) => {
      if (minSat !== 'all' && Number(r.overallSatisfaction ?? 0) < Number(minSat)) return false;
      if (q) {
        const hitCode = r.submissionCode.toLowerCase().includes(q);
        const hitText = Object.values(r.answers).some(
          (val) => typeof val === 'string' && val.toLowerCase().includes(q)
        );
        if (!hitCode && !hitText) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let va = 0;
      let vb = 0;
      if (sortBy === 'date') {
        va = a.submittedAt?.getTime() || 0;
        vb = b.submittedAt?.getTime() || 0;
      } else if (sortBy === 'sat') {
        va = a.overallSatisfaction ?? -1;
        vb = b.overallSatisfaction ?? -1;
      } else if (sortBy === 'eff') {
        va = a.effectivenessAvg ?? -1;
        vb = b.effectivenessAvg ?? -1;
      } else {
        va = a.npsScore ?? -1;
        vb = b.npsScore ?? -1;
      }
      return sortDir === 'desc' ? vb - va : va - vb;
    });
    return list;
  }, [responses, search, minSat, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (col: typeof sortBy) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const openDetail = async (r: SurveyResponseRecord) => {
    setSelected(r);
    setContactInfo(null);
    if (r.hasContactInfo) {
      setLoadingContact(true);
      try {
        const info = await fetchResponseContactAdmin(r.id);
        setContactInfo(info);
      } catch {
        setContactInfo(null);
      } finally {
        setLoadingContact(false);
      }
    }
  };

  const handleDelete = async (r: SurveyResponseRecord) => {
    setDeletingId(r.id);
    try {
      await deleteResponseAdmin(r.id, r.hasContactInfo);
      if (selected?.id === r.id) setSelected(null);
      await onDeleted();
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm mã phản hồi hoặc nội dung góp ý..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>
        <div className="flex items-center gap-3">
          <select
            value={minSat}
            onChange={(e) => {
              setMinSat(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo mức độ hài lòng"
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="all">Tất cả mức hài lòng</option>
            <option value="5">5 sao</option>
            <option value="4">Từ 4 sao trở lên</option>
            <option value="3">Từ 3 sao trở lên</option>
          </select>
          <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
            {filtered.length} bản ghi
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[720px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3 font-semibold">Mã phản hồi</th>
                <th className="text-left px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('date')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900"
                  >
                    Thời gian
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-left px-4 py-3 font-semibold">Loại</th>
                <th className="text-right px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('sat')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900"
                  >
                    Hài lòng
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('eff')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900"
                  >
                    Hiệu quả
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-right px-4 py-3 font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleSort('nps')}
                    className="inline-flex items-center gap-1 cursor-pointer hover:text-slate-900"
                  >
                    NPS
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
                <th className="text-left px-4 py-3 font-semibold">Góp ý nổi bật</th>
                <th className="text-right px-4 py-3 font-semibold">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {slice.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500">
                    Chưa có phản hồi phù hợp với bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                slice.map((r) => {
                  const preview = String(r.answers['F6'] || r.answers['F8'] || r.answers['F7'] || '—');
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap tabular-nums">
                        {r.submissionCode}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs whitespace-nowrap tabular-nums">
                        {r.submittedAt
                          ? r.submittedAt.toLocaleString('vi-VN', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                        {r.isTest ? 'Thử nghiệm' : 'Chính thức'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {r.overallSatisfaction ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {r.effectivenessAvg !== undefined ? r.effectivenessAvg.toFixed(2) : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {r.npsScore ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-xs max-w-[220px] truncate">
                        {preview}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openDetail(r)}
                            aria-label={`Xem chi tiết ${r.submissionCode}`}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(r)}
                            disabled={deletingId === r.id}
                            aria-label={`Xóa ${r.submissionCode}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span className="tabular-nums">
              Trang {safePage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={safePage >= totalPages}
                className="p-1.5 border border-slate-200 rounded hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                aria-label="Trang tiếp"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Slide-over Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-xl flex flex-col">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 z-10">
              <div>
                <p className="text-xs text-slate-500">
                  {selected.isTest ? 'Bản ghi thử nghiệm' : 'Phản hồi chính thức'}
                </p>
                <h3 className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {selected.submissionCode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Đóng chi tiết phản hồi"
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Isolated Contact Info */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-2">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Thông tin cá nhân tùy chọn (Nhóm G — Chỉ Admin xem được)</span>
                </div>
                {!selected.hasContactInfo ? (
                  <p className="text-sm text-slate-500">Người tham gia đã chọn gửi ẩn danh.</p>
                ) : loadingContact ? (
                  <p className="text-sm text-slate-500">Đang tải thông tin liên hệ...</p>
                ) : contactInfo ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-700">
                    <p><span className="text-slate-500">Họ tên:</span> {contactInfo.fullName || '—'}</p>
                    <p><span className="text-slate-500">Đơn vị:</span> {contactInfo.organization || '—'}</p>
                    <p><span className="text-slate-500">Email:</span> {contactInfo.email || '—'}</p>
                    <p><span className="text-slate-500">Liên hệ:</span> {contactInfo.consentToContact}</p>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Không có thông tin bổ sung.</p>
                )}
              </div>

              {/* Answers */}
              <div className="divide-y divide-slate-100">
                {questions
                  .filter((q) => q.group !== 'G' && selected.answers[q.code] !== undefined)
                  .map((q) => {
                    const raw = selected.answers[q.code];
                    const formatted = Array.isArray(raw)
                      ? raw.join(', ')
                      : typeof raw === 'object'
                      ? JSON.stringify(raw)
                      : String(raw);
                    return (
                      <div key={q.code} className="py-3">
                        <p className="text-xs font-mono font-semibold text-blue-700">
                          {q.code} · <span className="font-sans font-normal text-slate-500">{q.title}</span>
                        </p>
                        <p className="text-sm text-slate-900 mt-1 whitespace-pre-wrap">{formatted}</p>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
