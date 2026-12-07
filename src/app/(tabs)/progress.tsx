import { useState } from 'react';
import { Platform, View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseD, shift, today } from '@/domain/dates';
import { dayHasFood, dayTotals } from '@/domain/nutrition';
import { useStore } from '@/data/store';
import { Body, Btn, Card, ErrorText, Field, H1, H2, Label, Muted, Row, Screen, useStyles } from '@/ui/kit';

export default function Progress() {
  const { state, logWeight } = useStore();
  const { t } = useStyles();
  const [w, setW] = useState(''); const [err, setErr] = useState<string | null>(null);
  const T = state.targets!, weights = [...state.weights].sort((a, b) => (a.d < b.d ? -1 : 1));
  const first = weights[0], last = weights[weights.length - 1];

  const days = Array.from({ length: 7 }, (_, i) => shift(today(), -(6 - i)));
  const kcals = days.map((d) => dayTotals(state.log[d]).k);
  const logged = days.filter((d) => dayHasFood(state.log[d]));
  const onTarget = logged.filter((d) => { const k = dayTotals(state.log[d]).k; return k >= T.kcal * 0.9 && k <= T.kcal * 1.1; }).length;
  const avg = logged.length ? Math.round(logged.reduce((a, d) => a + dayTotals(state.log[d]).k, 0) / logged.length) : 0;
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
    if (weights.length < 2) return <Muted style={{ marginTop: 8 }}>Registra al menos dos pesos para ver tu gráfico.</Muted>;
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
    const mx = Math.max(T.kcal * 1.25, ...kcals), base = H - 20, bw = 28, gap = (WIDTH - 7 * bw) / 8;
    const Y = (v: number) => base - (v / mx) * (base - 14);
    return (
      <Svg viewBox={`0 0 ${WIDTH} ${H}`} width="100%" height={170}>
        {kcals.map((v, i) => {
          const x = gap + i * (bw + gap), ok = v >= T.kcal * 0.9 && v <= T.kcal * 1.1;
          return (
            <G key={days[i]}>
              {v > 0 ? <Rect x={x} y={Y(v)} width={bw} height={Math.max(0, base - Y(v))} rx={5} fill={ok ? t.green : t.warn} /> : null}
              {v > 0 ? <SvgText x={x + bw / 2} y={Y(v) - 4} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor="middle">{String(Math.round(v))}</SvgText> : null}
              <SvgText x={x + bw / 2} y={H - 5} fontSize={10} fontFamily={ff} fill={t.muted} textAnchor="middle">{parseD(days[i]).toLocaleDateString('es', { weekday: 'narrow' }).toUpperCase()}</SvgText>
            </G>
          );
        })}
        <Line x1={0} x2={WIDTH} y1={Y(T.kcal)} y2={Y(T.kcal)} stroke={t.muted} strokeDasharray="4 4" />
      </Svg>
    );
  };

  const stat = (label: string, v: string) => <View style={{ flex: 1, backgroundColor: t.card, borderRadius: 18, padding: 16 }}><Muted>{label}</Muted><H1>{v}</H1></View>;

  return (
    <Screen>
      <H1>Tu progreso</H1>
      <Card>
        <Row between><H2>Peso</H2><Body bold>{last.w.toLocaleString('es')} kg</Body></Row>
        {weights.length > 1 ? <Muted>{last.w === first.w ? 'Sin cambios' : `${last.w > first.w ? '+' : '−'}${Math.abs(last.w - first.w).toLocaleString('es', { maximumFractionDigits: 1 })} kg desde el ${parseD(first.d).toLocaleDateString('es', { day: 'numeric', month: 'short' })}`}</Muted> : null}
        {chart()}
        <Label>Registrar peso de hoy (kg)</Label>
        <Field value={w} onChangeText={setW} keyboardType="decimal-pad" placeholder={fmt(last.w)} />
        <ErrorText>{err}</ErrorText>
        <Btn title="Guardar" onPress={save} />
        <Muted style={{ marginTop: 8 }}>Al guardar, recalculamos tus objetivos con tu nuevo peso.</Muted>
      </Card>
      <Card><H2>Calorías · últimos 7 días</H2>{bars()}<Muted>Naranjo: dentro de ±10% de tu objetivo; rojo: fuera de ese rango ({T.kcal} kcal).</Muted></Card>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>{stat('Racha', `${streak} ${streak === 1 ? 'día' : 'días'}`)}{stat('Promedio', `${avg} kcal`)}</View>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>{stat('En objetivo (7d)', `${onTarget} / ${logged.length}`)}{stat('Registrados (7d)', `${logged.length} / 7`)}</View>
    </Screen>
  );
}
