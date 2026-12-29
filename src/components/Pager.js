import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

// Earlier pages lie on top of later ones, like a stack of paper
function Cell({ index, style, children, onLayout }) {
  return <View onLayout={onLayout} style={[style, { zIndex: 100000 - index }]}>{children}</View>;
}

// One sheet. It slides away to the left and uncovers the next sheet, which waits underneath.
function Leaf({ index, width, height, scrollX, children }) {
  const range = [(index - 1) * width, index * width];
  const translateX = scrollX.interpolate({ inputRange: range, outputRange: [-width, 0], extrapolate: 'clamp' });
  const shade = scrollX.interpolate({ inputRange: range, outputRange: [0.45, 0], extrapolate: 'clamp' });
  return (
    <View style={{ width, height }}>
      <Animated.View style={[s.fill, { transform: [{ translateX }] }]}>
        {children}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, s.shade, { opacity: shade }]} />
        <View pointerEvents="none" style={[s.edge, { right: -5, backgroundColor: '#00000055' }]} />
        <View pointerEvents="none" style={[s.edge, { right: -10, backgroundColor: '#0000002B' }]} />
        <View pointerEvents="none" style={[s.edge, { right: -15, backgroundColor: '#00000014' }]} />
      </Animated.View>
    </View>
  );
}

/**
 * Horizontal page turner built on the platform's own paging scroll view, so swipes stay smooth
 * even while JavaScript is busy. Give it a new `key` when the pages are laid out again.
 */
function Pager({ ref, pages, width, height, initialPage: startPage, renderPage, onSettle, onDrag }) {
  const [initialPage] = useState(startPage);
  const list = useRef(null);
  const ready = useRef(initialPage === 0); // ignore scroll events sent before the first page is in place
  const target = useRef(null); // where a tap or button is currently taking us
  const [scrollX] = useState(() => new Animated.Value(initialPage * width));

  const settle = useCallback((x) => {
    const index = Math.round(x / width);
    if (Math.abs(x - index * width) > 1) return;
    if (!ready.current) {
      if (index !== initialPage) return;
      ready.current = true;
    }
    if (target.current !== null && target.current !== index) return;
    target.current = null;
    onSettle(Math.min(pages.length - 1, Math.max(0, index)));
  }, [width, initialPage, onSettle, pages.length]);

  useEffect(() => {
    const id = scrollX.addListener(({ value }) => settle(value));
    return () => scrollX.removeListener(id);
  }, [scrollX, settle]);

  useImperativeHandle(ref, () => {
    const go = (index, animated) => {
      const next = Math.min(pages.length - 1, Math.max(0, index));
      ready.current = true;
      target.current = next;
      list.current?.scrollToOffset({ offset: next * width, animated });
      if (!animated) {
        target.current = null;
        onSettle(next);
      }
    };
    return {
      jump: (index) => go(index, false),
      // Quick repeated taps add up instead of being dropped
      turn: (from, step) => go((target.current ?? from) + step, true),
    };
  }, [pages.length, width, onSettle]);

  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], { useNativeDriver: true }),
    [scrollX],
  );
  const renderItem = useCallback(({ item, index }) => (
    <Leaf index={index} width={width} height={height} scrollX={scrollX}>
      {renderPage(item, index)}
    </Leaf>
  ), [width, height, scrollX, renderPage]);
  const getItemLayout = useCallback((_, index) => ({ length: width, offset: width * index, index }), [width]);

  return (
    <Animated.FlatList
      ref={list}
      data={pages}
      horizontal
      pagingEnabled
      bounces={false}
      overScrollMode="never"
      showsHorizontalScrollIndicator={false}
      keyExtractor={(_, index) => String(index)}
      renderItem={renderItem}
      getItemLayout={getItemLayout}
      CellRendererComponent={Cell}
      initialScrollIndex={initialPage}
      initialNumToRender={1}
      maxToRenderPerBatch={3}
      windowSize={5}
      removeClippedSubviews={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      onScrollBeginDrag={() => {
        ready.current = true;
        target.current = null;
        onDrag();
      }}
      onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.x)}
    />
  );
}

// `initialPage` only matters on first render, so turning a page doesn't redraw the whole pager
export default memo(Pager, (prev, next) => ['pages', 'width', 'height', 'renderPage', 'onSettle', 'onDrag']
  .every((name) => prev[name] === next[name]));

const s = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: '#000' },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 5 },
});
