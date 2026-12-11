import React, { useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth } from '../context/AuthContext';
import Modal from './Modal';

export default function VetClinicalActionsModal({ open, animal, defaultTab = 'vaccination', onClose, onSaved }) {
  const { api } = useAuth();
  const [tab, setTab] = useState(defaultTab);
  const [submitting, setSubmitting] = useState(false);

  const [vacc, setVacc] = useState({ vaccineName: '', dosage: '', batchNumber: '', nextVaccinationDate: '', notes: '' });
  const [disease, setDisease] = useState({
    diagnosis: '',
    symptoms: '',
    examinationResults: '',
    treatment: '',
    prescribedMedication: '',
    followUpDate: '',
    status: 'sick',
    isRecurring: false,
    urgentAttentionRequired: false
  });
  const [preg, setPreg] = useState({
    status: 'suspected',
    estimatedConceptionDate: '',
    estimatedDeliveryDate: '',
    observations: ''
  });
  const [checkup, setCheckup] = useState({
    recordType: 'checkup',
    examinationNotes: '',
    followUpDate: '',
    weightKg: '',
    urgentAttentionRequired: false
  });

  if (!animal) return null;

  async function submitVaccination(e) {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/api/veterinary/vaccinations', {
        animalId: animal._id,
        ...vacc,
        nextVaccinationDate: vacc.nextVaccinationDate || null
      });
      toast.success('Vaccination recorded');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to record vaccination');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitDisease(e) {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/api/veterinary/diseases', {
        animalId: animal._id,
        ...disease,
        followUpDate: disease.followUpDate || null
      });
      toast.success('Disease record saved');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save disease record');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPregnancy(e) {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/api/veterinary/pregnancy', {
        animalId: animal._id,
        ...preg,
        estimatedConceptionDate: preg.estimatedConceptionDate || null,
        estimatedDeliveryDate: preg.estimatedDeliveryDate || null
      });
      toast.success('Pregnancy record saved');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save pregnancy record');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitCheckup(e) {
    e.preventDefault();
    try {
      setSubmitting(true);
      await api.post('/api/veterinary/records', {
        animalId: animal._id,
        ...checkup,
        followUpDate: checkup.followUpDate || null,
        weightKg: checkup.weightKg ? Number(checkup.weightKg) : undefined
      });
      toast.success('Veterinary record saved');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save checkup');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal open={open} title={`Clinical Entry: ${animal.animalCode}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="flex gap-1.5 flex-wrap">
          {[
            ['vaccination', 'Vaccination'],
            ['disease', 'Disease'],
            ['pregnancy', 'Pregnancy'],
            ['checkup', 'Checkup / Weight']
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                tab === id ? 'bg-emerald-700 text-white' : 'bg-stone-100 text-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'vaccination' && (
          <form onSubmit={submitVaccination} className="space-y-3 text-sm">
            <input required placeholder="Vaccine Name (e.g. PPR, FMD) *" className="w-full border rounded-xl px-3 py-2" value={vacc.vaccineName} onChange={(e) => setVacc({ ...vacc, vaccineName: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <input required placeholder="Dosage (e.g. 1 ml) *" className="border rounded-xl px-3 py-2" value={vacc.dosage} onChange={(e) => setVacc({ ...vacc, dosage: e.target.value })} />
              <input placeholder="Batch Number" className="border rounded-xl px-3 py-2" value={vacc.batchNumber} onChange={(e) => setVacc({ ...vacc, batchNumber: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Next Vaccination Date</label>
              <input type="date" className="w-full border rounded-xl px-3 py-2" value={vacc.nextVaccinationDate} onChange={(e) => setVacc({ ...vacc, nextVaccinationDate: e.target.value })} />
            </div>
            <textarea placeholder="Notes" className="w-full border rounded-xl px-3 py-2" rows={2} value={vacc.notes} onChange={(e) => setVacc({ ...vacc, notes: e.target.value })} />
            <button disabled={submitting} type="submit" className="w-full bg-emerald-700 text-white font-bold py-2.5 rounded-xl cursor-pointer">Save Vaccination</button>
          </form>
        )}

        {tab === 'disease' && (
          <form onSubmit={submitDisease} className="space-y-3 text-sm">
            <input required placeholder="Diagnosis *" className="w-full border rounded-xl px-3 py-2" value={disease.diagnosis} onChange={(e) => setDisease({ ...disease, diagnosis: e.target.value })} />
            <input placeholder="Symptoms (comma-separated)" className="w-full border rounded-xl px-3 py-2" value={disease.symptoms} onChange={(e) => setDisease({ ...disease, symptoms: e.target.value })} />
            <input placeholder="Prescribed Medication" className="w-full border rounded-xl px-3 py-2" value={disease.prescribedMedication} onChange={(e) => setDisease({ ...disease, prescribedMedication: e.target.value })} />
            <input placeholder="Treatment Plan" className="w-full border rounded-xl px-3 py-2" value={disease.treatment} onChange={(e) => setDisease({ ...disease, treatment: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <select className="border rounded-xl px-3 py-2 bg-white" value={disease.status} onChange={(e) => setDisease({ ...disease, status: e.target.value })}>
                <option value="sick">Sick</option>
                <option value="under_treatment">Under Treatment</option>
                <option value="recovered">Recovered</option>
              </select>
              <input type="date" className="border rounded-xl px-3 py-2" value={disease.followUpDate} onChange={(e) => setDisease({ ...disease, followUpDate: e.target.value })} title="Follow-up date" />
            </div>
            <div className="flex flex-col gap-1.5 text-xs">
              <label className="inline-flex items-center gap-2"><input type="checkbox" checked={disease.isRecurring} onChange={(e) => setDisease({ ...disease, isRecurring: e.target.checked })} /> Recurring Disease Case</label>
              <label className="inline-flex items-center gap-2 text-rose-700 font-semibold"><input type="checkbox" checked={disease.urgentAttentionRequired} onChange={(e) => setDisease({ ...disease, urgentAttentionRequired: e.target.checked })} /> Urgent Veterinary Attention Required</label>
            </div>
            <button disabled={submitting} type="submit" className="w-full bg-emerald-700 text-white font-bold py-2.5 rounded-xl cursor-pointer">Save Disease Record</button>
          </form>
        )}

        {tab === 'pregnancy' && (
          <form onSubmit={submitPregnancy} className="space-y-3 text-sm">
            {animal.gender !== 'female' && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Pregnancy records apply only to female animals.
              </div>
            )}
            <select className="w-full border rounded-xl px-3 py-2 bg-white" value={preg.status} onChange={(e) => setPreg({ ...preg, status: e.target.value })}>
              <option value="suspected">Suspected</option>
              <option value="confirmed">Confirmed</option>
              <option value="delivered">Delivered</option>
              <option value="terminated">Terminated</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Est. Conception</label>
                <input type="date" className="w-full border rounded-xl px-3 py-2" value={preg.estimatedConceptionDate} onChange={(e) => setPreg({ ...preg, estimatedConceptionDate: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Est. Delivery</label>
                <input type="date" className="w-full border rounded-xl px-3 py-2" value={preg.estimatedDeliveryDate} onChange={(e) => setPreg({ ...preg, estimatedDeliveryDate: e.target.value })} />
              </div>
            </div>
            <textarea placeholder="Examination Observations" className="w-full border rounded-xl px-3 py-2" rows={2} value={preg.observations} onChange={(e) => setPreg({ ...preg, observations: e.target.value })} />
            <button disabled={submitting || animal.gender !== 'female'} type="submit" className="w-full bg-emerald-700 disabled:opacity-50 text-white font-bold py-2.5 rounded-xl cursor-pointer">Save Pregnancy Record</button>
          </form>
        )}

        {tab === 'checkup' && (
          <form onSubmit={submitCheckup} className="space-y-3 text-sm">
            <select className="w-full border rounded-xl px-3 py-2 bg-white" value={checkup.recordType} onChange={(e) => setCheckup({ ...checkup, recordType: e.target.value })}>
              <option value="checkup">Routine Checkup</option>
              <option value="followup">Follow-up</option>
              <option value="emergency">Emergency</option>
            </select>
            <input type="number" step="0.1" placeholder="Measured Weight (kg)" className="w-full border rounded-xl px-3 py-2" value={checkup.weightKg} onChange={(e) => setCheckup({ ...checkup, weightKg: e.target.value })} />
            <div>
              <label className="block text-xs text-slate-600 mb-1">Follow-up Date</label>
              <input type="date" className="w-full border rounded-xl px-3 py-2" value={checkup.followUpDate} onChange={(e) => setCheckup({ ...checkup, followUpDate: e.target.value })} />
            </div>
            <textarea placeholder="Examination notes" className="w-full border rounded-xl px-3 py-2" rows={2} value={checkup.examinationNotes} onChange={(e) => setCheckup({ ...checkup, examinationNotes: e.target.value })} />
            <label className="inline-flex items-center gap-2 text-xs text-rose-700 font-semibold">
              <input type="checkbox" checked={checkup.urgentAttentionRequired} onChange={(e) => setCheckup({ ...checkup, urgentAttentionRequired: e.target.checked })} />
              Urgent Attention Required
            </label>
            <button disabled={submitting} type="submit" className="w-full bg-emerald-700 text-white font-bold py-2.5 rounded-xl cursor-pointer">Save Checkup</button>
          </form>
        )}
      </div>
    </Modal>
  );
}
