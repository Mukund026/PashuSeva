import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { Lock, Phone, Sprout, Stethoscope, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { GoogleLogin } from '@react-oauth/google';

export default function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { login, googleLogin, logout } = useAuth();

  const [role, setRole] = useState('herder');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    if (!phone.trim() || !password) {
      toast.error(t('auth.phone') + ' & ' + t('auth.password'));
      return;
    }

    try {
      setSubmitting(true);
      const res = await login({ role, phone: phone.trim(), password });
      toast.success(t('auth.loginSuccess'));
      const actualRole = res.user?.role || role;
      const destination =
        actualRole === 'herder'
          ? '/herder/dashboard'
          : actualRole === 'veterinarian'
          ? '/vet/dashboard'
          : '/admin/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSuccess(response) {
  if (!response.credential) {
    toast.error('Google did not return an authentication credential');
    return;
  }

  try {
    setSubmitting(true);

    const res = await googleLogin(response.credential);
    const actualRole = res.user?.role;

    if (actualRole !== role) {
      logout();
      toast.error(`This Google account belongs to the ${actualRole} role. Please select the correct role.`);
      return;
    }

    toast.success('Google sign-in successful');

    const destination =
      actualRole === 'herder'
        ? '/herder/dashboard'
        : actualRole === 'veterinarian'
          ? '/vet/dashboard'
          : '/admin/dashboard';

    navigate(destination, { replace: true });
  } catch (err) {
    toast.error(err?.response?.data?.message || 'Google sign-in failed');
  } finally {
    setSubmitting(false);
  }
}

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-stone-50 to-amber-50 flex flex-col justify-center p-4">
      <div className="max-w-md w-full mx-auto">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-emerald-800 font-bold text-xl">
            <span className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-sm">
              <Sprout className="w-5 h-5" />
            </span>
            <div>
              <div>{t('app.name')}</div>
              <div className="text-xs font-normal text-slate-600">{t('app.tagline')}</div>
            </div>
          </div>
          <LanguageSwitcher compact />
        </div>

        <div className="bg-white border border-stone-200 shadow-sm rounded-2xl p-6">
          <h1 className="text-2xl font-bold text-slate-900">{t('auth.loginTitle')}</h1>
          <p className="text-sm text-slate-600 mt-1">{t('auth.loginSubtitle')}</p>

          <div className="grid grid-cols-2 gap-3 mt-5">
            <button
              type="button"
              onClick={() => setRole('herder')}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border-2 text-sm font-semibold transition cursor-pointer ${
                role === 'herder'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
              }`}
            >
              <Users className="w-5 h-5" />
              <span>{t('roles.herder')}</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('veterinarian')}
              className={`flex items-center justify-center gap-2 py-3 px-3 rounded-xl border-2 text-sm font-semibold transition cursor-pointer ${
                role === 'veterinarian'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 bg-white text-slate-600 hover:bg-stone-50'
              }`}
            >
              <Stethoscope className="w-5 h-5" />
              <span>{t('roles.veterinarian')}</span>
            </button>
          </div>

          <form className="mt-5 space-y-4" onSubmit={onSubmit}>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('auth.phone')}
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  className="w-full border border-stone-300 rounded-xl pl-10 pr-3 py-3 text-base focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t('auth.phonePlaceholder')}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {t('auth.password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  className="w-full border border-stone-300 rounded-xl pl-10 pr-3 py-3 text-base focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-semibold py-3.5 rounded-xl text-base transition cursor-pointer shadow-xs"
            >
              {submitting ? t('app.loading') : t('auth.loginButton')}
            </button>
          </form>

          <div className="my-5">
  <div className="flex items-center gap-3 mb-4">
    <div className="h-px bg-stone-200 flex-1" />
    <span className="text-sm text-slate-500">OR</span>
    <div className="h-px bg-stone-200 flex-1" />
  </div>

  <div className="flex justify-center">
    <GoogleLogin
      onSuccess={handleGoogleSuccess}
      onError={() => toast.error('Google sign-in was unsuccessful')}
      text="signin_with"
      shape="rectangular"
      theme="outline"
      size="large"
      width="320"
    />
  </div>
</div>

          <p className="mt-5 text-sm text-center text-slate-600">
            {t('auth.noAccount')}{' '}
            <Link className="text-emerald-700 font-semibold hover:underline" to="/register">
              {t('auth.registerLink')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
