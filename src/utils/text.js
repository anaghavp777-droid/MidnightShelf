import { File, Paths } from 'expo-file-system';

const running = new Map(); // in-flight downloads deduplicated by book id

async function fetchText(url, tries = 3) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`Server replied ${res.status}`);
    return await res.text();
  } catch (e) {
    if (tries > 1) return fetchText(url, tries - 1);
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function getBookText(id) {
  if (!running.has(id)) {
    const job = (async () => {
      const file = new File(Paths.document, `book-${id}.txt`);
      if (file.exists) return file.text();
      const text = await fetchText(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`);
      if (!text.includes('*** START OF')) throw new Error('Unexpected book file');
      try {
        file.create();
        file.write(text);
      } catch {
        // Ignore cache write errors; keep the downloaded text for this session
      }
      return text;
    })().finally(() => running.delete(id));
    running.set(id, job);
  }
  return running.get(id);
}

// Detect short chapter/section headings so they render as styled ornamental headers
export function isHeading(line) {
  const t = line.trim();
  if (!t || t.length > 72) return false;
  if (/^(chapter|book|part|letter|stave|act|scene|epilogue|prologue|preface|contents|introduction)\b/i.test(t) && t.length <= 64) {
    return true;
  }
  if (/^[IVXLCDM]+\.?(\s+[A-Z0-9 ,'"’:;—-]+)?$/.test(t) && t.length <= 54) {
    return true;
  }
  const letters = t.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && !/[.!?]$/.test(t) && t.length <= 52) {
    return true;
  }
  return false;
}

// Split a Gutenberg paragraph into plain & italic runs (converting _italics_ properly)
export function parseInlineRuns(text) {
  const parts = [];
  const regex = /_([^_\n]{1,180})_/g;
  let lastIndex = 0;
  let match;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), italic: false });
    }
    parts.push({ text: match[1], italic: true });
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), italic: false });
  }
  return parts.length ? parts : [{ text, italic: false }];
}

// Strip Project Gutenberg boilerplate, clean whitespace, and return structured paragraphs
export function parseBookParagraphs(rawText) {
  let text = rawText.replace(/\r\n/g, '\n');
  const startMarker = text.indexOf('*** START OF');
  if (startMarker >= 0) {
    const afterLine = text.indexOf('\n', startMarker);
    if (afterLine >= 0) text = text.slice(afterLine + 1);
  }
  const endMarker = text.indexOf('*** END OF');
  if (endMarker >= 0) text = text.slice(0, endMarker);

  return text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter((p) => p.length > 0 && !/^\[illustration/i.test(p) && !/^\*{3,}$/.test(p));
}

// Fixed-size pages, independent of the screen. Saved and synced page numbers use these,
// so a place means the same thing on every device. See paginate.js for the pages on screen.
export function paginateParagraphs(paragraphs, charsPerPage = 1050, maxParas = 8) {
  const pages = [{ kind: 'cover', items: [] }]; // Page 0 is always the illustrated frontispiece cover page
  let current = [];
  let chars = 0;
  let chapter = '';

  const flush = () => {
    if (current.length > 0) {
      pages.push({ kind: 'text', items: current, chapter });
      current = [];
      chars = 0;
    }
  };

  for (let i = 0; i < paragraphs.length; i += 1) {
    const raw = paragraphs[i];
    const heading = isHeading(raw);

    // Start a clean page if a major chapter heading arrives after substantial content
    if (heading && /^(chapter|book|part|letter|stave)\b/i.test(raw) && chars > 350) {
      flush();
    }

    const weight = raw.length + (heading ? 120 : 60);
    if (current.length > 0 && (chars + weight > charsPerPage || current.length >= maxParas)) {
      flush();
    }

    if (heading && raw.length <= 56) {
      chapter = raw;
    }

    current.push({ text: raw, heading, index: i });
    chars += weight;
  }
  flush();

  return pages;
}
