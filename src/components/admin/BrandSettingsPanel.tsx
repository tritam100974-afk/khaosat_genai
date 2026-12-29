import React, { useRef, useState } from 'react';
import { Loader2, Save, Trash2, Upload } from 'lucide-react';
import { BrandSettings } from '../../types/survey';
import {
  removeBrandLogoStorage,
  saveBrandSettings,
  uploadBrandLogo,
} from '../../services/firestoreService';
import { BrandMark } from '../BrandMark';

interface BrandSettingsPanelProps {
  brand: BrandSettings;
  onSaved: (next: BrandSettings) => void;
}

const COLOR_PRESETS = [
  { label: 'Royal Blue', hex: '#1d4ed8' },
  { label: 'Deep Navy', hex: '#0f172a' },
  { label: 'Violet', hex: '#6d28d9' },
  { label: 'Slate Blue', hex: '#2563eb' },
];

export const BrandSettingsPanel: React.FC<BrandSettingsPanelProps> = ({ brand, onSaved }) => {
  const [form, setForm] = useState<BrandSettings>({ ...brand });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMessage(null);
    try {
      const result = await uploadBrandLogo(file);
      setForm((prev) => ({
        ...prev,
        logoUrl: result.logoUrl,
        logoStoragePath: result.logoStoragePath,
      }));
      setMessage({
        type: 'ok',
        text:
          result.storageType === 'storage'
            ? 'Đã tải logo lên Firebase Storage. Nhấn "Lưu thiết lập thương hiệu" để áp dụng.'
            : 'Đã xử lý logo an toàn (chế độ lưu dự phòng Firestore vì Storage rules chưa được triển khai). Nhấn "Lưu thiết lập thương hiệu" để áp dụng.',
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải logo lên.',
      });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    if (form.logoStoragePath) {
      await removeBrandLogoStorage(form.logoStoragePath);
    }
    setForm((prev) => ({ ...prev, logoUrl: '', logoStoragePath: '' }));
    setMessage({ type: 'ok', text: 'Đã xóa logo khỏi bản nháp. Nhấn Lưu để cập nhật.' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await saveBrandSettings(form);
      onSaved(form);
      setMessage({ type: 'ok', text: 'Đã lưu thông tin thương hiệu lên Cloud Firestore.' });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu thiết lập thương hiệu.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {message && (
        <div
          className={`px-4 py-3 rounded-lg border text-sm ${
            message.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Live Preview */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <p className="text-xs font-medium text-slate-500 mb-3">Xem trước giao diện thương hiệu</p>
        <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4">
          <BrandMark brand={form} height={form.logoHeight} noTruncate />
          <span className="text-xs text-slate-500">{form.organizationName}</span>
        </div>
      </div>

      {/* Logo Upload */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display font-semibold text-slate-900">Logo công ty / đơn vị</h3>
        <p className="text-sm text-slate-600">
          Hỗ trợ PNG, JPG, WEBP và SVG an toàn (tối đa 2MB). Logo sẽ hiển thị tại trang chủ, trang khảo sát, trang cảm ơn, Dashboard và trang bìa báo cáo PDF.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            onChange={handleUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            <span>{form.logoUrl ? 'Thay đổi logo' : 'Tải logo lên'}</span>
          </button>
          {form.logoUrl && (
            <button
              type="button"
              onClick={handleRemoveLogo}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa logo</span>
            </button>
          )}
        </div>

        <div className="pt-2">
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1.5">
            <span>Chiều cao hiển thị logo</span>
            <span className="font-mono tabular-nums">{form.logoHeight}px</span>
          </label>
          <input
            type="range"
            min={24}
            max={72}
            value={form.logoHeight}
            onChange={(e) => setForm({ ...form, logoHeight: Number(e.target.value) })}
            className="w-full max-w-xs accent-blue-700"
          />
        </div>
      </div>

      {/* Identity Fields */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display font-semibold text-slate-900">Thông tin đơn vị & màu sắc</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tên dự án</label>
            <input
              type="text"
              required
              value={form.projectName}
              onChange={(e) => setForm({ ...form, projectName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Tên công ty / đơn vị</label>
            <input
              type="text"
              value={form.organizationName}
              onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Tiêu đề tiếng Việt</label>
            <input
              type="text"
              required
              value={form.vietnameseTitle}
              onChange={(e) => setForm({ ...form, vietnameseTitle: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Người phát triển hệ thống</label>
            <input
              type="text"
              value={form.developerName}
              onChange={(e) => setForm({ ...form, developerName: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email liên hệ (Footer)</label>
            <input
              type="email"
              value={form.contactEmail || ''}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Số điện thoại liên hệ</label>
            <input
              type="text"
              value={form.contactPhone || ''}
              onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Màu chủ đạo thương hiệu</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="w-10 h-9 border border-slate-300 rounded cursor-pointer"
              />
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.hex}
                  type="button"
                  title={p.label}
                  onClick={() => setForm({ ...form, primaryColor: p.hex })}
                  className={`w-6 h-6 rounded-full border cursor-pointer ${
                    form.primaryColor.toLowerCase() === p.hex ? 'ring-2 ring-offset-2 ring-slate-800' : 'border-slate-200'
                  }`}
                  style={{ backgroundColor: p.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>Lưu thiết lập thương hiệu</span>
        </button>
      </div>
    </form>
  );
};
