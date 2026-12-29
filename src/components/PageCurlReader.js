import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { parseInlineRuns } from '../utils/text';
import {
  HEADING_LINE, loadBook, pageOfPlace, paginateToFit, PARAGRAPH_GAP,
} from '../utils/paginate';
import { api, USER } from '../utils/api';
import Pager from './Pager';
import ReaderPanel from './ReaderPanel';
import Scrubber from './Scrubber';

const HEADER_H = 44;
const FOLIO_H = 34;
const MAX_TEXT_WIDTH = 680; // longer lines are tiring to read on tablets
const sideMargin = (width) => Math.max(width < 340 ? 18 : 26, (width - MAX_TEXT_WIDTH) / 2);
const PREFS_KEY = 'readerPrefs';
const LINE_HEIGHTS = { Compact: 1.48, Normal: 1.66, Airy: 1.88 };

export const READER_THEMES = {
  Night: { bg: '#121017', paper: '#181520', paperEdge: '#272233', ink: '#E2DCD0', muted: '#9A90A6', accent: '#E4B85B', chrome: '#0E0C13F2', border: '#322B42', isDark: true },
  Candle: { bg: '#1C1410', paper: '#241914', paperEdge: '#39271E', ink: '#EEDCC2', muted: '#B59B7F', accent: '#E9AE63', chrome: '#18100CF2', border: '#443025', isDark: true },
  Sepia: { bg: '#DFCFAF', paper: '#F4E9D2', paperEdge: '#D5C39F', ink: '#3C2D1C', muted: '#7A6247', accent: '#8B4A21', chrome: '#E9D9BBF2', border: '#CBB692', isDark: false },
  Paper: { bg: '#E8E6E1', paper: '#FAF9F6', paperEdge: '#DDD9D0', ink: '#1E1D1B', muted: '#6E6B64', accent: '#8A1F2E', chrome: '#F4F2EDF2', border: '#DCD8CF', isDark: false },
};
const onAccent = (t) => (t.isDark ? '#14101C' : '#FAF6EE');

const renderRuns = (runs) => runs.map((r, i) => (
  <Text key={i} style={r.italic ? s.italic : undefined}>{r.text}</Text>
));

function FormattedParagraph({ text, style, accent, dropCap }) {
  const useCap = dropCap && text.length > 40 && /^[A-Za-z“"']/.test(text);
  const first = useCap && /^[“"']/.test(text) ? 1 : 0;
  const runs = useMemo(
    () => parseInlineRuns(useCap ? text.slice(first + 1) : text),
    [text, useCap, first],
  );
  if (!useCap) return <Text style={style} textBreakStrategy="simple">{renderRuns(runs)}</Text>;
  return (
    <Text style={style} textBreakStrategy="simple">
      {first ? <Text style={{ color: accent }}>{text[0]}</Text> : null}
      <Text style={{ fontSize: style.fontSize * 1.95, lineHeight: style.fontSize * 1.65, fontWeight: '700', color: accent, fontFamily: 'serif' }}>
        {text[first]}
      </Text>
      {renderRuns(runs)}
    </Text>
  );
}

const BookPageSheet = memo(function BookPageSheet({
  pageData, pageIndex, totalPages, item, t, fontSize, lineHeight, width, height, totalWords, onTap, onStartReading,
}) {
  // Pages are laid out to fit. If a device's font runs larger than expected, let that page scroll.
  const [tooTall, setTooTall] = useState(false);
  const bodyHeight = height - HEADER_H - FOLIO_H;
  if (pageData.kind === 'cover') {
    const minutes = Math.max(1, Math.round(totalWords / 240));
    const hrs = Math.floor(minutes / 60);
    const est = hrs > 0 ? `${hrs}h ${minutes % 60}m read` : `${minutes} min read`;
    const rule = <View style={[s.frontRule, { backgroundColor: `${t.accent}66` }]} />;
    return (
      <View style={[s.sheet, { backgroundColor: t.paper }]}>
        <View style={[s.spineShadow, { backgroundColor: t.isDark ? '#00000066' : '#6A533926' }]} />
        <ScrollView contentContainerStyle={s.coverContent} showsVerticalScrollIndicator={false}>
          <Text style={[s.frontGenre, { color: t.accent }]}>✦  {item.genre.toUpperCase()}  ✦</Text>
          <View style={[s.plate, { width: Math.min(188, height * 0.36, width * 0.5) }, { borderColor: `${t.accent}88`, backgroundColor: item.color || t.bg }]}>
            {item.art && <Image source={item.art} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />}
            <View style={[s.plateInner, { borderColor: `${t.accent}66` }]} />
          </View>
          <Text style={[s.frontTitle, { color: t.ink }]}>{item.title}</Text>
          <Text style={[s.frontAuthor, { color: t.accent }]}>by {item.author}</Text>
          <View style={s.ruleWrap}>
            {rule}
            <Text style={{ color: t.accent, fontSize: 10 }}>◆</Text>
            {rule}
          </View>
          {Boolean(item.blurb) && <Text style={[s.blurb, { color: t.muted }]}>{item.blurb}</Text>}
          <Text style={[s.frontMeta, { color: t.muted }]}>{totalPages - 1} pages at this text size  •  {est}</Text>
          <Pressable onPress={onStartReading} style={[s.beginBtn, { backgroundColor: t.accent }]}>
            <Text style={[s.beginText, { color: onAccent(t) }]}>Turn to Page 1  →</Text>
          </Pressable>
          <Text style={[s.hint, { color: t.muted }]}>Swipe, or tap the page edges, to turn • Tap the middle for controls</Text>
        </ScrollView>
      </View>
    );
  }

  const firstPara = pageData.items.findIndex((b) => !b.heading);
  const margin = { paddingHorizontal: sideMargin(width) };
  const rule = <View style={[s.headingRule, { backgroundColor: `${t.accent}55` }]} />;
  return (
    <Pressable onPress={onTap} style={[s.sheet, { backgroundColor: t.paper }]}>
      <View style={[s.spineShadow, { backgroundColor: t.isDark ? '#00000055' : '#6A533920' }]} />
      <View style={[s.header, margin]}>
        <Text style={[s.headerText, { color: t.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{item.title}</Text>
        {pageData.chapter ? (
          <Text style={[s.headerText, { color: t.accent }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{pageData.chapter}</Text>
        ) : null}
      </View>
      <ScrollView
        style={{ height: bodyHeight, flexGrow: 0 }}
        contentContainerStyle={margin}
        scrollEnabled={tooTall}
        onContentSizeChange={(_, h) => setTooTall(h - PARAGRAPH_GAP > bodyHeight + 2)}
        showsVerticalScrollIndicator={false}
      >
        {pageData.items.map((block, idx) => (block.heading ? (
          <View key={idx} style={s.headingBlock}>
            {rule}
            <Text style={[s.chapter, { color: t.accent }]}>{block.text.replace(/_/g, '')}</Text>
            {rule}
          </View>
        ) : (
          <FormattedParagraph
            key={idx}
            text={block.text}
            accent={t.accent}
            dropCap={pageIndex === 1 && idx === firstPara}
            style={{ color: t.ink, fontSize, lineHeight, fontFamily: 'serif', marginBottom: block.ends ? PARAGRAPH_GAP : 0 }}
          />
        )))}
      </ScrollView>
      <View style={s.folio}>
        <Text style={[s.folioText, { color: t.muted }]} maxFontSizeMultiplier={1.2}>—  {pageIndex}  —</Text>
      </View>
    </Pressable>
  );
});

const readJson = (key) => AsyncStorage.getItem(key).then((raw) => (raw ? JSON.parse(raw) : null)).catch(() => null);

const timeLeft = (words) => {
  const minutes = Math.round(words / 240);
  if (minutes < 1) return 'almost done';
  return minutes < 60 ? `${minutes} min left` : `${Math.floor(minutes / 60)}h ${minutes % 60}m left`;
};

export default function PageCurlReader({ item, onBack, theme, setTheme, onProgress, onChrome }) {
  const [book, setBook] = useState(null);
  const [place, setPlace] = useState({ para: -1, offset: 0 }); // what the reader is reading, whatever the layout
  const [marks, setMarks] = useState([]);
  const [box, setBox] = useState(null); // size of one page on this screen
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [spacing, setSpacing] = useState('Normal');
  const [showChrome, setShowChrome] = useState(true);
  const [autoHide, setAutoHide] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const [preview, setPreview] = useState(null); // page under the finger while scrubbing
  const [chrome] = useState(() => new Animated.Value(1));
  const pager = useRef(null);
  const { width: screenW, fontScale } = useWindowDimensions();
  const t = READER_THEMES[theme] || READER_THEMES.Night;
  const lineHeight = Math.round(fontSize * LINE_HEIGHTS[spacing]);

  // Load the text, saved place, bookmarks and text settings together so the first layout is the right one
  useEffect(() => {
    let active = true;
    Promise.all([
      loadBook(item.id),
      AsyncStorage.getItem(`page:${item.id}`).catch(() => null),
      readJson(`place:${item.id}`),
      readJson(`marks:${item.id}`),
      readJson(PREFS_KEY),
    ])
      .then(([loaded, savedPage, exact, savedMarks, prefs]) => {
        if (!active) return;
        if (typeof prefs?.fontSize === 'number') setFontSize(prefs.fontSize);
        if (LINE_HEIGHTS[prefs?.spacing]) setSpacing(prefs.spacing);
        if (READER_THEMES[prefs?.theme]) setTheme(prefs.theme);
        const number = Math.min(Math.max(0, Number(savedPage) || 0), loaded.savedPages.length - 1);
        // Use the exact place unless another device has since moved the synced page number
        setPlace(exact && exact.page === number ? { para: exact.para, offset: exact.offset } : loaded.savedPages[number].start);
        setMarks(Array.isArray(savedMarks) ? savedMarks : []);
        setBook(loaded);
      })
      .catch((e) => active && setError(e.message));
    return () => { active = false; };
  }, [item.id, attempt, setTheme]);

  const pages = useMemo(() => {
    if (!book || !box) return null;
    return paginateToFit(book.paragraphs, {
      width: box.width - sideMargin(box.width) * 2,
      height: box.height - HEADER_H - FOLIO_H,
      fontSize,
      lineHeight,
      fontScale,
      chapters: book.chapters,
    });
  }, [book, box, fontSize, lineHeight, fontScale]);

  const page = pages ? pageOfPlace(pages, place) : 0;
  const last = pages ? pages.length - 1 : 0;
  const savedPage = book ? pageOfPlace(book.savedPages, place) : 0;
  const ratio = !book || !pages ? 0 : page === last ? 1 : savedPage / Math.max(1, book.savedPages.length - 1);

  // Save on this phone straight away, and tell the server once the reader pauses
  useEffect(() => {
    if (!book || !pages) return undefined;
    AsyncStorage.multiSet([
      [`page:${item.id}`, String(savedPage)],
      [`place:${item.id}`, JSON.stringify({ ...place, page: savedPage })],
    ]).catch(() => {});
    onProgress?.(item.id, ratio);
    return undefined;
  }, [book, pages, place, savedPage, ratio, item.id, onProgress]);

  const synced = useRef(null);
  const pending = useRef(null);
  useEffect(() => {
    if (!book) return undefined;
    if (synced.current === null) synced.current = savedPage;
    if (synced.current === savedPage) return undefined;
    pending.current = savedPage;
    const timer = setTimeout(() => {
      synced.current = savedPage;
      pending.current = null;
      api(`/users/${USER}/progress/${item.id}`, 'PUT', { page: savedPage });
    }, 800);
    return () => clearTimeout(timer);
  }, [book, savedPage, item.id]);
  useEffect(() => () => {
    if (pending.current !== null) api(`/users/${USER}/progress/${item.id}`, 'PUT', { page: pending.current });
  }, [item.id]);

  // Controls fade out of the way, both when tapped away and shortly after opening a book
  useEffect(() => {
    Animated.timing(chrome, { toValue: showChrome ? 1 : 0, duration: 200, useNativeDriver: true }).start();
    onChrome?.(showChrome);
  }, [showChrome, chrome, onChrome]);
  useEffect(() => {
    if (!pages || !autoHide || !showChrome || showSettings || showPanel || preview !== null || page === 0) return undefined;
    const timer = setTimeout(() => {
      setShowChrome(false);
      setAutoHide(false);
    }, 3500);
    return () => clearTimeout(timer);
  }, [pages, autoHide, showChrome, showSettings, showPanel, preview, page]);

  const handleSettle = useCallback((index) => {
    // Keep the exact place if it is already on this page, so changing text size never drifts
    setPlace((now) => (pageOfPlace(pages, now) === index ? now : pages[index].start));
  }, [pages]);
  const handleDrag = useCallback(() => {
    setShowChrome(false);
    setShowSettings(false);
    setAutoHide(false);
  }, []);
  const turn = (step) => pager.current?.turn(page, step);
  const jumpTo = (target) => pager.current?.jump(target);

  const pageRef = useRef(0);
  useEffect(() => { pageRef.current = page; }, [page]);
  const handleTap = useCallback((evt) => {
    const x = evt.nativeEvent.pageX;
    if (x < screenW * 0.22) pager.current?.turn(pageRef.current, -1);
    else if (x > screenW * 0.78) pager.current?.turn(pageRef.current, 1);
    else {
      setShowSettings(false);
      setAutoHide(false);
      setShowChrome((v) => !v);
    }
  }, [screenW]);
  const startReading = useCallback(() => pager.current?.turn(0, 1), []);

  const totalWords = book?.totalWords || 0;
  const totalPages = last + 1;
  const renderPage = useCallback((pageData, index) => (
    <BookPageSheet
      pageData={pageData}
      pageIndex={index}
      totalPages={totalPages}
      item={item}
      t={t}
      fontSize={fontSize}
      lineHeight={lineHeight}
      width={box.width}
      height={box.height}
      totalWords={totalWords}
      onTap={handleTap}
      onStartReading={startReading}
    />
  ), [totalPages, item, t, fontSize, lineHeight, box, totalWords, handleTap, startReading]);

  const savePrefs = (next) => {
    AsyncStorage.setItem(PREFS_KEY, JSON.stringify({ fontSize, spacing, theme, ...next })).catch(() => {});
  };
  const changeFontSize = (delta) => {
    const next = Math.min(30, Math.max(14, fontSize + delta));
    setFontSize(next);
    savePrefs({ fontSize: next });
  };

  const saveMarks = (next) => {
    setMarks(next);
    AsyncStorage.setItem(`marks:${item.id}`, JSON.stringify(next)).catch(() => {});
  };
  const pageMarks = pages ? marks.filter((m) => pageOfPlace(pages, m.place) === page) : [];
  const toggleMark = () => {
    if (!pages || page === 0) return;
    if (pageMarks.length) {
      saveMarks(marks.filter((m) => !pageMarks.includes(m)));
      return;
    }
    const words = (pages[page].items.find((b) => !b.heading) || pages[page].items[0]).text;
    const mark = { place: pages[page].start, title: words.replace(/_/g, '').slice(0, 90) };
    saveMarks([...marks, mark].sort((a, b) => a.place.para - b.place.para || a.place.offset - b.place.offset));
  };

  const chapters = book?.chapters || [];
  const chapterAt = (target) => (pages
    ? chapters.reduce((found, c, i) => (pageOfPlace(pages, c.place) <= target ? i : found), -1)
    : -1);
  const shownPage = preview ?? page;
  const shownChapter = showChrome ? chapters[chapterAt(shownPage)]?.title : '';

  const option = (label, active, onPress, name) => (
    <Pressable key={label} onPress={onPress} hitSlop={6} accessibilityRole="button" accessibilityLabel={name || label}
      style={[s.smallPill, { borderColor: active ? t.accent : t.border }, active && { backgroundColor: t.accent }]}>
      <Text style={{ color: active ? onAccent(t) : t.ink, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  const settingRow = (label, controls) => (
    <View style={s.settingRow}>
      <Text style={[s.settingLabel, { color: t.muted }]}>{label}</Text>
      <View style={s.settingControls}>{controls}</View>
    </View>
  );
  const nav = (label, step, disabled) => (
    <Pressable onPress={() => turn(step)} disabled={disabled} hitSlop={8} style={[s.navBtn, disabled && s.disabled]}>
      <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </Pressable>
  );
  const slide = (from) => ({
    opacity: chrome,
    transform: [{ translateY: chrome.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }],
  });
  const touch = showChrome ? 'auto' : 'none';

  return (
    <View style={[s.fill, { backgroundColor: t.bg }]}>
      <View style={s.stage}>
        <View style={[s.paperEdge, { left: 4, backgroundColor: t.paperEdge }]} />
        <View style={[s.paperEdge, { right: 4, backgroundColor: t.paperEdge }]} />
        <View
          style={[s.frame, { backgroundColor: t.paper }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setBox((b) => (b && b.width === width && b.height === height ? b : { width, height }));
          }}
        >
          {pages ? (
            <Pager
              key={`${box.width}x${box.height}-${fontSize}-${lineHeight}-${fontScale}`}
              ref={pager}
              pages={pages}
              width={box.width}
              height={box.height}
              initialPage={page}
              renderPage={renderPage}
              onSettle={handleSettle}
              onDrag={handleDrag}
            />
          ) : (
            <View style={s.center}>
              {error ? (
                <>
                  <Text style={[s.msg, { color: t.ink }]}>Couldn’t download this book. {error}</Text>
                  <Pressable onPress={() => { setError(''); setAttempt((a) => a + 1); }} style={[s.pill, { borderColor: t.accent }]}>
                    <Text style={{ color: t.accent, fontWeight: '700' }}>Try again</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <ActivityIndicator size="large" color={t.accent} />
                  <Text style={[s.msg, { color: t.ink }]}>Opening & binding book pages…</Text>
                </>
              )}
            </View>
          )}
        </View>
      </View>

      <Animated.View pointerEvents={touch} style={[s.topBar, { backgroundColor: t.chrome, borderBottomColor: t.border }, slide(-24)]}>
        <Pressable onPress={onBack} hitSlop={8} style={[s.pill, { borderColor: `${t.accent}88` }]}>
          <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13 }}>‹ Shelf</Text>
        </Pressable>
        <View style={s.titleWrap}>
          <Text style={[s.topTitle, { color: t.ink }]} numberOfLines={1}>{item.title}</Text>
          <Text style={{ color: t.muted, fontSize: 10.5 }} numberOfLines={1}>{item.author}</Text>
        </View>
        {pages && option('☰', false, () => { setShowSettings(false); setShowPanel(true); }, 'Chapters and bookmarks')}
        {pages && page > 0 && option(pageMarks.length ? '★' : '☆', pageMarks.length > 0, toggleMark, pageMarks.length ? 'Remove bookmark' : 'Bookmark this page')}
        {option('Aa', showSettings, () => setShowSettings((v) => !v), 'Text settings')}
      </Animated.View>

      {showChrome && showSettings && (
        <View style={[s.tray, { backgroundColor: t.chrome, borderColor: t.border }]}>
          {settingRow('Size', [
            option('A−', false, () => changeFontSize(-2), 'Smaller text'),
            <Text key="size" style={{ color: t.accent, fontWeight: '700' }}>{fontSize}</Text>,
            option('A+', false, () => changeFontSize(2), 'Larger text'),
          ])}
          {settingRow('Spacing', Object.keys(LINE_HEIGHTS).map((name) => option(name, spacing === name, () => {
            setSpacing(name);
            savePrefs({ spacing: name });
          })))}
          {settingRow('Paper', Object.keys(READER_THEMES).map((name) => option(name, theme === name, () => {
            setTheme(name);
            savePrefs({ theme: name });
          })))}
        </View>
      )}

      {pages && (
        <Animated.View pointerEvents={touch} style={[s.bottomBar, { backgroundColor: t.chrome, borderTopColor: t.border }, slide(24)]}>
          <View style={s.bottomInner}>
            {Boolean(shownChapter) && <Text style={[s.chapterNow, { color: t.muted }]} numberOfLines={1}>{shownChapter}</Text>}
            <Scrubber page={page} last={last} onPreview={setPreview} onJump={jumpTo} t={t} />
            <View style={s.navRow}>
              {nav('‹ Prev', -1, page <= 0)}
              <View style={s.center2}>
                <Text style={[s.pageCount, { color: t.ink }]}>{shownPage === 0 ? 'Cover' : `${shownPage} / ${last}`}</Text>
                <Text style={{ color: t.muted, fontSize: 10.5 }}>
                  {Math.round(ratio * 100)}% read  •  {timeLeft(totalWords * (1 - ratio))}
                </Text>
              </View>
              {nav('Next ›', 1, page >= last)}
            </View>
          </View>
        </Animated.View>
      )}

      {pages && (
        <ReaderPanel
          visible={showPanel}
          onClose={() => setShowPanel(false)}
          chapters={chapters}
          marks={marks}
          currentChapter={showPanel ? chapterAt(page) : -1}
          pageOf={(p) => pageOfPlace(pages, p)}
          onSelect={(p) => {
            setShowPanel(false);
            jumpTo(pageOfPlace(pages, p));
          }}
          onRemove={(row) => saveMarks(marks.filter((m) => m !== row))}
          t={t}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  center2: { alignItems: 'center' },
  msg: { textAlign: 'center', marginVertical: 14, fontFamily: 'serif', fontSize: 16 },
  stage: { flex: 1, paddingHorizontal: 9, paddingVertical: 6 },
  paperEdge: { position: 'absolute', top: 12, bottom: 12, width: 6, borderRadius: 4 },
  frame: { flex: 1, borderRadius: 6, overflow: 'hidden', elevation: 12 },
  sheet: { flex: 1 },
  spineShadow: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 12, zIndex: 2 },
  header: { height: HEADER_H, flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingTop: 14 },
  headerText: { fontSize: 10.5, fontFamily: 'serif', letterSpacing: 0.6, flexShrink: 1 },
  headingBlock: { alignItems: 'center', marginTop: 10, marginBottom: 18 },
  headingRule: { width: 48, height: 1, marginVertical: 7 },
  chapter: { fontFamily: 'serif', fontWeight: '700', fontSize: 17, lineHeight: HEADING_LINE, letterSpacing: 1, textAlign: 'center' },
  italic: { fontStyle: 'italic' },
  folio: { height: FOLIO_H, alignItems: 'center', justifyContent: 'center' },
  folioText: { fontSize: 11.5, fontFamily: 'serif', letterSpacing: 1 },
  coverContent: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 68, paddingBottom: 110 },
  frontGenre: { fontSize: 10.5, letterSpacing: 2.2, fontWeight: '700', marginBottom: 18 },
  plate: { aspectRatio: 0.67, borderRadius: 6, borderWidth: 1.5, overflow: 'hidden', elevation: 14, marginBottom: 24 },
  plateInner: { position: 'absolute', top: 7, right: 7, bottom: 7, left: 7, borderWidth: 0.8, borderRadius: 2 },
  frontTitle: { fontSize: 28, fontFamily: 'serif', fontWeight: '700', textAlign: 'center', lineHeight: 34 },
  frontAuthor: { fontSize: 15, fontFamily: 'serif', fontStyle: 'italic', marginTop: 6 },
  ruleWrap: { flexDirection: 'row', alignItems: 'center', gap: 10, width: 150, marginVertical: 16 },
  frontRule: { flex: 1, height: 1 },
  blurb: { fontSize: 14, fontFamily: 'serif', textAlign: 'center', lineHeight: 22, paddingHorizontal: 8 },
  frontMeta: { fontSize: 12, marginTop: 14 },
  beginBtn: { marginTop: 22, paddingHorizontal: 24, paddingVertical: 11, borderRadius: 24 },
  beginText: { fontSize: 13.5, fontWeight: '700' },
  hint: { fontSize: 11.5, marginTop: 14, textAlign: 'center' },
  topBar: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, elevation: 20 },
  titleWrap: { flex: 1, alignItems: 'center' },
  topTitle: { fontSize: 14, fontFamily: 'serif', fontWeight: '700' },
  pill: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  tray: { position: 'absolute', top: 58, right: 14, width: '92%', maxWidth: 440, borderRadius: 14, borderWidth: 1, padding: 14, gap: 12, elevation: 24 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingLabel: { fontSize: 12, fontWeight: '600', width: 52 },
  settingControls: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 7 },
  smallPill: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 5 },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, paddingBottom: 10, elevation: 20 },
  bottomInner: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 8 },
  chapterNow: { fontFamily: 'serif', fontSize: 12, textAlign: 'center' },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  navBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  disabled: { opacity: 0.35 },
  pageCount: { fontFamily: 'serif', fontWeight: '700', fontSize: 13.5 },
});