import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { BadgeCheck, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';

export default function AdminDashboard() {
  const { api, user, logout } = useAuth();
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadPending = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/veterinarians/pending');
      setPending(res.data?.profiles || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load pending verifications');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadPending();
  }, [loadPending]);

  async function decide(id, status) {
    try {
      await api.patch(`/api/admin/veterinarians/${id}/verify`, { status });
      toast.success(`Profile ${status}`);
      loadPending();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Verification action failed');
    }
  }

  return (
    <div className="min-h-screen bg-stone-50">
      <Navbar user={user} onLogout={logout} />
      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        <h1 className="text-2xl font-extrabold text-slate-900">Administrator — Veterinarian Verification</h1>

        {loading ? (
          <p className="text-sm text-slate-500">Loading...</p>
        ) : pending.length === 0 ? (
          <div className="bg-white border border-stone-200 rounded-2xl p-6 text-sm text-slate-600">
            No pending veterinarian verification requests.
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((p) => (
              <div key={p._id} className="bg-white border border-stone-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="text-sm space-y-1">
                  <div className="font-bold text-slate-900">{p.userId?.fullName} ({p.qualification})</div>
                  <div className="text-xs text-slate-600">{p.clinicName} • Reg: {p.registrationNumber || '-'}</div>
                  <div className="text-xs text-slate-600">{p.village}, {p.district}, {p.state} • {p.contactNumber}</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => decide(p._id, 'verified')}
                    className="inline-flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    <BadgeCheck className="w-4 h-4" /> Approve & Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => decide(p._id, 'rejected')}
                    className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold px-3.5 py-2 rounded-xl cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
