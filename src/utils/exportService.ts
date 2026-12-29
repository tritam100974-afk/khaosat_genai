import * as XLSX from 'xlsx';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import {
  BrandSettings,
  SurveyAnalytics,
  SurveyQuestion,
  SurveyResponseRecord,
} from '../types/survey';

function formatAnswerForExport(val: unknown): string {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) return val.join('; ');
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function formatDateVN(d: Date | null): string {
  if (!d) return '';
  return d.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Export full 5-sheet Excel (.xlsx) workbook with real Firestore data.
 */
export function exportToExcel(params: {
  responses: SurveyResponseRecord[];
  questions: SurveyQuestion[];
  analytics: SurveyAnalytics;
  brand: BrandSettings;
  includeTestLabel: string;
}) {
  const { responses, questions, analytics, brand, includeTestLabel } = params;
  const wb = XLSX.utils.book_new();

  // Sheet 1: Tổng quan
  const overviewRows = [
    ['BÁO CÁO KHẢO SÁT TRẢI NGHIỆM ÔN LUYỆN GENERATIVE AI FOUNDATION'],
    ['Dự án', brand.projectName],
    ['Đơn vị', brand.organizationName],
    ['Người phát triển hệ thống', brand.developerName],
    ['Ngày xuất báo cáo', new Date().toLocaleString('vi-VN')],
    ['Phạm vi dữ liệu', includeTestLabel],
    [],
    ['CHỈ SỐ TỔNG QUAN', 'GIÁ TRỊ'],
    ['Tổng số giáo viên mục tiêu', analytics.targetParticipants],
    ['Tổng số phản hồi thực tế', analytics.totalResponses],
    ['Tỷ lệ phản hồi (%)', `${analytics.responseRate}%`],
    ['Điểm hài lòng trung bình (F1 / 5)', analytics.avgSatisfaction ?? 'Chưa có dữ liệu'],
    ['Điểm giao diện trung bình (Nhóm B / 5)', analytics.avgUi ?? 'Chưa có dữ liệu'],
    ['Điểm chất lượng nội dung (Nhóm C / 5)', analytics.avgContent ?? 'Chưa có dữ liệu'],
    ['Điểm hiệu quả ôn luyện (Nhóm D / 5)', analytics.avgEffectiveness ?? 'Chưa có dữ liệu'],
    ['Mức độ đóng góp trung bình (D13 / 10)', analytics.avgContributionScore ?? 'Chưa có dữ liệu'],
    ['Chỉ số NPS', analytics.npsScore ?? 'Chưa có dữ liệu'],
    ['NPS — Người ủng hộ (9–10)', analytics.npsPromoters],
    ['NPS — Trung lập (7–8)', analytics.npsPassives],
    ['NPS — Chưa ủng hộ (0–6)', analytics.npsDetractors],
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview['!cols'] = [{ wch: 42 }, { wch: 28 }];
  XLSX.utils.book_append_sheet(wb, wsOverview, '1. Tong quan');

  // Sheet 2: Dữ liệu phản hồi (raw wide table)
  const nonGroupG = questions.filter((q) => q.group !== 'G');
  const headers = [
    'Mã phản hồi',
    'Thời gian gửi',
    'Loại bản ghi',
    'Hài lòng (F1)',
    'NPS (F2)',
    'TB Giao diện (B)',
    'TB Nội dung (C)',
    'TB Hiệu quả (D)',
    ...nonGroupG.map((q) => `${q.code} - ${q.title.slice(0, 45)}`),
  ];
  const respRows = responses.map((r) => [
    r.submissionCode,
    formatDateVN(r.submittedAt),
    r.isTest ? 'Thử nghiệm' : 'Chính thức',
    r.overallSatisfaction ?? '',
    r.npsScore ?? '',
    r.uiAvg ?? '',
    r.contentAvg ?? '',
    r.effectivenessAvg ?? '',
    ...nonGroupG.map((q) => formatAnswerForExport(r.answers[q.code])),
  ]);
  const wsResponses = XLSX.utils.aoa_to_sheet([headers, ...respRows]);
  XLSX.utils.book_append_sheet(wb, wsResponses, '2. Du lieu phan hoi');

  // Sheet 3: Kết quả từng câu hỏi
  const qRows: (string | number)[][] = [['Mã câu', 'Nhóm', 'Nội dung câu hỏi', 'Đáp án / Giá trị', 'Số lượt', 'Tỷ lệ (%)']];
  for (const q of nonGroupG) {
    if (q.type === 'text' || q.type === 'textarea') continue;
    const countMap = new Map<string, number>();
    let totalAnswered = 0;
    for (const r of responses) {
      const raw = r.answers[q.code];
      if (raw === undefined || raw === null || raw === '') continue;
      if (Array.isArray(raw)) {
        totalAnswered += 1;
        for (const item of raw) {
          countMap.set(String(item), (countMap.get(String(item)) || 0) + 1);
        }
      } else {
        totalAnswered += 1;
        const k = String(raw);
        countMap.set(k, (countMap.get(k) || 0) + 1);
      }
    }
    if (countMap.size === 0) {
      qRows.push([q.code, q.group, q.title, 'Chưa có câu trả lời', 0, 0]);
    } else {
      Array.from(countMap.entries())
        .sort((a, b) => b[1] - a[1])
        .forEach(([label, count]) => {
          const pct = totalAnswered > 0 ? Number(((count / totalAnswered) * 100).toFixed(1)) : 0;
          qRows.push([q.code, q.group, q.title, label, count, pct]);
        });
    }
  }
  const wsQuestions = XLSX.utils.aoa_to_sheet(qRows);
  wsQuestions['!cols'] = [{ wch: 10 }, { wch: 8 }, { wch: 48 }, { wch: 36 }, { wch: 10 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(wb, wsQuestions, '3. Ket qua cau hoi');

  // Sheet 4: Thống kê điểm trung bình Likert
  const avgRows: (string | number)[][] = [
    ['Mã câu', 'Nhóm', 'Tiêu chí đánh giá', 'Điểm TB (1–5)', 'Số mẫu', 'Mức 1', 'Mức 2', 'Mức 3', 'Mức 4', 'Mức 5'],
    ...analytics.likertDistribution.map((item) => [
      item.code,
      item.code[0],
      item.title,
      item.average,
      item.sampleCount,
      item.counts[0],
      item.counts[1],
      item.counts[2],
      item.counts[3],
      item.counts[4],
    ]),
  ];
  const wsAvg = XLSX.utils.aoa_to_sheet(avgRows);
  wsAvg['!cols'] = [{ wch: 10 }, { wch: 8 }, { wch: 48 }, { wch: 14 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }];
  XLSX.utils.book_append_sheet(wb, wsAvg, '4. Diem trung binh');

  // Sheet 5: Ý kiến đóng góp mở
  const feedbackRows: string[][] = [['Mã câu', 'Câu hỏi', 'Mã phản hồi', 'Thời gian gửi', 'Nội dung góp ý']];
  for (const group of analytics.openFeedback) {
    for (const entry of group.entries) {
      feedbackRows.push([
        group.questionCode,
        group.questionTitle,
        entry.submissionCode,
        formatDateVN(entry.submittedAt),
        entry.text,
      ]);
    }
  }
  const wsFeedback = XLSX.utils.aoa_to_sheet(feedbackRows);
  wsFeedback['!cols'] = [{ wch: 10 }, { wch: 42 }, { wch: 18 }, { wch: 18 }, { wch: 64 }];
  XLSX.utils.book_append_sheet(wb, wsFeedback, '5. Y kien dong gop');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `AI_Learning_Experience_Report_${stamp}.xlsx`);
}

/**
 * Export raw UTF-8 BOM CSV compatible with Excel and SPSS Vietnamese diacritics.
 */
export function exportToCSV(responses: SurveyResponseRecord[], questions: SurveyQuestion[]) {
  const nonGroupG = questions.filter((q) => q.group !== 'G');
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;

  const header = [
    'submissionCode',
    'submittedAt',
    'isTest',
    'overallSatisfaction',
    'npsScore',
    'uiAvg',
    'contentAvg',
    'effectivenessAvg',
    ...nonGroupG.map((q) => q.code),
  ]
    .map(escape)
    .join(',');

  const lines = responses.map((r) =>
    [
      r.submissionCode,
      r.submittedAt ? r.submittedAt.toISOString() : '',
      r.isTest ? 'true' : 'false',
      r.overallSatisfaction ?? '',
      r.npsScore ?? '',
      r.uiAvg ?? '',
      r.contentAvg ?? '',
      r.effectivenessAvg ?? '',
      ...nonGroupG.map((q) => formatAnswerForExport(r.answers[q.code])),
    ]
      .map((v) => escape(String(v)))
      .join(',')
  );

  const csvContent = '\uFEFF' + [header, ...lines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `AI_Learning_Experience_Raw_${stamp}.csv`);
}

/**
 * Render a clean HTML element (using real Vietnamese web fonts & charts) into a multi-page A4 PDF with page numbers.
 */
export async function exportReportElementToPDF(
  element: HTMLElement,
  filename = `Bao_cao_AI_Learning_Experience_${new Date().toISOString().slice(0, 10)}.pdf`,
  footerLabel = 'AI Learning Experience'
) {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: 960,
    onclone: (_doc, clonedEl) => {
      clonedEl.style.width = '794px';
      clonedEl.style.maxWidth = '794px';
      clonedEl.style.boxSizing = 'border-box';
      clonedEl.querySelectorAll<HTMLElement>('.truncate').forEach((node) => {
        node.style.overflow = 'visible';
        node.style.textOverflow = 'clip';
        node.style.whiteSpace = 'normal';
      });
    },
  });

  const imgWidth = 210; // A4 width mm
  const pageHeight = 297; // A4 height mm
  const marginBottom = 10;
  const usableHeight = pageHeight - marginBottom;

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pxPerMm = canvas.width / imgWidth;
  const sliceHeightPx = Math.floor(usableHeight * pxPerMm);
  const totalPages = Math.max(1, Math.ceil(canvas.height / sliceHeightPx));
  const safeFooter = footerLabel.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

  for (let page = 0; page < totalPages; page++) {
    if (page > 0) pdf.addPage();
    const srcY = page * sliceHeightPx;
    const currentSliceH = Math.min(sliceHeightPx, canvas.height - srcY);

    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = currentSliceH;
    const ctx = pageCanvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      ctx.drawImage(canvas, 0, srcY, canvas.width, currentSliceH, 0, 0, canvas.width, currentSliceH);
    }

    const sliceData = pageCanvas.toDataURL('image/jpeg', 0.92);
    const renderHeightMm = currentSliceH / pxPerMm;
    pdf.addImage(sliceData, 'JPEG', 0, 0, imgWidth, renderHeightMm);

    pdf.setFontSize(8.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`${safeFooter} - Trang ${page + 1} / ${totalPages}`, imgWidth - 14, pageHeight - 4, {
      align: 'right',
    });
  }

  pdf.save(filename);
}

/**
 * Export a single chart container to PNG image.
 */
export async function exportChartElementToPNG(element: HTMLElement, filename: string) {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: '#ffffff',
    useCORS: true,
    logging: false,
  });
  canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, `${filename}.png`);
  }, 'image/png');
}
