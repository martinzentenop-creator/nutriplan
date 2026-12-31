import { useEffect, useMemo, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { parseD, today } from '@/domain/dates';
import { buildMeal, pickSuggestions, shoppingList, weekDate, type BuiltMeal } from '@/domain/menu';
import { isLiquid, measure } from '@/domain/liquids';
import { approxPortion } from '@/domain/nutrition';
import { RECIPES } from '@/domain/recipes.data';
import { MEALS, MEAL_LABEL, type MealKey } from '@/domain/types';
import { useStore } from '@/data/store';
import { FoodPic } from '@/ui/FoodPic';
import { Icon } from '@/ui/icons';
import { Body, Card, H1, H2, IconBtn, LinkBtn, Muted, Row, Screen, Seg, useStyles } from '@/ui/kit';

type Picks = Record<MealKey, number[]>;
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const fmt = (x: { n: string; g: number }) => measure(x.g, isLiquid(x), true);
const portion = (x: { fid: string; n: string; g: number }) => (isLiquid(x) ? '' : approxPortion(x.fid, x.g).replace('≈ ', '')) || fmt(x);

/** Ingredientes con su cantidad y, debajo, la preparación. */
function Recipe({ meal }: { meal: BuiltMeal }) {
  const { s } = useStyles();
  return (
    <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
      {meal.items.map((e) => <View key={e.fid} style={[s.kv, { alignItems: 'center', gap: 10 }]}><FoodPic food={{ id: e.fid, n: e.n }} size={32} /><View style={{ flex: 1 }}><Body>{e.n}</Body></View><Muted>{portion(e)}</Muted></View>)}
      {(RECIPES[meal.name] ?? []).map((x, i, all) => (
        <View key={x} style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>{all.length > 1 ? <Body bold>{i + 1}</Body> : null}<View style={{ flex: 1 }}><Body>{x}</Body></View></View>
      ))}
    </View>
  );
}

/** Una comida de la semana: tocarla muestra la receta; la flecha la cambia por otra. */
function WeekMeal({ label, meal, onSwap }: { label: string; meal: BuiltMeal; onSwap: () => void }) {
  const [open, setOpen] = useState(false);
  if (meal.empty) return <View style={{ marginTop: 8 }}><Muted>{label}</Muted><Body>{meal.name}</Body></View>;
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: -8 }}>
        <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}>
          <FoodPic food={{ n: meal.name }} />
          <View style={{ flex: 1 }}><Muted>{label}</Muted><Body>{meal.name}</Body></View>
        </Pressable>
        <IconBtn name="repeat" label={`Cambiar ${meal.name}`} onPress={onSwap} />
      </View>
      {open ? <Recipe meal={meal} /> : null}
    </View>
  );
}

/** Una sugerencia: tocarla muestra la receta; el botón la agrega a hoy (o la quita). */
function Suggestion({ meal, on, onToggle }: { meal: BuiltMeal; on: boolean; onToggle: () => void }) {
  const { t } = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 14, marginTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingRight: 8 }}>
        <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: 64 }}>
          <FoodPic food={{ n: meal.name }} />
          <View style={{ flex: 1 }}><Body>{meal.name}</Body><Muted>{Math.round(meal.sum.k)} kcal</Muted></View>
        </Pressable>
        <IconBtn name={on ? 'check' : 'plus'} tone={on ? 'solid' : 'soft'} label={on ? `Quitar ${meal.name}` : `Agregar ${meal.name} a hoy`} onPress={onToggle} />
      </View>
      {open ? <Recipe meal={meal} /> : null}
    </View>
  );
}

export default function Plan() {
  const { state, day, addEntries, removeEntry, ensureWeek, newWeek, swapWeekMeal, toggleChecked } = useStore();
  const { s, t } = useStyles();
  const [mode, setMode] = useState<'day' | 'week' | 'shop'>('day');
  const profile = state.profile!, kcal = state.targets!.kcal, r = { diet: profile.diet, avoid: profile.avoid };
  const pick = () => Object.fromEntries(MEALS.map((m) => [m, pickSuggestions(m, r)])) as Picks;
  const rkey = `${profile.diet}|${profile.avoid.join(',')}`;
  const [sug, setSug] = useState(() => ({ key: rkey, pick: pick() }));
  // Si cambian la dieta o las alergias, se generan sugerencias nuevas (estado derivado, sin efecto).
  if (sug.key !== rkey) setSug({ key: rkey, pick: pick() });
  useEffect(() => { if (mode !== 'day') ensureWeek(); }, [mode, ensureWeek, rkey]);

  /** Lo agregado desde aquí: sugerencia → registros creados, para poder quitarla con el mismo botón. */
  const [added, setAdded] = useState<Record<string, string[]>>({});
  const now = today(), log = day(now);
  const has = (key: string, m: MealKey) => (added[key] ?? []).some((id) => log.meals[m].some((e) => e.id === id));
  const toggle = (key: string, m: MealKey, b: BuiltMeal) => {
    if (has(key, m)) return added[key].forEach((id) => removeEntry(now, m, id));
    addEntries(now, m, b.items);
    setAdded((a) => ({ ...a, [key]: b.items.map((e) => e.id) }));
  };

  const week = state.week;
  const shop = useMemo(() => (mode === 'shop' && week ? shoppingList(week, kcal) : []), [mode, week, kcal]);
  const share = () => Share.share({ message: shop.map((c) => `${c.cat.toUpperCase()}\n${c.items.map((i) => `- ${i.n}: ${fmt(i)}`).join('\n')}`).join('\n\n') }).catch(() => {});

  return (
    <Screen>
      <H1>Menú</H1>
      <View style={{ marginTop: 8 }}><Seg value={mode} options={[['day', 'Hoy'], ['week', 'Semana'], ['shop', 'Compras']]} onChange={setMode} /></View>

      {mode === 'day' ? MEALS.map((m) => (
        <View key={m} style={{ marginTop: 16 }}>
          <Row between><H2>{MEAL_LABEL[m]}</H2><LinkBtn title="Cambiar" onPress={() => setSug({ key: rkey, pick: { ...sug.pick, [m]: pickSuggestions(m, r, sug.pick[m]) } })} /></Row>
          {sug.pick[m].length ? sug.pick[m].map((idx) => {
            const key = `${now}:${m}:${idx}`, b = buildMeal(m, idx, kcal);
            return <Suggestion key={key} meal={b} on={has(key, m)} onToggle={() => toggle(key, m, b)} />;
          }) : <Muted>No hay opciones con tus restricciones.</Muted>}
        </View>
      )) : null}

      {mode === 'week' && week ? (
        <>
          {week.days.map((d, i) => {
            const date = weekDate(week, i), meals = MEALS.map((m) => buildMeal(m, d[m], kcal));
            return (
              <Card key={date}>
                <Row between><H2>{date === now ? 'Hoy' : cap(parseD(date).toLocaleDateString('es', { weekday: 'long', day: 'numeric' }))}</H2><Muted>{Math.round(meals.reduce((a, x) => a + x.sum.k, 0)).toLocaleString('es')} kcal</Muted></Row>
                {meals.map((b, j) => <WeekMeal key={MEALS[j]} label={MEAL_LABEL[MEALS[j]]} meal={b} onSwap={() => swapWeekMeal(i, MEALS[j])} />)}
              </Card>
            );
          })}
          <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Armar otra semana" onPress={newWeek} /></View>
        </>
      ) : null}

      {mode === 'shop' && week ? (
        <Card>
          <Row between><Muted>Para 7 días</Muted><LinkBtn title="Compartir" onPress={share} /></Row>
          {shop.map((c) => (
            <View key={c.cat} style={{ marginTop: 10 }}>
              <H2>{c.cat}</H2>
              {c.items.map((i) => {
                const on = !!week.checked[i.fid];
                return (
                  <Pressable key={i.fid} accessibilityRole="checkbox" aria-checked={on} onPress={() => toggleChecked(i.fid, !on)} style={[s.kv, { alignItems: 'center', minHeight: 44, opacity: on ? 0.45 : 1 }]}>
                    <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: on ? t.green : t.muted, backgroundColor: on ? t.green : 'transparent', marginRight: 12, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={16} color={t.onGreen} strokeWidth={2.6} /> : null}</View>
                    <Text style={[s.text, { flex: 1, textDecorationLine: on ? 'line-through' : 'none' }]}>{i.n}</Text>
                    <Muted>{fmt(i)}</Muted>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
