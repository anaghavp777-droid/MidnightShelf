// Fits book text to the actual screen: wraps lines using real serif letter widths,
// then fills each page and splits long paragraphs at line breaks.
// A place in a book is { para, offset }, so it survives any change of text or screen size.
import { getBookText, isHeading, paginateParagraphs, parseBookParagraphs } from './text';

// Noto Serif advance widths for characters 32–126, in thousandths of the font size
const WIDTHS = [
  260, 333, 408, 559, 559, 896, 742, 220, 346, 346, 500, 559, 250, 310, 250, 288, 559, 559, 559,
  559, 559, 559, 559, 559, 559, 559, 286, 286, 559, 559, 559, 500, 921, 705, 654, 614, 727, 623,
  590, 714, 793, 367, 357, 700, 623, 938, 763, 742, 604, 742, 656, 544, 613, 717, 675, 1047, 660,
  625, 592, 360, 288, 360, 559, 459, 577, 563, 614, 492, 614, 535, 369, 538, 635, 320, 300, 585,
  310, 945, 645, 577, 614, 614, 471, 451, 352, 635, 579, 862, 578, 565, 511, 428, 559, 428, 559,
];
const SPECIAL = { '‘': 250, '’': 250, '“': 450, '”': 450, '—': 1000, '–': 500 };
const SAFETY = 1.03; // small allowance for rounding and fonts that differ between devices

export const PARAGRAPH_GAP = 14;
export const HEADING_LINE = 24;
const HEADING_CHROME = 58; // rules and margins around a heading
const MAJOR = /^(chapter|book|part|letter|stave|act|epilogue|prologue|preface)\b/i;

const charWidth = (text, i) => {
  const code = text.charCodeAt(i);
  if (code === 95) return 0; // underscores mark italics and are never drawn
  return WIDTHS[code - 32] ?? SPECIAL[text[i]] ?? 600;
};

// Returns the offset at which each wrapped line starts
export function wrapLines(text, width, fontSize) {
  const max = (width * 1000) / (fontSize * SAFETY);
  const starts = [0];
  let used = 0;
  let breakAt = -1; // start of the current word
  let sinceBreak = 0;
  for (let i = 0; i < text.length; i += 1) {
    const w = charWidth(text, i);
    used += w;
    sinceBreak += w;
    const ch = text[i];
    if (ch === ' ') {
      breakAt = i + 1;
      sinceBreak = 0;
    } else if (used > max) {
      const lineStart = starts[starts.length - 1];
      if (breakAt > lineStart) {
        starts.push(breakAt);
        used = sinceBreak;
      } else if (i > lineStart) {
        starts.push(i);
        used = w;
        sinceBreak = w;
      }
    }
    // Android keeps hyphenated words whole, so only a dash allows a break
    if (ch === '—' && used <= max) {
      breakAt = i + 1;
      sinceBreak = 0;
    }
  }
  return starts;
}

// Keeps _italics_ intact when a paragraph is cut in the middle of them
function sliceText(text, from, to) {
  const underscores = (part) => part.split('_').length - 1;
  let out = text.slice(from, to).trimEnd();
  if (underscores(text.slice(0, from)) % 2) out = `_${out}`;
  if (underscores(out) % 2) out = `${out}_`;
  return out;
}

export function paginateToFit(paragraphs, { width, height, fontSize, lineHeight, fontScale = 1, chapters = [] }) {
  const titles = new Map(chapters.map((c) => [c.place.para, c.title.split(' · ')[0]]));
  const pages = [{ kind: 'cover', items: [], start: { para: -1, offset: 0 } }];
  const line = lineHeight * fontScale;
  let items = [];
  let used = 0;
  let chapter = '';

  const flush = () => {
    if (!items.length) return;
    const { para, offset } = items[0];
    pages.push({ kind: 'text', items, chapter, start: { para, offset } });
    items = [];
    used = 0;
  };
  // The first page has a large opening letter, which needs one extra line
  const space = () => height - used - (pages.length === 1 ? line : 0);

  paragraphs.forEach((text, para) => {
    if (isHeading(text)) {
      const lines = Math.ceil((text.length * 17 * 0.74 * fontScale) / width);
      const tall = HEADING_CHROME + lines * HEADING_LINE * fontScale;
      const startsChapter = MAJOR.test(text) && used > height * 0.35;
      if (items.length && (startsChapter || tall + line * 2 > space())) flush();
      chapter = titles.get(para) ?? chapter;
      items.push({ text, heading: true, para, offset: 0 });
      used += tall;
      return;
    }

    const starts = wrapLines(text, width, fontSize * fontScale);
    let at = 0;
    while (at < starts.length) {
      const left = starts.length - at;
      let take = Math.min(left, Math.floor(space() / line));
      if (left - take === 1 && take > 2) take -= 1; // don't strand a single last line
      if (take < Math.min(2, left) && items.length) {
        flush();
        continue;
      }
      take = Math.max(1, take);
      const from = starts[at];
      const end = at + take < starts.length ? starts[at + take] : text.length;
      const ends = end === text.length;
      items.push({ text: sliceText(text, from, end), heading: false, para, offset: from, ends });
      used += take * line + (ends ? PARAGRAPH_GAP : 0);
      at += take;
      if (!ends) flush();
    }
  });
  flush();
  return pages;
}

export const comparePlaces = (a, b) => a.para - b.para || a.offset - b.offset;

// The last page that starts at or before a place
export function pageOfPlace(pages, place) {
  let low = 0;
  let high = pages.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (comparePlaces(pages[mid].start, place) <= 0) low = mid;
    else high = mid - 1;
  }
  return low;
}

// Chapters are headings followed by real prose, which leaves out the printed table of contents
export function findChapters(paragraphs) {
  const heads = paragraphs.map((text) => isHeading(text));
  const roman = /^[IVXLC]+\.?(\s|$)/;
  const hasProse = (i, stop) => {
    for (let j = i + 1; j < Math.min(paragraphs.length, i + 7); j += 1) {
      if (heads[j] && stop(paragraphs[j])) return false;
      if (!heads[j] && paragraphs[j].length > 160) return true;
    }
    return false;
  };
  const collect = (test) => {
    const found = [];
    paragraphs.forEach((text, para) => {
      if (!heads[para] || !test(text) || !hasProse(para, test)) return;
      const next = heads[para + 1] && !test(paragraphs[para + 1]) ? ` · ${paragraphs[para + 1]}` : '';
      found.push({ title: `${text}${next}`.replace(/_/g, ''), place: { para, offset: 0 } });
    });
    return found;
  };
  const major = collect((text) => MAJOR.test(text) || roman.test(text));
  return major.length > 1 ? major : collect(() => true);
}

export async function loadBook(id) {
  const raw = await getBookText(id);
  const paragraphs = parseBookParagraphs(raw);
  return {
    paragraphs,
    chapters: findChapters(paragraphs),
    // Where each saved/synced page number starts
    savedPages: paginateParagraphs(paragraphs).map((page) => ({
      start: { para: page.items[0]?.index ?? -1, offset: 0 },
    })),
    totalWords: raw.split(/\s+/).length,
  };
}
