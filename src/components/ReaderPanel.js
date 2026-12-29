import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

const ROW = 54;

// Bottom sheet listing the book's chapters and the reader's bookmarks
export default function ReaderPanel({ visible, onClose, chapters, marks, currentChapter, pageOf, onSelect, onRemove, t }) {
  const [tab, setTab] = useState('Chapters');
  const onChapters = tab === 'Chapters';
  const rows = onChapters ? chapters : marks;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { backgroundColor: t.paper, borderColor: t.border }]}>
          <View style={s.head}>
            {['Chapters', 'Bookmarks'].map((name) => (
              <Pressable
                key={name}
                onPress={() => setTab(name)}
                style={[s.tab, { borderBottomColor: tab === name ? t.accent : 'transparent' }]}
              >
                <Text style={[s.tabText, { color: tab === name ? t.accent : t.muted }]}>{name}</Text>
              </Pressable>
            ))}
            <View style={s.fill} />
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ color: t.accent, fontWeight: '700' }}>Close</Text>
            </Pressable>
          </View>
          <FlatList
            key={tab}
            data={rows}
            keyExtractor={(row) => `${row.place.para}-${row.place.offset}`}
            getItemLayout={(_, index) => ({ length: ROW, offset: ROW * index, index })}
            initialScrollIndex={onChapters && currentChapter > 3 ? currentChapter - 2 : 0}
            ListEmptyComponent={(
              <Text style={[s.empty, { color: t.muted }]}>
                {onChapters
                  ? 'This book has no separate chapters.'
                  : 'No bookmarks yet. Tap ☆ at the top of a page to save it.'}
              </Text>
            )}
            renderItem={({ item: row, index }) => {
              const current = onChapters && index === currentChapter;
              return (
                <Pressable
                  onPress={() => onSelect(row.place)}
                  style={({ pressed }) => [s.row, { borderBottomColor: t.border }, pressed && s.pressed]}
                >
                  <Text
                    numberOfLines={1}
                    style={[s.rowText, { color: current ? t.accent : t.ink }, current && s.bold]}
                  >
                    {row.title}
                  </Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>{pageOf(row.place)}</Text>
                  {!onChapters && (
                    <Pressable onPress={() => onRemove(row)} style={s.remove} accessibilityLabel="Remove bookmark">
                      <Text style={{ color: t.muted, fontSize: 20 }}>×</Text>
                    </Pressable>
                  )}
                </Pressable>
              );
            }}
          />
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.6 },
  bold: { fontWeight: '700' },
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', backgroundColor: '#00000088' },
  sheet: {
    width: '100%', maxWidth: 640, height: '70%', paddingHorizontal: 18, paddingBottom: 12,
    borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, borderBottomWidth: 0,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 18, paddingTop: 8, paddingBottom: 6 },
  tab: { paddingVertical: 10, borderBottomWidth: 2 },
  tabText: { fontFamily: 'serif', fontWeight: '700', fontSize: 15 },
  row: { height: ROW, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowText: { flex: 1, fontFamily: 'serif', fontSize: 15 },
  remove: { width: 44, height: ROW, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
  empty: { textAlign: 'center', paddingVertical: 40, paddingHorizontal: 20, fontFamily: 'serif', fontSize: 15, lineHeight: 22 },
});
