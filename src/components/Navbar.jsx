import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  Cloud,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  LogOut,
  Moon,
  Search,
  Shield,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from './Toast';

function CivicEmblem() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" className="fill-[#1D4ED8]" />
      <path
        d="M18 6.5L27 10.2V17.4C27 22.9 23.2 27.6 18 29.5C12.8 27.6 9 22.9 9 17.4V10.2L18 6.5Z"
        className="fill-white/15 stroke-white"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 14.5H22.5M18 11.8V23.2M15.2 23.2H20.8"
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle cx="13.5" cy="18.2" r="2.1" className="fill-[#FB923C]" />
      <circle cx="22.5" cy="18.2" r="2.1" className="fill-[#34D399]" />
    </svg>
  );
}

function formatNotifTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function Navbar({
  currentUser,
  activeView,
  onChangeView,
  onOpenProfile,
  onOpenTour,
  onLogout,
  onSwitchDemoRole,
  isSwitchingDemoRole = false,
  notifications = [],
  unreadCount = 0,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenNotificationComplaint,
}) {
  const { lang, currentLanguage, languages, setLanguage, t, isTranslating } =
    useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [isLangOpen, setIsLangOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);
  const searchInputRef = useRef(null);

  const isAdmin = currentUser?.role === 'admin';
  const navTabBaseClass =
    'min-h-[34px] sm:min-h-[38px] grow lg:grow-0 shrink-0 inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold transition-all duration-200';

  const filteredLanguages = useMemo(() => {
    const query = langSearch.trim().toLowerCase();
    if (!query) return languages;
    return languages.filter(
      (item) =>
        item.name.toLowerCase().includes(query) ||
        item.nativeName.toLowerCase().includes(query) ||
        item.code.toLowerCase().includes(query)
    );
  }, [languages, langSearch]);

  useEffect(() => {
    if (!isLangOpen && !isNotifOpen) return undefined;

    const handleClickOutside = (event) => {
      if (isLangOpen && dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsLangOpen(false);
      }
      if (isNotifOpen && notifRef.current && !notifRef.current.contains(event.target)) {
        setIsNotifOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsLangOpen(false);
        setIsNotifOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    if (isLangOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
    }

    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isLangOpen, isNotifOpen]);

  const handleSelectLanguage = async (item) => {
    setIsLangOpen(false);
    setLangSearch('');
    const result = await setLanguage(item.code);
    if (!result?.superseded) {
      if (result?.usedFallback && item.code !== 'en') {
        showToast(t('toastLanguageFallback'), 'warning');
      } else {
        showToast(
          t('toastLanguageChanged', { language: item.nativeName }),
          'success',
          2600
        );
      }
    }
  };

  const handleThemeToggle = () => {
    const nextDark = !isDark;
    toggleTheme();
    showToast(
      t(nextDark ? 'toastThemeChangedDark' : 'toastThemeChangedLight'),
      'info',
      2000
    );
  };

  return (
    <header className="no-print relative z-[35] border-b border-slate-200/90 dark:border-neutral-800 bg-white dark:bg-black transition-colors duration-300">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8">
        <div className="flex min-h-[52px] sm:min-h-[64px] flex-wrap lg:flex-nowrap items-center justify-between gap-1.5 sm:gap-2.5 py-1.5 sm:py-2.5">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onChangeView(currentUser ? (isAdmin && activeView === 'triage' ? 'triage' : 'file') : 'login')}
              className="flex items-center gap-2 sm:gap-2.5 text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-xl pe-0.5 sm:pe-1"
            >
              <CivicEmblem />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {t('brandName')}
                  </span>
                  <span className="hidden xl:inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-neutral-300">
                    <Cloud className="h-3 w-3 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                    {t('awsPowered')}
                  </span>
                </div>
                <p className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                  {t('brandTagline')}
                </p>
              </div>
            </button>
          </div>

          {currentUser && (
            <nav
              aria-label={t('primaryNavLabel')}
              className="order-3 lg:order-2 w-full lg:w-auto lg:shrink-0 flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-slate-100 dark:bg-neutral-950 p-0.5 sm:p-1 border border-slate-200/80 dark:border-neutral-800"
            >
              <button
                type="button"
                onClick={() => onChangeView('file')}
                className={`${navTabBaseClass} ${
                  activeView === 'file'
                    ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{isAdmin ? t('navUserMode') : t('navFileFir')}</span>
              </button>

              <button
                type="button"
                onClick={() => onChangeView('track')}
                className={`${navTabBaseClass} ${
                  activeView === 'track'
                    ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                    : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Search className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{t('navTrackStatus')}</span>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => onChangeView('triage')}
                  className={`${navTabBaseClass} ${
                    activeView === 'triage'
                      ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                      : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                  }`}
                >
                  <Shield className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                  <span>{t('navAdminPortal')}</span>
                </button>
              )}
            </nav>
          )}

          <div className="order-2 lg:order-3 flex flex-wrap items-center justify-end gap-1 sm:gap-2 min-w-0">
            {currentUser?.isDemo && onSwitchDemoRole && (
              <button
                type="button"
                disabled={isSwitchingDemoRole}
                onClick={onSwitchDemoRole}
                className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-orange-200 dark:border-orange-900/70 bg-orange-50/80 dark:bg-orange-950/40 hover:border-[#EA580C] disabled:opacity-60 px-2 sm:px-3 text-[11px] sm:text-xs font-bold text-[#EA580C] dark:text-[#FB923C] whitespace-nowrap transition-colors"
              >
                {isSwitchingDemoRole ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isAdmin ? t('switchToCitizenBtn') : t('switchToAdminBtn')}
                </span>
              </button>
            )}

            {currentUser && (
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsLangOpen(false);
                    setIsNotifOpen((prev) => !prev);
                  }}
                  aria-label={t('notifTitle')}
                  aria-expanded={isNotifOpen}
                  className="relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
                >
                  <Bell className="h-4 w-4 text-[#1D4ED8] dark:text-blue-400" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -end-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] dark:bg-[#FB923C] text-[10px] font-bold text-white dark:text-black flex items-center justify-center shadow">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>

                {isNotifOpen && (
                  <>
                    <div
                      aria-hidden="true"
                      onClick={() => setIsNotifOpen(false)}
                      className="fixed inset-0 z-[90] bg-slate-900/40 dark:bg-black/70 sm:hidden"
                    />
                    <div className="fixed left-3 right-3 top-14 sm:inset-auto sm:absolute sm:end-0 sm:top-full sm:mt-2 sm:w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0B1120] shadow-2xl z-[110] overflow-hidden animate-step-in">
                      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-100 dark:border-neutral-800">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400 truncate">
                          {t('notifTitle')} ({unreadCount})
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          {unreadCount > 0 && onMarkAllNotificationsRead && (
                            <button
                              type="button"
                              onClick={onMarkAllNotificationsRead}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] dark:text-[#34D399] hover:underline"
                            >
                              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('notifMarkAllRead')}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setIsNotifOpen(false)}
                            aria-label={t('closeBtn')}
                            className="sm:hidden p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-neutral-200"
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-neutral-800">
                        {notifications.length === 0 ? (
                          <p className="py-8 px-4 text-center text-xs text-slate-500 dark:text-neutral-400">
                            {t('notifEmpty')}
                          </p>
                        ) : (
                          notifications.map((item) => (
                            <div
                              key={item.id}
                              className={`p-3.5 space-y-1.5 transition-colors ${
                                item.is_read
                                  ? 'bg-white dark:bg-neutral-950 opacity-80'
                                  : 'bg-blue-50/50 dark:bg-blue-950/20'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!item.is_read && onMarkNotificationRead) {
                                      onMarkNotificationRead(item.id);
                                    }
                                    const targetComplaintId =
                                      item.complaint_id || item.tracking_id;
                                    if (targetComplaintId && onOpenNotificationComplaint) {
                                      setIsNotifOpen(false);
                                      onOpenNotificationComplaint(targetComplaintId);
                                    }
                                  }}
                                  className="text-start flex-1 min-w-0"
                                >
                                  <p className="text-xs font-bold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                                    {!item.is_read && (
                                      <span className="h-2 w-2 rounded-full bg-[#EA580C] dark:bg-[#FB923C] shrink-0" />
                                    )}
                                    <span className="truncate">{item.title}</span>
                                  </p>
                                  <p className="text-xs text-slate-600 dark:text-neutral-300 mt-0.5 leading-snug">
                                    {item.message}
                                  </p>
                                  <p className="text-[10px] text-slate-400 mt-1">
                                    {formatNotifTime(item.created_at || item.timestamp)}
                                  </p>
                                </button>

                                {!item.is_read && onMarkNotificationRead && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onMarkNotificationRead(item.id);
                                    }}
                                    className="shrink-0 text-[10px] font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline px-1.5 py-0.5 rounded"
                                  >
                                    {t('notifMarkRead')}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            <div className="relative" ref={dropdownRef} data-tour="language-picker">
              <button
                type="button"
                onClick={() => {
                  setIsNotifOpen(false);
                  setIsLangOpen((prev) => !prev);
                }}
                aria-expanded={isLangOpen}
                aria-haspopup="listbox"
                aria-label={t('langPickerTitle')}
                className="inline-flex min-h-[36px] h-9 sm:min-h-[40px] sm:h-10 items-center gap-1 sm:gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 sm:px-3 text-[11px] sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
              >
                <Globe
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 ${
                    isTranslating ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-[58px] sm:max-w-[112px] truncate">
                  {currentLanguage.nativeName}
                </span>
                <ChevronDown
                  className={`h-3 w-3 sm:h-3.5 sm:w-3.5 text-slate-400 transition-transform duration-200 ${
                    isLangOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isLangOpen && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setIsLangOpen(false)}
                    className="fixed inset-0 z-[90] bg-slate-900/40 dark:bg-black/70 sm:hidden"
                  />
                  <div className="fixed left-3 right-3 top-14 sm:inset-auto sm:absolute sm:end-0 sm:top-full sm:mt-2 sm:w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-[#0B1120] shadow-2xl z-[110] overflow-hidden animate-step-in">
                    <div className="p-3 border-b border-slate-100 dark:border-neutral-800">
                      <div className="flex items-center justify-between mb-2">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-blue-400">
                            {t('langPickerTitle')}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t('langPickerSubtitle')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setIsLangOpen(false)}
                          aria-label={t('closeBtn')}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="relative">
                        <Search
                          className="h-3.5 w-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          ref={searchInputRef}
                          type="text"
                          value={langSearch}
                          onChange={(e) => setLangSearch(e.target.value)}
                          placeholder={t('langSearchPlaceholder')}
                          className="w-full rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-black ps-8 pe-3 py-2 text-xs text-[#0F172A] dark:text-[#F1F5F9] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
                        />
                      </div>
                    </div>

                    <ul
                      role="listbox"
                      aria-label={t('langPickerTitle')}
                      className="max-h-72 overflow-y-auto p-1.5 space-y-0.5"
                    >
                      {filteredLanguages.length === 0 ? (
                        <li className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                          {t('langNoResults')}
                        </li>
                      ) : (
                        filteredLanguages.map((item) => {
                          const isSelected = item.code === lang;
                          return (
                            <li key={item.code}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={isSelected}
                                onClick={() => handleSelectLanguage(item)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-start transition-colors ${
                                  isSelected
                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300 font-semibold'
                                    : 'text-[#0F172A] dark:text-[#F1F5F9] hover:bg-slate-100 dark:hover:bg-neutral-900'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-sm font-medium truncate">
                                      {item.nativeName}
                                    </span>
                                    {item.rtl && (
                                      <span className="rounded bg-slate-200/80 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                        {t('langRtlBadge')}
                                      </span>
                                    )}
                                  </div>
                                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                    {item.name}
                                  </span>
                                </div>
                                {isSelected && (
                                  <Check
                                    className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-blue-400"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                </>
              )}
            </div>

            {currentUser && (
              <button
                type="button"
                onClick={onOpenTour}
                aria-label={t('guideBtn')}
                className="inline-flex h-9 w-9 sm:w-auto sm:h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2 sm:px-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
              >
                <HelpCircle className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span className="hidden xl:inline">{t('guideBtn')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={isDark ? t('themeToggleLight') : t('themeToggleDark')}
              title={isDark ? t('themeToggleLight') : t('themeToggleDark')}
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#FB923C]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              )}
            </button>

            {currentUser?.isDemo && onSwitchDemoRole && (
              <button
                type="button"
                disabled={isSwitchingDemoRole}
                onClick={onSwitchDemoRole}
                className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-orange-200 dark:border-orange-900/70 bg-orange-50/80 dark:bg-orange-950/40 hover:border-[#EA580C] disabled:opacity-60 px-2 sm:px-3 text-[11px] sm:text-xs font-bold text-[#EA580C] dark:text-[#FB923C] max-w-[132px] sm:max-w-none transition-colors"
              >
                {isSwitchingDemoRole ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">
                  {isAdmin ? t('switchToCitizenBtn') : t('switchToAdminBtn')}
                </span>
              </button>
            )}

            {currentUser && (
              <>
                {isAdmin ? (
                  <span className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-neutral-200 max-w-[140px]">
                    <User className="h-3.5 w-3.5 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                    <span className="truncate font-mono">
                      {currentUser.userCode || currentUser.fullName}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setIsLangOpen(false);
                      setIsNotifOpen(false);
                      onOpenProfile?.();
                    }}
                    aria-label={t('navProfileBtn')}
                    title={t('navProfileBtn')}
                    className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#1D4ED8] dark:hover:border-blue-500 px-2 sm:px-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-neutral-200 shrink-0 transition-colors"
                  >
                    <User className="h-4 w-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                    <span className="hidden sm:inline">{t('navProfileBtn')}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onLogout}
                  aria-label={t('logoutBtn')}
                  className="inline-flex h-9 sm:h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-rose-400 hover:text-rose-600 px-2 sm:px-3 text-xs sm:text-sm font-semibold text-slate-700 dark:text-neutral-200 transition-colors"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{t('logoutBtn')}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
