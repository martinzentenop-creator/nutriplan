import { useEffect, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { dayLabel, parseD, today } from '@/domain/dates';
import { buildMeal, pickSuggestions, shoppingList, SUGGESTIONS, weekDate } from '@/domain/menu';
import { approxPortion } from '@/domain/nutrition';
import { MEALS, MEAL_LABEL, type MealKey } from '@/domain/types';
import { useStore } from '@/data/store';
import { Btn, Card, H1, H2, Muted, Body, Row, Screen, Seg, useStyles } from '@/ui/kit';

const fmtG = (g: number) => (g >= 1000 ? `${(g / 1000).toLocaleString('es', { maximumFractionDigits: 1 })} kg` : `${g.toLocaleString('es')} g`);

export default function Plan() {
  const { state, addEntries, ensureWeek, newWeek, toggleChecked } = useStore();
  const { s, t } = useStyles();
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [shop, setShop] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const profile = state.profile!, kcal = state.targets!.kcal, r = { diet: profile.diet, avoid: profile.avoid };
  const pick = () => Object.fromEntries(MEALS.map((m) => [m, pickSuggestions(m, r)])) as Record<MealKey, number[]>;
  const rkey = `${profile.diet}|${profile.avoid.join(',')}`;
  const [dayState, setDayState] = useState(() => ({ key: rkey, pick: pick() }));
  // Si cambian la dieta o las alergias, se generan sugerencias nuevas (estado derivado, sin efecto).
  if (dayState.key !== rkey) setDayState({ key: rkey, pick: pick() });
  const dayPick = dayState.pick;
  const setDayPick = (p: Record<MealKey, number[]>) => setDayState({ key: rkey, pick: p });
  useEffect(() => { if (mode === 'week') ensureWeek(); }, [mode, ensureWeek, rkey]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2000); };
  const swap = (m: MealKey) => setDayPick({ ...dayPick, [m]: pickSuggestions(m, r, dayPick[m]) });
  const todayStr = today();

  const MealCard = ({ m, idx, n, actions }: { m: MealKey; idx: number | null; n?: number; actions?: boolean }) => {
    const b = buildMeal(m, idx, kcal);
    return (
      <Card>
        <Row between><H2>{n ? `Opción ${n}` : MEAL_LABEL[m]}</H2><Muted>{Math.round(b.sum.k)} kcal</Muted></Row>
        <Body bold>{b.name}</Body>
        {b.items.map((e) => (
          <Row key={e.id} between>
            <View style={{ flex: 1, paddingVertical: 4 }}><Body>{e.n}</Body><Muted>{e.g.toLocaleString('es')} g {approxPortion(e.fid, e.g)}</Muted></View>
            <Muted>{Math.round(e.k)} kcal</Muted>
          </Row>
        ))}
        <Muted style={{ marginTop: 6 }}>P {Math.round(b.sum.p)} g · C {Math.round(b.sum.c)} g · G {Math.round(b.sum.f)} g</Muted>
        {actions ? <Btn title="Agregar a hoy" onPress={() => { addEntries(todayStr, m, b.items); flash(`${MEAL_LABEL[m]} agregado a hoy ✓`); }} /> : null}
      </Card>
    );
  };

  const week = state.week;
  return (
    <Screen>
      <H1>Menú</H1>
      <View style={{ marginTop: 8 }}><Seg value={mode} options={[['day', 'Un día'], ['week', 'Semana + compras']]} onChange={setMode} /></View>
      {toast ? <Text style={{ color: t.greenDark, fontWeight: '700', marginTop: 8 }}>{toast}</Text> : null}

      {mode === 'day' && (<>
        <Muted style={{ marginTop: 12 }}>{SUGGESTIONS} sugerencias para cada comida, a la medida de tus {kcal} kcal{profile.diet === 'veg' ? ' (vegetariano)' : ''}. Elige la que quieras y agrégala a tu diario.</Muted>
        {MEALS.map((m) => (
          <View key={m} style={{ marginTop: 14 }}>
            <Row between>
              <H2>{MEAL_LABEL[m]}</H2>
              <Pressable accessibilityRole="button" onPress={() => swap(m)}><Text style={{ color: t.greenDark, fontWeight: '700' }}>↻ Otras sugerencias</Text></Pressable>
            </Row>
            {dayPick[m].length ? dayPick[m].map((idx, n) => <MealCard key={idx} m={m} idx={idx} n={n + 1} actions />) : <MealCard m={m} idx={null} />}
          </View>
        ))}
      </>)}

      {mode === 'week' && week && (<>
        <Card>
          <H2>Semana desde {parseD(week.start).toLocaleDateString('es', { day: 'numeric', month: 'long' })}</H2>
          <Muted>Siete días variados, ajustados a tus {kcal} kcal.</Muted>
          <Row>
            <View style={{ flex: 1, marginRight: 8 }}><Btn title="↻ Nueva semana" variant="ghost" onPress={newWeek} /></View>
            <View style={{ flex: 1 }}><Btn title={shop ? 'Ocultar lista' : '🛒 Lista de compras'} onPress={() => setShop(!shop)} /></View>
          </Row>
        </Card>
        {shop && (
          <Card>
            <Row between>
              <H2>Lista de compras (7 días)</H2>
              <Pressable accessibilityRole="button" onPress={() => Share.share({ message: shoppingList(week, kcal).map((c) => `${c.cat.toUpperCase()}\n${c.items.map((i) => `- ${i.n}: ${fmtG(i.g)}`).join('\n')}`).join('\n\n') })}><Text style={{ color: t.greenDark, fontWeight: '700' }}>Compartir</Text></Pressable>
            </Row>
            {shoppingList(week, kcal).map((c) => (
              <View key={c.cat}>
                <Text style={{ color: t.greenDark, fontWeight: '800', fontSize: 12, marginTop: 12, textTransform: 'uppercase' }}>{c.cat}</Text>
                {c.items.map((i) => {
                  const on = !!week.checked[i.fid];
                  return (
                    <Pressable key={i.fid} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => toggleChecked(i.fid, !on)} style={[s.kv, { alignItems: 'center' }]}>
                      <Text style={[s.text, { flex: 1, textDecorationLine: on ? 'line-through' : 'none', opacity: on ? 0.5 : 1 }]}>{on ? '☑︎' : '☐'} {i.n} <Text style={s.muted}>{fmtG(i.g)} {approxPortion(i.fid, i.g)}</Text></Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </Card>
        )}
        {week.days.map((d, i) => {
          const date = weekDate(week, i);
          const meals = MEALS.map((m) => buildMeal(m, d[m], kcal));
          return (
            <Card key={date}>
              <Row between><H2>{parseD(date).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'short' })}</H2><Muted>{Math.round(meals.reduce((a, x) => a + x.sum.k, 0))} kcal</Muted></Row>
              {meals.map((b, j) => <View key={j} style={{ marginTop: 8 }}><Muted>{MEAL_LABEL[MEALS[j]].toUpperCase()}</Muted><Body>{b.name}</Body></View>)}
              <Btn title={`Agregar a ${dayLabel(todayStr === date ? date : todayStr).toLowerCase()}`} variant="ghost" onPress={() => { MEALS.forEach((m, j) => addEntries(todayStr, m, meals[j].items)); flash('Día agregado a hoy ✓'); }} />
            </Card>
          );
        })}
      </>)}
    </Screen>
  );
}
