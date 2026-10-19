'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Menu, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { NAV, NOTES_NAV, SITE_NAME, WRITING_NAV, type NavItem } from '@/lib/site';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { usePalette } from './palette-store';

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SearchButton({ className }: { className?: string }) {
  const setOpen = usePalette((s) => s.setOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label="Search pages, notes and headings"
      aria-keyshortcuts="Control+K Meta+K"
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-full border border-hairline bg-surface-raised/60 pr-2 pl-3 text-sm text-ink-muted transition-colors hover:border-hairline-strong hover:text-ink',
        className,
      )}
    >
      <Search className="size-4" aria-hidden />
      <span className="hidden md:inline">Search</span>
      <kbd className="hidden rounded-md border border-hairline px-1.5 font-mono text-[11px] leading-5 text-ink-faint md:inline">
        Ctrl K
      </kbd>
    </button>
  );
}

export function Header({ showNotes, showWriting }: { showNotes: boolean; showWriting: boolean }) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const nav: NavItem[] = [...NAV, ...(showNotes ? [NOTES_NAV] : []), ...(showWriting ? [WRITING_NAV] : [])];

  // Close the mobile menu on navigation and on Escape.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenuOpen(false);
  }
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  // Note pages on phones: the header slides away while reading down and comes back on the way up.
  const autoHide = /^\/notes\/[^/]+/.test(pathname);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (!autoHide) return;
    const mq = window.matchMedia('(max-width: 1023px)');
    let lastY = window.scrollY;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        const dy = y - lastY;
        if (Math.abs(dy) < 6) return;
        lastY = y;
        setHidden(mq.matches && dy > 0 && y > 120);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      setHidden(false);
    };
  }, [autoHide]);
  const isHidden = autoHide && hidden && !menuOpen;
  useEffect(() => {
    document.documentElement.dataset.headerHidden = String(isHidden);
  }, [isHidden]);

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full border-b border-hairline bg-canvas/85 backdrop-blur-md transition-transform duration-300 supports-[backdrop-filter]:bg-canvas/70 motion-reduce:transition-none',
        isHidden && '-translate-y-full',
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label={`${SITE_NAME}, home`} className="rounded-md text-ink transition-opacity hover:opacity-80">
          <Logo className="text-[15px] sm:text-base" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 sm:flex">
          {nav.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative rounded-full px-3 py-1.5 text-sm font-medium transition-colors',
                  active ? 'text-ink' : 'text-ink-muted hover:text-ink',
                )}
              >
                {item.label}
                {active ? <span aria-hidden className="absolute inset-x-3 -bottom-[13px] h-[2px] rounded-full bg-gold-mark" /> : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <SearchButton />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            className="inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink sm:hidden"
          >
            {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav id="mobile-menu" aria-label="Main" className="tg-fade-up border-t border-hairline bg-canvas px-4 pt-2 pb-5 sm:hidden">
          <ul className="flex flex-col">
            {nav.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between border-b border-hairline-faint py-3.5 font-display text-2xl',
                      active ? 'text-ink' : 'text-ink-muted',
                    )}
                  >
                    {item.label}
                    {active ? <span aria-hidden className="size-2 rounded-full bg-gold-mark" /> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}
