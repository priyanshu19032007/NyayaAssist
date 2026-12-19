import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MapPin,
  PhoneCall,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  User,
  X,
  Globe,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { LANGUAGES } from '../i18n/languages';
import {
  deleteUserAccount,
  fetchUserProfile,
  updateUserProfile,
} from '../services/api';

function formatMaskedAadhaarFromUser(user) {
  if (user?.maskedAadhaar) return user.maskedAadhaar;
  const digits = String(user?.aadhaarLast4 || '')
    .replace(/\D/g, '')
    .slice(-4);
  return digits ? `XXXX-XXXX-${digits}` : 'XXXX-XXXX-XXXX';
}

export default function ProfileDrawer({
  isOpen,
  currentUser,
  onClose,
  onProfileUpdated,
  onAccountDeleted,
}) {
  const { t } = useLanguage();
  const drawerRef = useRef(null);
  const closeBtnRef = useRef(null);
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const tRef = useRef(t);
  tRef.current = t;

  const [verifiedData, setVerifiedData] = useState({
    fullName: '',
    verifiedDob: '',
    mobile: '',
    maskedAadhaar: 'XXXX-XXXX-XXXX',
    userCode: '',
  });

  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('');
  const [loadedLanguage, setLoadedLanguage] = useState('');

  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const el = drawerRef.current;
    if (!el) return;
    if (isOpen) {
      el.removeAttribute('inert');
    } else {
      el.setAttribute('inert', '');
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== 'Escape') return;
      if (isDeleteModalOpen) {
        if (!isDeleting) {
          setIsDeleteModalOpen(false);
          setDeleteError('');
        }
        return;
      }
      if (!isDeleting) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDeleteModalOpen, isDeleting, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setIsDeleteModalOpen(false);
      setDeleteConfirmText('');
      setDeleteError('');
      setSaveSuccess('');
      setSaveError('');
      setLoadError('');
      return undefined;
    }

    const focusTimer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 60);

    const snapshot = currentUserRef.current;
    if (snapshot) {
      setVerifiedData({
        fullName: snapshot.fullName || snapshot.name || '',
        verifiedDob: snapshot.verifiedDob || snapshot.dob || '',
        mobile: snapshot.mobile || '',
        maskedAadhaar: formatMaskedAadhaarFromUser(snapshot),
        userCode: snapshot.userCode || '',
      });
      setEmail(snapshot.email || '');
      setAddress(snapshot.address || '');
      setEmergencyContact(snapshot.emergencyContact || '');
      setPreferredLanguage(snapshot.preferredLanguage || '');
      setLoadedLanguage(snapshot.preferredLanguage || '');
    }

    let active = true;
    setIsLoadingProfile(true);
    setLoadError('');

    fetchUserProfile()
      .then((profile) => {
        if (!active || !profile) return;
        const latestUser = currentUserRef.current;
        setVerifiedData({
          fullName: profile.fullName || latestUser?.fullName || '',
          verifiedDob: profile.verifiedDob || profile.dob || latestUser?.verifiedDob || '',
          mobile: profile.mobile || '',
          maskedAadhaar: formatMaskedAadhaarFromUser(profile),
          userCode: profile.userCode || latestUser?.userCode || '',
        });
        setEmail(profile.email || '');
        setAddress(profile.address || '');
        setEmergencyContact(profile.emergencyContact || '');
        setPreferredLanguage(profile.preferredLanguage || '');
        setLoadedLanguage(profile.preferredLanguage || '');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || tRef.current('profileLoadErrorFallback'));
      })
      .finally(() => {
        if (active) setIsLoadingProfile(false);
      });

    return () => {
      active = false;
      clearTimeout(focusTimer);
    };
  }, [isOpen]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (isSaving) return;
    setSaveError('');
    setSaveSuccess('');
    setIsSaving(true);

    try {
      const res = await updateUserProfile({
        email,
        address,
        emergencyContact,
        preferredLanguage,
      });
      const updatedProfile = res?.profile || {
        email: email.trim(),
        address: address.trim(),
        emergencyContact: emergencyContact.trim(),
        preferredLanguage: preferredLanguage.trim(),
      };
      const nextLang = updatedProfile.preferredLanguage || '';
      const languageChanged = Boolean(nextLang && nextLang !== loadedLanguage);
      setLoadedLanguage(nextLang);
      setSaveSuccess(t('profileSaveSuccessMsg'));
      onProfileUpdated?.(updatedProfile, { languageChanged, nextLang });
    } catch (err) {
      setSaveError(err?.message || t('profileSaveErrorFallback'));
    } finally {
      setIsSaving(false);
    }
  };

  const canConfirmDelete = deleteConfirmText.trim().toUpperCase() === 'DELETE';

  const handleConfirmDeleteAccount = async () => {
    if (!canConfirmDelete || isDeleting) return;
    setDeleteError('');
    setIsDeleting(true);
    try {
      await deleteUserAccount();
      setIsDeleteModalOpen(false);
      onClose();
      onAccountDeleted?.();
    } catch (err) {
      setDeleteError(err?.message || t('profileDeleteErrorFallback'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => {
          if (!isDeleting) {
            setIsDeleteModalOpen(false);
            onClose();
          }
        }}
        className={`no-print fixed inset-0 bg-black/50 backdrop-blur-sm z-40 transition-opacity duration-300 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal={isOpen ? 'true' : undefined}
        aria-hidden={!isOpen}
        aria-label={t('profileDrawerTitle')}
        className={`no-print fixed top-0 right-0 h-full w-full max-w-md z-50 overflow-y-auto border-s border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-[#0F172A] dark:text-[#F1F5F9] shadow-2xl transition-transform duration-300 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200/90 dark:border-neutral-800 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-sm px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-900/70 text-[#1D4ED8] dark:text-blue-400">
              <User className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base font-bold truncate">{t('profileDrawerTitle')}</h2>
              <p className="text-xs text-slate-500 dark:text-neutral-400 truncate">
                {verifiedData.userCode
                  ? `${verifiedData.userCode} • ${t('profileDrawerSubtitle')}`
                  : t('profileDrawerSubtitle')}
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => {
              if (!isDeleting) onClose();
            }}
            aria-label={t('closeBtn')}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black text-slate-500 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-white hover:border-[#1D4ED8] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {loadError && (
            <div className="rounded-xl border border-amber-300/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
              {loadError}
            </div>
          )}

          <section className="rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>{t('profileVerifiedHeading')}</span>
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] dark:text-[#34D399]">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                <span>{t('profileVerifiedBadge')}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              <div className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                  {t('profileFullNameLabel')}
                </p>
                <p className="text-sm font-semibold mt-0.5 break-words">
                  {verifiedData.fullName || '—'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    {t('profileDobLabel')}
                  </p>
                  <p className="text-sm font-mono font-semibold mt-0.5">
                    {verifiedData.verifiedDob || '—'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    {t('profileMobileLabel')}
                  </p>
                  <p className="text-sm font-mono font-semibold mt-0.5 truncate">
                    {verifiedData.mobile || t('profileDemoMobileFallback')}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200/80 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                  {t('profileAadhaarLabel')}
                </p>
                <p className="text-sm font-mono font-semibold tracking-wider mt-0.5">
                  {verifiedData.maskedAadhaar}
                </p>
              </div>
            </div>
          </section>

          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-slate-200/90 dark:border-neutral-800 bg-slate-50/70 dark:bg-black p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
                {t('profileAdditionalHeading')}
              </h3>
              {isLoadingProfile && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#1D4ED8] dark:text-blue-400"
                  aria-hidden="true"
                />
              )}
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300 flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('profileEmailLabel')}</span>
              </span>
              <input
                type="email"
                maxLength={255}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setSaveSuccess('');
                  setSaveError('');
                }}
                placeholder={t('profileEmailPlaceholder')}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300 flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('profileAddressLabel')}</span>
              </span>
              <textarea
                rows={2}
                maxLength={500}
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setSaveSuccess('');
                  setSaveError('');
                }}
                placeholder={t('profileAddressPlaceholder')}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8] resize-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300 flex items-center gap-1.5">
                <PhoneCall className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('profileEmergencyLabel')}</span>
              </span>
              <input
                type="tel"
                maxLength={24}
                value={emergencyContact}
                onChange={(e) => {
                  setEmergencyContact(e.target.value);
                  setSaveSuccess('');
                  setSaveError('');
                }}
                placeholder={t('profileEmergencyPlaceholder')}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm font-mono text-[#0F172A] dark:text-[#F1F5F9] placeholder:font-sans placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-neutral-300 flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                <span>{t('profileLanguageLabel')}</span>
              </span>
              <select
                value={preferredLanguage}
                onChange={(e) => {
                  setPreferredLanguage(e.target.value);
                  setSaveSuccess('');
                  setSaveError('');
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="">{t('profileLanguageSelectDefault')}</option>
                {LANGUAGES.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name} ({item.nativeName})
                  </option>
                ))}
              </select>
            </label>

            {saveError && (
              <div className="rounded-xl border border-red-300/80 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {saveError}
              </div>
            )}

            {saveSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/80 dark:bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-[#059669] dark:text-[#34D399]"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{saveSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSaving || isLoadingProfile}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] hover:bg-blue-800 disabled:opacity-60 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors"
            >
              {isSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{t('profileSavingBtn')}</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  <span>{t('profileSaveChangesBtn')}</span>
                </>
              )}
            </button>
          </form>

          <section className="rounded-2xl border border-red-200/90 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/15 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h3 className="text-xs font-bold uppercase tracking-wider">
                {t('profileDangerZoneTitle')}
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
              {t('profileDangerZoneDesc')}
            </p>
            <button
              type="button"
              onClick={() => {
                setDeleteConfirmText('');
                setDeleteError('');
                setIsDeleteModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/80 dark:border-red-500/70 bg-transparent hover:bg-red-50 dark:hover:bg-red-950/40 px-4 py-2 text-xs font-bold text-red-600 dark:text-red-400 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('profileDeleteBtn')}</span>
            </button>
          </section>
        </div>
      </aside>

      {isOpen && isDeleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('profileDeleteModalTitle')}
          onClick={() => {
            if (!isDeleting) {
              setIsDeleteModalOpen(false);
              setDeleteError('');
            }
          }}
          className="no-print fixed inset-0 z-[60] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 sm:p-6 shadow-2xl space-y-4 animate-step-in"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-[#0F172A] dark:text-[#F1F5F9]">
                  {t('profileDeleteModalTitle')}
                </h3>
              </div>

              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setDeleteError('');
                }}
                aria-label={t('closeBtn')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
              {t('profileDeleteModalDesc')}
            </p>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                {t('profileDeleteTypePrompt')}
              </span>
              <input
                type="text"
                autoFocus
                value={deleteConfirmText}
                onChange={(e) => {
                  setDeleteConfirmText(e.target.value);
                  setDeleteError('');
                }}
                placeholder="DELETE"
                className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black px-3.5 py-2.5 text-sm font-mono uppercase tracking-wider text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </label>

            {deleteError && (
              <div className="rounded-xl border border-red-300/80 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setDeleteError('');
                }}
                className="rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:bg-slate-50 dark:hover:bg-neutral-900 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
              >
                {t('profileCancelBtn')}
              </button>
              <button
                type="button"
                disabled={!canConfirmDelete || isDeleting}
                onClick={handleConfirmDeleteAccount}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{t('profileDeletingBtn')}</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span>{t('profileDeleteConfirmBtn')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
