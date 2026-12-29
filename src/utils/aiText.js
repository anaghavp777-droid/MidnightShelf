const EMPHASIS = /\*{1,3}(?!\s)([^*\n]*[^*\s])\*{1,3}|(?<!\w)_{1,3}(?!\s)([^_\n]*[^_\s])_{1,3}(?!\w)/g;

// Turn the AI's light Markdown into paragraphs of { text, em } pieces with no symbols left over
export function parseReply(raw) {
  return String(raw)
    .split(/\n+/)
    .map((line) => line
      .replace(/^\s*#{1,6}\s+/, '')
      .replace(/^\s*[*-]\s+/, '•  ')
      .replace(/`/g, '')
      .trim())
    .filter(Boolean)
    .map((line) => {
      const pieces = [];
      const add = (text, em) => {
        const clean = text.replace(/\*/g, '');
        if (clean) pieces.push({ text: clean, em });
      };
      let end = 0;
      for (const m of line.matchAll(EMPHASIS)) {
        add(line.slice(end, m.index), false);
        add(m[1] ?? m[2], true);
        end = m.index + m[0].length;
      }
      add(line.slice(end), false);
      return pieces;
    })
    .filter((pieces) => pieces.length > 0);
}
