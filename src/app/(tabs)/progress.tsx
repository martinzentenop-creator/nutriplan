import { useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseD, shift, today } from '@/domain/dates';
import { suggestAdjustment } from '@/domain/adaptive';
import { dayFiber, dayHasFood, dayTotals } from '@/domain/nutrition';
import type { MeasureKey } from '@/domain/types';
import { useStore } from '@/data/store';
import { Body, Btn, Card, ErrorText, Field, H1, H2, IconBtn, Label, Muted, Row, Screen, Seg, useStyles } from '@/ui/kit';

const MEASURES: [MeasureKey, string][] = [['waist', 'Cintura'], ['hip', 'Cadera'], ['arm', 'Brazo']];
const num = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 });

export default function Progress() {
  const { state, logWeight, tuneTargets } = useStore();
  const [range, setRange] = useState<'7' | '30'>('7');
  const { t } = useStyles();
  const [w, setW] = useState(''); const [err, setErr] = useState<string | null>(null);
  const T = state.targets!, weights = [...state.weights].sort((a, b) => (a.d < b.d ? -1 : 1));
  const first = weights[0], last = weights[weights.length - 1];

  const N = +range, days = Array.from({ length: N }, (_, i) => shift(today(), -(N - 1 - i)));
  const kcals = days.map((d) => dayTotals(state.log[d]).k);
  const logged = days.filter((d) => dayHasFood(state.log[d]));
  const mean = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
  const avg = mean(logged.map((d) => dayTotals(state.log[d]).k)), prot = mean(logged.map((d) => dayTotals(state.log[d]).p));
  const fibers = logged.map((d) => dayFiber(state.log[d])).filter((x): x is number => x != null), fiber = mean(fibers);
  const adjust = suggestAdjustment(state.profile!, T, state.weights, state.log, today());
  const perWeek = (r: number) => (Math.abs(r) < 0.05 ? 'tu peso está estable' : `${r < 0 ? 'bajas' : 'subes'} ${num(Math.abs(r))} kg por semana`);
  let streak = 0, cur = dayHasFood(state.log[today()]) ? today() : shift(today(), -1);
  while (dayHasFood(state.log[cur])) { streak++; cur = shift(cur, -1); }

  const save = () => {
    const v = parseFloat(w.replace(',', '.'));
    if (!(v >= 35 && v <= 250)) return setErr('Ingresa un peso entre 35 y 250 kg.');
    logWeight(v); setW(''); setErr(null);
  };

  const WIDTH = 320, H = 150;
  const ff = Platform.select({ web: 'system-ui, -apple-system, sans-serif', default: undefined });
  const fmt = (n: number) => n.toLocaleString('es', { maximumFractionDigits: 1 });
  const chart = () => {
    if (weights.length < 2) return null;
    const tg = state.profile!.target, px = 30, py = 18;
    const vals = weights.map((x) => x.w).concat(tg ? [tg] : []);
    const mn = Math.min(...vals) - 1, mx = Math.max(...vals) + 1;
    const t0 = parseD(first.d).getTime(), t1 = parseD(last.d).getTime();
    const X = (i: number) => px + ((parseD(weights[i].d).getTime() - t0) / (t1 - t0)) * (WIDTH - 2 * px);
    const Y = (v: number) => H - py - ((v - mn) / (mx - mn)) * (H - 2 * py);
    return (
      <Svg viewBox={`0 0 ${WIDTH} ${H}`} width="100%" height={170}>
        {tg ? <><Line x1={px} x2={WIDTH - px} y1={Y(tg)} y2={Y(tg)} stroke={t.c} strokeDasharray="4 4" /><SvgText x={WIDTH - px} y={Y(tg) - 4} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor="end">{`objetivo ${tg}`}</SvgText></> : null}
        <Polyline points={weights.map((p, i) => `${X(i)},${Y(p.w)}`).join(' ')} fill="none" stroke={t.green} strokeWidth={2.5} />
        {weights.map((p, i) => <Circle key={p.d} cx={X(i)} cy={Y(p.w)} r={3.5} fill={t.green} />)}
        <SvgText x={X(weights.length - 1)} y={Y(last.w) - 8} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor="middle">{fmt(last.w)}</SvgText>
      </Svg>
    );
  };

  const bars = () => {
    const mx = Math.max(T.kcal * 1.25, ...kcals), base = H - 20, wide = N === 7, bw = wide ? 28 : 6, gap = (WIDTH - N * bw) / (N + 1);
    const Y = (v: number) => base - (v / mx) * (base - 14);
    return (
      <Svg viewBox={`0 0 ${WIDTH} ${H}`} width="100%" height={170}>
        {kcals.map((v, i) => {
          const x = gap + i * (bw + gap), ok = v >= T.kcal * 0.9 && v <= T.kcal * 1.1;
          return (
            <G key={days[i]}>
              {v > 0 ? <Rect x={x} y={Y(v)} width={bw} height={Math.max(0, base - Y(v))} rx={wide ? 5 : 3} fill={ok ? t.green : t.warn} /> : null}
              {v > 0 && wide ? <SvgText x={x + bw / 2} y={Y(v) - 4} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor="middle">{String(Math.round(v))}</SvgText> : null}
              {wide || i % 7 === 1 ? <SvgText x={i === 29 ? x + bw : x + bw / 2} y={H - 5} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor={i === 29 ? 'end' : 'middle'}>{wide ? parseD(days[i]).toLocaleDateString('es', { weekday: 'narrow' }).toUpperCase() : parseD(days[i]).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</SvgText> : null}
            </G>
          );
        })}
        <Line x1={0} x2={WIDTH} y1={Y(T.kcal)} y2={Y(T.kcal)} stroke={t.muted} strokeDasharray="4 4" />
      </Svg>
    );
  };

  const stat = (label: string, v: string, goal?: string) => <View style={{ flex: 1, backgroundColor: t.card, borderRadius: 18, padding: 16 }}><Muted>{label}</Muted><H1>{v}</H1>{goal ? <Muted>{goal}</Muted> : null}</View>;

  return (
    <Screen>
      <H1>Progreso</H1>
      {adjust ? (
        <Card style={{ borderWidth: 1.5, borderColor: t.green }}>
          <H2>Ajusta tu meta a {adjust.kcal.toLocaleString('es')} kcal</H2>
          <Muted style={{ marginTop: 6 }}>Comes unas {adjust.intake.toLocaleString('es')} kcal al día y {perWeek(adjust.rate)}. Con eso sabemos cuánto gasta tu cuerpo de verdad.</Muted>
          <Btn title="Ajustar meta" onPress={() => tuneTargets({ tdee: adjust.tdee })} />
        </Card>
      ) : null}
      <Card>
        <Row between><H2>Peso</H2><Body bold>{fmt(last.w)} kg</Body></Row>
        {weights.length > 1 && last.w !== first.w ? <Muted>{last.w > first.w ? '+' : '−'}{fmt(Math.abs(last.w - first.w))} kg desde el {parseD(first.d).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</Muted> : null}
        {chart()}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
          <View style={{ flex: 1 }}><Field accessibilityLabel="Peso de hoy en kilos" value={w} onChangeText={setW} onSubmitEditing={save} keyboardType="decimal-pad" placeholder="Peso de hoy (kg)" /></View>
          <IconBtn name="check" label="Guardar peso" tone="solid" onPress={save} disabled={!w.trim()} />
        </View>
        <ErrorText>{err}</ErrorText>
      </Card>
      <Card>
        <Row between><H2>Calorías</H2><View style={{ width: 170 }}><Seg value={range} options={[['7', '7 días'], ['30', '30 días']]} onChange={setRange} /></View></Row>
        {bars()}
        <Muted>Línea: tu meta de {T.kcal.toLocaleString('es')} kcal. En rojo, los días lejos de ella.</Muted>
      </Card>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>{stat('Promedio diario', avg ? `${avg.toLocaleString('es')}` : '—', `de ${T.kcal.toLocaleString('es')} kcal`)}{stat('Días seguidos', String(streak), 'anotando')}</View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>{stat('Proteína al día', prot ? `${prot} g` : '—', `de ${T.prot} g`)}{stat('Fibra al día', fibers.length ? `${fiber} g` : '—', 'ideal: 25 g o más')}</View>
      <Measures />
    </Screen>
  );
}

/** Cintura, cadera y brazo: a veces cambian antes que el peso. */
function Measures() {
  const { state, logMeasures } = useStore();
  const [v, setV] = useState<Partial<Record<MeasureKey, string>>>({});
  const [err, setErr] = useState<string | null>(null);
  const list = [...state.measures].sort((a, b) => (a.d < b.d ? -1 : 1));
  const save = () => {
    const out: Partial<Record<MeasureKey, number>> = {};
    for (const [k] of MEASURES) {
      const raw = v[k]?.trim();
      if (!raw) continue;
      const n = parseFloat(raw.replace(',', '.'));
      if (!(n >= 10 && n <= 250)) return setErr('Escribe las medidas en centímetros.');
      out[k] = Math.round(n * 10) / 10;
    }
    logMeasures(out); setV({}); setErr(null);
  };
  return (
    <Card>
      <H2>Medidas</H2>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, alignItems: 'flex-end' }}>
        {MEASURES.map(([k, label]) => {
          const all = list.filter((x) => x[k] != null), last = all[all.length - 1]?.[k], diff = all.length > 1 ? last! - all[0][k]! : 0;
          return (
            <View key={k} style={{ flex: 1 }}>
              <Label>{label}</Label>
              {last != null ? <View style={{ marginBottom: 8 }}><Body bold>{num(last)} cm</Body><Muted>{diff ? `${diff > 0 ? '+' : '−'}${num(Math.abs(diff))}` : 'inicial'}</Muted></View> : null}
              <Field accessibilityLabel={`${label} en centímetros`} value={v[k] ?? ''} onChangeText={(x) => setV({ ...v, [k]: x })} onSubmitEditing={save} keyboardType="decimal-pad" placeholder="cm" />
            </View>
          );
        })}
        <IconBtn name="check" label="Guardar medidas" tone="solid" onPress={save} disabled={!Object.values(v).some((x) => x?.trim())} />
      </View>
      <ErrorText>{err}</ErrorText>
    </Card>
  );
}
