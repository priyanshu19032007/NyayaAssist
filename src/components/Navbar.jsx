import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Cloud,
  FileText,
  Globe,
  HelpCircle,
  Moon,
  Search,
  Shield,
  Sun,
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

export default function Navbar({
  activeView,
  onChangeView,
  onOpenTour,
}) {
  const { lang, currentLanguage, languages, setLanguage, t, isTranslating } =
    useLanguage();
  const { isDark, toggleTheme } = useTheme();
  const { showToast } = useToast();

  const [isLangOpen, setIsLangOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const dropdownRef = useRef(null);
  const searchInputRef = useRef(null);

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
    if (!isLangOpen) return undefined;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsLangOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsLangOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isLangOpen]);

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
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/90 dark:border-neutral-800 bg-white/95 dark:bg-black/95 backdrop-blur-md transition-colors duration-300">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex min-h-[64px] flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 py-2.5">
          {/* Brand Emblem + Title + AWS Powered Pill */}
          <div className="flex items-center gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onChangeView('file')}
              className="flex items-center gap-2.5 text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded-xl pe-1"
            >
              <CivicEmblem />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] truncate">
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

          {/* Center View Switcher (File FIR | Track Status | Officer Portal) */}
          <nav
            aria-label={t('primaryNavLabel')}
            className="order-3 lg:order-2 w-full lg:w-auto flex items-center overflow-x-auto rounded-xl bg-slate-100 dark:bg-neutral-950 p-1 border border-slate-200/80 dark:border-neutral-800 gap-1"
          >
            <button
              type="button"
              onClick={() => onChangeView('file')}
              className={`min-h-[40px] flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                activeView === 'file'
                  ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('navFileFir')}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('track')}
              className={`min-h-[40px] flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                activeView === 'track'
                  ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('navTrackStatus')}</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeView('triage')}
              className={`min-h-[40px] flex-1 lg:flex-initial inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                activeView === 'triage'
                  ? 'bg-white dark:bg-black text-[#1D4ED8] dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Officer Portal</span>
            </button>
          </nav>

          {/* Right Controls: Language Picker, Guide, Theme Toggle */}
          <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Searchable 22+1 Language Picker */}
            <div className="relative" ref={dropdownRef} data-tour="language-picker">
              <button
                type="button"
                onClick={() => setIsLangOpen((prev) => !prev)}
                aria-expanded={isLangOpen}
                aria-haspopup="listbox"
                aria-label={t('langPickerTitle')}
                className="inline-flex min-h-[40px] h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
              >
                <Globe
                  className={`h-4 w-4 text-[#1D4ED8] dark:text-blue-400 shrink-0 ${
                    isTranslating ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-[84px] sm:max-w-[116px] truncate">
                  {currentLanguage.nativeName}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${
                    isLangOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {isLangOpen && (
                <div className="absolute end-0 mt-2 w-[calc(100vw-2rem)] max-w-xs sm:w-80 rounded-2xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 shadow-xl z-50 overflow-hidden animate-step-in">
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
              )}
            </div>

            {/* Guide Replay Button */}
            <button
              type="button"
              onClick={onOpenTour}
              aria-label={t('guideBtn')}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
            >
              <HelpCircle className="h-4 w-4 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
              <span className="hidden md:inline">{t('guideBtn')}</span>
            </button>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={handleThemeToggle}
              aria-label={isDark ? t('themeToggleLight') : t('themeToggleDark')}
              title={isDark ? t('themeToggleLight') : t('themeToggleDark')}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-slate-700 dark:text-neutral-200 hover:border-[#1D4ED8] dark:hover:border-blue-500 transition-colors"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-[#FB923C]" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-[#1D4ED8]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
