import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  ArrowLeft,
  BadgeCheck,
  Clock,
  Compass,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Search,
  Stethoscope
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import Modal from '../components/Modal';
import VetMapView from '../components/VetMapView';

export default function VetDirectoryPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { api, user, logout } = useAuth();

  const [filters, setFilters] = useState({
    q: '',
    village: user?.village || '',
    taluka: '',
    district: user?.district || '',
    state: user?.state || '',
    pinCode: '',
    practiceType: '',
    facilityType: '',
    emergencyAvailable: false
  });

  const [vets, setVets] = useState([]);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedVet, setSelectedVet] = useState(null);
  const [modalVet, setModalVet] = useState(null);
  const [herderAnimals, setHerderAnimals] = useState([]);
const [selectedAnimalId, setSelectedAnimalId] = useState('');
const [animalsLoading, setAnimalsLoading] = useState(false);
const [grantingVetId, setGrantingVetId] = useState(null);

  const searchDirectory = useCallback(async () => {
    try {
      const res = await api.get('/api/veterinarians', {
        params: {
          q: filters.q || undefined,
          village: filters.village || undefined,
          taluka: filters.taluka || undefined,
          district: filters.district || undefined,
          state: filters.state || undefined,
          pinCode: filters.pinCode || undefined,
          practiceType: filters.practiceType || undefined,
          facilityType: filters.facilityType || undefined,
          emergencyAvailable: filters.emergencyAvailable ? 'true' : undefined
        }
      });
      setVets(res.data?.veterinarians || []);
      setFallbackUsed(Boolean(res.data?.fallbackUsed));
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load veterinarian directory');
    } finally {
      setLoading(false);
    }
  }, [api, filters]);

  useEffect(() => {
  if (user?.role !== 'herder') return;

  let cancelled = false;

  async function loadHerderAnimals() {
    try {
      setAnimalsLoading(true);

      const res = await api.get('/api/animals');
      const list = res.data?.animals || [];

      if (!cancelled) {
        setHerderAnimals(list);

        if (list.length > 0) {
          setSelectedAnimalId(String(list[0]._id));
        }
      }
    } catch (err) {
      if (!cancelled) {
        toast.error(
          err?.response?.data?.message || 'Could not load your registered animals'
        );
      }
    } finally {
      if (!cancelled) setAnimalsLoading(false);
    }
  }

  void loadHerderAnimals();

  return () => {
    cancelled = true;
  };
}, [api, user?.role]);

  useEffect(() => {
    void searchDirectory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function grantVetAccess(vet) {
  if (!selectedAnimalId) {
    toast.error('Please select an animal first');
    return;
  }

  const selectedAnimal = herderAnimals.find(
    (animal) => String(animal._id) === String(selectedAnimalId)
  );

  if (!selectedAnimal?.animalCode) {
    toast.error('Selected animal has no valid animal code');
    return;
  }

  try {
    setGrantingVetId(vet._id);

    const res = await api.post('/api/herder/grant-access', {
      animalCode: selectedAnimal.animalCode,
      veterinarianDirectoryId: vet._id
    });

    toast.success(
      res.data?.message || `Access granted to ${vet.fullName}`
    );
  } catch (err) {
    toast.error(
      err?.response?.data?.message || 'Failed to grant veterinarian access'
    );
  } finally {
    setGrantingVetId(null);
  }
}

  function findNearbyWithGps() {
    if (!navigator.geolocation) {
      toast.info('Location is unavailable on this browser; use village/district search.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          setLoading(true);
          const res = await api.get('/api/veterinarians/nearby', {
            params: { lat: pos.coords.latitude, lng: pos.coords.longitude, maxDistanceKm: 100 }
          });
          setVets(res.data?.veterinarians || []);
          setFallbackUsed(false);
        } catch {
          toast.error('Could not search nearby veterinarians');
        } finally {
          setLoading(false);
        }
      },
      () => {
        toast.info('Location permission declined. Showing manual village/district search.');
      }
    );
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user} onLogout={logout} />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 bg-white border border-stone-200 px-3 py-2 rounded-xl hover:bg-stone-100 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t('app.back')}</span>
            </button>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{t('dashboard.actions.findVet')}</h1>
              <p className="text-xs sm:text-sm text-slate-600">
                Verified government & private veterinarians near your village, taluka, and district.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={findNearbyWithGps}
            className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Use My Location</span>
          </button>
        </div>

        <section className="bg-white border border-stone-200 rounded-2xl p-4 shadow-xs space-y-3">
          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-sm">
            <input
              placeholder="Name or clinic..."
              className="border border-stone-300 rounded-xl px-3 py-2"
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            />
            <input
              placeholder="Village"
              className="border border-stone-300 rounded-xl px-3 py-2"
              value={filters.village}
              onChange={(e) => setFilters({ ...filters, village: e.target.value })}
            />
            <input
              placeholder="Taluka"
              className="border border-stone-300 rounded-xl px-3 py-2"
              value={filters.taluka}
              onChange={(e) => setFilters({ ...filters, taluka: e.target.value })}
            />
            <input
              placeholder="District"
              className="border border-stone-300 rounded-xl px-3 py-2"
              value={filters.district}
              onChange={(e) => setFilters({ ...filters, district: e.target.value })}
            />
            <input
              placeholder="PIN Code"
              className="border border-stone-300 rounded-xl px-3 py-2"
              value={filters.pinCode}
              onChange={(e) => setFilters({ ...filters, pinCode: e.target.value })}
            />
            <button
              type="button"
              onClick={searchDirectory}
              className="inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl px-4 py-2 cursor-pointer"
            >
              <Search className="w-4 h-4" />
              <span>Search</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              className="border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold"
              value={filters.practiceType}
              onChange={(e) => setFilters({ ...filters, practiceType: e.target.value })}
            >
              <option value="">All Practice Types</option>
              <option value="government">Government Veterinarians</option>
              <option value="private">Private Veterinarians</option>
            </select>

            <select
              className="border border-stone-300 rounded-xl px-3 py-1.5 bg-white font-semibold"
              value={filters.facilityType}
              onChange={(e) => setFilters({ ...filters, facilityType: e.target.value })}
            >
              <option value="">All Facilities</option>
              <option value="hospital">Veterinary Hospitals</option>
              <option value="clinic">Veterinary Clinics</option>
              <option value="individual">Livestock Specialists</option>
            </select>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 bg-white font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={filters.emergencyAvailable}
                onChange={(e) => setFilters({ ...filters, emergencyAvailable: e.target.checked })}
                className="accent-rose-600"
              />
              <span>Emergency Services Only</span>
            </label>
          </div>
        </section>

        {fallbackUsed && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-amber-900">
            No verified veterinarians matched that exact village; showing nearby verified veterinarians in the district/region.
          </div>
        )}
        {user?.role === 'herder' && (
  <section className="bg-white border border-emerald-200 rounded-2xl p-4 space-y-2">
    <h2 className="font-bold text-slate-900">
      Share Animal Access
    </h2>

    <p className="text-sm text-slate-600">
      Select one of your registered animals. You can grant a verified
      veterinarian permission to view its records.
    </p>

    {animalsLoading ? (
      <p className="text-sm text-slate-500">Loading your animals...</p>
    ) : herderAnimals.length === 0 ? (
      <p className="text-sm text-amber-700">
        No registered animals found. Register an animal first.
      </p>
    ) : (
      <select
        value={selectedAnimalId}
        onChange={(e) => setSelectedAnimalId(e.target.value)}
        className="w-full sm:max-w-md border border-stone-300 rounded-xl px-3 py-2 bg-white"
      >
        {herderAnimals.map((animal) => (
          <option key={animal._id} value={animal._id}>
            {animal.animalCode} — {animal.name || animal.breed || 'Animal'}
          </option>
        ))}
      </select>
    )}
  </section>
)}

        <VetMapView veterinarians={vets} selectedVet={selectedVet} />

        {loading ? (
          <div className="text-sm text-slate-600">{t('app.loading')}</div>
        ) : vets.length === 0 ? (
          <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-8 text-center text-sm text-slate-600">
            No verified veterinarians found matching your filters. Try clearing the village or searching by district.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {vets.map((v) => {
              const hasCoords =
                Array.isArray(v.location?.coordinates) &&
                (v.location.coordinates[0] !== 0 || v.location.coordinates[1] !== 0);
              const mapsUrl = hasCoords
                ? `https://www.google.com/maps/dir/?api=1&destination=${v.location.coordinates[1]},${v.location.coordinates[0]}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.clinicName}, ${v.village}, ${v.district}`)}`;

              return (
                <article key={v._id} className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-extrabold text-slate-900">{v.fullName}</h2>
                        {v.isVerified && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                            <BadgeCheck className="w-3.5 h-3.5" /> Verified
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-emerald-800 mt-0.5">
                        {v.qualification} • {v.specialization} • {v.yearsExperience} yrs exp
                      </p>
                    </div>
                    <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-full bg-stone-100 text-slate-700 border border-stone-200">
                      {v.practiceType} • {v.facilityType}
                    </span>
                  </div>

                  <div className="text-sm text-slate-700 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <Stethoscope className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>{v.clinicName}</span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-start gap-1.5">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {v.clinicAddress}, {v.village}, {v.district}, {v.state} {v.pinCode}
                        {v.distanceKm !== undefined ? ` (${v.distanceKm} km away)` : ''}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        {v.workingHours} • {v.consultationAvailable ? 'Consultation Available' : 'Unavailable'}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-stone-100">
                    <a
                      href={`tel:${v.phone}`}
                      className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Now</span>
                    </a>

                    {v.whatsappOptIn && (
                      <a
                        href={`https://wa.me/${v.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedVet(v)}
                      className="inline-flex items-center gap-1.5 bg-stone-100 hover:bg-stone-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      <span>View Location</span>
                    </button>

                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200 text-xs font-bold px-3 py-2 rounded-xl"
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      <span>Directions</span>
                    </a>

                    <button
  type="button"
  onClick={() => setModalVet(v)}
  className="text-xs font-bold text-emerald-700 hover:underline px-2 py-2 cursor-pointer"
>
  View Profile
</button>

{user?.role === 'herder' && (
  <button
    type="button"
    onClick={() => grantVetAccess(v)}
    disabled={
      !selectedAnimalId ||
      animalsLoading ||
      grantingVetId !== null
    }
    className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-stone-400 text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer disabled:cursor-not-allowed"
  >
    {grantingVetId === v._id ? 'Granting...' : 'Grant Animal Access'}
  </button>
)}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Modal open={Boolean(modalVet)} title={modalVet?.fullName || ''} onClose={() => setModalVet(null)}>
        {modalVet && (
          <div className="space-y-2 text-sm text-slate-700">
            <div><strong>Clinic:</strong> {modalVet.clinicName}</div>
            <div><strong>Qualification:</strong> {modalVet.qualification}</div>
            <div><strong>Reg No:</strong> {modalVet.registrationNumber || 'Not listed'}</div>
            <div><strong>Experience:</strong> {modalVet.yearsExperience} years</div>
            <div><strong>Address:</strong> {modalVet.clinicAddress}, {modalVet.village}, {modalVet.district}, {modalVet.state}</div>
            <div><strong>Phone:</strong> {modalVet.phone}</div>
            <div><strong>Languages:</strong> {(modalVet.languagesSpoken || []).join(', ')}</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
