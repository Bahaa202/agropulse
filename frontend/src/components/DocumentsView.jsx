import { useState } from 'react';
import { FileText, Upload, Download, Printer, FileType2, CheckCircle2, MapPin, Trash2 } from 'lucide-react';
import { downloadTxtReport, downloadWordReport, parseDocumentFile, printPdfReport } from '../utils/reports';
import { getTargetCropPlan, evaluateGroundwater } from '../data/api';
import { downloadMergedHtmlReport } from './PrintReportSheet';

export default function DocumentsView({
  locale, farm, telemetry, weather, documents, onAddDocument, onDeleteDocument, onJumpToCoords,
}) {
  const ar = locale === 'ar';
  const [parsing, setParsing] = useState(false);
  const [notice, setNotice] = useState('');

  const handleFiles = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParsing(true);
    setNotice('');
    try {
      const parsed = await parseDocumentFile(file);
      onAddDocument(parsed);
      const found = Object.keys(parsed.detected_metrics || {}).length;
      if (parsed.detected_coords) {
        setNotice(ar ? `تم رفع "${file.name}" واكتشاف إحداثيات (${parsed.detected_coords.center_lat.toFixed(6)}, ${parsed.detected_coords.center_lng.toFixed(6)})!` : `Uploaded "${file.name}" with detected coordinates!`);
      } else if (found > 0) {
        setNotice(ar ? `تم رفع "${file.name}" واستخراج ${found} مؤشر معملي تلقائياً.` : `Uploaded "${file.name}" and extracted ${found} metrics.`);
      } else {
        setNotice(ar ? `تم حفظ "${file.name}" بنجاح في ملفات المزرعة وربطه بمساعد مدار الذكي.` : `Saved "${file.name}" to farm documents.`);
      }
    } catch {
      setNotice(ar ? 'حدث خطأ أثناء قراءة الملف.' : 'Failed to parse file.');
    }
    setParsing(false);
    e.target.value = '';
  };

  const handleExport = async (type) => {
    const ec = Number(farm?.well_info?.ec_ds_m ?? farm?.well_info?.estimated_ec_ds_m ?? 3.4);
    const [targetPlan, waterResult] = await Promise.all([
      getTargetCropPlan(farm?.target_crop || 'olive', farm?.area_feddans || 26, ec),
      evaluateGroundwater(farm?.well_info || {}, farm?.target_crop || 'olive'),
    ]);
    const payload = { farm, telemetry, targetPlan, waterResult, weather, locale };
    if (type === 'pdf') printPdfReport();
    else if (type === 'merged_html') downloadMergedHtmlReport({ locale, farm, telemetry, weather, documents });
    else if (type === 'word') downloadWordReport(payload);
    else if (type === 'txt') downloadTxtReport(payload);
    else {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `madar-data-${farm?.slug || 'farm'}.json`;
      a.click();
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* Export / Download Center */}
      <section className="xl:col-span-6 madar-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Download size={20} className="text-madar-glow" />
            {ar ? 'تحميل التقرير المجمّع وبيانات الأرض' : 'Export Merged Reports & Data'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {ar
              ? `تقرير واحد شامل لـ ${farm?.name_ar} يضم: الإحداثيات WGS-84، القطاعات، الطقس المباشر والمخاطر، المحاصيل والتسميد، المياه والحشائش، وملفاتك المرفوعة.`
              : `One merged report for ${farm?.name} compiling coords, zones, live weather, crops, NPK, water, weeds, and uploaded files.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleExport('pdf')}
          className="w-full text-start bg-gradient-to-l from-emerald-600/30 to-sky-600/30 hover:from-emerald-500/35 hover:to-sky-500/35 border border-emerald-400/50 rounded-2xl p-4 transition flex items-center justify-between gap-3"
        >
          <div>
            <div className="flex items-center gap-2 font-black text-white text-sm sm:text-base"><Printer size={18} className="text-emerald-300" />{ar ? 'تصدير / طباعة التقرير الشامل المجمّع (PDF)' : 'Export Merged Executive Report (PDF)'}</div>
            <p className="text-[11px] text-sky-100 mt-1">{ar ? 'يجمع جميع أقسام المنصة في ملف PDF عربي منسّق باللوجو والجداول.' : 'All sections formatted cleanly for A4 Arabic RTL PDF.'}</p>
          </div>
          <Download size={20} className="text-emerald-300 shrink-0" />
        </button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleExport('merged_html')}
            className="text-start bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/35 rounded-2xl p-4 transition"
          >
            <div className="flex items-center gap-2 font-bold text-rose-300 text-sm"><FileText size={18} />{ar ? 'نسخة جاهزة للطباعة (HTML→PDF)' : 'Standalone Printable HTML'}</div>
            <p className="text-[11px] text-slate-300 mt-1">{ar ? 'ملف مستقل يعمل على الموبايل والكمبيوتر مع زر حفظ PDF.' : 'Works reliably on mobile & desktop WebViews.'}</p>
          </button>

          <button
            type="button"
            onClick={() => handleExport('word')}
            className="text-start bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/35 rounded-2xl p-4 transition"
          >
            <div className="flex items-center gap-2 font-bold text-sky-300 text-sm"><FileType2 size={18} />Word (.doc)</div>
            <p className="text-[11px] text-slate-300 mt-1">{ar ? 'ملف وورد عربي منسّق (RTL) قابل للتعديل في Microsoft Word.' : 'Editable RTL Word document with full tables.'}</p>
          </button>

          <button
            type="button"
            onClick={() => handleExport('txt')}
            className="text-start bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/35 rounded-2xl p-4 transition"
          >
            <div className="flex items-center gap-2 font-bold text-emerald-300 text-sm"><FileText size={18} />Text (.txt)</div>
            <p className="text-[11px] text-slate-300 mt-1">{ar ? 'ملف نصي خفيف سهل المشاركة على واتساب أو الإيميل.' : 'Lightweight UTF-8 text summary for quick sharing.'}</p>
          </button>

          <button
            type="button"
            onClick={() => handleExport('json')}
            className="text-start bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/35 rounded-2xl p-4 transition"
          >
            <div className="flex items-center gap-2 font-bold text-amber-300 text-sm"><Download size={18} />JSON Data</div>
            <p className="text-[11px] text-slate-300 mt-1">{ar ? 'بيانات خام مهيكلة للمهندسين والأنظمة الخارجية.' : 'Structured raw dataset for GIS/API integration.'}</p>
          </button>
        </div>
      </section>

      {/* Upload Center */}
      <section className="xl:col-span-6 madar-panel rounded-2xl p-5 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Upload size={20} className="text-sky-400" />
            {ar ? 'رفع ملفات المزرعة (PDF / Word / TXT)' : 'Upload Farm Files (PDF / Word / TXT)'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {ar
              ? 'ارفع تحاليل التربة والمياه أو تقارير الزيارات أو ملف الإحداثيات ليقرأها مدار تلقائياً ويربطها بمساعد الذكاء الاصطناعي.'
              : 'Upload lab tests, visit reports, or coordinate text files for automatic extraction.'}
          </p>
        </div>

        <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-sky-500/40 hover:border-madar-leaf bg-madar-navy/60 rounded-2xl p-7 cursor-pointer transition text-center">
          <Upload size={28} className="text-sky-400" />
          <span className="font-bold text-sm text-white">
            {parsing ? (ar ? 'جاري قراءة وتحليل الملف...' : 'Parsing file...') : (ar ? 'اضغط لاختيار ملف PDF أو Word أو TXT أو CSV' : 'Click to upload PDF, Word (.doc/.docx), TXT, or CSV')}
          </span>
          <span className="text-[11px] text-slate-400">.pdf · .doc · .docx · .txt · .csv</span>
          <input type="file" accept=".pdf,.doc,.docx,.txt,.csv,.md,.json" onChange={handleFiles} className="hidden" />
        </label>

        {notice && (
          <div className="flex items-center gap-2 bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 rounded-xl p-3 text-xs">
            <CheckCircle2 size={16} className="shrink-0" /><span>{notice}</span>
          </div>
        )}

        <div className="space-y-2 max-h-72 overflow-y-auto custom-scroll pe-1">
          {documents.length === 0 ? (
            <div className="text-xs text-slate-500 text-center py-4">{ar ? 'لا توجد ملفات مرفوعة بعد.' : 'No uploaded documents yet.'}</div>
          ) : (
            documents.map((d) => (
              <div key={d.id} className="bg-madar-navy/70 border border-madar-border rounded-xl p-3 text-xs space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <FileText size={14} className="text-sky-400" />
                    <span>{d.file_name}</span>
                    {d.size_kb && <span className="text-[10px] text-slate-400">({d.size_kb} KB)</span>}
                  </div>
                  {onDeleteDocument && (
                    <button onClick={() => onDeleteDocument(d.id)} className="text-slate-500 hover:text-rose-400"><Trash2 size={14} /></button>
                  )}
                </div>
                {d.detected_metrics && Object.keys(d.detected_metrics).length > 0 && (
                  <div className="text-[11px] text-emerald-300">
                    {ar ? 'قيم مستخرجة:' : 'Extracted:'} {Object.entries(d.detected_metrics).map(([k, v]) => `${k}=${v}`).join(' · ')}
                  </div>
                )}
                {d.detected_coords && (
                  <button
                    onClick={() => onJumpToCoords(d.detected_coords)}
                    className="flex items-center gap-1 text-[11px] text-sky-300 hover:text-white underline"
                  >
                    <MapPin size={12} />
                    {ar ? `انتقل إلى الإحداثيات المكتشفة (${d.detected_coords.center_lat}, ${d.detected_coords.center_lng})` : 'Jump to detected coordinates'}
                  </button>
                )}
                {d.extracted_preview && <p className="text-[10px] text-slate-400 line-clamp-2">{d.extracted_preview}</p>}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
