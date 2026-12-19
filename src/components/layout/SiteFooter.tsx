import { ArrowUpRight } from 'lucide-react';
import { ZavgridLabsLogo } from '@/components/brand/ZavgridLabsLogo';
import { getAlternateLocalePath, getLocalizedPath } from '@/i18n/routes';
import type { LabsUiCopy } from '@/i18n/content';
import type { ExperimentTrack, Locale } from '@/i18n/types';

interface SiteFooterProps {
  locale: Locale;
  currentPath: string;
  copy: LabsUiCopy;
}

const TRACK_KEYS: ExperimentTrack[] = ['rag', 'harness', 'evals', 'llm-ops'];

export function SiteFooter({ locale, currentPath, copy }: SiteFooterProps) {
  const experimentsHref = getLocalizedPath('experiments', locale);
  const workbenchHref = getLocalizedPath('workbench', locale);
  const notesHref = getLocalizedPath('notes', locale);
  const aboutHref = getLocalizedPath('about', locale);
  const altLocale: Locale = locale === 'en' ? 'id' : 'en';
  const altHref = getAlternateLocalePath(currentPath, altLocale);

  return (
    <footer className="border-t border-[#E2E7EE] bg-white">
      <div className="mx-auto max-w-[1160px] px-5 sm:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12 pb-12 border-b border-[#E2E7EE]">
          <div className="md:col-span-5 space-y-4">
            <a
              href={getLocalizedPath('home', locale)}
              className="inline-block"
              aria-label="Zavgrid Labs"
            >
              <ZavgridLabsLogo />
            </a>
            <p className="max-w-sm text-sm leading-relaxed text-[#525B66]">
              {copy.brand.tagline}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#525B66]">
              <span>{copy.brand.location}</span>
              <span aria-hidden="true">·</span>
              <a
                href={`mailto:${copy.brand.email}`}
                className="font-mono text-[#111315] transition-colors hover:text-[#007F99]"
              >
                {copy.brand.email}
              </a>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#111315]">
              {copy.footer.navHeading}
            </h2>
            <ul className="space-y-2.5 text-sm text-[#525B66]">
              <li>
                <a href={experimentsHref} className="transition-colors hover:text-[#111315]">
                  {copy.nav.experiments}
                </a>
              </li>
              <li>
                <a href={workbenchHref} className="transition-colors hover:text-[#111315]">
                  {copy.nav.workbench}
                </a>
              </li>
              <li>
                <a href={notesHref} className="transition-colors hover:text-[#111315]">
                  {copy.nav.notes}
                </a>
              </li>
              <li>
                <a href={aboutHref} className="transition-colors hover:text-[#111315]">
                  {copy.nav.about}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#111315]">
              {copy.footer.tracksHeading}
            </h2>
            <ul className="space-y-2.5 text-sm text-[#525B66]">
              {TRACK_KEYS.map((track) => (
                <li key={track}>
                  <a
                    href={`${experimentsHref}?track=${track}`}
                    className="transition-colors hover:text-[#111315]"
                  >
                    {copy.tracks[track].label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#111315]">
              {copy.footer.connectHeading}
            </h2>
            <ul className="space-y-2.5 text-sm text-[#525B66]">
              <li>
                <a
                  href={`${aboutHref}#contact`}
                  className="font-semibold text-[#007F99] transition-colors hover:text-[#006378]"
                >
                  {copy.nav.hireCta}
                </a>
              </li>
              <li>
                <a
                  href={copy.brand.studioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-[#111315]"
                >
                  {copy.footer.studioLinkLabel}
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={altHref}
                  hrefLang={altLocale}
                  className="text-xs font-medium text-[#525B66] transition-colors hover:text-[#111315]"
                >
                  {altLocale === 'id' ? 'Bahasa Indonesia (ID)' : 'English Version (EN)'}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-7 flex flex-col items-center justify-between gap-3 text-xs text-[#525B66] sm:flex-row">
          <p>{copy.brand.copyright}</p>
          <p className="font-mono text-[11px] text-[#525B66]">{copy.brand.domain}</p>
        </div>
      </div>
    </footer>
  );
}
