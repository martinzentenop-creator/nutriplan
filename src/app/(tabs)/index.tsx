import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { GLASS_ML } from '@/domain/calc';
import { dayLabel, shift, today } from '@/domain/dates';
import { MEALS, MEAL_LABEL, type MealKey } from '@/domain/types';
import { FOODS } from '@/domain/foods.data';
import { amountLabel, dayTotals } from '@/domain/nutrition';
import { useStore } from '@/data/store';
import { stravaActions, useStrava } from '@/data/strava';
import { exerciseBurned, exerciseName, exercisePct } from '@/domain/exercise';
import { actsOf, creditOn, sportLabel } from '@/domain/strava';
import { cloudEnabled } from '@/data/supabase';
import { FastCard } from '@/ui/FastCard';
import { FoodPic } from '@/ui/FoodPic';
import { Icon } from '@/ui/icons';
import { Body, Card, H1, H2, IconBtn, Muted, MacroBar, Ring, Row, Screen, useStyles } from '@/ui/kit';

const litres = (glasses: number) => ((glasses * GLASS_ML) / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
const MAX_GLASSES = 30;

export default function Today() {
  const router = useRouter();
  const { state, day, addWater } = useStore();
  const { s, t } = useStyles();
  const [date, setDate] = useState(today());
  const { state: strava, busy: stravaBusy } = useStrava();
  useEffect(() => { if (strava.on) stravaActions.ensure(date); }, [date, strava.on, strava.at]);
  const acts = actsOf(strava, date);
  const T = state.targets!, P = state.profile!, d = day(date);
  const exercise = Math.round(exerciseBurned(d) * exercisePct(P.activity, !!P.tdee)), credit = creditOn(strava, date) + exercise;
  const tot = dayTotals(d), isToday = date === today();
  const go = (meal: MealKey, id?: string) => router.push({ pathname: '/add-food', params: { meal, date, ...(id ? { edit: id } : {}) } });
  const foodOf = (fid: string) => FOODS[fid] ?? state.custom.find((f) => f.id === fid);
  // Al completar la meta aparece un vaso más, por si sigues tomando.
  const glasses = Math.min(MAX_GLASSES, Math.max(T.water, d.water + 1));

  return (
    <Screen>
      <Row between>
        <H1>{dayLabel(date)}</H1>
        <View style={{ flexDirection: 'row', marginRight: -10 }}>
          {cloudEnabled && isToday ? <IconBtn name="sparkle" label="Asistente" tone="soft" onPress={() => router.push('/coach')} /> : null}
          <IconBtn name="back" label="Día anterior" onPress={() => setDate(shift(date, -1))} />
          <IconBtn name="next" label="Día siguiente" disabled={isToday} onPress={() => setDate(shift(date, 1))} />
        </View>
      </Row>

      <Card>
        <Row>
          <Ring value={tot.k} target={T.kcal + credit} />
          <View style={{ flex: 1, marginLeft: 16, gap: 10 }}>
            <MacroBar label="Proteína" value={tot.p} target={T.prot} color={t.p} />
            <MacroBar label="Carbos" value={tot.c} target={T.carb} color={t.c} />
            <MacroBar label="Grasas" value={tot.f} target={T.fat} color={t.f} />
          </View>
        </Row>
      </Card>

      {strava.on && (acts.length || stravaBusy) ? (
        <Card>
          <Row between><H2>Strava</H2><Muted>{credit > exercise ? `+${credit - exercise} kcal a tu meta` : stravaBusy ? 'Actualizando…' : ''}</Muted></Row>
          {acts.map((a) => (
            <View key={a.id} style={[s.kv, { alignItems: 'center' }]}>
              <View style={{ flex: 1 }}><Body>{a.n}</Body><Muted>{sportLabel(a.sp)} · {a.min} min{a.km >= 0.1 ? ` · ${a.km.toLocaleString('es')} km` : ''}</Muted></View>
              <Body bold>{a.k ?? '—'}</Body>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Row between><H2>Agua</H2><Muted>{litres(d.water)} de {litres(T.water)} L</Muted></Row>
        {/* Tocar un vaso llena hasta ahí; tocar el último lleno lo vacía. */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8, marginHorizontal: -3 }}>
          {Array.from({ length: glasses }, (_, i) => {
            const full = i < d.water, to = i + 1 === d.water ? i : i + 1;
            return (
              <Pressable key={i} accessibilityRole="button" aria-selected={full} accessibilityLabel={`Vaso ${i + 1} de ${GLASS_ML} ml`} onPress={() => addWater(date, to - d.water)} style={{ width: `${100 / 7}%`, padding: 3 }}>
                <View style={{ height: 38, borderRadius: 8, borderWidth: 2, borderColor: full ? t.water : t.line, backgroundColor: full ? t.water : 'transparent' }} />
              </Pressable>
            );
          })}
        </View>
      </Card>

      {isToday && state.fast ? <FastCard /> : null}

      {MEALS.map((m) => {
        const items = d.meals[m], k = Math.round(items.reduce((a, e) => a + e.k, 0));
        return (
          <Card key={m} style={{ paddingVertical: 10 }}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Agregar a ${MEAL_LABEL[m]}`} onPress={() => go(m)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
              <View style={{ flex: 1 }}><H2>{MEAL_LABEL[m]}</H2></View>
              {items.length ? <Muted style={{ marginRight: 12 }}>{k.toLocaleString('es')} kcal</Muted> : null}
              <View style={[s.icon, { width: 40, height: 40, backgroundColor: t.greenLight }]}><Icon name="plus" color={t.greenDark} /></View>
            </Pressable>
            {items.map((e, i) => (
              <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={`Editar ${e.n}`} onPress={() => go(m, e.id)} style={[s.kv, { alignItems: 'center', gap: 12, minHeight: 60 }, i === 0 && { marginTop: 8 }]}>
                <FoodPic food={{ id: e.fid, n: e.n, img: e.img ?? foodOf(e.fid)?.img }} />
                <View style={{ flex: 1 }}><Body>{e.n}</Body><Muted>{amountLabel(e.g, foodOf(e.fid)?.u)}</Muted></View>
                <Body bold>{Math.round(e.k)}</Body>
              </Pressable>
            ))}
          </Card>
        );
      })}

      <Card style={{ paddingVertical: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Agregar ejercicio" onPress={() => router.push({ pathname: '/exercise', params: { date } })} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
          <View style={{ flex: 1 }}><H2>Ejercicio</H2></View>
          {exercise ? <Muted style={{ marginRight: 12 }}>+{exercise} kcal a tu meta</Muted> : null}
          <View style={[s.icon, { width: 40, height: 40, backgroundColor: t.greenLight }]}><Icon name="plus" color={t.greenDark} /></View>
        </Pressable>
        {(d.ex ?? []).map((x, i) => (
          <Pressable key={x.id} accessibilityRole="button" accessibilityLabel={`Editar ${exerciseName(x.t)}`} onPress={() => router.push({ pathname: '/exercise', params: { date, edit: x.id } })} style={[s.kv, { alignItems: 'center', minHeight: 56 }, i === 0 && { marginTop: 8 }]}>
            <View style={{ flex: 1 }}><Body>{exerciseName(x.t)}</Body><Muted>{x.min} min</Muted></View>
            <Body bold>{x.k}</Body>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}
