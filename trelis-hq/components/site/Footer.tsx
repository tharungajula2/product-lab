import Link from 'next/link';
import { LINKS, SITE_NAME, SITE_TAGLINE } from '@/lib/site';
import { HqLogo } from './Logo';

const linkClass = 'text-ink-muted underline-offset-4 transition-colors hover:text-ink hover:underline';

export function Footer() {
  return (
    <footer className="mt-24 border-t border-hairline">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-6">
        <div className="flex flex-col gap-3">
          <Link href="/" aria-label={`${SITE_NAME}, home`} className="w-fit text-ink">
            <HqLogo className="text-base" title={SITE_NAME} />
          </Link>
          <p className="max-w-xs text-sm text-ink-muted">{SITE_TAGLINE}</p>
        </div>
        <div className="flex flex-col gap-3 text-sm sm:items-end">
          <ul className="flex flex-wrap gap-x-5 gap-y-2">
            <li><Link className={linkClass} href="/builds">Builds</Link></li>
            <li><a className={linkClass} href={`mailto:${LINKS.email}`}>Email</a></li>
            <li><a className={linkClass} href={LINKS.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
            <li><a className={linkClass} href={LINKS.github} target="_blank" rel="noopener noreferrer">GitHub</a></li>
            <li><Link className={linkClass} href={LINKS.myWork}>My work</Link></li>
          </ul>
          <p className="text-ink-faint">
            Bengaluru · Built with{' '}
            <a className={linkClass} href="https://claude.com/claude-code" target="_blank" rel="noopener noreferrer">
              Claude Code
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
