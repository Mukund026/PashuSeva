import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { CheckCircle2, HelpCircle, QrCode, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Modal from './Modal';
import QRScanner from './QRScanner';

export default function ParentSelector({
  role = 'mother',
  species = 'sheep',
  value = null,
  unknown = false,
  onChange,
  onUnknownChange
}) {
  const { t } = useTranslation();
  const { api } = useAuth();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState(null);

  const isMother = role === 'mother';
  const expectedGender = isMother ? 'female' : 'male';
  const label = isMother ? t('animal.motherLabel', "Mother's Identification") : t('animal.fatherLabel', "Father's Identification");
  const scanBtnLabel = isMother ? t('animal.scanMotherQr', "Scan Mother's QR Code") : t('animal.scanFatherQr', "Scan Father's QR Code");
  const unknownLabel = isMother ? t('animal.motherUnknown', 'Mother Not Known') : t('animal.fatherUnknown', 'Father Not Known');

  useEffect(() => {
    if (unknown || value) {
      return;
    }
    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await api.get('/api/animals/search-parent', {
          params: { q: query.trim(), role, species }
        });
        setResults(res.data?.animals || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query, role, species, unknown, value, api]);

  async function handleQrScanned(rawText) {
    setScannerOpen(false);
    try {
      const token = String(rawText).split('/animal/').pop().split(/[?#]/)[0].replace(/^SHEEP:/i, '').trim();
      const res = await api.get(`/api/animals/scan/${encodeURIComponent(token)}`);
      const animal = res.data?.animal;
      if (!animal) {
        toast.error('Animal not found from QR');
        return;
      }
      if (animal.gender !== expectedGender) {
        toast.error(`Selected animal is ${animal.gender}, but ${role} must be ${expectedGender}`);
        return;
      }
      if (animal.species !== species) {
        toast.error(`Species mismatch: parent is ${animal.species}, child is ${species}`);
        return;
      }
      setPendingConfirm(animal);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not load parent from QR');
    }
  }

  function confirmParent(animal) {
    onUnknownChange(false);
    onChange(animal);
    setPendingConfirm(null);
    setQuery('');
  }

  return (
    <div className="border border-stone-200 rounded-2xl p-4 bg-stone-50/60 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-bold text-slate-800">{label}</span>
        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer bg-white px-2.5 py-1.5 rounded-lg border border-stone-200">
          <input
            type="checkbox"
            checked={unknown}
            onChange={(e) => {
              const checked = e.target.checked;
              onUnknownChange(checked);
              if (checked) {
                onChange(null);
                setPendingConfirm(null);
              }
            }}
            className="w-4 h-4 accent-emerald-700"
          />
          <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
          <span>{unknownLabel}</span>
        </label>
      </div>

      {!unknown && value && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {value.photoUrl ? (
              <img src={value.photoUrl} alt={value.animalCode} className="w-11 h-11 rounded-lg object-cover border" />
            ) : (
              <div className="w-11 h-11 rounded-lg bg-emerald-200 text-emerald-900 font-bold flex items-center justify-center text-xs">
                {value.species === 'goat' ? 'GOAT' : 'SHEEP'}
              </div>
            )}
            <div>
              <div className="font-bold text-sm text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>{value.name ? `${value.name} (${value.animalCode})` : value.animalCode}</span>
              </div>
              <div className="text-xs text-emerald-800">
                {value.species} • {value.breed} • {value.gender}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-800 cursor-pointer"
            title="Clear selection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!unknown && !value && pendingConfirm && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 space-y-2">
          <div className="text-xs font-bold text-amber-900">
            {t('animal.confirmParent', 'Confirm selected parent:')}
          </div>
          <div className="flex items-center gap-3">
            {pendingConfirm.photoUrl && (
              <img src={pendingConfirm.photoUrl} alt={pendingConfirm.animalCode} className="w-12 h-12 rounded-lg object-cover border" />
            )}
            <div className="text-sm">
              <div className="font-bold text-slate-900">
                {pendingConfirm.name ? `${pendingConfirm.name} (${pendingConfirm.animalCode})` : pendingConfirm.animalCode}
              </div>
              <div className="text-xs text-slate-700">
                {pendingConfirm.species} • {pendingConfirm.breed} • {pendingConfirm.colour}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => confirmParent(pendingConfirm)}
              className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer hover:bg-emerald-800"
            >
              {t('animal.confirmSelection', 'Confirm')}
            </button>
            <button
              type="button"
              onClick={() => setPendingConfirm(null)}
              className="px-3 py-1.5 rounded-lg bg-white border border-stone-300 text-xs font-semibold cursor-pointer"
            >
              {t('app.cancel')}
            </button>
          </div>
        </div>
      )}

      {!unknown && !value && !pendingConfirm && (
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-semibold px-3.5 py-2.5 rounded-xl transition cursor-pointer shrink-0"
            >
              <QrCode className="w-4 h-4" />
              <span>{scanBtnLabel}</span>
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                className="w-full bg-white border border-stone-300 rounded-xl pl-9 pr-3 py-2 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('animal.searchParentPlaceholder', `Search ${role} ID or name...`)}
              />
            </div>
          </div>

          {searching ? (
            <div className="text-xs text-slate-500">{t('app.loading')}</div>
          ) : results.length > 0 ? (
            <div className="max-h-36 overflow-y-auto bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
              {results.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => setPendingConfirm(item)}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {item.name ? `${item.name} (${item.animalCode})` : item.animalCode}
                    </div>
                    <div className="text-xs text-slate-500">
                      {item.species} • {item.breed} • {item.ageInfo?.label || ''}
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-emerald-700">Select</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs text-slate-500">
              {t('animal.noMatchingParents', `No matching ${expectedGender} ${species} found in your herd.`)}
            </div>
          )}
        </div>
      )}

      <Modal open={scannerOpen} title={scanBtnLabel} onClose={() => setScannerOpen(false)}>
        <QRScanner onResult={handleQrScanned} />
      </Modal>
    </div>
  );
}
