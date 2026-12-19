import * as React from 'react';
import { ArrowRight, Search, SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { LAB_EXPERIMENTS } from '@/data/experiments';
import { getExperimentPath, getLocalizedPath } from '@/i18n/routes';
import type { LabsUiCopy } from '@/i18n/content';
import type { ExperimentTrack, Locale } from '@/i18n/types';

interface ExperimentsCatalogProps {
  locale: Locale;
  copy: LabsUiCopy;
}

const TRACK_ORDER: ExperimentTrack[] = ['rag', 'harness', 'evals', 'llm-ops'];

export function ExperimentsCatalog({ locale, copy }: ExperimentsCatalogProps) {
  const [activeTrack, setActiveTrack] = React.useState<'all' | ExperimentTrack>('all');
  const [query, setQuery] = React.useState('');

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramTrack = params.get('track') as ExperimentTrack | null;
    if (paramTrack && TRACK_ORDER.includes(paramTrack)) {
      setActiveTrack(paramTrack);
    }
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return LAB_EXPERIMENTS.filter((exp) => {
      if (activeTrack !== 'all' && exp.track !== activeTrack) return false;
      if (!q) return true;
      const haystack = [
        exp.id,
        exp.title[locale],
        exp.summary[locale],
        ...exp.stack,
        copy.tracks[exp.track].label,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [activeTrack, query, locale, copy.tracks]);

  return (
    <div className="space-y-6">
      {/* Filter toolbar */}
      <div className="zav-card flex flex-col gap-3 rounded-[12px] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter experiments by track"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setActiveTrack('all')}
            className={cn(
              'rounded-[8px] border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
              activeTrack === 'all'
                ? 'border-[#111315] bg-[#111315] text-white'
                : 'border-[#E2E7EE] bg-[#F6F8FA] text-[#525B66] hover:border-[#C7D0DC] hover:text-[#111315]'
            )}
          >
            {copy.experimentsPage.allTracks} ({LAB_EXPERIMENTS.length})
          </button>
          {TRACK_ORDER.map((track) => {
            const count = LAB_EXPERIMENTS.filter((e) => e.track === track).length;
            return (
              <button
                key={track}
                type="button"
                onClick={() => setActiveTrack(track)}
                className={cn(
                  'rounded-[8px] border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
                  activeTrack === track
                    ? 'border-[#007F99] bg-[#007F99] text-white'
                    : 'border-[#E2E7EE] bg-white text-[#525B66] hover:border-[#111315] hover:text-[#111315]'
                )}
              >
                {copy.tracks[track].label} ({count})
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#525B66]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={copy.experimentsPage.searchPlaceholder}
            aria-label={copy.experimentsPage.searchPlaceholder}
            className="h-9 w-full rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] pl-9 pr-3 text-xs text-[#111315] placeholder:text-[#525B66] focus:border-[#007F99] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Results list */}
      {filtered.length === 0 ? (
        <div className="zav-card rounded-[12px] p-10 text-center">
          <p className="text-sm text-[#525B66]">{copy.experimentsPage.emptyState}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filtered.map((exp) => (
            <article
              key={exp.id}
              className="zav-card zav-card-interactive flex flex-col rounded-[12px] overflow-hidden"
            >
              <div className="flex flex-1 flex-col p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="mono">{exp.id}</Badge>
                    <Badge variant="accent">{copy.tracks[exp.track].short}</Badge>
                    <span
                      className={cn(
                        'rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em]',
                        exp.dataSource === 'measured'
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#0F7B55]'
                          : 'border-[#E2E7EE] bg-[#F6F8FA] text-[#525B66]'
                      )}
                    >
                      {copy.dataSources[exp.dataSource].badge}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#525B66]">
                    {copy.statuses[exp.status]} · {exp.updatedAt}
                  </span>
                </div>

                <h2 className="mt-3.5 text-[18px] font-bold leading-snug text-[#111315]">
                  <a
                    href={getExperimentPath(exp.slug, locale)}
                    className="transition-colors hover:text-[#007F99]"
                  >
                    {exp.title[locale]}
                  </a>
                </h2>

                <p className="mt-2.5 flex-1 text-[13.5px] leading-relaxed text-[#525B66]">
                  {exp.summary[locale]}
                </p>

                {/* Metrics hairline strip */}
                <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[8px] border border-[#E2E7EE] bg-[#E2E7EE] sm:grid-cols-4">
                  {exp.metrics.map((m) => (
                    <div key={m.label.en} className="bg-[#F6F8FA] px-2.5 py-2">
                      <div className="truncate font-mono text-[10px] uppercase tracking-[0.06em] text-[#525B66]">
                        {m.label[locale]}
                      </div>
                      <div className="mt-0.5 font-mono text-[13px] font-bold text-[#111315] zav-tabular">
                        {m.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Stack tags */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {exp.stack.slice(0, 4).map((tech) => (
                    <span
                      key={tech}
                      className="rounded-[6px] border border-[#E2E7EE] bg-white px-2 py-0.5 font-mono text-[10.5px] text-[#525B66]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#E2E7EE] bg-[#F6F8FA] px-6 py-3">
                <a
                  href={getExperimentPath(exp.slug, locale)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111315] transition-colors hover:text-[#007F99]"
                >
                  <span>{copy.experimentsPage.openCaseStudy}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                {exp.workbenchTab && (
                  <a
                    href={`${getLocalizedPath('workbench', locale)}?tab=${exp.workbenchTab}`}
                    className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[#007F99] hover:underline"
                  >
                    <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                    <span>{copy.experimentsPage.openWorkbench}</span>
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
