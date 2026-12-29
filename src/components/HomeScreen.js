import { memo, useEffect, useMemo, useState } from 'react';
import {
  Animated, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View,
} from 'react-native';
import { Image } from 'expo-image';
import { GENRES, GENRE_META, HERO_ART } from '../data/books';
import { getBookText } from '../utils/text';
import BookCover from './BookCover';

const BG = '#0E0C13';
const SURFACE = '#17141F';
const GOLD = '#E4B85B';
const INK = '#EFE9DC';
const MUTED = '#A89FB5';

const MAX_CONTENT = 1100;

const chunk = (items, size) => {
  const rows = [];
  for (let i = 0; i < items.length; i += size) rows.push(items.slice(i, i + size));
  return rows;
};

// Heart that gives a small bounce when tapped
function FavButton({ title, isFav, onPress }) {
  const [scale] = useState(() => new Animated.Value(1));
  const press = () => {
    scale.setValue(0.6);
    Animated.spring(scale, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    onPress();
  };
  return (
    <Pressable
      onPress={press}
      hitSlop={10}
      style={s.heartBtn}
      accessibilityRole="button"
      accessibilityLabel={isFav ? `Remove ${title} from favourites` : `Add ${title} to favourites`}
    >
      <Animated.Text style={[s.heart, isFav && s.heartActive, { transform: [{ scale }] }]}>{isFav ? '♥' : '♡'}</Animated.Text>
    </Pressable>
  );
}

function ShelfRow({ row, columns, side, onOpen, favs, toggleFav, progressMap }) {
  return (
    <View style={[s.shelfUnit, { paddingHorizontal: side }]}>
      <View style={s.booksRow}>
        {row.map((item) => {
          const isFav = favs.includes(item.id);
          const pct = progressMap[item.id] || 0;
          return (
            <View key={item.id} style={s.bookSlot}>
              <Pressable
                onPress={() => onOpen(item)}
                style={({ pressed }) => [s.bookTap, pressed && s.bookPressed]}
              >
                <BookCover
                  item={item}
                  progress={pct}
                  showRibbon={pct > 0}
                />
              </Pressable>
              <View style={s.bookInfoRow}>
                <View style={s.bookTextCol}>
                  <Text style={s.bookTitle} numberOfLines={2}>{item.title}</Text>
                  <Text style={s.bookTag} numberOfLines={1}>{item.mood || item.author}</Text>
                </View>
                <FavButton title={item.title} isFav={isFav} onPress={() => toggleFav(item.id)} />
              </View>
            </View>
          );
        })}
        {/* Empty slots keep the last row lined up */}
        {Array.from({ length: columns - row.length }, (_, i) => <View key={`gap-${i}`} style={s.bookSlot} />)}
      </View>

      {/* Physical dark walnut bookshelf ledge with subtle brass edge highlight */}
      <View style={s.plankTop} />
      <View style={s.plankFace}>
        <View style={s.plankBrass} />
      </View>
      <View style={s.plankShadow} />
    </View>
  );
}

function HomeScreen({ books, onOpen, favs, toggleFav, last, progressMap }) {
  const [tab, setTab] = useState('All');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const { width, height } = useWindowDimensions();
  const side = Math.max(0, (width - MAX_CONTENT) / 2);
  const columns = Math.max(2, Math.min(6, Math.floor((width - side * 2) / 175)));
  const heroHeight = Math.min(300, Math.max(180, Math.min(height * 0.27, width * 0.6)));
  const inset = { marginHorizontal: side + 18 };
  const [scrollY] = useState(() => new Animated.Value(0));
  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true }),
    [scrollY],
  );
  // The hero picture drifts more slowly than the page
  const heroShift = scrollY.interpolate({ inputRange: [0, heroHeight], outputRange: [0, heroHeight * 0.4], extrapolate: 'clamp' });

  // Quietly prefetch book texts for the active shelf (or top shelf when on All)
  useEffect(() => {
    let active = true;
    const targets = tab === 'All'
      ? books.slice(0, 4)
      : tab === 'Favourites'
        ? books.filter((b) => favs.includes(b.id))
        : books.filter((b) => b.genre === tab);
    (async () => {
      for (const b of targets) {
        if (!active) return;
        await getBookText(b.id).catch(() => {});
      }
    })();
    return () => { active = false; };
  }, [tab, books, favs]);

  const featured = useMemo(() => {
    if (last) {
      const found = books.find((b) => b.id === last);
      if (found) return { book: found, continuing: true };
    }
    return { book: books[0] || null, continuing: false };
  }, [books, last]);

  const filtered = useMemo(() => {
    return books.filter((b) => {
      if (q) {
        return `${b.title} ${b.author} ${b.genre} ${b.blurb || ''} ${b.mood || ''}`
          .toLowerCase()
          .includes(q);
      }
      if (tab === 'All') return true;
      if (tab === 'Favourites') return favs.includes(b.id);
      return b.genre === tab;
    });
  }, [books, q, tab, favs]);

  const groupedShelves = useMemo(() => {
    if (q || tab !== 'All') return [{ key: tab, label: q ? `Search Results (${filtered.length})` : tab, items: filtered }];
    return GENRES.map((g) => ({
      key: g,
      label: g,
      meta: GENRE_META[g],
      items: books.filter((b) => b.genre === g),
    })).filter((g) => g.items.length > 0);
  }, [q, tab, filtered, books]);

  // One flat list of headings and shelf rows, so only the rows near the screen are drawn
  const rows = useMemo(() => {
    if (filtered.length === 0) return [];
    return groupedShelves.flatMap((section) => [
      { key: `${section.key}-head`, section },
      ...chunk(section.items, columns).map((items, i) => ({ key: `${section.key}-${columns}-${i}`, items })),
    ]);
  }, [groupedShelves, filtered.length, columns]);

  const tabs = ['All', ...GENRES, 'Favourites'];

  const header = (
    <>
      {/* Atmospheric Midnight Library Hero Header */}
      <View style={[s.heroBanner, { height: heroHeight }]}>
        {HERO_ART && (
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: heroShift }] }]}>
            <Image source={HERO_ART} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} />
          </Animated.View>
        )}
        <View style={s.heroScrim} />
        <View style={s.heroBottomFade} pointerEvents="none">
          <View style={{ flex: 1, backgroundColor: '#0E0C1314' }} />
          <View style={{ flex: 1, backgroundColor: '#0E0C1338' }} />
          <View style={{ flex: 1, backgroundColor: '#0E0C136E' }} />
          <View style={{ flex: 1, backgroundColor: '#0E0C13A8' }} />
          <View style={{ flex: 1, backgroundColor: '#0E0C13DC' }} />
          <View style={{ flex: 1, backgroundColor: '#0E0C13' }} />
        </View>
        <View style={s.heroContent}>
          <Text style={s.heroEyebrow}>✦  THE MIDNIGHT LIBRARY  ✦</Text>
          <Text style={[s.heading, { fontSize: Math.min(46, Math.max(30, width * 0.093)) }]} numberOfLines={1} adjustsFontSizeToFit>Midnight Shelf</Text>
          <Text style={s.subtitle}>Curated classics bound for after-dark reading</Text>
          <View style={s.heroRuleWrap}>
            <View style={s.heroRule} />
            <Text style={s.heroDiamond}>◆</Text>
            <View style={s.heroRule} />
          </View>
        </View>
      </View>

      {/* Search Bar */}
      <View style={[s.searchWrap, inset]}>
        <Text style={s.searchIcon}>⌕</Text>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search title, author, or mood…"
          placeholderTextColor="#7E758C"
          style={s.searchInput}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={8} style={s.clearBtn}>
            <Text style={s.clearText}>×</Text>
          </Pressable>
        )}
      </View>

      {/* Featured / Continue Reading Spotlight Card */}
      {!q && featured.book && (
        <Pressable
          onPress={() => onOpen(featured.book)}
          style={({ pressed }) => [s.spotlight, inset, pressed && s.spotlightPressed]}
        >
          {featured.book.art && (
            <Image
              source={featured.book.art}
              style={s.spotlightBgArt}
              contentFit="cover"
              blurRadius={18}
            />
          )}
          <View style={s.spotlightOverlay} />
          <View style={[s.spotlightCoverWrap, width >= 700 && s.spotlightCoverWide]}>
            <BookCover
              item={featured.book}
              compact
              showText={false}
              progress={progressMap[featured.book.id] || 0}
            />
          </View>
          <View style={s.spotlightInfo}>
            <View style={s.spotlightPillRow}>
              <Text style={s.spotlightEyebrow}>
                {featured.continuing ? 'CONTINUE READING' : 'MIDNIGHT PICK'}
              </Text>
              <Text style={s.spotlightGenre} numberOfLines={1}>• {featured.book.genre}</Text>
            </View>
            <Text style={s.spotlightTitle} numberOfLines={2}>{featured.book.title}</Text>
            <Text style={s.spotlightAuthor}>{featured.book.author}</Text>
            {Boolean(featured.book.blurb) && (
              <Text style={s.spotlightBlurb} numberOfLines={3}>
                {featured.book.blurb}
              </Text>
            )}
            <View style={s.spotlightFooter}>
              <View style={s.readBtn}>
                <Text style={s.readBtnText}>
                  {featured.continuing ? 'Resume Book  →' : 'Open Book  →'}
                </Text>
              </View>
              {(progressMap[featured.book.id] || 0) > 0 && (
                <Text style={s.spotlightPct}>
                  {Math.round(progressMap[featured.book.id] * 100)}% read
                </Text>
              )}
            </View>
          </View>
        </Pressable>
      )}

      {/* Genre Shelf Tabs */}
      {!q && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[s.tabsRow, { paddingHorizontal: side + 18 }]}
          keyboardShouldPersistTaps="handled"
        >
          {tabs.map((name) => {
            const active = tab === name;
            const count = name === 'All'
              ? books.length
              : name === 'Favourites'
                ? favs.length
                : books.filter((b) => b.genre === name).length;
            return (
              <Pressable
                key={name}
                onPress={() => setTab(name)}
                style={[s.tabPill, active && s.tabPillActive]}
              >
                <Text style={[s.tabText, active && s.tabTextActive]}>
                  {name}
                </Text>
                <View style={[s.countDot, active && s.countDotActive]}>
                  <Text style={[s.countText, active && s.countTextActive]}>{count}</Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </>
  );

  const empty = (
    <View style={s.emptyBox}>
      <Text style={s.emptyGlyph}>✦</Text>
      <Text style={s.emptyTitle}>
        {q ? 'No volumes found' : 'Your favourites shelf is empty'}
      </Text>
      <Text style={s.emptySub}>
        {q
          ? 'Try another title, author, or mood keyword.'
          : 'Tap the heart beneath any book to keep it close at hand.'}
      </Text>
    </View>
  );

  const footer = (
    <View style={s.footerOrnament}>
      <Text style={s.footerText}>—  Finis  —</Text>
      <Text style={s.footerSub}>Public domain editions via Project Gutenberg</Text>
    </View>
  );

  const renderRow = ({ item: row }) => {
    if (row.items) {
      return (
        <ShelfRow
          row={row.items}
          columns={columns}
          side={side}
          onOpen={onOpen}
          favs={favs}
          toggleFav={toggleFav}
          progressMap={progressMap}
        />
      );
    }
    const { section } = row;
    return (
      <View style={[s.sectionHead, { paddingHorizontal: side + 20 }]}>
        <View>
          <Text style={s.sectionTitle}>
            {section.meta?.symbol ? `${section.meta.symbol}  ` : ''}{section.label}
          </Text>
          {section.meta?.tagline && (
            <Text style={s.sectionSub}>{section.meta.tagline}</Text>
          )}
        </View>
        {!q && (
          <Text style={s.sectionCount}>
            {section.items.length} {section.items.length === 1 ? 'volume' : 'volumes'}
          </Text>
        )}
      </View>
    );
  };

  return (
    <Animated.FlatList
      style={s.screen}
      contentContainerStyle={s.content}
      data={rows}
      keyExtractor={(row) => row.key}
      renderItem={renderRow}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={footer}
      onScroll={onScroll}
      scrollEventThrottle={16}
      initialNumToRender={4}
      windowSize={7}
      removeClippedSubviews={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

// While a book is open the shelf stays in place behind it, but doesn't redraw on every page turn
export default memo(HomeScreen, (prev, next) => prev.paused && next.paused);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  content: { paddingBottom: 90 },

  heroBanner: {
    justifyContent: 'flex-end',
    backgroundColor: '#191326',
    overflow: 'hidden',
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0E0C1366',
  },
  heroBottomFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 118,
  },
  heroContent: {
    paddingHorizontal: 22,
    paddingBottom: 18,
    alignItems: 'center',
  },
  heroEyebrow: {
    color: GOLD,
    fontSize: 10,
    letterSpacing: 2.8,
    fontWeight: '700',
    marginBottom: 8,
  },
  heading: {
    color: INK,
    fontSize: 38,
    fontFamily: 'serif',
    fontWeight: '700',
    letterSpacing: 0.4,
    textShadowColor: '#000000DD',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  subtitle: {
    color: '#D4CBBC',
    fontSize: 13.5,
    fontFamily: 'serif',
    fontStyle: 'italic',
    marginTop: 5,
    opacity: 0.92,
  },
  heroRuleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    width: 170,
  },
  heroRule: { flex: 1, height: 0.8, backgroundColor: '#E4B85B66' },
  heroDiamond: { color: GOLD, fontSize: 9 },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 24,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: '#2E283D',
  },
  searchIcon: { color: GOLD, fontSize: 19, marginRight: 8, marginTop: -2 },
  searchInput: { flex: 1, color: INK, fontSize: 14.5, paddingVertical: 0 },
  clearBtn: { paddingHorizontal: 6 },
  clearText: { color: MUTED, fontSize: 22, lineHeight: 22 },

  spotlight: {
    marginBottom: 20,
    borderRadius: 14,
    overflow: 'hidden',
    flexDirection: 'row',
    padding: 14,
    gap: 14,
    backgroundColor: '#1B1626',
    borderWidth: 1,
    borderColor: '#E4B85B44',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
  },
  spotlightPressed: { opacity: 0.92, transform: [{ scale: 0.99 }] },
  spotlightBgArt: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.28,
  },
  spotlightOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#120E1BD6',
  },
  spotlightCoverWrap: {
    width: 88,
    justifyContent: 'center',
  },
  spotlightCoverWide: { width: 130 },
  spotlightInfo: { flex: 1, justifyContent: 'center' },
  spotlightPillRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  spotlightEyebrow: {
    color: GOLD,
    fontSize: 9.5,
    fontWeight: '700',
    letterSpacing: 1.5,
  },
  spotlightGenre: { flexShrink: 1, color: MUTED, fontSize: 10.5 },
  spotlightTitle: {
    color: INK,
    fontFamily: 'serif',
    fontWeight: '700',
    fontSize: 19,
    lineHeight: 23,
  },
  spotlightAuthor: { color: '#D8C79B', fontSize: 12, fontFamily: 'serif', marginTop: 2 },
  spotlightBlurb: {
    color: '#CFC6D9',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
  },
  spotlightFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 11,
  },
  readBtn: {
    backgroundColor: GOLD,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
  },
  readBtnText: { color: '#14101C', fontWeight: '700', fontSize: 12 },
  spotlightPct: { color: GOLD, fontSize: 11, fontWeight: '600' },

  tabsRow: { gap: 8, marginBottom: 18 },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: '#2B253A',
  },
  tabPillActive: {
    backgroundColor: GOLD,
    borderColor: GOLD,
  },
  tabText: { color: INK, fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: '#14101C' },
  countDot: {
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    backgroundColor: '#2A2338',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  countDotActive: { backgroundColor: '#14101C26' },
  countText: { color: MUTED, fontSize: 10.5, fontWeight: '700' },
  countTextActive: { color: '#14101C' },

  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: 4,
    marginBottom: 12,
  },
  sectionTitle: {
    color: GOLD,
    fontSize: 19,
    fontFamily: 'serif',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  sectionSub: {
    color: MUTED,
    fontSize: 12,
    fontStyle: 'italic',
    fontFamily: 'serif',
    marginTop: 2,
  },
  sectionCount: { color: '#837A91', fontSize: 11, fontWeight: '600' },

  shelfUnit: { marginBottom: 20 },
  booksRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 20,
    alignItems: 'flex-end',
  },
  bookSlot: { flex: 1 },
  bookTap: { marginBottom: 10 },
  bookPressed: { transform: [{ scale: 0.97 }], opacity: 0.93 },
  bookInfoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 2,
    marginBottom: 8,
    gap: 4,
    minHeight: 38,
  },
  bookTextCol: { flex: 1 },
  bookTitle: { color: INK, fontSize: 13, lineHeight: 17, fontFamily: 'serif', fontWeight: '600' },
  bookTag: { color: MUTED, fontSize: 11, marginTop: 2 },
  heartBtn: { padding: 4 },
  heart: { color: '#7D748B', fontSize: 21 },
  heartActive: { color: '#D4626E' },

  plankTop: {
    marginHorizontal: 12,
    height: 4,
    backgroundColor: '#3B2B23',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  plankFace: {
    marginHorizontal: 12,
    height: 11,
    backgroundColor: '#1E1512',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderTopWidth: 1,
    borderTopColor: '#5C4435',
  },
  plankBrass: {
    height: 1,
    backgroundColor: '#E4B85B26',
  },
  plankShadow: {
    marginHorizontal: 18,
    height: 7,
    backgroundColor: '#00000066',
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },

  emptyBox: {
    alignItems: 'center',
    paddingHorizontal: 36,
    paddingVertical: 56,
  },
  emptyGlyph: { color: GOLD, fontSize: 26, marginBottom: 10 },
  emptyTitle: { color: INK, fontSize: 18, fontFamily: 'serif', fontWeight: '700' },
  emptySub: { color: MUTED, fontSize: 13, textAlign: 'center', marginTop: 6, lineHeight: 19 },

  footerOrnament: { alignItems: 'center', paddingTop: 12, paddingBottom: 10 },
  footerText: { color: '#E4B85B88', fontFamily: 'serif', fontSize: 14, letterSpacing: 2 },
  footerSub: { color: '#6E667A', fontSize: 11, marginTop: 4 },
});
