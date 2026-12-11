import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { ArrowLeft, Edit3, Lock, Stethoscope } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';
import QRCodeView from '../components/QRCodeView';
import Modal from '../components/Modal';
import AnimalStatusBadge from '../components/AnimalStatusBadge';
import FamilyTreeView from '../components/FamilyTreeView';
import VetClinicalActionsModal from '../components/VetClinicalActionsModal';
import { cacheAnimalProfile, getCachedAnimalProfile } from '../services/dbOffline';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'registration', label: 'Registration Details' },
  { id: 'parents', label: 'Parent Information' },
  { id: 'familyTree', label: 'Family Tree' },
  { id: 'vetHistory', label: 'Veterinary History' },
  { id: 'vaccinations', label: 'Vaccinations' },
  { id: 'diseases', label: 'Disease History' },
  { id: 'pregnancy', label: 'Pregnancy & Breeding' },
  { id: 'weight', label: 'Weight History' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'qr', label: 'QR Code' }
];

export default function SheepDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { api, user, logout } = useAuth();

  const [activeTab, setActiveTab] = useState('overview');
  const [animal, setAnimal] = useState(null);
  const [permissions, setPermissions] = useState({ canEditRegistration: false, canAddVeterinaryRecords: false });
  const [clinical, setClinical] = useState({
    vaccinations: [],
    diseases: [],
    pregnancies: [],
    veterinaryRecords: [],
    weightHistory: []
  });
  const [familyTree, setFamilyTree] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [vetModalOpen, setVetModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', breed: '', colour: '', identifyingMarks: '', weightKg: '', reason: '' });

  const loadProfile = useCallback(async () => {
    try {
      const isUuidOrQr = id.includes('-') && !/^[0-9a-fA-F]{24}$/.test(id);
      const endpoint = isUuidOrQr ? `/api/animals/scan/${encodeURIComponent(id)}` : `/api/animals/${encodeURIComponent(id)}`;
      const res = await api.get(endpoint);
      const loaded = res.data.animal;
      setAnimal(loaded);
      setPermissions(res.data.permissions || {});
      setClinical(res.data.clinical || {});
      cacheAnimalProfile(res.data);

      const [treeRes, notifRes] = await Promise.all([
        api.get(`/api/animals/${loaded._id}/family-tree`).catch(() => ({ data: { familyTree: null } })),
        api.get('/api/notifications').catch(() => ({ data: { notifications: [] } }))
      ]);
      setFamilyTree(treeRes.data?.familyTree || null);
      const animalNotifs = (notifRes.data?.notifications || []).filter(
        (n) => String(n.animalId) === String(loaded._id)
      );
      setNotifications(animalNotifs);
    } catch (err) {
      const cached = await getCachedAnimalProfile(id);
      if (cached?.animal) {
        setAnimal(cached.animal);
        setPermissions(cached.permissions || {});
        setClinical(cached.clinical || {});
        toast.info('Showing offline cached animal profile');
      } else {
        toast.error(err?.response?.data?.message || 'Failed to load animal profile');
      }
    } finally {
      setLoading(false);
    }
  }, [id, api]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  async function saveHerderRegistrationEdit(e) {
    e.preventDefault();
    try {
      await api.patch(`/api/animals/${animal._id}`, {
        name: editForm.name,
        breed: editForm.breed,
        colour: editForm.colour,
        identifyingMarks: editForm.identifyingMarks,
        weightKg: editForm.weightKg ? Number(editForm.weightKg) : undefined,
        reason: editForm.reason || 'Herder registration update'
      });
      toast.success('Registration details updated');
      setEditOpen(false);
      await loadProfile();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed');
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar user={user} onLogout={logout} />
        <div className="max-w-5xl mx-auto p-6 text-slate-600">{t('app.loading')}</div>
      </div>
    );
  }

  if (!animal) {
    return (
      <div className="min-h-screen bg-stone-50">
        <Navbar user={user} onLogout={logout} />
        <div className="max-w-5xl mx-auto p-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline mb-4 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('app.back')}</span>
          </button>
          <div className="bg-white border border-stone-200 rounded-2xl p-6 text-slate-600">Animal not found or access denied.</div>
        </div>
      </div>
    );
  }

  const qrValue = `${window.location.origin}/animal/${animal.qrToken}`;
  const weightChartData = [...(clinical.weightHistory || [])]
    .reverse()
    .map((w) => ({
      date: new Date(w.recordedAt).toLocaleDateString(),
      weightKg: w.weightKg
    }));

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user} onLogout={logout} />

      <main className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800 bg-white border border-stone-200 px-3 py-2 rounded-xl hover:bg-stone-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t('app.back')}</span>
          </button>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 bg-white border border-stone-200 px-3 py-1.5 rounded-full">
            <Lock className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              {user?.role === 'herder'
                ? 'Herder: Edit Registration • Vet Records Read-Only'
                : 'Veterinarian: Add Clinical Records • Registration Read-Only'}
            </span>
          </div>
        </div>

        <section className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {animal.photoUrl ? (
              <img src={animal.photoUrl} alt={animal.animalCode} className="w-16 h-16 rounded-2xl object-cover border" />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-900 font-extrabold flex items-center justify-center text-sm border border-emerald-200">
                {animal.species === 'goat' ? 'GOAT' : 'SHEEP'}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold text-slate-900">
                  {animal.name ? `${animal.name} (${animal.animalCode})` : animal.animalCode}
                </h1>
                <AnimalStatusBadge status={animal.clinicalStatus} />
              </div>
              <p className="text-sm text-slate-600 mt-1">
                {animal.species} • {animal.breed} • {animal.gender} • Age: {animal.ageInfo?.label || '-'}
              </p>
            </div>
          </div>

          {permissions.canEditRegistration && (
            <button
              type="button"
              onClick={() => {
                setEditForm({
                  name: animal.name || '',
                  breed: animal.breed || '',
                  colour: animal.colour || '',
                  identifyingMarks: animal.identifyingMarks || '',
                  weightKg: animal.weightKg ?? '',
                  reason: ''
                });
                setEditOpen(true);
              }}
              className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              <Edit3 className="w-4 h-4" />
              <span>Edit Registration</span>
            </button>
          )}
          {permissions.canAddVeterinaryRecords && (
            <button
              type="button"
              onClick={() => setVetModalOpen(true)}
              className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold px-4 py-2.5 rounded-xl cursor-pointer"
            >
              <Stethoscope className="w-4 h-4" />
              <span>Add Veterinary Record</span>
            </button>
          )}
        </section>

        <nav className="flex gap-2 overflow-x-auto pb-1">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap border transition cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs'
                  : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        <section className="bg-white border border-stone-200 rounded-2xl p-5 shadow-xs">
          {activeTab === 'overview' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
              <div><div className="text-slate-500">Animal Code</div><div className="font-bold">{animal.animalCode}</div></div>
              <div><div className="text-slate-500">Species & Breed</div><div className="font-bold">{animal.species} — {animal.breed}</div></div>
              <div><div className="text-slate-500">Gender</div><div className="font-bold capitalize">{animal.gender}</div></div>
              <div><div className="text-slate-500">Age</div><div className="font-bold">{animal.ageInfo?.label || '-'}</div></div>
              <div><div className="text-slate-500">Colour & Marks</div><div className="font-bold">{animal.colour}{animal.identifyingMarks ? ` (${animal.identifyingMarks})` : ''}</div></div>
              <div><div className="text-slate-500">Herd / Owner</div><div className="font-bold">{animal.herdId?.herdCode || '-'} • {animal.ownerId?.fullName || '-'}</div></div>
              <div><div className="text-slate-500">Clinical Status</div><div className="mt-1"><AnimalStatusBadge status={animal.clinicalStatus} /></div></div>
              <div><div className="text-slate-500">Vaccinations Logged</div><div className="font-bold">{clinical.vaccinations?.length || 0}</div></div>
              <div><div className="text-slate-500">Disease Records</div><div className="font-bold">{clinical.diseases?.length || 0}</div></div>
            </div>
          )}

          {activeTab === 'registration' && (
            <div className="space-y-5 text-sm">
              <div className="grid sm:grid-cols-2 gap-4">
                <div><div className="text-slate-500">Acquisition Type</div><div className="font-bold">{animal.acquisitionType}</div></div>
                <div><div className="text-slate-500">Registration Date</div><div className="font-bold">{new Date(animal.registrationDate).toLocaleDateString()}</div></div>
                <div><div className="text-slate-500">Date of Birth</div><div className="font-bold">{animal.dateOfBirth ? new Date(animal.dateOfBirth).toLocaleDateString() : `Estimated ${animal.estimatedBirthMonth || '?'}/${animal.estimatedBirthYear || '?'}`}</div></div>
                <div><div className="text-slate-500">Weight</div><div className="font-bold">{animal.weightKg ? `${animal.weightKg} kg` : '-'}</div></div>
              </div>
              <div className="pt-4 border-t border-stone-200">
                <h3 className="font-bold text-slate-900 mb-2">Registration Change History</h3>
                {animal.registrationHistory?.length ? (
                  <ul className="space-y-2 text-xs">
                    {animal.registrationHistory.map((h, i) => (
                      <li key={i} className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                        <span className="font-semibold">{new Date(h.changedAt).toLocaleString()}</span> — {h.reason || 'Updated'}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-slate-500 text-xs">No edits recorded since initial registration.</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'parents' && (
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <div className="p-4 rounded-xl border border-stone-200 bg-stone-50">
                <div className="text-xs font-bold uppercase text-emerald-700">Mother (Dam)</div>
                {animal.motherId ? (
                  <button type="button" onClick={() => navigate(`/animal/${animal.motherId._id}`)} className="mt-1 font-bold text-slate-900 hover:underline cursor-pointer">
                    {animal.motherId.name ? `${animal.motherId.name} (${animal.motherId.animalCode})` : animal.motherId.animalCode}
                  </button>
                ) : (
                  <div className="mt-1 text-slate-500">Mother Not Known</div>
                )}
              </div>
              <div className="p-4 rounded-xl border border-stone-200 bg-stone-50">
                <div className="text-xs font-bold uppercase text-emerald-700">Father (Sire)</div>
                {animal.fatherId ? (
                  <button type="button" onClick={() => navigate(`/animal/${animal.fatherId._id}`)} className="mt-1 font-bold text-slate-900 hover:underline cursor-pointer">
                    {animal.fatherId.name ? `${animal.fatherId.name} (${animal.fatherId.animalCode})` : animal.fatherId.animalCode}
                  </button>
                ) : (
                  <div className="mt-1 text-slate-500">Father Not Known</div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'familyTree' && <FamilyTreeView familyTree={familyTree} />}

          {activeTab === 'vetHistory' && (
            <div className="space-y-3 text-sm">
              {clinical.veterinaryRecords?.length ? (
                clinical.veterinaryRecords.map((r) => (
                  <div key={r._id} className="p-3.5 rounded-xl border border-stone-200 bg-stone-50">
                    <div className="flex justify-between font-bold">
                      <span className="capitalize">{r.recordType}</span>
                      <span className="text-xs text-slate-500">{new Date(r.visitDate).toLocaleDateString()}</span>
                    </div>
                    <p className="text-slate-700 mt-1">{r.examinationNotes || '-'}</p>
                    <div className="text-xs text-slate-500 mt-1">By: {r.veterinarianId?.fullName || 'Veterinarian'}</div>
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No veterinary visits recorded yet.</p>
              )}
            </div>
          )}

          {activeTab === 'vaccinations' && (
            <div className="space-y-3 text-sm">
              {clinical.vaccinations?.length ? (
                clinical.vaccinations.map((v) => (
                  <div key={v._id} className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold">{v.vaccineName} ({v.dosage})</div>
                      <div className="text-xs text-slate-500">Date: {new Date(v.vaccinationDate).toLocaleDateString()} • Batch: {v.batchNumber || '-'}</div>
                    </div>
                    {v.nextVaccinationDate && (
                      <div className="text-xs font-semibold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full self-start">
                        Next due: {new Date(v.nextVaccinationDate).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No vaccination records yet.</p>
              )}
            </div>
          )}

          {activeTab === 'diseases' && (
            <div className="space-y-3 text-sm">
              {clinical.diseases?.length ? (
                clinical.diseases.map((d) => (
                  <div key={d._id} className="p-3.5 rounded-xl border border-stone-200 bg-stone-50 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{d.diagnosis}</span>
                        <AnimalStatusBadge status={d.urgentAttentionRequired ? 'urgent_attention' : d.status} />
                      </div>
                      <p className="text-xs text-slate-600 mt-1">Medication: {d.prescribedMedication || '-'}</p>
                      <p className="text-xs text-slate-600">Treatment: {d.treatment || '-'}</p>
                    </div>
                    {permissions.canAddVeterinaryRecords && d.status !== 'recovered' && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await api.patch(`/api/veterinary/diseases/${d._id}/status`, { status: 'recovered' });
                            toast.success('Marked recovered');
                            loadProfile();
                          } catch (err) {
                            toast.error(err?.response?.data?.message || 'Failed');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800"
                      >
                        Mark Recovered
                      </button>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No disease history recorded.</p>
              )}
            </div>
          )}

          {activeTab === 'pregnancy' && (
            <div className="space-y-3 text-sm">
              {clinical.pregnancies?.length ? (
                clinical.pregnancies.map((p) => (
                  <div key={p._id} className="p-3.5 rounded-xl border border-stone-200 bg-stone-50">
                    <div className="font-bold capitalize">Status: {p.status}</div>
                    <div className="text-xs text-slate-600 mt-1">
                      Examined: {new Date(p.examinationDate).toLocaleDateString()}
                      {p.estimatedDeliveryDate ? ` • Est. Delivery: ${new Date(p.estimatedDeliveryDate).toLocaleDateString()}` : ''}
                    </div>
                    {p.observations && <p className="text-xs text-slate-700 mt-1">{p.observations}</p>}
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No pregnancy examinations recorded.</p>
              )}
            </div>
          )}

          {activeTab === 'weight' && (
            <div className="space-y-4">
              {weightChartData.length > 0 ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis unit=" kg" />
                      <Tooltip />
                      <Line type="monotone" dataKey="weightKg" stroke="#047857" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-sm text-slate-500">No weight records yet.</p>
              )}
            </div>
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-2.5 text-sm">
              {notifications.length ? (
                notifications.map((n) => (
                  <div key={n._id} className="p-3 rounded-xl border border-stone-200 bg-stone-50">
                    <div className="font-bold">{n.title}</div>
                    <div className="text-xs text-slate-600">{n.message}</div>
                  </div>
                ))
              ) : (
                <p className="text-slate-500">No notifications for this animal.</p>
              )}
            </div>
          )}

          {activeTab === 'qr' && (
            <div className="flex flex-col items-center py-4">
              <QRCodeView value={qrValue} label={animal.animalCode} />
              <p className="text-xs text-slate-500 mt-3">
                QR code stores only an opaque profile identifier (`/animal/{animal.qrToken}`).
              </p>
            </div>
          )}
        </section>
      </main>

      <Modal open={editOpen} title="Edit Animal Registration" onClose={() => setEditOpen(false)}>
        <form onSubmit={saveHerderRegistrationEdit} className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Name</label>
            <input className="w-full border rounded-xl px-3 py-2" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Breed</label>
            <input required className="w-full border rounded-xl px-3 py-2" value={editForm.breed} onChange={(e) => setEditForm({ ...editForm, breed: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Colour</label>
            <input required className="w-full border rounded-xl px-3 py-2" value={editForm.colour} onChange={(e) => setEditForm({ ...editForm, colour: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Identifying Marks</label>
            <input className="w-full border rounded-xl px-3 py-2" value={editForm.identifyingMarks} onChange={(e) => setEditForm({ ...editForm, identifyingMarks: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Weight (kg)</label>
            <input type="number" step="0.1" className="w-full border rounded-xl px-3 py-2" value={editForm.weightKg} onChange={(e) => setEditForm({ ...editForm, weightKg: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Reason for Change</label>
            <input className="w-full border rounded-xl px-3 py-2" value={editForm.reason} onChange={(e) => setEditForm({ ...editForm, reason: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditOpen(false)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-sm font-bold">Save</button>
          </div>
        </form>
      </Modal>

      <VetClinicalActionsModal
        open={vetModalOpen}
        animal={animal}
        onClose={() => setVetModalOpen(false)}
        onSaved={loadProfile}
      />
    </div>
  );
}
