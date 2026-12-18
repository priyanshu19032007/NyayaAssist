import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  FilePlus2,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { INCIDENT_CATEGORIES } from '../data/bnsDatabase';
import { useLanguage } from '../i18n/LanguageContext';
import { useScrollReveal } from '../hooks/useScrollReveal';

const CATEGORY_META = {
  theft: {
    Icon: Wallet,
    accentLight: 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-400',
  },
  fraud: {
    Icon: Smartphone,
    accentLight: 'bg-orange-50 text-[#EA580C] dark:bg-orange-950/60 dark:text-[#FB923C]',
  },
  harassment: {
    Icon: ShieldAlert,
    accentLight: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  },
  traffic: {
    Icon: Car,
    accentLight: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  },
  assault: {
    Icon: AlertTriangle,
    accentLight: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300',
  },
  other: {
    Icon: FilePlus2,
    accentLight: 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/50 dark:text-[#34D399]',
    highlighted: true,
  },
};

export default function HomePage({
  selectedCategory,
  onSelectCategory,
  onOpenTrack,
}) {
  const { t, currentLanguage } = useLanguage();
  const { ref: gridRef, isRevealed } = useScrollReveal();
  const DirectionalArrow = currentLanguage.rtl ? ArrowLeft : ArrowRight;

  const rawHeroTitle = t('homeHeroTitle');
  const heroTitle =
    !rawHeroTitle || rawHeroTitle === 'homeHeroTitle'
      ? 'Draft Your Official FIR in 2 Minutes'
      : rawHeroTitle;

  const rawHeroSubtitle = t('homeHeroSubtitle');
  const heroSubtitle =
    !rawHeroSubtitle || rawHeroSubtitle === 'homeHeroSubtitle'
      ? 'Select your incident below to get the right BNS legal sections and a ready-to-submit police application in your language.'
      : rawHeroSubtitle;

  return (
    <div className="space-y-3 sm:space-y-5">
      <section className="px-0.5 sm:px-1 pb-2.5 sm:pb-3 border-b border-slate-200/80 dark:border-neutral-800 transition-colors duration-300">
        <h1 className="text-lg sm:text-2xl lg:text-3xl font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] leading-snug mb-1">
          {heroTitle}
        </h1>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-snug">
          {heroSubtitle}
        </p>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-600 dark:text-neutral-400">
          <span>{t('heroEmergencyPrefix')}</span>
          <a
            href="tel:112"
            className="font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline"
          >
            {t('heroEmergencyPolice')}
          </a>
          <span aria-hidden="true" className="text-slate-400 dark:text-neutral-600">
            •
          </span>
          <a
            href="tel:1930"
            className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline"
          >
            {t('heroEmergencyCyber')}
          </a>
        </div>
      </section>

      <section
        ref={gridRef}
        data-tour="category-grid"
        className={`reveal-item ${isRevealed ? 'is-revealed' : ''}`}
      >
        <div className="mb-2 sm:mb-3 px-0.5 sm:px-1">
          <h2 className="text-sm sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9]">
            {t('catSectionTitle')}
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {t('catSectionSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
          {INCIDENT_CATEGORIES.map((cat) => {
            const meta = CATEGORY_META[cat.id] || CATEGORY_META.other;
            const IconComponent = meta.Icon;
            const isSelected = selectedCategory === cat.id;
            const isHighlighted = Boolean(meta.highlighted);

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                aria-pressed={isSelected}
                className={`group relative flex flex-col justify-between text-start rounded-xl sm:rounded-2xl border p-3 sm:p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                  isSelected
                    ? 'border-[#1D4ED8] dark:border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 ring-2 ring-[#1D4ED8]/20 shadow-sm'
                    : isHighlighted
                    ? 'border-[#EA580C]/45 dark:border-[#FB923C]/40 bg-white dark:bg-neutral-950 hover:border-[#EA580C] dark:hover:border-[#FB923C]'
                    : 'border-slate-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 hover:border-[#1D4ED8]/60 dark:hover:border-blue-500/60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2.5 sm:mb-3.5">
                    <span
                      className={`flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-xl sm:rounded-2xl transition-colors duration-200 ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white'
                          : `${meta.accentLight}`
                      }`}
                    >
                      <IconComponent className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
                    </span>

                    <div className="flex flex-col items-end gap-1">
                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#059669] dark:bg-[#34D399] px-2.5 py-0.5 text-[11px] font-bold text-white dark:text-black">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          {t('catSelectedBadge')}
                        </span>
                      ) : isHighlighted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 dark:bg-orange-950/70 px-2.5 py-0.5 text-[11px] font-semibold text-[#EA580C] dark:text-[#FB923C]">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          {t('catOtherBadge')}
                        </span>
                      ) : null}

                      <span className="rounded-lg bg-slate-100 dark:bg-black border border-slate-200/80 dark:border-neutral-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-neutral-300">
                        {t(cat.badgeKey)}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-[#F1F5F9] mb-1.5">
                    {t(cat.titleKey)}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {t(cat.descKey)}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 sm:mt-4 sm:pt-3 border-t border-slate-100 dark:border-neutral-800/80 flex items-center justify-between text-xs font-semibold text-[#1D4ED8] dark:text-blue-400">
                  <span>{t('nextBtn')}</span>
                  <DirectionalArrow
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1 rtl:group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 sm:mt-6 flex justify-center">
          <button
            type="button"
            onClick={onOpenTrack}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-[#1D4ED8] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
          >
            <span>{t('homeAlreadyTracking')}</span>
            <DirectionalArrow className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>
    </div>
  );
}
