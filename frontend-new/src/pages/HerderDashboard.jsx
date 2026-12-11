import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  Activity,
  AlertTriangle,
  Baby,
  Bell,
  Download,
  HeartPulse,
  MapPin,
  Mic,
  PlusCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Modal from '../components/Modal';
import QRScanner from '../components/QRScanner';
import AnimalRegistrationModal from '../components/AnimalRegistrationModal';
import SpokenSheepAlertCard from '../components/SpokenSheepAlertCard';
import VoiceAssistantModal from '../components/VoiceAssistantModal';

function StatCard({ label, value, icon: Icon, tone = 'emerald' }) {
  const toneClasses = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    sky: 'bg-sky-50 text-sky-700 border-sky-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    violet: 'bg-violet-50 text-violet-700 border-violet-200',
    stone: 'bg-stone-100 text-slate-700 border-stone-200'
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex items-center gap-3.5">
      <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${toneClasses[tone]}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 leading-none">{value ?? 0}</div>
        <div className="text-xs sm:text-sm font-medium text-slate-600 mt-1 truncate">{label}</div>
      </div>
    </div>
  );
}

export default function HerderDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, herd, logout, api } = useAuth();

  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState(null);
  const [animals, setAnimals] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [addAnimalOpen, setAddAnimalOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [analyticsRes, notifRes, animalsRes, alertsRes] = await Promise.all([
        api.get('/api/analytics/herder'),
        api.get('/api/notifications'),
        api.get('/api/animals'),
        api.get('/api/analytics/alerts').catch(() => ({ data: { alerts: null } }))
      ]);
      setStats(analyticsRes.data?.stats || {});
      setNotifications(notifRes.data?.notifications || []);
      setAnimals(animalsRes.data?.animals || []);
      setAlerts(alertsRes.data?.alerts || null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function exportHerdCsv() {
    const header = ['Animal Code', 'Name', 'Species', 'Breed', 'Gender', 'Age', 'Status'];
    const rows = animals.map((a) => [
      a.animalCode || a.sheepId || '',
      a.name || '',
      a.species || '',
      a.breed || '',
      a.gender || '',
      a.ageInfo?.label || '',
      a.clinicalStatus || 'healthy'
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `herd-report-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const cards = [
    { label: t('dashboard.stats.totalAnimals'), value: stats?.totalAnimals ?? 0, icon: Users, tone: 'emerald' },
    { label: t('dashboard.stats.totalSheep'), value: stats?.totalSheep ?? 0, icon: Sparkles, tone: 'sky' },
    { label: t('dashboard.stats.totalGoats'), value: stats?.totalGoats ?? 0, icon: Activity, tone: 'stone' },
    { label: t('dashboard.stats.healthyAnimals'), value: stats?.healthyAnimals ?? 0, icon: ShieldCheck, tone: 'emerald' },
    { label: t('dashboard.stats.sickAnimals'), value: stats?.sickAnimals ?? 0, icon: HeartPulse, tone: 'amber' },
    { label: t('dashboard.stats.immediateAttention'), value: stats?.immediateAttention ?? 0, icon: AlertTriangle, tone: 'rose' },
    { label: t('dashboard.stats.pregnantAnimals'), value: stats?.pregnantAnimals ?? 0, icon: Baby, tone: 'violet' },
    { label: t('dashboard.stats.upcomingVaccination'), value: stats?.upcomingVaccination ?? 0, icon: Syringe, tone: 'amber' },
    { label: t('dashboard.stats.newlyRegistered'), value: stats?.newlyRegistered ?? 0, icon: PlusCircle, tone: 'sky' },
    { label: t('dashboard.stats.youngAnimals'), value: stats?.youngAnimals ?? 0, icon: Baby, tone: 'emerald' }
  ];

  function exportHerdCsv() {
    const header = ['Animal Code', 'Name', 'Species', 'Breed', 'Gender', 'Age', 'Status'];
    const rows = animals.map((a) => [
      a.animalCode || a.sheepId || '',
      a.name || '',
      a.species || '',
      a.breed || '',
      a.gender || '',
      a.ageInfo?.label || '',
      a.clinicalStatus || 'healthy'
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `herd-report-${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user} onLogout={logout} />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <section className="bg-gradient-to-r from-emerald-800 to-emerald-700 text-white rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-emerald-100 text-sm font-medium">
              {t('dashboard.welcome', { name: user?.fullName || user?.name || '' })}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{t('dashboard.herderTitle')}</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-emerald-100 mt-2">
              {herd?.herdCode && (
                <span className="bg-emerald-900/50 px-3 py-1 rounded-full font-mono">
                  {t('dashboard.herdCode')}: {herd.herdCode}
                </span>
              )}
              {user?.village && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {user.village}, {user.district}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => setAddAnimalOpen(true)}
              className="inline-flex items-center gap-2 bg-white text-emerald-900 font-bold px-4 py-3 rounded-xl shadow-xs hover:bg-emerald-50 transition cursor-pointer"
            >
              <PlusCircle className="w-5 h-5" />
              <span>{t('dashboard.actions.addAnimal')}</span>
            </button>
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-2 bg-emerald-900/60 hover:bg-emerald-900 text-white border border-emerald-500/40 font-semibold px-4 py-3 rounded-xl transition cursor-pointer"
            >
              <QrCode className="w-5 h-5" />
              <span>{t('dashboard.actions.scanQr')}</span>
            </button>
            <button
              type="button"
              onClick={() => setVoiceOpen(true)}
              className="inline-flex items-center gap-2 bg-amber-400 hover:bg-amber-300 text-slate-900 font-bold px-4 py-3 rounded-xl transition cursor-pointer"
            >
              <Mic className="w-5 h-5" />
              <span>{t('dashboard.actions.voiceRegister')}</span>
            </button>
          </div>
        </section>

        <section>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {cards.map((c) => (
              <StatCard key={c.label} label={c.label} value={loading ? '…' : c.value} icon={c.icon} tone={c.tone} />
            ))}
          </div>
        </section>

        <SpokenSheepAlertCard initialAlerts={alerts} />

        <section className="grid lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-white border border-stone-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">{t('dashboard.recentAnimals')}</h2>
              <div className="flex items-center gap-3">
                {animals.length > 0 && (
                  <button
                    type="button"
                    onClick={exportHerdCsv}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 bg-stone-100 hover:bg-stone-200 px-2.5 py-1.5 rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => navigate('/veterinarians')}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  <Stethoscope className="w-4 h-4" />
                  <span>{t('dashboard.actions.findVet')}</span>
                </button>
              </div>
            </div>

            {loading ? (
              <p className="text-sm text-slate-500">{t('app.loading')}</p>
            ) : animals.length === 0 ? (
              <div className="bg-stone-50 border border-dashed border-stone-300 rounded-xl p-6 text-center text-sm text-slate-600">
                {t('dashboard.noAnimals')}
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {animals.slice(0, 8).map((a) => (
                  <div key={a._id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-slate-900">
                        {a.name ? `${a.name} (${a.animalCode})` : a.animalCode || a.sheepId}
                      </div>
                      <div className="text-xs text-slate-500">
                        {a.species || 'sheep'} {a.breed ? `• ${a.breed}` : ''} {a.ageInfo?.label ? `• ${a.ageInfo.label}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate(`/animal/${a._id}`)}
                      className="text-sm font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      {t('dashboard.viewProfile')}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg font-bold text-slate-900">{t('dashboard.notifications')}</h2>
            </div>
            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500">{t('dashboard.noNotifications')}</p>
            ) : (
              <ul className="space-y-3">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n._id} className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-sm">
                    <div className="font-semibold text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <Modal open={scannerOpen} title={t('dashboard.actions.scanQr')} onClose={() => setScannerOpen(false)}>
        <QRScanner
          onResult={(text) => {
            setScannerOpen(false);
            const clean = String(text).split('/animal/').pop().split(/[?#]/)[0].replace(/^SHEEP:/i, '').trim();
            if (clean) navigate(`/animal/${clean}`);
          }}
        />
      </Modal>

      <AnimalRegistrationModal
        open={addAnimalOpen}
        onClose={() => setAddAnimalOpen(false)}
        onCreated={() => loadDashboard()}
      />

      <VoiceAssistantModal
        open={voiceOpen}
        onClose={() => setVoiceOpen(false)}
        onSavedAnimal={() => loadDashboard()}
      />

      <button
        type="button"
        onClick={() => setVoiceOpen(true)}
        aria-label="Open voice assistant"
        className="fixed bottom-5 right-5 z-20 w-14 h-14 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-900 shadow-lg border-2 border-amber-500 flex items-center justify-center cursor-pointer"
      >
        <Mic className="w-6 h-6" />
      </button>
    </div>
  );
}
