
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import {
  CheckCircle2,
  Camera,
  Upload,
  X,
  Image as ImageIcon
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Modal from './Modal';
import ParentSelector from './ParentSelector';
import QRCodeView from './QRCodeView';
import { enqueueSyncMutation, saveOfflineDraft } from '../services/dbOffline';

function computeAgePreview(dateOfBirth, estMonth, estYear) {
  const now = new Date();
  let birth = null;
  let approx = false;

  if (dateOfBirth) {
    const d = new Date(dateOfBirth);
    if (!Number.isNaN(d.getTime())) birth = d;
  } else if (estYear) {
    birth = new Date(
      Number(estYear),
      estMonth ? Number(estMonth) - 1 : 0,
      15
    );
    approx = true;
  }

  if (!birth || birth > now) return '';

  let y = now.getFullYear() - birth.getFullYear();
  let m = now.getMonth() - birth.getMonth();

  if (now.getDate() < birth.getDate()) m -= 1;

  if (m < 0) {
    y -= 1;
    m += 12;
  }

  const parts = [];
  if (y > 0) parts.push(`${y}y`);
  if (m > 0 || y === 0) parts.push(`${m}m`);

  return `${approx ? '~' : ''}${parts.join(' ')}`;
}

const breedOptions = {
  sheep: [
    'Deccani', 'Bellary', 'Mandya', 'Nellore', 'Hissardale',
    'Merino', 'Rambouillet', 'Dorper', 'Suffolk', 'Other'
  ],
  goat: [
    'Osmanabadi', 'Beetal', 'Jamunapari', 'Sirohi', 'Barbari',
    'Boer', 'Black Bengal', 'Jakhrana', 'Malabari', 'Other'
  ]
};

const colorOptions = [
  'White', 'Black', 'Brown', 'Grey', 'Cream', 'Reddish Brown',
  'Black and White', 'Brown and White', 'Black and Brown', 'Other'
];

// Compress the selected image before sending it to the backend.
async function compressImage(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid image.');
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image size must be less than 10 MB.');
  }

  const imageBitmap = await createImageBitmap(file);
  const maxDimension = 1280;

  const scale = Math.min(
    1,
    maxDimension / Math.max(imageBitmap.width, imageBitmap.height)
  );

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(imageBitmap.width * scale);
  canvas.height = Math.round(imageBitmap.height * scale);

  const context = canvas.getContext('2d');
  context.drawImage(imageBitmap, 0, 0, canvas.width, canvas.height);

  imageBitmap.close();

  return canvas.toDataURL('image/jpeg', 0.75);
}

export default function AnimalRegistrationModal({
  open,
  onClose,
  onCreated,
  initialValues = null
}) {
  const { t } = useTranslation();
  const { api, herd } = useAuth();

const videoRef = useRef(null);
const canvasRef = useRef(null);
const cameraStreamRef = useRef(null);
const galleryInputRef = useRef(null);

const [cameraActive, setCameraActive] = useState(false);

  const initialBreed = Array.isArray(initialValues?.breed)
    ? initialValues.breed[0] || ''
    : initialValues?.breed || '';

  const [species, setSpecies] = useState(initialValues?.species || 'sheep');
  const [name, setName] = useState(initialValues?.name || '');
  const [breed, setBreed] = useState(initialBreed);
  const [gender, setGender] = useState(initialValues?.gender || 'female');

  const [birthMode, setBirthMode] = useState('exact');
  const [dateOfBirth, setDateOfBirth] = useState(initialValues?.dateOfBirth || '');
  const [estimatedBirthMonth, setEstimatedBirthMonth] = useState(
    initialValues?.estimatedBirthMonth || ''
  );
  const [estimatedBirthYear, setEstimatedBirthYear] = useState(
    initialValues?.estimatedBirthYear || ''
  );

  const [weightKg, setWeightKg] = useState('');

  const [colour, setColour] = useState(
    Array.isArray(initialValues?.colour)
      ? initialValues.colour
      : initialValues?.colour
        ? [initialValues.colour]
        : []
  );

  const [identifyingMarks, setIdentifyingMarks] = useState('');
  const [photoUrl, setPhotoUrl] = useState(initialValues?.photoUrl || '');
  const [photoProcessing, setPhotoProcessing] = useState(false);
  const [acquisitionType, setAcquisitionType] = useState('born_in_herd');

  const [mother, setMother] = useState(null);
  const [motherUnknown, setMotherUnknown] = useState(false);
  const [father, setFather] = useState(null);
  const [fatherUnknown, setFatherUnknown] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [createdAnimal, setCreatedAnimal] = useState(null);

  const agePreview = useMemo(
    () =>
      birthMode === 'exact'
        ? computeAgePreview(dateOfBirth, null, null)
        : computeAgePreview(null, estimatedBirthMonth, estimatedBirthYear),
    [birthMode, dateOfBirth, estimatedBirthMonth, estimatedBirthYear]
  );

  async function startCamera() {
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error('Camera is not supported. Use HTTPS or localhost.');
      return;
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });

    cameraStreamRef.current = stream;
    setCameraActive(true);
  } catch (error) {
    console.error('Camera error:', error);

    if (error.name === 'NotAllowedError') {
      toast.error('Camera permission denied. Please allow camera access.');
    } else if (
      error.name === 'NotFoundError' ||
      error.name === 'DevicesNotFoundError'
    ) {
      toast.error('No camera found on this device.');
    } else {
      toast.error('Unable to open camera. Check camera permissions.');
    }
  }
}

function stopCamera() {
  if (cameraStreamRef.current) {
    cameraStreamRef.current.getTracks().forEach(track => track.stop());
    cameraStreamRef.current = null;
  }

  if (videoRef.current) {
    videoRef.current.srcObject = null;
  }

  setCameraActive(false);
}

function capturePhoto() {
  const video = videoRef.current;
  const canvas = canvasRef.current;

  if (!video || !canvas || !video.videoWidth) {
    toast.error('Camera is not ready. Please try again.');
    return;
  }

  const maxDimension = 1280;

  const scale = Math.min(
    1,
    maxDimension / Math.max(video.videoWidth, video.videoHeight)
  );

  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);

  const context = canvas.getContext('2d');

  context.drawImage(
    video,
    0,
    0,
    canvas.width,
    canvas.height
  );

  const imageData = canvas.toDataURL('image/jpeg', 0.75);

  setPhotoUrl(imageData);
  stopCamera();

  toast.success('Photo captured successfully!');
}

useEffect(() => {
  if (cameraActive && videoRef.current && cameraStreamRef.current) {
    videoRef.current.srcObject = cameraStreamRef.current;

    videoRef.current.play().catch(error => {
      console.error('Video playback error:', error);
      toast.error('Unable to display camera preview.');
    });
  }
}, [cameraActive]);

useEffect(() => {
  if (!open) {
    stopCamera();
  }
}, [open]);

useEffect(() => {
  return () => {
    cameraStreamRef.current?.getTracks().forEach(track => track.stop());
  };
}, []);

async function handlePhotoChange(e) {
  const file = e.target.files?.[0];
  e.target.value = '';

  if (!file) return;

  stopCamera();

  try {
    setPhotoProcessing(true);

    const compressedImage = await compressImage(file);
    setPhotoUrl(compressedImage);

    toast.success('Animal photo selected successfully.');
  } catch (error) {
    toast.error(error.message || 'Unable to process this image.');
  } finally {
    setPhotoProcessing(false);
  }
}

  function removePhoto() {
    setPhotoUrl('');
    toast.info('Photo removed.');
  }

  function resetForm() {
    setSpecies('sheep');
    setName('');
    setBreed('');
    setGender('female');
    setBirthMode('exact');
    setDateOfBirth('');
    setEstimatedBirthMonth('');
    setEstimatedBirthYear('');
    setWeightKg('');
    setColour([]);
    setIdentifyingMarks('');
    setPhotoUrl('');
    setAcquisitionType('born_in_herd');
    setMother(null);
    setMotherUnknown(false);
    setFather(null);
    setFatherUnknown(false);
    setCreatedAnimal(null);
    setCameraActive(false);
    setPhotoProcessing(false);
  }

  function handleClose() {
    stopCamera();
    resetForm();
    onClose();
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!breed.trim()) {
      toast.error('Please select a breed');
      return;
    }

    if (colour.length === 0) {
      toast.error('Please select at least one colour');
      return;
    }

    if (photoProcessing) {
      toast.info('Please wait until the photo is processed.');
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        species,
        name: name.trim(),
        breed: breed.trim(),
        gender,

        dateOfBirth:
          birthMode === 'exact' && dateOfBirth
            ? dateOfBirth
            : undefined,

        estimatedBirthMonth:
          birthMode === 'estimated' && estimatedBirthMonth
            ? Number(estimatedBirthMonth)
            : undefined,

        estimatedBirthYear:
          birthMode === 'estimated' && estimatedBirthYear
            ? Number(estimatedBirthYear)
            : undefined,

        motherId: motherUnknown ? undefined : mother?._id,
        fatherId: fatherUnknown ? undefined : father?._id,

        motherUnknown,
        fatherUnknown,

        weightKg: weightKg ? Number(weightKg) : undefined,
        colour,
        identifyingMarks: identifyingMarks.trim(),

        // Compressed image data is sent through the existing field.
        photoUrl: photoUrl || '',

        acquisitionType,
        herdId: herd?._id
      };

      if (!navigator.onLine) {
        const clientRecordId = crypto.randomUUID();

        await enqueueSyncMutation({
          type: 'REGISTER_ANIMAL',
          payload: { ...payload, clientRecordId }
        });

        toast.info(
          'Saved to offline sync queue. Will sync automatically when back online.'
        );

        handleClose();
        return;
      }

      const res = await api.post('/api/animals', payload);

      setCreatedAnimal(res.data.animal);

      toast.success(`Registered ${res.data.animal.animalCode}`);
      onCreated?.(res.data.animal);
    } catch (err) {
      if (!err?.response) {
        try {
          await saveOfflineDraft({
            species,
            name,
            breed,
            gender,
            colour,
            photoUrl
          });

          toast.info(
            'Network unavailable: draft saved locally in IndexedDB.'
          );
        } catch (offlineError) {
          toast.error('Unable to save the offline draft.');
        }
      } else {
        toast.error(
          err?.response?.data?.message || 'Animal registration failed'
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={t('dashboard.actions.addAnimal')}
      onClose={handleClose}
    >
      {createdAnimal ? (
        <div className="space-y-4 text-center py-2">
          <div className="inline-flex items-center gap-2 text-emerald-700 font-bold text-lg">
            <CheckCircle2 className="w-6 h-6" />
            <span>{createdAnimal.animalCode} Registered</span>
          </div>

          <p className="text-sm text-slate-600">
            {createdAnimal.species} • {createdAnimal.breed} • Age:{' '}
            {createdAnimal.ageInfo?.label || '-'}
          </p>

          <p className="text-sm text-slate-600">
            Colours:{' '}
            {Array.isArray(createdAnimal.colour)
              ? createdAnimal.colour.join(', ')
              : createdAnimal.colour || '-'}
          </p>

          {createdAnimal.photoUrl && (
            <img
              src={createdAnimal.photoUrl}
              alt="Registered animal"
              className="w-40 h-40 object-cover rounded-xl mx-auto"
            />
          )}

          <div className="flex justify-center">
            <QRCodeView
              value={`${window.location.origin}/animal/${createdAnimal.qrToken}`}
              label={createdAnimal.animalCode}
            />
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-semibold py-2.5 rounded-xl cursor-pointer"
          >
            Done
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 max-h-[75vh] overflow-y-auto pr-1"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Species *
              </label>

              <select
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 bg-white"
                value={species}
                onChange={(e) => {
                  setSpecies(e.target.value);
                  setBreed('');
                  setMother(null);
                  setFather(null);
                }}
              >
                <option value="sheep">Sheep</option>
                <option value="goat">Goat</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Gender *
              </label>

              <select
                className="w-full border border-stone-300 rounded-xl px-3 py-2.5 bg-white"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Animal Name (Optional)
              </label>

              <input
                className="w-full border border-stone-300 rounded-xl px-3 py-2"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Lakshmi"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Breed *
              </label>

              <select
                required
                className="w-full border border-stone-300 rounded-xl px-3 py-2"
                value={breed}
                onChange={(e) => setBreed(e.target.value)}
              >
                <option value="">Select breed</option>

                {breedOptions[species].map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border border-stone-200 rounded-xl p-3 space-y-2.5 bg-stone-50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-700">
                Birth Date / Approximate Age
              </span>

              {agePreview && (
                <span className="text-xs font-bold bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full">
                  Age: {agePreview}
                </span>
              )}
            </div>

            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => setBirthMode('exact')}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  birthMode === 'exact'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border'
                }`}
              >
                Exact Date
              </button>

              <button
                type="button"
                onClick={() => setBirthMode('estimated')}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  birthMode === 'estimated'
                    ? 'bg-emerald-700 text-white'
                    : 'bg-white border'
                }`}
              >
                Estimated Month & Year
              </button>
            </div>

            {birthMode === 'exact' ? (
              <input
                type="date"
                max={new Date().toISOString().split('T')[0]}
                className="w-full border border-stone-300 rounded-xl px-3 py-2 bg-white"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
              />
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="border border-stone-300 rounded-xl px-3 py-2 bg-white"
                  value={estimatedBirthMonth}
                  onChange={(e) => setEstimatedBirthMonth(e.target.value)}
                >
                  <option value="">Month</option>

                  {Array.from({ length: 12 }, (_, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      {new Date(2000, idx, 1).toLocaleString('en', {
                        month: 'long'
                      })}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  min="1995"
                  max={new Date().getFullYear()}
                  placeholder="Year (e.g. 2025)"
                  className="border border-stone-300 rounded-xl px-3 py-2 bg-white"
                  value={estimatedBirthYear}
                  onChange={(e) => setEstimatedBirthYear(e.target.value)}
                />
              </div>
            )}
          </div>

          <ParentSelector
            role="mother"
            species={species}
            value={mother}
            unknown={motherUnknown}
            onChange={setMother}
            onUnknownChange={setMotherUnknown}
          />

          <ParentSelector
            role="father"
            species={species}
            value={father}
            unknown={fatherUnknown}
            onChange={setFather}
            onUnknownChange={setFatherUnknown}
          />

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Colour *
              </label>

              <div className="border border-stone-300 rounded-xl p-3 space-y-2 max-h-40 overflow-y-auto">
                {colorOptions.map((item) => (
                  <label
                    key={item}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={colour.includes(item)}
                      onChange={(e) => {
                        setColour((prev) =>
                          e.target.checked
                            ? [...prev, item]
                            : prev.filter((c) => c !== item)
                        );
                      }}
                    />
                    {item}
                  </label>
                ))}
              </div>

              <p className="text-xs text-slate-500 mt-1">
                Select all colours that apply.
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Weight (kg)
              </label>

              <input
                type="number"
                step="0.1"
                min="0.1"
                className="w-full border border-stone-300 rounded-xl px-3 py-2"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Acquisition
              </label>

              <select
                className="w-full border border-stone-300 rounded-xl px-3 py-2 bg-white"
                value={acquisitionType}
                onChange={(e) => setAcquisitionType(e.target.value)}
              >
                <option value="born_in_herd">Born in Herd</option>
                <option value="purchased">Purchased</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Physical Identifying Marks
            </label>

            <input
              className="w-full border border-stone-300 rounded-xl px-3 py-2"
              value={identifyingMarks}
              onChange={(e) => setIdentifyingMarks(e.target.value)}
              placeholder="e.g. Ear notch, white patch on forehead"
            />
          </div>

          {/* Animal Photo */}
<div className="border border-stone-200 rounded-xl p-3 space-y-3">
  <div>
    <label className="block text-sm font-bold text-slate-700">
      Animal Photo (Optional)
    </label>

    <p className="text-xs text-slate-500 mt-1">
      Capture a photo or upload an existing sheep image.
    </p>
  </div>

  <input
    ref={galleryInputRef}
    type="file"
    accept="image/*"
    onChange={handlePhotoChange}
    className="hidden"
  />

  <canvas ref={canvasRef} className="hidden" />

  {cameraActive ? (
    <div className="space-y-3">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className="w-full rounded-xl bg-black object-cover max-h-80"
      />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={capturePhoto}
          className="flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl py-3 font-semibold"
        >
          <Camera size={18} />
          Capture Photo
        </button>

        <button
          type="button"
          onClick={stopCamera}
          className="border border-stone-300 rounded-xl py-3 font-semibold"
        >
          Cancel Camera
        </button>
      </div>
    </div>
  ) : photoUrl ? (
    <div className="space-y-3">
      <img
        src={photoUrl}
        alt="Selected animal"
        className="w-full max-h-64 object-contain rounded-xl bg-stone-100"
      />

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={startCamera}
          className="flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl py-2.5 text-sm font-semibold"
        >
          <Camera size={17} />
          Retake Photo
        </button>

        <button
          type="button"
          onClick={removePhoto}
          className="flex items-center justify-center gap-2 border border-red-200 text-red-600 hover:bg-red-50 rounded-xl py-2.5 text-sm font-semibold"
        >
          <X size={17} />
          Remove Photo
        </button>
      </div>
    </div>
  ) : (
    <div className="border-2 border-dashed border-stone-300 rounded-xl p-5 text-center">
      <ImageIcon
        className="mx-auto text-stone-400 mb-2"
        size={32}
      />

      <p className="text-sm text-stone-500 mb-3">
        {photoProcessing ? 'Processing image...' : 'No photo selected'}
      </p>

      <div className="flex flex-col sm:flex-row gap-2 justify-center">
        <button
          type="button"
          disabled={photoProcessing}
          onClick={startCamera}
          className="flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          <Camera size={17} />
          Open Camera
        </button>

        <button
          type="button"
          disabled={photoProcessing}
          onClick={() => galleryInputRef.current?.click()}
          className="flex items-center justify-center gap-2 border border-stone-300 hover:bg-stone-50 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          <Upload size={17} />
          Upload Image
        </button>
      </div>
    </div>
  )}
</div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold cursor-pointer"
            >
              {t('app.cancel')}
            </button>

            <button
              type="submit"
              disabled={submitting || photoProcessing || cameraActive}
              className="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
            >
              {submitting ? t('app.loading') : t('app.save')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
