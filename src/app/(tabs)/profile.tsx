import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { floorFor, GOALS, weeksToTarget } from '@/domain/calc';
import type { StravaPct } from '@/domain/strava';
import { cloudEnabled, supabase } from '@/data/supabase';
import { useStore } from '@/data/store';
import { disablePush } from '@/data/push';
import { stravaActions, useStrava } from '@/data/strava';
import { Body, Btn, Card, ErrorText, Field, H1, H2, IconBtn, Label, LinkBtn, Muted, Row, Screen, Seg } from '@/ui/kit';
import { Reminders } from '@/ui/Reminders';
import { WidgetCard } from '@/ui/WidgetCard';

const SYNC_TEXT = { off: '', syncing: 'Sincronizando…', ok: 'Tus datos están guardados.', error: 'No pudimos sincronizar. Tus datos siguen en este teléfono.' } as const;

const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: 'Correo o contraseña incorrectos.',
  email_not_confirmed: 'Falta confirmar tu cuenta: abre el enlace que te enviamos por correo.',
  user_already_exists: 'Ya existe una cuenta con ese correo. Toca «Iniciar sesión».',
  weak_password: 'Contraseña muy débil: usa al menos 6 caracteres.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Revisa el correo y la contraseña.',
  over_email_send_rate_limit: 'Se enviaron demasiados correos. Espera una hora e inténtalo de nuevo.',
  over_request_rate_limit: 'Demasiados intentos. Espera unos minutos.',
};
const authMessage = (e: { code?: string; name?: string }) =>
  (e.code && AUTH_ERRORS[e.code]) || (e.name === 'AuthRetryableFetchError' ? 'Sin conexión. Revisa tu internet e inténtalo de nuevo.' : 'No pudimos completar la operación. Inténtalo de nuevo.');

export default function Profile() {
  const router = useRouter();
  const { state, sync, resetAll, syncNow, tuneTargets, setFast } = useStore();
  const p = state.profile!, t = state.targets!, weeks = weeksToTarget(p, t);
  const [arm, setArm] = useState(false);
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);

  const bump = (n: number) => tuneTargets({ tdee: p.tdee, adj: (p.adj ?? 0) + n });

  const auth = async (mode: 'in' | 'up') => {
    if (!supabase) return;
    setErr(null); setInfo(null);
    if (!email.trim() || !pass) return setErr('Escribe tu correo y una contraseña.');
    const { data, error } = mode === 'in' ? await supabase.auth.signInWithPassword({ email: email.trim(), password: pass }) : await supabase.auth.signUp({ email: email.trim(), password: pass });
    if (error) return setErr(authMessage(error));
    if (mode === 'up' && !data.session) setInfo('Te enviamos un correo. Abre el enlace para confirmar tu cuenta (si la página da error, no importa) y vuelve aquí a iniciar sesión.');
    else syncNow();
  };

  return (
    <Screen>
      <H1>Perfil</H1>
      <Card>
        <Row between><H2>{GOALS[p.goal].label}</H2><LinkBtn title="Editar" onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} /></Row>
        <Muted>{p.weight.toLocaleString('es')} kg{p.target ? ` → ${p.target.toLocaleString('es')} kg` : ''}{weeks ? ` · unas ${weeks} semanas` : ''}</Muted>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14 }}>
          <IconBtn name="minus" label="Bajar la meta 50 kcal" tone="soft" disabled={t.kcal - 50 < floorFor(p.sex)} onPress={() => bump(-50)} />
          <View style={{ flex: 1, alignItems: 'center' }}><H1>{t.kcal.toLocaleString('es')}</H1><Muted>kcal al día</Muted></View>
          <IconBtn name="plus" label="Subir la meta 50 kcal" tone="soft" disabled={t.kcal + 50 > 6000} onPress={() => bump(50)} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
          {[[`${t.prot} g`, 'Proteína'], [`${t.carb} g`, 'Carbos'], [`${t.fat} g`, 'Grasas']].map(([v, l]) => <View key={l}><Body bold>{v}</Body><Muted>{l}</Muted></View>)}
        </View>
        {p.adj || p.tdee ? <View style={{ marginTop: 14, alignItems: 'center' }}><LinkBtn title="Volver a la meta calculada" onPress={() => tuneTargets({})} /></View> : null}
      </Card>
      {p.age >= 18 ? (
        <Card>
          <H2>Ayuno intermitente</H2>
          <View style={{ marginTop: 10 }}><Seg value={String(state.fast?.h ?? 0)} options={[['0', 'No'], ['12', '12 h'], ['14', '14 h'], ['16', '16 h']]} onChange={(v) => setFast(+v ? { h: +v, start: state.fast?.start ?? null } : null)} /></View>
          {state.fast ? <Muted style={{ marginTop: 10 }}>El reloj aparece en Hoy. Consulta antes a un profesional si estás embarazada, tienes diabetes o has tenido un trastorno alimentario.</Muted> : null}
        </Card>
      ) : null}
      {cloudEnabled ? (
        <Card>
          {sync === 'signed-out' ? (
            <>
              <H2>Tu cuenta</H2>
              <Muted style={{ marginTop: 4 }}>Guarda tus datos y usa la IA.</Muted>
              <Label>Correo</Label><Field accessibilityLabel="Correo" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />
              <Label>Contraseña</Label><Field accessibilityLabel="Contraseña" value={pass} onChangeText={setPass} secureTextEntry autoComplete="password" onSubmitEditing={() => auth('in')} />
              <ErrorText>{err}</ErrorText>{info ? <Body>{info}</Body> : null}
              <Btn title="Iniciar sesión" onPress={() => auth('in')} />
              <View style={{ alignItems: 'center', marginTop: 6 }}><LinkBtn title="Crear cuenta" onPress={() => auth('up')} /></View>
            </>
          ) : (
            <>
              <Row between><H2>Tu cuenta</H2><LinkBtn title="Cerrar sesión" onPress={async () => { await disablePush(); await supabase?.auth.signOut(); }} /></Row>
              <Muted>{SYNC_TEXT[sync]}</Muted>
              {sync === 'error' ? <LinkBtn title="Reintentar" onPress={syncNow} /> : null}
            </>
          )}
        </Card>
      ) : null}
      {cloudEnabled ? <Reminders key={sync === 'signed-out' ? 'out' : 'in'} signedIn={sync !== 'signed-out'} fasting={!!state.fast} /> : null}
      {cloudEnabled && sync !== 'signed-out' ? <WidgetCard /> : null}
      {cloudEnabled ? <StravaCard /> : null}
      <View style={{ alignItems: 'center', marginTop: 18 }}>
        <LinkBtn title={arm ? '¿Seguro? Toca otra vez para borrar todo' : 'Borrar mis datos'} danger onPress={async () => { if (!arm) return setArm(true); setArm(false); await resetAll(); router.replace('/onboarding'); }} />
        <Muted style={{ textAlign: 'center', marginTop: 6, fontSize: 12 }}>Valores orientativos; no reemplazan a un nutricionista.{'\n'}Productos y sus fotos: Open Food Facts.</Muted>
      </View>
    </Screen>
  );
}

function StravaCard() {
  const { state, busy, err } = useStrava();
  // Strava exige una suscripción de pago para conectar apps nuevas: la tarjeta solo aparece si ya está conectada.
  if (!state.on) return null;
  return (
    <Card>
      <Row between><H2>Strava</H2><LinkBtn title="Desconectar" onPress={() => stravaActions.disconnect()} disabled={busy} /></Row>
      <Muted style={{ marginBottom: 8 }}>¿Cuánto de lo quemado sumo a tu meta?</Muted>
      <Seg value={String(state.pct)} options={[['0', 'Nada'], ['50', 'La mitad'], ['100', 'Todo']]} onChange={(v) => stravaActions.setPct(Number(v) as StravaPct)} />
      <ErrorText>{err}</ErrorText>
    </Card>
  );
}
