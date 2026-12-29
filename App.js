import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { enrichBooks, SHELF } from './src/data/books';
import { api, USER } from './src/utils/api';
import HomeScreen from './src/components/HomeScreen';
import PageCurlReader, { READER_THEMES } from './src/components/PageCurlReader';
import AskAI from './src/components/AskAI';

const coverUrl = (id) => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;

export default function App() {
  const [books, setBooks] = useState(SHELF);
  const [item, setItem] = useState(null);
  const [theme, setTheme] = useState('Night');
  const [favs, setFavs] = useState([]);
  const [last, setLast] = useState(null);
  const [progressMap, setProgressMap] = useState({});
  const [controls, setControls] = useState(true); // reader buttons are on screen
  const [reveal] = useState(() => new Animated.Value(0)); // 0 = shelf, 1 = open book
  const touched = useRef({ favs: false, last: false });

  // Restore local shelf first, then sync with the database so local storage can't overwrite server data
  useEffect(() => {
    let active = true;
    (async () => {
      let localFavs = [];
      let localLast = null;
      let localProgress = {};
      try {
        const saved = JSON.parse((await AsyncStorage.getItem('shelf')) || '{}');
        localFavs = saved.favs || [];
        localLast = saved.last || null;
        localProgress = saved.progressMap || {};
      } catch {}
      if (!active) return;
      if (!touched.current.favs) setFavs(localFavs);
      if (!touched.current.last) setLast(localLast);
      setProgressMap(localProgress);

      const [list, user] = await Promise.all([api('/books'), api(`/users/${USER}`)]);
      if (!active) return;
      if (list) setBooks(enrichBooks(list));
      if (!user) return;
      await Promise.all(
        user.progress.map((p) =>
          AsyncStorage.setItem(`page:${p.book}`, String(p.page)).catch(() => {})
        )
      );
      if (!active) return;
      const nextFavs = touched.current.favs ? localFavs : user.favs;
      const nextLast = touched.current.last ? localLast : (user.progress[0]?.book ?? localLast);
      if (!touched.current.favs) setFavs(user.favs);
      if (!touched.current.last) setLast(nextLast);
      if (!touched.current.favs && !touched.current.last) {
        AsyncStorage.setItem(
          'shelf',
          JSON.stringify({ favs: nextFavs, last: nextLast, progressMap: localProgress })
        ).catch(() => {});
      }
    })();
    return () => { active = false; };
  }, []);

  // Prefetch fallback Gutenberg covers only for titles without bundled artwork
  useEffect(() => {
    const remoteCovers = books.filter((b) => !b.art).map((b) => coverUrl(b.id));
    if (remoteCovers.length > 0) Image.prefetch(remoteCovers);
  }, [books]);

  const persistShelf = useCallback((nextFavs, nextLast, nextProgress) => {
    AsyncStorage.setItem(
      'shelf',
      JSON.stringify({ favs: nextFavs, last: nextLast, progressMap: nextProgress })
    ).catch(() => {});
  }, []);

  const openBook = useCallback((b) => {
    touched.current.last = true;
    setLast(b.id);
    setItem(b);
    persistShelf(favs, b.id, progressMap);
    reveal.setValue(0);
    Animated.timing(reveal, {
      toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start();
  }, [favs, progressMap, persistShelf, reveal]);

  const closeBook = useCallback(() => {
    Animated.timing(reveal, {
      toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true,
    }).start(() => {
      setItem(null);
      setControls(true);
    });
  }, [reveal]);

  const toggleFav = useCallback((id) => {
    touched.current.favs = true;
    const isFav = favs.includes(id);
    api(`/users/${USER}/favs/${id}`, isFav ? 'DELETE' : 'PUT');
    const nextFavs = isFav ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(nextFavs);
    persistShelf(nextFavs, last, progressMap);
  }, [favs, last, progressMap, persistShelf]);

  const handleProgress = useCallback((bookId, ratio) => {
    const clamped = Math.min(1, Math.max(0, ratio));
    setProgressMap((prev) => {
      if (Math.abs((prev[bookId] || 0) - clamped) < 0.005) return prev;
      const next = { ...prev, [bookId]: clamped };
      persistShelf(favs, last, next);
      return next;
    });
  }, [favs, last, persistShelf]);

  // Android hardware back button closes the reader first
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!item) return false;
      closeBook();
      return true;
    });
    return () => sub.remove();
  }, [item, closeBook]);

  const activeTheme = item ? (READER_THEMES[theme] || READER_THEMES.Night) : null;
  const bg = activeTheme ? activeTheme.bg : '#0E0C13';
  const statusStyle = activeTheme && !activeTheme.isDark ? 'dark' : 'light';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[s.fill, { backgroundColor: bg }]}>
        <StatusBar style={statusStyle} />
        <View style={s.fill}>
          {/* The shelf stays mounted so it keeps its scroll position while a book is open */}
          <View
            style={s.fill}
            importantForAccessibility={item ? 'no-hide-descendants' : 'auto'}
            accessibilityElementsHidden={Boolean(item)}
          >
            <HomeScreen
              paused={Boolean(item)}
              books={books}
              onOpen={openBook}
              favs={favs}
              toggleFav={toggleFav}
              last={last}
              progressMap={progressMap}
            />
          </View>
          {item && (
            <Animated.View
              style={[StyleSheet.absoluteFill, {
                opacity: reveal,
                transform: [{ translateY: reveal.interpolate({ inputRange: [0, 1], outputRange: [48, 0] }) }],
              }]}
            >
              <PageCurlReader
                key={item.id}
                item={item}
                onBack={closeBook}
                theme={theme}
                setTheme={setTheme}
                onProgress={handleProgress}
                onChrome={setControls}
              />
            </Animated.View>
          )}
        </View>
        {/* key: start a fresh conversation when the reader switches books */}
        <AskAI key={item?.id ?? 'home'} books={books} item={item} hidden={Boolean(item) && !controls} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
});
