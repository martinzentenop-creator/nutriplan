import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useStore } from '@/data/store';
import { Body, Card, H2, LinkBtn, Muted, Row, useStyles } from './kit';

const HOUR = 3_600_000;
const span = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return `${Math.floor(m / 60)} h ${m % 60} min`; };
const clock = (ms: number) => new Date(ms).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false });

/** Reloj de ayuno: se inicia y termina a mano. */
export function FastCard() {
  const { state, setFast } = useStore();
  const { s, t } = useStyles();
  const [now, setNow] = useState(() => Date.now());
  const fast = state.fast, start = fast?.start ?? null;
  useEffect(() => {
    if (!start) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [start]);
  if (!fast) return null;
  if (!start) {
    return <Card><Row between><H2>Ayuno de {fast.h} h</H2><LinkBtn title="Empezar" onPress={() => { const n = Date.now(); setNow(n); setFast({ ...fast, start: n }); }} /></Row></Card>;
  }
  const end = start + fast.h * HOUR, spent = Math.max(0, now - start), done = now >= end;
  return (
    <Card>
      <Row between><H2>{done ? '¡Ayuno cumplido!' : 'Ayuno'}</H2><LinkBtn title="Terminar" onPress={() => setFast({ ...fast, start: null })} /></Row>
      <Row between><Body bold>{span(spent)}</Body><Muted>{done ? `Meta: ${fast.h} h` : `Termina a las ${clock(end)}`}</Muted></Row>
      <View style={[s.track, { marginTop: 8 }]}><View style={{ width: `${Math.min(100, (spent / (fast.h * HOUR)) * 100)}%`, height: '100%', backgroundColor: t.green, borderRadius: 9 }} /></View>
      {spent < 6 * HOUR ? <View style={{ marginTop: 12 }}><LinkBtn title="Empecé 30 min antes" onPress={() => setFast({ ...fast, start: start - HOUR / 2 })} /></View> : null}
    </Card>
  );
}
