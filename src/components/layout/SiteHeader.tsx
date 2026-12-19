import * as React from 'react';
import { Menu } from 'lucide-react';
import { ZavgridLabsLogo } from '@/components/brand/ZavgridLabsLogo';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import {
  detectRouteKey,
  getAlternateLocalePath,
  getLocalizedPath,
} from '@/i18n/routes';
import type { LabsUiCopy } from '@/i18n/content';
import type { Locale, RouteKey } from '@/i18n/types';

interface SiteHeaderProps {
  locale: Locale;
  currentPath: string;
  nav: LabsUiCopy['nav'];
}

export function SiteHeader({ locale, currentPath, nav }: SiteHeaderProps) {
  const [scrolled, setScrolled] = React.useState(false);
  const [scrollProgress, setScrollProgress] = React.useState(0);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const activeRoute = detectRouteKey(currentPath);
  const enHref = getAlternateLocalePath(currentPath, 'en');
  const idHref = getAlternateLocalePath(currentPath, 'id');

  React.useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      setScrollProgress(Math.min(1, Math.max(0, y / maxScroll)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navItems: { key: RouteKey; label: string; href: string }[] = [
    {
      key: 'experiments',
      label: nav.experiments,
      href: getLocalizedPath('experiments', locale),
    },
    {
      key: 'workbench',
      label: nav.workbench,
      href: getLocalizedPath('workbench', locale),
    },
    {
      key: 'notes',
      label: nav.notes,
      href: getLocalizedPath('notes', locale),
    },
    {
      key: 'about',
      label: nav.about,
      href: getLocalizedPath('about', locale),
    },
  ];

  const homeHref = getLocalizedPath('home', locale);
  const aboutHref = getLocalizedPath('about', locale);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 w-full border-b transition-colors duration-200',
        scrolled
          ? 'border-[#E2E7EE] bg-white'
          : 'border-[#E2E7EE] bg-[#F6F8FA] zav-header-grid'
      )}
    >
      {/* 2px Quantum Cyan architectural top rail */}
      <div
        aria-hidden="true"
        className="relative h-[2px] w-full overflow-hidden bg-[#E2E7EE]"
      >
        {scrolled ? (
          <div
            className="h-full bg-[#007F99] transition-[width] duration-75 ease-out"
            style={{ width: `${Math.round(scrollProgress * 100)}%` }}
          />
        ) : (
          <div className="zav-signal-sweep h-full w-40 bg-[#007F99]" />
        )}
      </div>

      <div className="relative mx-auto flex h-[64px] max-w-[1160px] items-center justify-between px-5 sm:px-8">
        <a
          href={homeHref}
          className="rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007F99] focus-visible:ring-offset-2"
          aria-label="Zavgrid Labs Home"
        >
          <ZavgridLabsLogo />
        </a>

        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-2 lg:gap-4 md:absolute md:left-1/2 md:-translate-x-1/2"
        >
          {navItems.map((item) => {
            const isActive = activeRoute === item.key;
            return (
              <a
                key={item.key}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative rounded-[8px] px-3 py-2 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007F99]',
                  isActive
                    ? 'text-[#111315] font-semibold'
                    : 'text-[#525B66] hover:text-[#111315]'
                )}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-3 -bottom-[15px] h-[2px] bg-[#007F99]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <div
            role="group"
            aria-label={nav.switchLangLabel}
            className="inline-flex items-center rounded-[8px] border border-[#E2E7EE] bg-white p-0.5 text-[10.5px] font-semibold"
          >
            <a
              href={enHref}
              hrefLang="en"
              aria-current={locale === 'en' ? 'true' : undefined}
              className={cn(
                'rounded-[6px] px-2 py-0.5 transition-colors',
                locale === 'en'
                  ? 'bg-[#111315] text-white'
                  : 'text-[#525B66] hover:text-[#111315]'
              )}
            >
              EN
            </a>
            <a
              href={idHref}
              hrefLang="id"
              aria-current={locale === 'id' ? 'true' : undefined}
              className={cn(
                'rounded-[6px] px-2 py-0.5 transition-colors',
                locale === 'id'
                  ? 'bg-[#111315] text-white'
                  : 'text-[#525B66] hover:text-[#111315]'
              )}
            >
              ID
            </a>
          </div>

          <Button asChild size="default" className="h-9 px-4 text-[13px] font-semibold">
            <a href={`${aboutHref}#contact`}>{nav.hireCta}</a>
          </Button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <a
            href={locale === 'en' ? idHref : enHref}
            className="inline-flex h-8 items-center rounded-[8px] border border-[#E2E7EE] bg-white px-2.5 text-[11px] font-semibold text-[#111315]"
            aria-label={nav.switchLangLabel}
          >
            {locale === 'en' ? 'ID' : 'EN'}
          </a>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label={nav.menuLabel}>
                <Menu className="h-5 w-5 text-[#111315]" />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetTitle className="sr-only">{nav.menuLabel}</SheetTitle>
              <div className="mt-1 mb-6">
                <ZavgridLabsLogo compact />
              </div>

              <nav
                aria-label={nav.menuLabel}
                className="flex flex-col border-t border-[#E2E7EE] pt-4"
              >
                {navItems.map((item) => {
                  const isActive = activeRoute === item.key;
                  return (
                    <a
                      key={item.key}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex items-center justify-between border-b border-[#E2E7EE] py-3.5 text-[15px] font-medium transition-colors',
                        isActive ? 'text-[#007F99] font-semibold' : 'text-[#111315]'
                      )}
                    >
                      {item.label}
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="h-2 w-2 rounded-[3px] bg-[#007F99]"
                        />
                      )}
                    </a>
                  );
                })}
              </nav>

              <div className="mt-auto space-y-4 border-t border-[#E2E7EE] pt-5">
                <div className="flex items-center justify-between text-xs text-[#525B66]">
                  <span>{locale === 'id' ? 'Bahasa' : 'Language'}</span>
                  <div className="inline-flex rounded-[8px] border border-[#E2E7EE] bg-[#F6F8FA] p-0.5 font-semibold">
                    <a
                      href={enHref}
                      hrefLang="en"
                      className={cn(
                        'rounded-[6px] px-3 py-1',
                        locale === 'en'
                          ? 'bg-[#111315] text-white'
                          : 'text-[#525B66]'
                      )}
                    >
                      EN
                    </a>
                    <a
                      href={idHref}
                      hrefLang="id"
                      className={cn(
                        'rounded-[6px] px-3 py-1',
                        locale === 'id'
                          ? 'bg-[#111315] text-white'
                          : 'text-[#525B66]'
                      )}
                    >
                      ID
                    </a>
                  </div>
                </div>
                <Button asChild className="w-full" size="lg">
                  <a
                    href={`${aboutHref}#contact`}
                    onClick={() => setMobileOpen(false)}
                  >
                    {nav.hireCta}
                  </a>
                </Button>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
