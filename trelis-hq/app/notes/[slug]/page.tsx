import { notFound } from 'next/navigation';
import { getDocumentData, getPublicDocumentsData, getSortedDocumentsData } from '@/lib/notes/markdown';
import { extractHeadings, renderMarkdown, stripLeadingDescription } from '@/lib/notes/render';
import { subjectNeighbours } from '@/lib/notes/library';
import { SUBJECT_MAP } from '@/lib/notes/subjects';
import { ReaderChrome } from '@/components/notes/reader/ReaderChrome';
import { ReaderHeader, ReaderPager } from '@/components/notes/reader/ReaderParts';
import { Metadata } from 'next';
import { SITE_NAME } from '@/lib/site';
import 'katex/dist/katex.min.css';

// Every live note renders at its URL, whatever its visibility; only public ones are listed or indexed.
export async function generateStaticParams() {
  const documents = getSortedDocumentsData();
  return documents.map((doc) => ({
    slug: doc.slug,
  }));
}

const DEFAULT_DESCRIPTION = 'Writing on health, fitness, wellness and what I learn along the way.';

function truncateDescription(desc: string, maxLen = 155): string {
  if (!desc || !desc.trim()) {
    return DEFAULT_DESCRIPTION;
  }
  const clean = desc.trim();
  if (clean.length <= maxLen) return clean;
  const truncated = clean.slice(0, maxLen);
  const lastSpace = truncated.lastIndexOf(' ');
  return (lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated) + '…';
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const resolvedParams = await params;
  const doc = getDocumentData(resolvedParams.slug);

  if (!doc) {
    return { title: 'Not Found' };
  }

  const description = truncateDescription(doc.description);
  const publishedTime = doc.created || undefined;
  const modifiedTime = doc.updated || undefined;

  return {
    title: doc.title,
    description,
    ...(doc.visibility !== 'public' && { robots: { index: false, follow: false } }),
    alternates: {
      canonical: `/notes/${resolvedParams.slug}`,
    },
    openGraph: {
      type: 'article',
      siteName: SITE_NAME,
      url: `/notes/${resolvedParams.slug}`,
      title: doc.title,
      description,
      ...(publishedTime && { publishedTime }),
      ...(modifiedTime && { modifiedTime }),
    },
    twitter: {
      card: 'summary_large_image',
      title: doc.title,
      description,
    },
  };
}

function processHtmlNoteContent(rawContent: string): string {
  // 1. Strip outer doctype/html/head/body tags if present
  let clean = rawContent.replace(/<!DOCTYPE[^>]*>/gi, '');
  clean = clean.replace(/<\/?(html|head|body)[^>]*>/gi, '');

  // 2. Strip duplicate chrome elements from standalone HTML files
  clean = clean.replace(/<div\s+id=["'](?:bar|top|rail|idx)["'][^>]*>[\s\S]*?<\/div>/gi, '');
  clean = clean.replace(/<button\s+id=["'](?:toTop|close|count)["'][^>]*>[\s\S]*?<\/button>/gi, '');

  // 3. Scope CSS rules (body, html, :root) to .notes-html-note to prevent style leakage
  clean = clean.replace(/<style[^>]*>([\s\S]*?)<\/style>/gi, (_, css) => {
    const scopedCss = css
      .replace(/body\s*\{/g, '.notes-html-note {')
      .replace(/html\s*\{/g, '.notes-html-note {')
      .replace(/:root\s*\{/g, '.notes-html-note {');
    return `<style>${scopedCss}</style>`;
  });

  // 4. Wrap standalone tables in .table-wrapper for touch scrolling
  clean = clean.replace(/<table(?:\s+[^>]*)?>[\s\S]*?<\/table>/gi, (tableHtml) => {
    if (tableHtml.includes('calc-table')) return tableHtml;
    return `<div class="table-wrapper">${tableHtml}</div>`;
  });

  return clean;
}

export default async function NotePage({ params }: { params: Promise<{ slug: string }> }) {
  const resolvedParams = await params;
  const doc = getDocumentData(resolvedParams.slug);

  if (!doc) {
    notFound();
  }

  const headings = extractHeadings(doc.content);
  // Related links come from public notes only; an unlisted note gets none.
  const { prev, next } = subjectNeighbours(getPublicDocumentsData(), doc.slug);
  const { content, ...meta } = doc;

  const body =
    doc.fileFormat === 'html' ? (
      <div className="notes-html-note w-full min-w-0 max-w-none" dangerouslySetInnerHTML={{ __html: processHtmlNoteContent(content) }} />
    ) : (
      await renderMarkdown(stripLeadingDescription(content, doc.description))
    );

  // Only the slug and headings reach the client; the note itself is server-rendered.
  // .v2-scope keeps the note in its original v2 fonts and colours; the site shell stays Trelis.
  return (
    <div className="v2-scope">
      <ReaderChrome slug={doc.slug} title={doc.title} headings={headings}>
        <ReaderHeader doc={meta} />
        <article className={doc.fileFormat === 'html' ? 'reader-html pt-10' : 'prose pt-10'}>{body}</article>
        <ReaderPager prev={prev} next={next} subject={SUBJECT_MAP[doc.subject].name} />
      </ReaderChrome>
    </div>
  );
}
