import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

// Reading progress bar that can be tapped or dragged to move through the book
export default function Scrubber({ page, last, onPreview, onJump, t }) {
  const [width, setWidth] = useState(1);
  const [drag, setDrag] = useState(null);
  const shown = drag ?? page;
  const left = `${last > 0 ? (shown / last) * 100 : 0}%`;

  const pageAt = (e) => Math.round(Math.min(1, Math.max(0, e.nativeEvent.locationX / width)) * last);
  const move = (e) => {
    const next = pageAt(e);
    setDrag(next);
    onPreview(next);
  };
  const end = (target) => {
    setDrag(null);
    onPreview(null);
    if (target !== null && target !== page) onJump(target);
  };

  return (
    <View
      style={s.touch}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width || 1)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={move}
      onResponderMove={move}
      onResponderRelease={() => end(drag)}
      onResponderTerminate={() => end(null)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Position in book"
      accessibilityValue={{ min: 0, max: last, now: shown }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onJump(page + (e.nativeEvent.actionName === 'increment' ? 10 : -10))}
    >
      <View pointerEvents="none" style={[s.track, { backgroundColor: t.border }]}>
        <View style={[s.fill, { width: left, backgroundColor: t.accent }]} />
      </View>
      <View pointerEvents="none" style={[s.knob, { left, backgroundColor: t.accent }, drag !== null && s.knobBig]} />
    </View>
  );
}

const s = StyleSheet.create({
  touch: { height: 32, justifyContent: 'center' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  knob: { position: 'absolute', top: 9, width: 14, height: 14, borderRadius: 7, marginLeft: -7 },
  knobBig: { transform: [{ scale: 1.5 }] },
});
