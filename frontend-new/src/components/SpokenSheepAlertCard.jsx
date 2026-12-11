import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { Volume2, VolumeX, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import { speakText, stopSpeaking } from '../services/ttsService';

function SheepSvgIcon({ speaking }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={`w-20 h-20 sm:w-24 sm:h-24 transition-transform ${speaking ? 'scale-105' : 'group-hover:scale-105'}`}
      aria-hidden="true"
    >
      <circle cx="60" cy="60" r="54" fill="#ecfdf5" stroke="#059669" strokeWidth="4" />
      <circle cx="42" cy="56" r="18" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="60" cy="48" r="20" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="78" cy="56" r="18" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="52" cy="70" r="17" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <circle cx="70" cy="70" r="17" fill="#ffffff" stroke="#cbd5e1" strokeWidth="2" />
      <ellipse cx="60" cy="62" rx="15" ry="18" fill="#334155" />
      <ellipse cx="42" cy="55" rx="7" ry="4" transform="rotate(-25 42 55)" fill="#334155" />
      <ellipse cx="78" cy="55" rx="7" ry="4" transform="rotate(25 78 55)" fill="#334155" />
      <circle cx="54" cy="58" r="2.3" fill="#ffffff" />
      <circle cx="66" cy="58" r="2.3" fill="#ffffff" />
      <path d="M56 69 Q60 73 64 69" stroke="#f8fafc" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

const BUCKET_META = [
  { key: 'red', label: 'Urgent Attention', pill: 'bg-rose-100 text-rose-900 border-rose-300', dot: 'bg-rose-600' },
  { key: 'orange', label: 'Under Treatment / Recurring', pill: 'bg-orange-100 text-orange-900 border-orange-300', dot: 'bg-orange-500' },
  { key: 'yellow', label: 'Monitoring / Vaccine / Follow-up', pill: 'bg-amber-100 text-amber-900 border-amber-300', dot: 'bg-amber-500' },
  { key: 'green', label: 'Healthy', pill: 'bg-emerald-100 text-emerald-900 border-emerald-300', dot: 'bg-emerald-600' }
];

export default function SpokenSheepAlertCard({ initialAlerts = null }) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { api, language } = useAuth();

  const [voiceLangOverride, setVoiceLangOverride] = useState(null);
  const voiceLang = voiceLangOverride || language || 'en';
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [selectedBucket, setSelectedBucket] = useState(null);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  async function fetchAndSpeakReport() {
    try {
      setLoading(true);
      const res = await api.get('/api/analytics/herd-health', { params: { lang: voiceLang } });
      setReport(res.data);
      const textToSpeak = res.data?.spokenText || '';
      if (textToSpeak) {
        const started = speakText(textToSpeak, voiceLang, {
          onStart: () => setSpeaking(true),
          onEnd: () => setSpeaking(false),
          onError: (msg) => {
            setSpeaking(false);
            toast.info(msg);
          }
        });
        if (started) setSpeaking(true);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to fetch herd health report');
    } finally {
      setLoading(false);
    }
  }

  function handleStop() {
    stopSpeaking();
    setSpeaking(false);
  }

  const alerts = report?.alerts || initialAlerts || { green: [], yellow: [], orange: [], red: [] };
  const selectedAnimals = selectedBucket ? alerts[selectedBucket] || [] : [];

  return (
    <section className="bg-white border-2 border-emerald-200 rounded-3xl p-5 shadow-sm space-y-4">
      <div className="flex flex-col md:flex-row md:items-center gap-5">
        <button
          type="button"
          onClick={fetchAndSpeakReport}
          disabled={loading}
          className="group relative self-start md:self-center shrink-0 cursor-pointer focus:outline-none"
          aria-label="Tap sheep logo to hear herd health alert"
        >
          {speaking && (
            <span className="absolute -inset-1 rounded-full bg-emerald-400/30 animate-ping pointer-events-none" />
          )}
          <SheepSvgIcon speaking={speaking} />
          <span className="block text-[11px] font-bold text-emerald-800 mt-1 text-center">
            {speaking ? 'Speaking…' : 'Tap Sheep to Listen'}
          </span>
        </button>

        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <span>Spoken Herd Health Alerts</span>
                {speaking && <Volume2 className="w-5 h-5 text-emerald-700 animate-pulse" />}
              </h2>
              <p className="text-xs text-slate-600">
                Real-time veterinary health summary spoken aloud in your selected language.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Voice report language"
                value={voiceLang}
                onChange={(e) => setVoiceLangOverride(e.target.value)}
                className="border border-stone-300 rounded-xl px-2.5 py-1.5 text-xs font-semibold bg-white"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    Voice: {l.nativeLabel}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={fetchAndSpeakReport}
                disabled={loading}
                className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                <span>{t('dashboard.actions.readReport')}</span>
              </button>

              {speaking && (
                <button
                  type="button"
                  onClick={handleStop}
                  className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                >
                  <VolumeX className="w-4 h-4" />
                  <span>Stop Speaking</span>
                </button>
              )}
            </div>
          </div>

          {report?.spokenText && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 text-sm text-emerald-950 font-medium leading-relaxed">
              {report.spokenText}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {BUCKET_META.map((b) => {
              const count = (alerts[b.key] || []).length;
              const isSelected = selectedBucket === b.key;
              return (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => setSelectedBucket(isSelected ? null : b.key)}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${b.pill} ${
                    isSelected ? 'ring-2 ring-slate-900' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className={`w-2.5 h-2.5 rounded-full ${b.dot}`} />
                    <span className="text-xl font-extrabold">{count}</span>
                  </div>
                  <div className="text-xs font-bold mt-1 leading-tight">{b.label}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {selectedBucket && (
        <div className="pt-3 border-t border-stone-200 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
            {BUCKET_META.find((b) => b.key === selectedBucket)?.label} ({selectedAnimals.length})
          </div>
          {selectedAnimals.length === 0 ? (
            <p className="text-xs text-slate-500">No animals in this alert category.</p>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-2">
              {selectedAnimals.map((a) => (
                <button
                  key={a._id}
                  type="button"
                  onClick={() => navigate(`/animal/${a._id}`)}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-stone-50 hover:bg-emerald-50 border border-stone-200 text-left cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {a.name ? `${a.name} (${a.animalCode})` : a.animalCode}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {a.species} • {a.breed} • {(a.reasons || []).join(', ')}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
