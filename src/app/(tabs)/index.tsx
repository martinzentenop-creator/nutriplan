import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GLASS_ML } from '@/domain/calc';
import { dayLabel, shift, today } from '@/domain/dates';
import { MEALS, MEAL_LABEL, type MealKey } from '@/domain/types';
import { dayTotals } from '@/domain/nutrition';
import { useStore } from '@/data/store';
import { stravaActions, useStrava } from '@/data/strava';
import { actsOf, burnedOn, creditOn, sportLabel } from '@/domain/strava';
import { Body, Card, H1, H2, Muted, MacroBar, Ring, Row, Screen, useStyles } from '@/ui/kit';

const litres = (glasses: number) => ((glasses * GLASS_ML) / 1000).toLocaleString('es', { maximumFractionDigits: 1 });

export default function Today() {
  const router = useRouter();
  const { state, day, addWater, removeEntry } = useStore();
  const { s, t } = useStyles();
  const [date, setDate] = useState(today());
  const { state: strava, busy: stravaBusy } = useStrava();
  useEffect(() => { if (strava.on) stravaActions.ensure(date); }, [date, strava.on, strava.at]);
  const credit = creditOn(strava, date), burned = burnedOn(strava, date), acts = actsOf(strava, date);
  const T0 = state.targets!, T = credit ? { ...T0, kcal: T0.kcal + credit } : T0;
  const d = day(date), tot = dayTotals(d), isToday = date === today();
  const go = (meal: MealKey, id?: string) => router.push({ pathname: '/add-food', params: { meal, date, ...(id ? { edit: id } : {}) } });

  return (
    <Screen>
      <Row between>
        <H1>{isToday ? `Hola${state.profile!.name ? `, ${state.profile!.name}` : ''} 👋` : dayLabel(date)}</H1>
        <Row>
          <Pressable accessibilityLabel="Día anterior" onPress={() => setDate(shift(date, -1))} style={{ padding: 10 }}><Text style={{ color: t.ink, fontSize: 20 }}>‹</Text></Pressable>
          <Text style={[s.text, { fontWeight: '600', minWidth: 56, textAlign: 'center' }]}>{dayLabel(date)}</Text>
          <Pressable accessibilityLabel="Día siguiente" disabled={isToday} onPress={() => setDate(shift(date, 1))} style={{ padding: 10, opacity: isToday ? 0.3 : 1 }}><Text style={{ color: t.ink, fontSize: 20 }}>›</Text></Pressable>
        </Row>
      </Row>

      <Card>
        <Row>
          <Ring value={tot.k} target={T.kcal} />
          <View style={{ flex: 1, marginLeft: 16, gap: 10 }}>
            <MacroBar label="Proteína" value={tot.p} target={T.prot} color={t.p} />
            <MacroBar label="Carbohidratos" value={tot.c} target={T.carb} color={t.c} />
            <MacroBar label="Grasas" value={tot.f} target={T.fat} color={t.f} />
          </View>
        </Row>
      </Card>
      <View style={{ marginTop: 8, paddingHorizontal: 4 }}><Row between><Muted>Consumido: {Math.round(tot.k)} kcal</Muted><Muted style={{ flexShrink: 1, textAlign: 'right', marginLeft: 12 }}>Objetivo: {T.kcal} kcal{credit ? ` (+${credit} ejercicio)` : ''}</Muted></Row></View>

      {strava.on ? (
        <Card>
          <Row between><H2>🏃 Ejercicio</H2><Muted>{burned ? `${Math.round(burned)} kcal` : ''}</Muted></Row>
          {acts.length === 0 ? <Muted style={{ marginTop: 8 }}>{stravaBusy ? 'Leyendo Strava…' : 'Sin actividades en Strava este día.'}</Muted> : null}
          {acts.map((a) => (
            <View key={a.id} style={[s.kv, { alignItems: 'center' }]}>
              <View style={{ flex: 1 }}>
                <Body>{a.n}</Body>
                <Muted>{sportLabel(a.sp)} · {a.min} min{a.km >= 0.1 ? ` · ${a.km.toLocaleString('es')} km` : ''}</Muted>
              </View>
              <Body bold>{a.k ?? '—'}</Body>
            </View>
          ))}
          {credit ? <Muted style={{ marginTop: 8 }}>Sumamos {credit} kcal a tu meta de hoy ({strava.pct}% de lo quemado).</Muted> : null}
        </Card>
      ) : null}

      <Card>
        <Row between>
          <H2>💧 Agua</H2>
          <Row>
            <Pressable accessibilityLabel="Menos agua" onPress={() => addWater(date, -1)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.greenLight, alignItems: 'center', justifyContent: 'center', marginRight: 6 }}><Text style={{ color: t.greenDark, fontSize: 20, fontWeight: '700' }}>−</Text></Pressable>
            <Pressable accessibilityLabel="Más agua" onPress={() => addWater(date, 1)} style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.greenLight, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.greenDark, fontSize: 20, fontWeight: '700' }}>+</Text></Pressable>
          </Row>
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
          {Array.from({ length: Math.max(T.water, d.water) }, (_, i) => <View key={i} style={{ width: 26, height: 32, borderRadius: 6, borderWidth: 2, borderColor: i < d.water ? t.water : t.line, backgroundColor: i < d.water ? t.water : 'transparent' }} />)}
        </View>
        <Muted style={{ marginTop: 8 }}>{litres(d.water)} L de {litres(T.water)} L (1 vaso = {GLASS_ML} ml)</Muted>
      </Card>

      {MEALS.map((m) => {
        const items = d.meals[m];
        return (
          <Card key={m}>
            <Row between><H2>{MEAL_LABEL[m]}</H2><Muted>{Math.round(items.reduce((a, e) => a + e.k, 0))} kcal</Muted></Row>
            {items.length === 0 ? <Muted style={{ marginTop: 8 }}>Aún no registraste nada.</Muted> : null}
            {items.map((e) => (
              <View key={e.id} style={[s.kv, { alignItems: 'center' }]}>
                <Pressable style={{ flex: 1 }} onPress={() => go(m, e.id)} accessibilityLabel={`Editar ${e.n}`}>
                  <Body>{e.n}</Body>
                  <Muted>{e.g.toLocaleString('es')} g · P {Math.round(e.p)} · C {Math.round(e.c)} · G {Math.round(e.f)}{e.ai ? ' · estimado IA' : ''}</Muted>
                </Pressable>
                <Body bold>{Math.round(e.k)}</Body>
                <Pressable accessibilityLabel={`Quitar ${e.n}`} onPress={() => removeEntry(date, m, e.id)} style={{ padding: 8, marginLeft: 4 }}><Text style={{ color: t.muted, fontSize: 16 }}>✕</Text></Pressable>
              </View>
            ))}
            <Pressable accessibilityRole="button" onPress={() => go(m)} style={{ paddingTop: 10 }}><Text style={{ color: t.greenDark, fontWeight: '700' }}>＋ Agregar alimento</Text></Pressable>
          </Card>
        );
      })}
    </Screen>
  );
}
