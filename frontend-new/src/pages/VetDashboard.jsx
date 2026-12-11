import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  Activity,
  AlertTriangle,
  Baby,
  BadgeCheck,
  CalendarClock,
  HeartPulse,
  QrCode,
  Repeat,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Syringe
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Modal from '../components/Modal';
import QRScanner from '../components/QRScanner';
import VetClinicalActionsModal from '../components/VetClinicalActionsModal';

function VetStatCard({ label, value, icon: Icon, tone = 'emerald' }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border-rose-200',
    sky: 'bg-sky-50 text-sky-700 border-sky-200',
    violet: 'bg-violet-50 text-violet-700 border-violet-200'
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs flex items-center gap-3.5">
      <div className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${tones[tone]}`}>
        <Icon className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold text-slate-900 leading-none">{value ?? 0}</div>
        <div className="text-xs sm:text-sm font-medium text-slate-600 mt-1 truncate">{label}</div>
      </div>
    </div>
  );
}

export default function VetDashboard() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, veterinarianProfile, logout, api } = useAuth();

  const [stats, setStats] = useState(null);
  const [detailedAnalytics, setDetailedAnalytics] = useState(null);
  const [speciesFilter, setSpeciesFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [animals, setAnimals] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [clinicalTarget, setClinicalTarget] = useState(null);
  const [animalIdQuery, setAnimalIdQuery] = useState('');
  const [animalLookupLoading, setAnimalLookupLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function loadDashboard() {
      try {
        setLoading(true);
        const [analyticsRes, sharedRes, detailedRes] = await Promise.all([
          api.get('/api/analytics/vet'),
          api.get('/api/animals').catch(() => ({ data: { animals: [] } })),
          api.get('/api/veterinary/analytics', { params: { species: speciesFilter || undefined, village: villageFilter || undefined } }).catch(() => ({ data: { analytics: null } }))
        ]);
        if (!mounted) return;
        setStats(analyticsRes.data?.stats || {});
        setAnimals(sharedRes.data?.animals || []);
        setDetailedAnalytics(detailedRes.data?.analytics || null);
      } catch (err) {
        if (mounted) toast.error(err?.response?.data?.message || 'Failed to load veterinarian dashboard');
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadDashboard();
    return () => {
      mounted = false;
    };
  }, [api, speciesFilter, villageFilter]);

  const filtered = animals.filter((a) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (a.animalCode || a.sheepId || '').toLowerCase().includes(q) ||
      (a.name || '').toLowerCase().includes(q) ||
      (a.breed || '').toLowerCase().includes(q) ||
      (a.ownerId?.fullName || a.ownerHerderName || '').toLowerCase().includes(q)
    );
  });

  const isVerified = veterinarianProfile?.verificationStatus === 'verified';

  const cards = [
    { label: t('dashboard.stats.underCare'), value: stats?.totalAnimalsUnderCare ?? 0, icon: Stethoscope, tone: 'sky' },
    { label: t('dashboard.stats.healthyAnimals'), value: stats?.healthyAnimals ?? 0, icon: ShieldCheck, tone: 'emerald' },
    { label: t('dashboard.stats.sickAnimals'), value: stats?.sickAnimals ?? 0, icon: HeartPulse, tone: 'amber' },
    { label: t('dashboard.stats.underTreatment'), value: stats?.underTreatment ?? 0, icon: Activity, tone: 'amber' },
    { label: t('dashboard.stats.immediateAttention'), value: stats?.urgentAttention ?? 0, icon: AlertTriangle, tone: 'rose' },
    { label: t('dashboard.stats.pregnantAnimals'), value: stats?.pregnantAnimals ?? 0, icon: Baby, tone: 'violet' },
    { label: t('dashboard.stats.recurringDiseases'), value: stats?.recurringDiseaseCases ?? 0, icon: Repeat, tone: 'rose' },
    { label: t('dashboard.stats.vaccinationsDue'), value: stats?.vaccinationsDue ?? 0, icon: Syringe, tone: 'amber' },
    { label: t('dashboard.stats.followUpsPending'), value: stats?.followUpsPending ?? 0, icon: CalendarClock, tone: 'sky' }
  ];

  async function handleAnimalLookup(e) {
  e.preventDefault();

  const searchTerm = animalIdQuery.trim();

  if (!searchTerm) {
    toast.info('Please enter an Animal ID');
    return;
  }

  try {
    setAnimalLookupLoading(true);

    const res = await api.get('/api/animals', {
      params: { search: searchTerm, limit: 100 }
    });

    const matchingAnimals = res.data?.animals || [];

    const foundAnimal = matchingAnimals.find(
      (animal) =>
        String(animal.animalCode || '').toLowerCase() ===
        searchTerm.toLowerCase()
    );

    if (!foundAnimal) {
      toast.error('Animal not found or you do not have access to it');
      return;
    }

    setAnimalIdQuery('');
    navigate(`/animal/${foundAnimal._id}`);
  } catch (err) {
    toast.error(
      err?.response?.data?.message || 'Failed to search for animal'
    );
  } finally {
    setAnimalLookupLoading(false);
  }
}

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user} onLogout={logout} />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <section className="bg-gradient-to-r from-slate-900 to-emerald-900 text-white rounded-3xl p-5 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-emerald-200 text-sm font-medium">
                {t('dashboard.welcome', { name: user?.fullName || user?.name || '' })}
              </p>
              {isVerified ? (
                <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {t('dashboard.verifiedVet')}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-amber-500/20 text-amber-200 border border-amber-400/40 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  {t('dashboard.pendingVerification')}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">{t('dashboard.vetTitle')}</h1>
            {veterinarianProfile?.clinicName && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                {veterinarianProfile.clinicName} • {veterinarianProfile.village}, {veterinarianProfile.district}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
  <form
    onSubmit={handleAnimalLookup}
    className="flex flex-col sm:flex-row gap-2"
  >
    <input
      type="text"
      value={animalIdQuery}
      onChange={(e) => setAnimalIdQuery(e.target.value)}
      placeholder="Enter Animal ID"
      className="w-full sm:w-64 px-4 py-3 rounded-xl text-slate-900 text-sm outline-none border border-stone-300 focus:ring-2 focus:ring-emerald-400"
    />

    <button
      type="submit"
      disabled={animalLookupLoading}
      className="inline-flex items-center justify-center gap-2 bg-white text-slate-900 font-bold px-5 py-3.5 rounded-2xl shadow-sm transition hover:bg-stone-100 disabled:opacity-60"
    >
      <Search className="w-5 h-5" />
      {animalLookupLoading ? 'Searching...' : 'Get Animal'}
    </button>
  </form>

  <button
    type="button"
    onClick={() => setScannerOpen(true)}
    className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-5 py-3.5 rounded-2xl shadow-sm transition cursor-pointer"
  >
    <QrCode className="w-5 h-5" />
    <span>{t('dashboard.actions.scanQr')}</span>
  </button>
</div>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {cards.map((c) => (
            <VetStatCard key={c.label} label={c.label} value={loading ? '…' : c.value} icon={c.icon} tone={c.tone} />
          ))}
        </section>

        <section className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">{t('dashboard.sharedAnimals')}</h2>
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                className="w-full border border-stone-300 rounded-xl pl-9 pr-3 py-2 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('dashboard.searchPlaceholder')}
              />
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-slate-500">{t('app.loading')}</p>
          ) : filtered.length === 0 ? (
            <div className="bg-stone-50 border border-dashed border-stone-300 rounded-xl p-6 text-center text-sm text-slate-600">
              {t('dashboard.noSharedAnimals')}
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {filtered.map((a) => (
                <div key={a._id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {a.name ? `${a.name} (${a.animalCode})` : a.animalCode || a.sheepId}
                    </div>
                    <div className="text-xs text-slate-500">
                      {a.species || 'sheep'} {a.breed ? `• ${a.breed}` : ''} • {a.ownerId?.fullName || a.ownerHerderName || '-'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setClinicalTarget(a)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer"
                    >
                      Add Medical Record
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/animal/${a._id}`)}
                      className="text-sm font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      {t('dashboard.viewProfile')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <section className="max-w-6xl mx-auto px-4 pb-8">
        <div className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-slate-900">Veterinary Analytics</h2>
            <div className="flex flex-wrap gap-2 text-sm">
              <select className="border border-stone-300 rounded-xl px-3 py-1.5 bg-white" value={speciesFilter} onChange={(e) => setSpeciesFilter(e.target.value)}>
                <option value="">All Species</option>
                <option value="sheep">Sheep</option>
                <option value="goat">Goat</option>
              </select>
              <input className="border border-stone-300 rounded-xl px-3 py-1.5" placeholder="Filter by village..." value={villageFilter} onChange={(e) => setVillageFilter(e.target.value)} />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-xs text-emerald-800 font-semibold">Vaccination Coverage</div>
              <div className="text-2xl font-extrabold text-emerald-950">{detailedAnalytics?.vaccinationCoveragePct ?? 0}%</div>
            </div>
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200">
              <div className="text-xs text-sky-800 font-semibold">Recovery Rate</div>
              <div className="text-2xl font-extrabold text-sky-950">{detailedAnalytics?.recoveryStats?.recoveryRatePct ?? 100}%</div>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-xs text-amber-800 font-semibold">Recurring Cases</div>
              <div className="text-2xl font-extrabold text-amber-950">{detailedAnalytics?.recurringCount ?? 0}</div>
            </div>
          </div>

          {detailedAnalytics?.diseaseFrequency?.length > 0 && (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={detailedAnalytics.diseaseFrequency}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#047857" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      <Modal open={scannerOpen} title={t('dashboard.actions.scanQr')} onClose={() => setScannerOpen(false)}>
        <QRScanner
          onResult={(text) => {
            setScannerOpen(false);
            const clean = String(text).split('/animal/').pop().split(/[?#]/)[0].replace(/^SHEEP:/i, '').trim();
            if (clean) navigate(`/animal/${clean}`);
          }}
        />
      </Modal>

      <VetClinicalActionsModal
        open={Boolean(clinicalTarget)}
        animal={clinicalTarget}
        onClose={() => setClinicalTarget(null)}
        onSaved={() => {
          setSpeciesFilter((s) => s);
        }}
      />
    </div>
  );
}
