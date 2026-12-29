// import { useEffect, useState } from 'react';
// import {
//   ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
// } from 'react-native';

// const API = 'http://10.0.2.2:3000'; // Real phone: your computer's IP with :3000

// export default function AskAI({ books, item }) {
//   const [open, setOpen] = useState(false);
//   const [question, setQuestion] = useState('');
//   const [answer, setAnswer] = useState('');
//   const [busy, setBusy] = useState(false);

//   // Clear the old answer when the reader switches books
//   useEffect(() => { setAnswer(''); }, [item?.id]);

//   const ask = async (text) => {
//     if (!text.trim() || busy) return;
//     setBusy(true);
//     setAnswer('');
//     try {
//       const res = await fetch(`${API}/ai`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify({
//           question: text,
//           reading: item ? `${item.title} by ${item.author}` : '',
//           shelf: books.map((b) => `${b.title} (${b.genre})`).join(', '),
//         }),
//       });
//       const data = await res.json();
//       setAnswer(data.answer || data.error || 'No answer.');
//     } catch {
//       setAnswer('Couldn’t reach the server. Is node server.js running?');
//     }
//     setBusy(false);
//   };

//   const ideas = item
//     ? ['Who are the main characters? No spoilers.', 'Explain the setting of this book.']
//     : ['Recommend something scary.', 'Which mystery should I start with?'];

//   return (
//     <>
//       <Pressable style={s.fab} onPress={() => setOpen(true)}>
//         <Text style={s.fabText}>✦ Professor Ravenquill</Text>
//       </Pressable>
//       <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
//         <View style={s.backdrop}>
//           <View style={s.sheet}>
//             <View style={s.row}>
//               <Text style={s.title}>Professor Ravenquill (AI)</Text>
//               <Pressable onPress={() => setOpen(false)} hitSlop={10}>
//                 <Text style={s.gold}>Close</Text>
//               </Pressable>
//             </View>
//             {ideas.map((idea) => (
//               <Pressable key={idea} style={s.idea} onPress={() => ask(idea)}>
//                 <Text style={s.ink}>{idea}</Text>
//               </Pressable>
//             ))}
//             <ScrollView style={s.answer}>
//               {busy ? <ActivityIndicator color="#E4B85B" /> : <Text style={s.ink}>{answer}</Text>}
//             </ScrollView>
//             <View style={s.row}>
//               <TextInput value={question} onChangeText={setQuestion} style={s.input}
//                 placeholder="Ask about books" placeholderTextColor="#9A90A6" />
//               <Pressable onPress={() => ask(question)}>
//                 <Text style={s.gold}>Send</Text>
//               </Pressable>
//             </View>
//           </View>
//         </View>
//       </Modal>
//     </>
//   );
// }

// const s = StyleSheet.create({
//   fab: { position: 'absolute', right: 16, bottom: 130, backgroundColor: '#E4B85B',
//     borderRadius: 24, paddingHorizontal: 16, paddingVertical: 11, elevation: 30 },
//   fabText: { color: '#14101C', fontWeight: '700' },
//   backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000099' },
//   sheet: { maxHeight: '80%', backgroundColor: '#181520', padding: 18, gap: 10,
//     borderTopLeftRadius: 20, borderTopRightRadius: 20 },
//   row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
//   title: { color: '#E2DCD0', fontSize: 18, fontFamily: 'serif', fontWeight: '700' },
//   gold: { color: '#E4B85B', fontWeight: '700' },
//   ink: { color: '#E2DCD0', lineHeight: 21 },
//   idea: { borderWidth: 1, borderColor: '#322B42', borderRadius: 14, padding: 10 },
//   answer: { flexGrow: 0, maxHeight: 220, minHeight: 60 },
//   input: { flex: 1, color: '#E2DCD0', backgroundColor: '#272233', borderRadius: 20, padding: 11 },
// });

import { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { parseReply } from '../utils/aiText';
import { API } from '../utils/api';

const PORTRAIT = require('../../assets/art/ravenquill.png');

export default function AskAI({ books = [], item, hidden = false }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState('');
  const [answer, setAnswer] = useState('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const { width } = useWindowDimensions();
  const compact = Boolean(item) || width < 350; // portrait only, so the button hides less

  const ask = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;

    Keyboard.dismiss();
    setBusy(true);
    setFailed(false);
    setAsked(trimmed);
    setAnswer('');
    setQuestion('');

    try {
      const res = await fetch(`${API}/ai`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          reading: item ? `${item.title} by ${item.author}` : '',
          shelf: books.map((b) => `${b.title} (${b.genre})`).join(', '),
        }),
      });
      const data = await res.json();
      setFailed(!data.answer);
      setAnswer(data.answer || data.error || 'No answer.');
    } catch {
      setFailed(true);
      setAnswer('Couldn’t reach the server. Is node server.js running?');
    } finally {
      setBusy(false);
    }
  };

  const ideas = item
    ? ['Who are the main characters? No spoilers.', 'Explain the setting of this book.']
    : ['Recommend something scary.', 'Which mystery should I start with?'];
  const canSend = Boolean(question.trim()) && !busy;

  return (
    <>
      {!hidden && (
        <Pressable
          style={({ pressed }) => [s.fab, item && s.fabReading, compact && s.fabCompact, pressed && s.pressed]}
          onPress={() => setOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Ask Professor Ravenquill, the AI librarian"
        >
          <Image source={PORTRAIT} style={s.fabImage} contentFit="cover" />
          {!compact && (
            <View>
              <Text style={s.fabText}>Ask Ravenquill</Text>
              <Text style={s.fabSub}>AI librarian</Text>
            </View>
          )}
        </Pressable>
      )}

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
        supportedOrientations={['portrait', 'landscape']}
      >
        <KeyboardAvoidingView
          style={s.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={s.sheet}>
            <View style={s.header}>
              <Image source={PORTRAIT} style={s.headerImage} contentFit="cover" />
              <View style={s.fill}>
                <Text style={s.title}>Professor Ravenquill</Text>
                <Text style={s.subtitle}>Your AI librarian</Text>
              </View>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button">
                <Text style={s.gold}>Close</Text>
              </Pressable>
            </View>

            <ScrollView
              style={s.chat}
              contentContainerStyle={s.chatContent}
              keyboardShouldPersistTaps="handled"
            >
              {asked ? (
                <View style={s.question}>
                  <Text style={s.questionText}>{asked}</Text>
                </View>
              ) : (
                <Text style={s.welcome}>
                  Good evening, reader. What shall we take down from the shelf tonight?
                </Text>
              )}

              {busy && (
                <View style={[s.reply, s.thinking]}>
                  <ActivityIndicator size="small" color="#E4B85B" />
                  <Text style={s.thinkingText}>Consulting the shelves…</Text>
                </View>
              )}

              {!busy && Boolean(answer) && (
                <View style={[s.reply, failed && s.replyFailed]} accessibilityLiveRegion="polite">
                  <Text style={[s.replyName, failed && s.replyNameFailed]}>
                    {failed ? 'SOMETHING WENT WRONG' : 'RAVENQUILL'}
                  </Text>
                  {failed ? (
                    <Text style={s.replyText} selectable>{answer}</Text>
                  ) : (
                    parseReply(answer).map((pieces, i) => (
                      <Text key={i} style={s.replyText} selectable>
                        {pieces.map((p, j) => (
                          <Text key={j} style={p.em && s.emphasis}>{p.text}</Text>
                        ))}
                      </Text>
                    ))
                  )}
                </View>
              )}
            </ScrollView>

            <View style={s.ideas}>
              {ideas.map((idea) => (
                <Pressable
                  key={idea}
                  style={({ pressed }) => [s.idea, pressed && s.pressed]}
                  onPress={() => ask(idea)}
                  disabled={busy}
                >
                  <Text style={s.ideaText}>{idea}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.inputRow}>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                style={s.input}
                placeholder="Ask about books"
                placeholderTextColor="#9A90A6"
                returnKeyType="send"
                onSubmitEditing={() => ask(question)}
              />
              <Pressable
                style={[s.send, !canSend && s.sendOff]}
                onPress={() => ask(question)}
                disabled={!canSend}
                accessibilityRole="button"
              >
                <Text style={s.sendText}>Send</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  pressed: { opacity: 0.75 },
  gold: { color: '#E4B85B', fontWeight: '700' },

  // Floating button
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#1F1930',
    borderWidth: 1,
    borderColor: '#E4B85B',
    borderRadius: 32,
    padding: 5,
    paddingRight: 18,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabReading: { bottom: 130 }, // clear of the reader's bottom bar
  fabCompact: { paddingRight: 5 },
  fabImage: { width: 48, height: 48, borderRadius: 24 },
  fabText: { color: '#EFE9DC', fontFamily: 'serif', fontSize: 15, fontWeight: '700' },
  fabSub: { color: '#E4B85B', fontSize: 11, marginTop: 1 },

  // Sheet
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000099' },
  sheet: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    maxHeight: '85%',
    backgroundColor: '#181520',
    padding: 18,
    paddingBottom: Platform.OS === 'ios' ? 28 : 18,
    gap: 14,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderColor: '#E4B85B44',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerImage: { width: 52, height: 52, borderRadius: 26 },
  title: { color: '#EFE9DC', fontSize: 18, fontFamily: 'serif', fontWeight: '700' },
  subtitle: { color: '#A89FB5', fontSize: 12, marginTop: 2 },

  // Conversation
  chat: { flexGrow: 0, flexShrink: 1 },
  chatContent: { gap: 12 },
  welcome: { color: '#CFC6D9', fontFamily: 'serif', fontSize: 15, lineHeight: 23 },
  question: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    backgroundColor: '#3A2F55',
    borderRadius: 18,
    borderBottomRightRadius: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  questionText: { color: '#EFE9DC', fontSize: 14, lineHeight: 20 },
  reply: {
    backgroundColor: '#221C2F',
    borderLeftWidth: 3,
    borderLeftColor: '#E4B85B',
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  replyFailed: { borderLeftColor: '#D4626E' },
  replyName: { color: '#E4B85B', fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  replyNameFailed: { color: '#E58A94' },
  replyText: { color: '#EFE9DC', fontFamily: 'serif', fontSize: 16, lineHeight: 25 },
  emphasis: { color: '#F0CC7E', fontStyle: 'italic' },
  thinking: { flexDirection: 'row', alignItems: 'center' },
  thinkingText: { color: '#A89FB5', fontFamily: 'serif', fontStyle: 'italic', fontSize: 15 },

  // Suggestions and input
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: {
    borderWidth: 1,
    borderColor: '#453A5C',
    borderRadius: 18,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  ideaText: { color: '#D8D0E2', fontSize: 13 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: {
    flex: 1,
    color: '#EFE9DC',
    backgroundColor: '#272233',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  send: { backgroundColor: '#E4B85B', borderRadius: 22, paddingHorizontal: 18, paddingVertical: 12 },
  sendOff: { opacity: 0.4 },
  sendText: { color: '#14101C', fontWeight: '700' },
});
