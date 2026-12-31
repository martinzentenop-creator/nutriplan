import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { aiErrorText, askCoach, getChat, setChat, type ChatTurn } from '@/data/ai';
import { useStore } from '@/data/store';
import { coachContext } from '@/domain/coach';
import { today } from '@/domain/dates';
import { exerciseBurned, exercisePct } from '@/domain/exercise';
import { mealAt, uid } from '@/domain/nutrition';
import { isLiquid, measure } from '@/domain/liquids';
import { MEAL_LABEL } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { Body, Btn, Chip, ErrorText, Field, IconBtn, Muted, SheetHeader, useStyles } from '@/ui/kit';

const IDEAS = ['¿Qué como ahora?', '¿Cómo voy hoy?', 'Algo dulce que me calce', 'Dame una receta con pollo y verduras'];

/** Asistente: conoce tu meta y lo que comiste hoy, y puede proponer una comida lista para agregar. */
export default function Coach() {
  const router = useRouter();
  const { state, sync, day, addEntries, removeEntry } = useStore();
  const { s, t } = useStyles();
  const [turns, setTurns] = useState<ChatTurn[]>(getChat);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** Posición de la última pregunta: se deja arriba, para leer la respuesta desde el principio. */
  const lastY = useRef<number | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const keep = (x: ChatTurn[]) => { setChat(x); setTurns(x); };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const ask = async (q: string) => {
    if (!q.trim() || busy || !state.profile) return;
    const before = turns, next: ChatTurn[] = [...before, { role: 'user', text: q.trim() }];
    keep(next); setText(''); setErr(null); setBusy(true);
    const d = day(today()), credit = Math.round(exerciseBurned(d) * exercisePct(state.profile.activity, !!state.profile.tdee));
    try {
      const r = await askCoach(next, coachContext(state, d, credit, new Date().getHours()));
      keep([...next, { role: 'assistant', text: r.reply, items: r.items }]);
    } catch (e) {
      keep(before); setText(q); setErr(aiErrorText(e, 'No pude responder. Revisa tu conexión e intenta de nuevo.'));
    }
    setBusy(false);
  };

  const meal = mealAt(new Date().getHours());
  const toggle = (i: number, items: NonNullable<ChatTurn['items']>) => {
    const mark = (added: ChatTurn['added']) => keep(turns.map((x, j) => (j === i ? { ...x, added } : x)));
    const old = turns[i].added;
    if (old) { old.ids.forEach((id) => removeEntry(today(), old.meal, id)); return mark(undefined); }
    const es = items.map((x) => ({ ...x, id: uid(), fid: `ai:${uid()}`, ai: 1 as const }));
    addEntries(today(), meal, es); mark({ meal, ids: es.map((e) => e.id) });
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, padding: 16, paddingTop: 8, maxWidth: 560, width: '100%', alignSelf: 'center' }}>
        <SheetHeader title="Asistente" onClose={close} />
        {sync === 'signed-out' ? (
          <View style={{ marginTop: 20 }}><Body>Inicia sesión para usar el asistente.</Body><Btn title="Iniciar sesión" onPress={() => router.dismissTo('/profile')} /></View>
        ) : (
          <>
            <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 12, gap: 10 }} onContentSizeChange={() => { if (lastY.current != null) scroll.current?.scrollTo({ y: lastY.current, animated: true }); }}>
              {turns.length ? null : (
                <>
                  <Muted>Sé tu meta y lo que has comido hoy. Pregúntame.</Muted>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{IDEAS.map((q) => <Chip key={q} label={q} onPress={() => ask(q)} />)}</View>
                </>
              )}
              {turns.map((m, i) => m.role === 'user' ? (
                <View key={i} onLayout={({ nativeEvent }) => { if (i >= turns.length - 2) lastY.current = nativeEvent.layout.y - 8; }} style={{ alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: t.green, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 }}><Text style={{ color: t.onGreen, fontSize: 16 }}>{m.text}</Text></View>
              ) : (
                <View key={i} style={{ backgroundColor: t.card, borderRadius: 18, padding: 14 }}>
                  <Body>{m.text}</Body>
                  {m.items?.length ? (
                    <View style={{ marginTop: 10 }}>
                      {m.items.map((x, j) => <View key={j} style={[s.kv, { alignItems: 'center', gap: 10 }]}><FoodPic food={{ n: x.n }} size={32} /><View style={{ flex: 1 }}><Body>{x.n}</Body><Muted>{measure(Math.round(x.g), isLiquid(x))}</Muted></View><Body bold>{Math.round(x.k)}</Body></View>)}
                      <Btn title={m.added ? 'Agregado · Deshacer' : `Agregar a ${MEAL_LABEL[meal]} · ${Math.round(m.items.reduce((a, x) => a + x.k, 0))} kcal`} variant={m.added ? 'ghost' : 'solid'} onPress={() => toggle(i, m.items!)} />
                    </View>
                  ) : null}
                </View>
              ))}
              {busy ? <ActivityIndicator accessibilityLabel="Pensando" color={t.green} style={{ alignSelf: 'flex-start', margin: 12 }} /> : null}
              <ErrorText>{err}</ErrorText>
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <View style={{ flex: 1 }}><Field accessibilityLabel="Tu pregunta" value={text} onChangeText={setText} maxLength={400} placeholder="Escribe tu pregunta" returnKeyType="send" onSubmitEditing={() => ask(text)} /></View>
              <IconBtn name="send" label="Enviar" tone="solid" disabled={busy || !text.trim()} onPress={() => ask(text)} />
            </View>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
