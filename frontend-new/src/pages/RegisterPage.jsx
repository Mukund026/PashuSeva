
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { GoogleLogin } from '@react-oauth/google';
import { ShieldAlert, Sprout, Stethoscope, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SUPPORTED_LANGUAGES } from '../i18n';
import LanguageSwitcher from '../components/LanguageSwitcher';

export default function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const {
    register,
    googlePreview,
    googleRegister,
    language,
    changeLanguage
  } = useAuth();

  const [role, setRole] = useState('herder');
  const [googleIdToken, setGoogleIdToken] = useState('');
  const [googleAccount, setGoogleAccount] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    password: '',
    village: '',
    district: '',
    state: '',
    preferredLanguage: language || 'en',
    herdName: '',
    qualification: '',
    registrationNumber: '',
    yearsExperience: '',
    specialization: '',
    clinicName: '',
    clinicAddress: '',
    taluka: '',
    pinCode: '',
    contactNumber: '',
    workingHours: '09:00 AM - 06:00 PM',
    practiceType: 'private',
    facilityType: 'clinic',
    consultationAvailable: true,
    whatsappOptIn: false,
    emergencyAvailable: false
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleGoogleSuccess(response) {
    if (!response?.credential) {
      toast.error('Google authentication failed. Please try again.');
      return;
    }

    try {
      setGoogleLoading(true);

      const result = await googlePreview(response.credential);

      if (!result?.needsRegistration || !result?.googleProfile) {
        toast.error('Unable to start Google registration.');
        return;
      }

      setGoogleIdToken(response.credential);
      setGoogleAccount(result.googleProfile);

      setForm((prev) => ({
        ...prev,
        fullName: result.googleProfile.fullName || prev.fullName,
        email: result.googleProfile.email || prev.email,
        password: ''
      }));

      toast.success('Google account verified. Complete the remaining details.');
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
        'Unable to verify your Google account.'
      );
    } finally {
      setGoogleLoading(false);
    }
  }

  function handleGoogleError() {
    toast.error('Google sign-up was unsuccessful. Please try again.');
  }

  function cancelGoogleRegistration() {
    setGoogleIdToken('');
    setGoogleAccount(null);
    setForm((prev) => ({
      ...prev,
      password: ''
    }));
    toast.info('You can continue with manual registration.');
  }

  async function onSubmit(e) {
    e.preventDefault();

    try {
      setSubmitting(true);

      const payload = {
        role,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || undefined,
        village: form.village.trim(),
        district: form.district.trim(),
        state: form.state.trim(),
        preferredLanguage: form.preferredLanguage
      };

      if (!googleIdToken) {
        payload.password = form.password;
      }

      if (role === 'herder' && form.herdName.trim()) {
        payload.herdName = form.herdName.trim();
      }

      if (role === 'veterinarian') {
        Object.assign(payload, {
          qualification: form.qualification.trim(),
          registrationNumber: form.registrationNumber.trim(),
          yearsExperience: Number(form.yearsExperience || 0),
          specialization: form.specialization.trim(),
          clinicName: form.clinicName.trim(),
          clinicAddress: form.clinicAddress.trim(),
          taluka: form.taluka.trim(),
          pinCode: form.pinCode.trim(),
          contactNumber: (form.contactNumber || form.phone).trim(),
          workingHours: form.workingHours.trim(),
          practiceType: form.practiceType,
          facilityType: form.facilityType,
          consultationAvailable: form.consultationAvailable,
          whatsappOptIn: form.whatsappOptIn,
          emergencyAvailable: form.emergencyAvailable,
          languagesSpoken: [form.preferredLanguage]
        });
      }

      if (googleIdToken) {
        await googleRegister(googleIdToken, payload);
      } else {
        await register(payload);
      }

      toast.success(t('auth.registerSuccess'));

      navigate(
        role === 'herder' ? '/herder/dashboard' : '/vet/dashboard',
        { replace: true }
      );
    } catch (err) {
      toast.error(
        err?.response?.data?.message || 'Registration failed'
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-stone-50 to-amber-50 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-xl">
            <span className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm">
              <Sprout className="w-5 h-5" />
            </span>
            <span>{t('app.name')}</span>
          </div>
          <LanguageSwitcher compact />
        </div>

        <div className="bg-white border border-stone-200 shadow-sm rounded-2xl p-6 sm:p-8">
          <h1 className="text-2xl font-bold text-slate-900">
            {t('auth.registerTitle')}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {t('auth.registerSubtitle')}
          </p>

          <div className="mt-5">
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              {t('auth.selectRole')}
            </label>

            <div className="grid sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setRole('herder')}
                className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                  role === 'herder'
                    ? 'border-emerald-600 bg-emerald-50'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Users className="w-5 h-5 text-emerald-700" />
                  <span>{t('roles.herder')}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {t('roles.herderDesc')}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('veterinarian')}
                className={`text-left p-4 rounded-xl border-2 transition cursor-pointer ${
                  role === 'veterinarian'
                    ? 'border-emerald-600 bg-emerald-50'
                    : 'border-stone-200 bg-white hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-slate-900">
                  <Stethoscope className="w-5 h-5 text-emerald-700" />
                  <span>{t('roles.veterinarian')}</span>
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {t('roles.vetDesc')}
                </p>
              </button>
            </div>
          </div>

          {/* Google registration */}
          <div className="mt-6 flex flex-col items-center gap-3">
            {!googleIdToken ? (
              <>
                <p className="text-sm text-slate-600">
                  Register using your Google account
                </p>

                <div className="min-h-10">
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={handleGoogleError}
                    text="signup_with"
                    shape="rectangular"
                    theme="outline"
                    size="large"
                  />
                </div>

                {googleLoading && (
                  <p className="text-sm text-emerald-700">
                    Verifying Google account...
                  </p>
                )}
              </>
            ) : (
              <div className="w-full rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-emerald-900">
                      Google account verified
                    </p>
                    <p className="text-sm text-emerald-800 mt-1">
                      {googleAccount?.email}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={cancelGoogleRegistration}
                    className="text-sm font-semibold text-red-700 hover:underline"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 border-t border-stone-200" />
            <span className="text-xs text-slate-500">
              {googleIdToken ? 'Complete your registration' : 'OR REGISTER MANUALLY'}
            </span>
            <div className="flex-1 border-t border-stone-200" />
          </div>

          <form className="space-y-4" onSubmit={onSubmit}>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.fullName')} *
                </label>
                <input
                  required
                  readOnly={!!googleIdToken}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none read-only:bg-stone-100"
                  value={form.fullName}
                  onChange={(e) => updateField('fullName', e.target.value)}
                  placeholder={t('auth.fullNamePlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.phone')} *
                </label>
                <input
                  type="tel"
                  required
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder={t('auth.phonePlaceholder')}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.emailOptional')}
                </label>
                <input
                  type="email"
                  readOnly={!!googleIdToken}
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none read-only:bg-stone-100"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  placeholder={t('auth.emailPlaceholder')}
                />
              </div>

              {!googleIdToken && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    {t('auth.password')} *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                    value={form.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder={t('auth.passwordPlaceholder')}
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.village')} *
                </label>
                <input
                  required
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.village}
                  onChange={(e) => updateField('village', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.district')} *
                </label>
                <input
                  required
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.district}
                  onChange={(e) => updateField('district', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.state')} *
                </label>
                <input
                  required
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.state}
                  onChange={(e) => updateField('state', e.target.value)}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.preferredLanguage')}
                </label>
                <select
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.preferredLanguage}
                  onChange={(e) => {
                    updateField('preferredLanguage', e.target.value);
                    changeLanguage(e.target.value);
                  }}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeLabel} ({lang.label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {role === 'herder' && (
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  {t('auth.herdNameOptional')}
                </label>
                <input
                  className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                  value={form.herdName}
                  onChange={(e) => updateField('herdName', e.target.value)}
                />
              </div>
            )}

            {role === 'veterinarian' && (
              <div className="pt-4 border-t border-stone-200 space-y-4">
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{t('auth.verificationNotice')}</span>
                </div>

                <h2 className="text-lg font-bold text-slate-900">
                  {t('auth.vetCredentialsTitle')}
                </h2>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.qualification')} *
                    </label>
                    <input
                      required
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.qualification}
                      onChange={(e) => updateField('qualification', e.target.value)}
                      placeholder={t('auth.qualificationPlaceholder')}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.registrationNumber')}
                    </label>
                    <input
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.registrationNumber}
                      onChange={(e) => updateField('registrationNumber', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.yearsExperience')}
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="80"
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.yearsExperience}
                      onChange={(e) => updateField('yearsExperience', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.specialization')}
                    </label>
                    <input
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.specialization}
                      onChange={(e) => updateField('specialization', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.clinicName')} *
                    </label>
                    <input
                      required
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.clinicName}
                      onChange={(e) => updateField('clinicName', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.contactNumber')}
                    </label>
                    <input
                      type="tel"
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.contactNumber}
                      onChange={(e) => updateField('contactNumber', e.target.value)}
                      placeholder={form.phone || t('auth.phonePlaceholder')}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.clinicAddress')} *
                    </label>
                    <input
                      required
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.clinicAddress}
                      onChange={(e) => updateField('clinicAddress', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.taluka')}
                    </label>
                    <input
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.taluka}
                      onChange={(e) => updateField('taluka', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.pinCode')}
                    </label>
                    <input
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.pinCode}
                      onChange={(e) => updateField('pinCode', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.workingHours')}
                    </label>
                    <input
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.workingHours}
                      onChange={(e) => updateField('workingHours', e.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.practiceType')}
                    </label>
                    <select
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.practiceType}
                      onChange={(e) => updateField('practiceType', e.target.value)}
                    >
                      <option value="private">{t('auth.private')}</option>
                      <option value="government">{t('auth.government')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      {t('auth.facilityType')}
                    </label>
                    <select
                      className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
                      value={form.facilityType}
                      onChange={(e) => updateField('facilityType', e.target.value)}
                    >
                      <option value="clinic">{t('auth.clinic')}</option>
                      <option value="hospital">{t('auth.hospital')}</option>
                      <option value="individual">{t('auth.individual')}</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.consultationAvailable}
                      onChange={(e) => updateField('consultationAvailable', e.target.checked)}
                      className="w-4 h-4 accent-emerald-700"
                    />
                    <span>{t('auth.consultationAvailable')}</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.whatsappOptIn}
                      onChange={(e) => updateField('whatsappOptIn', e.target.checked)}
                      className="w-4 h-4 accent-emerald-700"
                    />
                    <span>{t('auth.whatsappOptIn')}</span>
                  </label>

                  <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.emergencyAvailable}
                      onChange={(e) => updateField('emergencyAvailable', e.target.checked)}
                      className="w-4 h-4 accent-emerald-700"
                    />
                    <span>{t('auth.emergencyAvailable')}</span>
                  </label>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl text-base transition cursor-pointer shadow-xs"
            >
              {submitting
                ? t('app.loading')
                : googleIdToken
                ? 'Complete Google Registration'
                : t('auth.registerButton')}
            </button>
          </form>

          <p className="mt-5 text-sm text-center text-slate-600">
            {t('auth.haveAccount')}{' '}
            <Link
              className="text-emerald-700 font-semibold hover:underline"
              to="/login"
            >
              {t('auth.loginLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
