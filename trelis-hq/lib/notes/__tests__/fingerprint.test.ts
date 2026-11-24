import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getDocumentData, getSortedDocumentsData } from '@/lib/notes/markdown';
import { fingerprintNote, type NoteFingerprint } from '@/lib/notes/fingerprint';

// Notes fingerprint (CLAUDE.md section 3). Only notes listed in the snapshot are checked,
// so a new note never breaks the build. Never update the snapshot to make this pass:
// fix the renderer. To add a new note on purpose, run once:
//   PowerShell:  $env:UPDATE_NOTES_FINGERPRINT='add'; npx vitest run lib/notes
const SNAPSHOT = path.join(__dirname, 'notes-fingerprint.json');

function readSnapshot(): Record<string, NoteFingerprint> {
  if (!fs.existsSync(SNAPSHOT)) return {};
  return JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8'));
}

describe('notes fingerprint', () => {
  if (process.env.UPDATE_NOTES_FINGERPRINT === 'add') {
    it('adds live notes missing from the snapshot', async () => {
      const snapshot = readSnapshot();
      for (const meta of getSortedDocumentsData()) {
        if (snapshot[meta.slug] || meta.fileFormat !== 'md') continue;
        snapshot[meta.slug] = await fingerprintNote(getDocumentData(meta.slug)!.content);
      }
      const sorted = Object.fromEntries(Object.keys(snapshot).sort().map((k) => [k, snapshot[k]]));
      fs.writeFileSync(SNAPSHOT, JSON.stringify(sorted, null, 2) + '\n');
    });
    return;
  }

  const snapshot = readSnapshot();

  it('has a snapshot with at least one note', () => {
    expect(Object.keys(snapshot).length).toBeGreaterThan(0);
  });

  for (const [slug, expected] of Object.entries(snapshot)) {
    it(`${slug} renders with unchanged structure`, async () => {
      const doc = getDocumentData(slug);
      expect(doc, `note "${slug}" is missing or no longer live; slugs never change`).not.toBeNull();
      expect(await fingerprintNote(doc!.content)).toEqual(expected);
    }, 60_000);
  }
});
