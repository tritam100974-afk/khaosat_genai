import React, { useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { SurveyAnalytics } from '../../types/survey';
import { exportChartElementToPNG } from '../../utils/exportService';

const CHART_COLORS = ['#1d4ed8', '#6d28d9', '#0f172a', '#2563eb', '#94a3b8'];

interface ChartCardProps {
  title: string;
  subtitle: string;
  sampleLabel: string;
  filename: string;
  children: React.ReactNode;
  isEmpty?: boolean;
}

const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  sampleLabel,
  filename,
  children,
  isEmpty,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    if (!ref.current) return;
    setDownloading(true);
    try {
      await exportChartElementToPNG(ref.current, filename);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      ref={ref}
      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col"
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="font-display font-semibold text-slate-900 text-base">{title}</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {subtitle} · <span className="font-mono tabular-nums">{sampleLabel}</span>
          </p>
        </div>
        {!isEmpty && (
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            title="Tải ảnh PNG"
            aria-label={`Tải biểu đồ ${title} dạng PNG`}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
        )}
      </div>
      {isEmpty ? (
        <div className="flex-1 min-h-[240px] flex items-center justify-center text-sm text-slate-400 bg-slate-50/70 rounded-lg border border-dashed border-slate-200">
          Chưa có dữ liệu phản hồi cho biểu đồ này.
        </div>
      ) : (
        <div className="w-full h-[260px] min-w-0">{children}</div>
      )}
    </div>
  );
};

interface AdminChartsSectionProps {
  analytics: SurveyAnalytics;
  mode?: 'overview' | 'full';
}

export const AdminChartsSection: React.FC<AdminChartsSectionProps> = ({
  analytics,
  mode = 'full',
}) => {
  const noData = analytics.totalResponses === 0;
  const nLabel = `n = ${analytics.totalResponses}`;

  const likertTop8 = analytics.likertDistribution
    .filter((i) => i.sampleCount > 0)
    .slice(0, 10)
    .map((i) => ({
      code: i.code,
      'Mức 1': i.counts[0],
      'Mức 2': i.counts[1],
      'Mức 3': i.counts[2],
      'Mức 4': i.counts[3],
      'Mức 5': i.counts[4],
    }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* 1. Radar Group Comparison */}
      <ChartCard
        title="So sánh các nhóm đánh giá"
        subtitle="Điểm trung bình theo thang 5"
        sampleLabel={nLabel}
        filename="radar_nhom_danh_gia"
        isEmpty={noData}
      >
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart data={analytics.groupRadar}>
            <PolarGrid stroke="#e2e8f0" />
            <PolarAngleAxis dataKey="subject" tick={{ fontSize: 12, fill: '#334155' }} />
            <PolarRadiusAxis domain={[0, 5]} tick={{ fontSize: 10, fill: '#64748b' }} />
            <Radar
              name="Điểm TB"
              dataKey="score"
              stroke="#1d4ed8"
              fill="#1d4ed8"
              fillOpacity={0.22}
              strokeWidth={2}
            />
            <Tooltip />
          </RadarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 2. Satisfaction Pie */}
      <ChartCard
        title="Mức độ hài lòng chung (F1)"
        subtitle="Phân bố đánh giá sao từ 1 đến 5"
        sampleLabel={nLabel}
        filename="pie_hai_long"
        isEmpty={analytics.satisfactionPie.length === 0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={analytics.satisfactionPie}
              dataKey="count"
              nameKey="label"
              cx="50%"
              cy="46%"
              innerRadius={52}
              outerRadius={82}
              paddingAngle={2}
            >
              {analytics.satisfactionPie.map((_, idx) => (
                <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 11 }} />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. NPS Distribution */}
      <ChartCard
        title="Phân bố chỉ số NPS (F2)"
        subtitle="0–6: Chưa ủng hộ · 7–8: Trung lập · 9–10: Ủng hộ"
        sampleLabel={
          analytics.npsScore !== null ? `NPS: ${analytics.npsScore} · ${nLabel}` : nLabel
        }
        filename="bar_nps"
        isEmpty={analytics.npsPromoters + analytics.npsPassives + analytics.npsDetractors === 0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={analytics.npsDistribution}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="score" tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip />
            <Bar dataKey="count" name="Số phản hồi" radius={[4, 4, 0, 0]}>
              {analytics.npsDistribution.map((entry, idx) => (
                <Cell
                  key={idx}
                  fill={
                    entry.zone === 'promoter'
                      ? '#1d4ed8'
                      : entry.zone === 'passive'
                      ? '#6d28d9'
                      : '#94a3b8'
                  }
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Timeline Trend */}
      <ChartCard
        title="Tiến độ hoàn thành theo thời gian"
        subtitle="Số lượt phản hồi tích lũy theo ngày"
        sampleLabel={nLabel}
        filename="timeline_phan_hoi"
        isEmpty={analytics.timelineTrend.length === 0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={analytics.timelineTrend}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
            <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#475569' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Area
              type="monotone"
              dataKey="cumulative"
              name="Tích lũy"
              stroke="#1d4ed8"
              fill="#dbeafe"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="count"
              name="Trong ngày"
              stroke="#6d28d9"
              fill="#ede9fe"
              strokeWidth={1.5}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {mode === 'full' && (
        <>
          {/* 5. Top Criteria Bar */}
          <ChartCard
            title="Điểm trung bình các tiêu chí nổi bật"
            subtitle="Thang Likert 1–5 (nhóm B, C, D)"
            sampleLabel={nLabel}
            filename="bar_tieu_chi"
            isEmpty={analytics.criteriaBars.length === 0}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.criteriaBars} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="code" width={40} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip />
                <Bar dataKey="score" name="Điểm TB" fill="#1d4ed8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 6. Likert Stacked Distribution */}
          <ChartCard
            title="Phân bố chi tiết thang Likert"
            subtitle="Số lượng chọn mức 1 đến 5 (10 tiêu chí đầu)"
            sampleLabel={nLabel}
            filename="stacked_likert"
            isEmpty={likertTop8.length === 0}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={likertTop8}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Mức 1" stackId="a" fill="#cbd5e1" />
                <Bar dataKey="Mức 2" stackId="a" fill="#94a3b8" />
                <Bar dataKey="Mức 3" stackId="a" fill="#64748b" />
                <Bar dataKey="Mức 4" stackId="a" fill="#6d28d9" />
                <Bar dataKey="Mức 5" stackId="a" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 7. Usage Frequency */}
          <ChartCard
            title="Tần suất sử dụng hệ thống (A4)"
            subtitle="Số phản hồi theo nhóm tần suất"
            sampleLabel={nLabel}
            filename="bar_tan_suat"
            isEmpty={analytics.usageFrequency.length === 0}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.usageFrequency} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={130}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Số giáo viên" fill="#0f172a" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>

          {/* 8. Device Distribution */}
          <ChartCard
            title="Thiết bị truy cập (A3)"
            subtitle="Câu hỏi chọn nhiều đáp án"
            sampleLabel={nLabel}
            filename="bar_thiet_bi"
            isEmpty={analytics.deviceDistribution.length === 0}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.deviceDistribution} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={140}
                  tick={{ fontSize: 11, fill: '#334155' }}
                />
                <Tooltip />
                <Bar dataKey="count" name="Số lượt chọn" fill="#6d28d9" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </>
      )}
    </div>
  );
};
