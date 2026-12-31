import { useState } from 'react';
import { Switch, View } from 'react-native';
import { disablePush, enablePush, loadPrefs, pushSupport, savePrefs } from '@/data/push';
import { DEFAULT_PREFS, MEAL_TIMES, type MealTime, type Prefs } from '@/domain/reminders';
import { MEAL_LABEL } from '@/domain/types';
import { Body, Btn, Card, ErrorText, H2, LinkBtn, Muted, Row, useStyles } from './kit';

/** Recordatorios por notificación. Solo existen en la web instalada; en el resto la tarjeta no aparece. */
export function Reminders({ signedIn, fasting }: { signedIn: boolean; fasting: boolean }) {
  const { t } = useStyles();
  const [support, setSupport] = useState(pushSupport);
  const [prefs, setPrefs] = useState<Prefs | null>(loadPrefs);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (support === 'none') return null;

  const change = (x: Partial<Prefs>) => {
    const next = { ...prefs!, ...x };
    setPrefs(next); setErr(null);
    savePrefs(next, (ok) => setErr(ok ? null : 'No se guardó el cambio. Se intentará de nuevo al abrir la app.'));
  };
  const enable = async () => {
    setBusy(true); setErr(null);
    try { if ((await enablePush(DEFAULT_PREFS)) === 'denied') setSupport(pushSupport()); } catch { setErr('No se pudo enviar el aviso de prueba. Revisa tu conexión e intenta de nuevo.'); }
    setPrefs(loadPrefs()); setBusy(false);
  };
  const disable = async () => { setPrefs(null); setErr(null); await disablePush(); };

  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
    <Switch accessibilityLabel={label} value={on} onValueChange={set} trackColor={{ true: t.green, false: '#3a3a3a' }} thumbColor="#fff" {...{ activeThumbColor: '#fff' }} />
  );
  const flag = (key: 'water' | 'weight' | 'fast', label: string, hint: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 12 }}>
      <View style={{ flex: 1 }}><Body>{label}</Body><Muted>{hint}</Muted></View>{toggle(label, prefs![key], (v) => change({ [key]: v }))}
    </View>
  );
  const meal = (m: MealTime) => (
    <View key={m} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 12 }}>
      <View style={{ flex: 1 }}><Body>{MEAL_LABEL[m]}</Body></View>
      {prefs![m] ? (
        <input
          type="time" aria-label={`Hora de ${MEAL_LABEL[m]}`} value={prefs![m]!} onChange={(e) => { if (e.target.value) change({ [m]: e.target.value }); }}
          style={{ font: 'inherit', fontFamily: 'system-ui', fontSize: 16, color: t.ink, background: t.bg, border: 0, borderRadius: 10, padding: '8px 10px', colorScheme: 'dark' }}
        />
      ) : null}
      {toggle(MEAL_LABEL[m], !!prefs![m], (v) => change({ [m]: v ? DEFAULT_PREFS[m] : null }))}
    </View>
  );

  return (
    <Card>
      {prefs && signedIn && support === 'ok' ? (
        <>
          <Row between><H2>Recordatorios</H2><LinkBtn title="Desactivar" onPress={disable} /></Row>
          <View style={{ marginTop: 6 }}>
            {MEAL_TIMES.map(meal)}
            {flag('water', 'Agua', 'Tres veces al día, si te falta')}
            {flag('weight', 'Peso', 'Lunes a las 8:00')}
            {fasting ? flag('fast', 'Fin del ayuno', 'Al cumplir las horas') : null}
          </View>
        </>
      ) : (
        <>
          <H2>Recordatorios</H2>
          <Muted style={{ marginTop: 4 }}>
            {support === 'install' ? 'Para recibirlos, abre la app desde el ícono de tu pantalla de inicio. Si no lo tienes: Compartir → Agregar a inicio.'
              : support === 'blocked' ? 'Están bloqueados. Actívalos en Ajustes → Notificaciones → NutriPlan y vuelve a abrir la app.'
              : signedIn ? 'Te aviso a la hora de comer, solo si aún no has anotado.' : 'Inicia sesión para activarlos.'}
          </Muted>
          {support === 'ok' && signedIn ? <Btn title={busy ? 'Activando…' : 'Activar'} onPress={enable} disabled={busy} /> : null}
        </>
      )}
      <ErrorText>{err}</ErrorText>
    </Card>
  );
}
