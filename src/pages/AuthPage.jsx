import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCheck,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  Shield,
  ShieldCheck,
  Smartphone,
  UploadCloud,
  UserCheck,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../components/Toast';
import {
  loginDemoOfficer,
  loginDemoRole,
  loginUnified,
  registerVerifiedCitizen,
  sendSignupOtp,
  verifySignupOtp,
} from '../services/authService';

const ALLOWED_AADHAAR_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const ALLOWED_AADHAAR_EXT_RE = /\.(jpe?g|png|webp|pdf)$/i;
const MAX_AADHAAR_BYTES = 5 * 1024 * 1024;

function isValidAadhaarFile(file) {
  if (!file) return false;
  if (file.size <= 0 || file.size > MAX_AADHAAR_BYTES) return false;
  const typeOk = !file.type || ALLOWED_AADHAAR_TYPES.has(file.type.toLowerCase());
  const extOk = ALLOWED_AADHAAR_EXT_RE.test(file.name || '');
  return typeOk && extOk;
}

function createSampleSpecimenFile() {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 680;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      resolve(null);
      return;
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

    ctx.fillStyle = '#FEE2E2';
    ctx.fillRect(16, 16, canvas.width - 32, 46);
    ctx.fillStyle = '#B91C1C';
    ctx.font = 'bold 20px Arial, sans-serif';
    ctx.fillText('SAMPLE SPECIMEN - NOT A REAL ID', 145, 46);

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('GOVERNMENT OF INDIA • UIDAI SPECIMEN', 40, 100);

    ctx.font = '20px Arial, sans-serif';
    ctx.fillText('Name: Aarav Sharma', 40, 155);
    ctx.fillText('DOB: 15/08/1998', 40, 198);
    ctx.fillText('Gender: Male', 40, 241);

    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(40, 272, 600, 86);
    ctx.fillStyle = '#1E293B';
    ctx.font = 'bold 22px Arial, sans-serif';
    ctx.fillText('Redacted ID: XXXX-XXXX-5676', 60, 308);
    ctx.font = '18px Arial, sans-serif';
    ctx.fillText('Specimen Ref: 0000 1234 5676', 60, 340);

    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new File([blob], 'sample_specimen_aadhaar.png', { type: 'image/png' }));
    }, 'image/png');
  });
}

export default function AuthPage({
  mode = 'login',
  onModeChange,
  onAuthSuccess,
}) {
  const { t } = useLanguage();
  const { showToast } = useToast();

  const [loginId, setLoginId] = useState('');
  const [dobPassword, setDobPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState('');
  const [loginError, setLoginError] = useState('');

  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
  const [mobile, setMobile] = useState('');
  const [aadhaarFile, setAadhaarFile] = useState(null);

  const [otpInput, setOtpInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpToken, setOtpToken] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');
  const [otpExpiryMinutes, setOtpExpiryMinutes] = useState(5);
  const [otpError, setOtpError] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  const [isRegistering, setIsRegistering] = useState(false);
  const [registerError, setRegisterError] = useState('');
  const [registeredSuccess, setRegisteredSuccess] = useState(null);

  useEffect(() => {
    if (cooldownSec <= 0) return undefined;
    const timer = setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSec]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    if (!loginId.trim() || !dobPassword.trim()) {
      setLoginError(t('authLoginRequiredError'));
      return;
    }

    setIsLoggingIn(true);
    try {
      const data = await loginUnified({
        loginId: loginId.trim(),
        password: dobPassword.trim(),
        rememberMe,
      });
      showToast(t('authWelcomeToast', { name: data.user?.fullName || '' }), 'success', 2800);
      onAuthSuccess(data.user);
    } catch (err) {
      setLoginError(err.message || t('authLoginFailedFallback'));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setLoginError('');
    setDemoLoadingRole(role);
    try {
      const res =
        role === 'admin' || role === 'officer'
          ? await loginDemoOfficer()
          : await loginDemoRole(role);
      showToast(
        res.demoOffline
          ? t('demoOfflineToast')
          : t('demoWelcomeToast', { name: res.user?.fullName || res.user?.name || '' }),
        res.demoOffline ? 'info' : 'success',
        3000
      );
      onAuthSuccess(res.user);
    } catch (err) {
      const msg = err?.message || 'Unable to sign in to Demo SHO. Please try again.';
      setLoginError(msg);
      showToast(msg, 'warning', 4000);
    } finally {
      setDemoLoadingRole('');
    }
  };

  const handleUseSampleSpecimen = async () => {
    setRegisterError('');
    const specimenFile = await createSampleSpecimenFile();
    if (!specimenFile) {
      setRegisterError(t('authAadhaarFileError'));
      return;
    }
    setAadhaarFile(specimenFile);
    if (!fullName.trim()) setFullName('Aarav Sharma');
    if (!dob) setDob('1998-08-15');
    showToast(t('demoSampleSpecimenLoadedToast'), 'info', 3400);
  };

  const handleSendOtp = async () => {
    setRegisterError('');
    setOtpError('');
    if (!/^[6-9]\d{9}$/.test(mobile)) {
      const msg = t('authInvalidMobileError');
      setOtpError(msg);
      showToast(msg, 'warning', 4000);
      return;
    }
    setIsSendingOtp(true);
    try {
      const res = await sendSignupOtp(mobile);
      const returnedOtp = String(res?.demo_otp || res?.demoOtp || res?.devOtp || '').trim();
      const hasSmsDelivery = res?.delivery === 'sms';
      if (!hasSmsDelivery && !returnedOtp) {
        throw new Error(t('authOtpUnavailableError'));
      }

      const validMinutes = Math.max(
        1,
        Math.round((Number(res?.expiresInSeconds) || 300) / 60)
      );
      setOtpSent(true);
      setOtpVerified(false);
      setOtpToken('');
      setOtpInput('');
      setDemoOtpHint(returnedOtp);
      setOtpExpiryMinutes(validMinutes);
      setCooldownSec(res?.resendCooldownSeconds || 15);
      showToast(t('authOtpSentToast'), 'info', 3200);
    } catch (err) {
      const msg = err?.message || t('authOtpSendFailedError');
      setOtpError(msg);
      showToast(msg, 'warning', 4500);
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    setRegisterError('');
    setOtpError('');
    if (otpInput.replace(/\D/g, '').length !== 6) {
      const msg = t('authOtpDigitsError');
      setOtpError(msg);
      showToast(msg, 'warning', 4000);
      return;
    }
    setIsVerifyingOtp(true);
    try {
      const res = await verifySignupOtp(mobile, otpInput);
      setOtpVerified(true);
      setOtpToken(res.otpVerificationToken || '');
      setDemoOtpHint('');
      setOtpError('');
      showToast(t('authOtpVerifiedToast'), 'success', 2600);
    } catch (err) {
      const msg = err?.message || t('authOtpVerifyFailedError');
      setOtpError(msg);
      showToast(msg, 'warning', 4500);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleAadhaarSelect = (file) => {
    setRegisterError('');
    if (!file) {
      setAadhaarFile(null);
      return;
    }
    if (!isValidAadhaarFile(file)) {
      setAadhaarFile(null);
      setRegisterError(t('authAadhaarFileError'));
      return;
    }
    setAadhaarFile(file);
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setRegisterError('');

    if (!fullName.trim() || !dob || !/^[6-9]\d{9}$/.test(mobile)) {
      setRegisterError(t('authFillAllFieldsError'));
      return;
    }
    if (!otpVerified) {
      setRegisterError(t('authOtpRequiredError'));
      return;
    }
    if (!aadhaarFile || !isValidAadhaarFile(aadhaarFile)) {
      setRegisterError(t('authAadhaarRequiredError'));
      return;
    }

    setIsRegistering(true);
    try {
      const data = await registerVerifiedCitizen({
        fullName: fullName.trim(),
        dob,
        mobile,
        otpVerificationToken: otpToken,
        aadhaarFile,
      });
      setRegisteredSuccess(data);
      showToast(t('authRegistrationCompleteToast'), 'success', 3800);
    } catch (err) {
      setRegisterError(err.message || 'Aadhaar verification failed.');
    } finally {
      setIsRegistering(false);
    }
  };

  if (registeredSuccess?.user) {
    const u = registeredSuccess.user;
    return (
      <div className="max-w-xl mx-auto py-3 sm:py-8 animate-step-in">
        <section className="rounded-2xl sm:rounded-3xl border border-emerald-200 dark:border-emerald-900/70 bg-white dark:bg-neutral-950 p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-[#059669] dark:bg-[#34D399] text-white dark:text-black">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <span className="inline-block rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#059669] dark:text-[#34D399] mb-1">
                {t('authVerifiedOneTimeBadge')}
              </span>
              <h1 className="text-xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                {t('authSignupSuccessHeading')}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 mt-1 leading-relaxed">
                {t('authSignupSuccessNote')}
              </p>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-slate-50/80 dark:bg-black p-3.5 sm:p-4 text-xs sm:text-sm">
            <div>
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t('authLoginIdLabel')}
              </dt>
              <dd className="font-mono font-bold text-[#1D4ED8] dark:text-blue-400 mt-0.5">
                {u.mobile} / {u.userCode}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t('authPasswordDobSummaryLabel')}
              </dt>
              <dd className="font-mono font-bold text-[#0F172A] dark:text-[#F1F5F9] mt-0.5">
                {u.verifiedDob} ({String(u.verifiedDob || '').replaceAll('/', '')})
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t('reporterNameLabel')}
              </dt>
              <dd className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] mt-0.5">
                {u.fullName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                {t('authAadhaarMaskedLabel')}
              </dt>
              <dd className="font-mono font-semibold text-[#059669] dark:text-[#34D399] mt-0.5">
                XXXX-XXXX-{u.aadhaarLast4}
              </dd>
            </div>
          </dl>

          {registeredSuccess.verificationMeta?.yobOnly && (
            <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-3.5 py-2.5">
              {t('authYobOnlyNotice')}
            </p>
          )}

          <button
            type="button"
            onClick={() => onAuthSuccess(u)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
          >
            <span>{t('authContinuePortalBtn')}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto py-1.5 sm:py-6 animate-step-in">
      <section className="rounded-2xl sm:rounded-3xl border border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 sm:p-8 shadow-sm space-y-4 sm:space-y-6 transition-colors duration-300">
        <div className="text-center space-y-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-900/70 px-3 py-1 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('authPortalBadge')}</span>
          </span>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {mode === 'register' ? t('authRegisterTitle') : t('authLoginTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-400">
            {mode === 'register' ? t('authRegisterSubtitle') : t('authLoginSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-slate-100 dark:bg-black border border-slate-200/80 dark:border-neutral-800 p-1 gap-1">
          <button
            type="button"
            onClick={() => {
              setRegisterError('');
              setOtpError('');
              onModeChange('login');
            }}
            className={`rounded-lg py-2 px-3 text-xs sm:text-sm font-semibold transition-all ${
              mode === 'login'
                ? 'bg-white dark:bg-neutral-950 text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            {t('authTabLogin')}
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginError('');
              onModeChange('register');
            }}
            className={`rounded-lg py-2 px-3 text-xs sm:text-sm font-semibold transition-all ${
              mode === 'register'
                ? 'bg-white dark:bg-neutral-950 text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            {t('authTabRegister')}
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
              >
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{loginError}</span>
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('authLoginIdLabel')}
              </span>
              <div className="relative">
                <UserCheck
                  className="h-4 w-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  maxLength={64}
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder={t('authLoginIdPlaceholder')}
                  autoComplete="username"
                  className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black ps-10 pe-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('authPasswordDobLabel')}
              </span>
              <div className="relative">
                <KeyRound
                  className="h-4 w-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  maxLength={128}
                  value={dobPassword}
                  onChange={(e) => setDobPassword(e.target.value)}
                  placeholder={t('authPasswordDobPlaceholder')}
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black ps-10 pe-10 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide' : 'Show'}
                  className="absolute end-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none py-0.5">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 dark:border-neutral-700 bg-white dark:bg-black text-[#1D4ED8] accent-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8] focus:ring-offset-0"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-300">
                {t('authRememberMeLabel')}
              </span>
            </label>

            <button
              type="submit"
              disabled={isLoggingIn || Boolean(demoLoadingRole)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('authLoggingInBtn')}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>{t('authLoginSubmitBtn')}</span>
                </>
              )}
            </button>

            <div className="space-y-2.5 pt-1">
              <div className="relative flex items-center justify-center">
                <div className="w-full border-t border-slate-200 dark:border-neutral-800" />
                <span className="bg-white dark:bg-neutral-950 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 whitespace-nowrap">
                  {t('demoQuickAccessLabel')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(demoLoadingRole) || isLoggingIn}
                  onClick={() => handleDemoLogin('citizen')}
                  className="min-w-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/90 dark:bg-black hover:border-[#1D4ED8] hover:bg-blue-50/70 dark:hover:bg-blue-950/40 disabled:opacity-60 px-2.5 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
                >
                  {demoLoadingRole === 'citizen' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1D4ED8] shrink-0" aria-hidden="true" />
                  ) : (
                    <UserCheck className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400 shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">{t('demoCitizenBtn')}</span>
                </button>

                <button
                  type="button"
                  disabled={Boolean(demoLoadingRole) || isLoggingIn}
                  aria-busy={demoLoadingRole === 'admin'}
                  onClick={() => handleDemoLogin('admin')}
                  className="min-w-0 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/90 dark:bg-black hover:border-[#EA580C] hover:bg-orange-50/70 dark:hover:bg-orange-950/30 disabled:opacity-60 px-2.5 py-2.5 text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] transition-colors"
                >
                  {demoLoadingRole === 'admin' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#EA580C] shrink-0" aria-hidden="true" />
                  ) : (
                    <Shield className="h-3.5 w-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0" aria-hidden="true" />
                  )}
                  <span className="truncate">
                    {demoLoadingRole === 'admin' ? t('authLoggingInBtn') : t('demoShoAdminBtn')}
                  </span>
                </button>
              </div>
            </div>

            <p className="text-center text-xs text-slate-500 dark:text-neutral-400 pt-0.5">
              {t('authFirstTimeHint')}{' '}
              <button
                type="button"
                onClick={() => onModeChange('register')}
                className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
              >
                {t('authTabRegister')}
              </button>
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            {registerError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5 text-xs sm:text-sm text-rose-800 dark:text-rose-200"
              >
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{registerError}</span>
              </div>
            )}

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('reporterNameLabel')} ({t('authAsPerAadhaar')}) *
              </span>
              <input
                type="text"
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={t('reporterNamePlaceholder')}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {t('authDobFieldLabel')} *
              </span>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
              <span className="block text-[11px] text-slate-500 dark:text-neutral-400 mt-1">
                {t('authDobAutoPasswordHint')}
              </span>
            </label>

            <div className="space-y-2.5">
              <label className="block">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {t('reporterPhoneLabel')} *
                </span>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Smartphone
                      className="h-4 w-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      disabled={otpVerified}
                      value={mobile}
                      onChange={(e) => {
                        const nextMobile = e.target.value.replace(/\D/g, '').slice(0, 10);
                        if (nextMobile !== mobile) {
                          setMobile(nextMobile);
                          setOtpSent(false);
                          setOtpVerified(false);
                          setOtpToken('');
                          setOtpInput('');
                          setDemoOtpHint('');
                          setCooldownSec(0);
                          setOtpError('');
                          setRegisterError('');
                        }
                      }}
                      placeholder={t('reporterPhonePlaceholder')}
                      className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50/70 dark:bg-black ps-10 pe-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                  </div>

                  {!otpVerified && (
                    <button
                      type="button"
                      disabled={isSendingOtp || cooldownSec > 0 || mobile.length !== 10}
                      onClick={handleSendOtp}
                      className="shrink-0 rounded-xl border border-[#1D4ED8] bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 disabled:opacity-50 px-3.5 py-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 transition-colors"
                    >
                      {isSendingOtp
                        ? '...'
                        : cooldownSec > 0
                        ? `${cooldownSec}s`
                        : otpSent
                        ? t('authResendOtpBtn')
                        : t('authSendOtpBtn')}
                    </button>
                  )}
                </div>
              </label>

              {otpSent && !otpVerified && (
                <div className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black p-3 space-y-2">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => {
                        setOtpError('');
                        setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                      }}
                      placeholder={t('authOtpPlaceholder')}
                      className="min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3 py-2 text-sm font-mono tracking-widest text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                    />
                    <button
                      type="button"
                      disabled={isVerifyingOtp || otpInput.length !== 6}
                      onClick={handleVerifyOtp}
                      className="rounded-lg bg-[#059669] hover:bg-emerald-700 disabled:opacity-50 px-4 py-2 text-xs font-semibold text-white transition-colors"
                    >
                      {isVerifyingOtp ? '...' : t('authVerifyOtpBtn')}
                    </button>
                  </div>
                  {demoOtpHint && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span
                        data-testid="demo-otp-hint"
                        className="inline-flex items-center rounded-full border border-amber-200 dark:border-amber-800/80 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-[11px] font-mono font-medium text-amber-800 dark:text-amber-200"
                      >
                        {t('authDemoOtpHint', {
                          otp: demoOtpHint,
                          minutes: otpExpiryMinutes,
                        })}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {otpError && !otpVerified && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200"
                >
                  <AlertTriangle
                    className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{otpError}</span>
                </div>
              )}

              {otpVerified && (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('authMobileVerifiedBadge')}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {t('authAadhaarUploadLabel')} *
                </span>
                <button
                  type="button"
                  onClick={handleUseSampleSpecimen}
                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 hover:border-[#1D4ED8] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 transition-colors"
                >
                  <FileCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{t('demoUseSampleSpecimenBtn')}</span>
                </button>
              </div>
              <label className="cursor-pointer block rounded-xl border-2 border-dashed border-slate-300 dark:border-neutral-800 hover:border-[#1D4ED8] dark:hover:border-blue-500 bg-slate-50/70 dark:bg-black p-3.5 sm:p-4 text-center transition-colors">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.pdf"
                  onChange={(e) => handleAadhaarSelect(e.target.files?.[0] || null)}
                  className="sr-only"
                />
                {aadhaarFile ? (
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#059669] dark:text-[#34D399]">
                    <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[260px]">{aadhaarFile.name}</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <UploadCloud className="h-5 w-5 mx-auto text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                    <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
                      {t('authAadhaarDropHint')}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                      JPG, PNG, WEBP, PDF (max 5 MB)
                    </p>
                  </div>
                )}
              </label>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                {t('authAadhaarPrivacyNote')}
              </p>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none py-0.5">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 dark:border-neutral-700 bg-white dark:bg-black text-[#1D4ED8] accent-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8] focus:ring-offset-0"
              />
              <span className="text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-300">
                {t('authRememberMeLabel')}
              </span>
            </label>

            <button
              type="submit"
              disabled={isRegistering}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:opacity-60 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors"
            >
              {isRegistering ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('authVerifyingAadhaarBtn')}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{t('authCompleteSignupBtn')}</span>
                </>
              )}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
