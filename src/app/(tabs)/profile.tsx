import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { ACTIVITY, GOALS, weeksToTarget } from '@/domain/calc';
import { shift, today } from '@/domain/dates';
import { actsOf, burnedOn, type StravaPct } from '@/domain/strava';
import { AVOID_LABELS } from '@/domain/foods.data';
import { cloudEnabled, supabase } from '@/data/supabase';
import { useStore } from '@/data/store';
import { stravaActions, useStrava } from '@/data/strava';
import { Btn, Card, ErrorText, Field, H1, H2, KV, Label, Muted, Row, Screen, Seg, useStyles } from '@/ui/kit';

const SYNC_TEXT = { off: '📱 Tus datos se guardan solo en este dispositivo.', 'signed-out': '☁️ Inicia sesión para sincronizar entre dispositivos.', syncing: '☁️ Sincronizando…', ok: '☁️ Sincronizado con tu cuenta.', error: '⚠️ No pudimos sincronizar; tus datos siguen guardados en este dispositivo.' } as const;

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
  const { state, sync, resetAll, syncNow } = useStore();
  const p = state.profile!, t = state.targets!, weeks = weeksToTarget(p, t);
  const [arm, setArm] = useState(false);
  const [email, setEmail] = useState(''); const [pass, setPass] = useState(''); const [err, setErr] = useState<string | null>(null); const [info, setInfo] = useState<string | null>(null);

  const auth = async (mode: 'in' | 'up') => {
    if (!supabase) return;
    setErr(null); setInfo(null);
    if (!email.trim() || !pass) return setErr('Escribe tu correo y una contraseña.');
    const { data, error } = mode === 'in' ? await supabase.auth.signInWithPassword({ email: email.trim(), password: pass }) : await supabase.auth.signUp({ email: email.trim(), password: pass });
    if (error) return setErr(authMessage(error));
    if (mode === 'up' && !data.session) setInfo('Te enviamos un correo: abre el enlace para confirmar tu cuenta (si la página que se abre sale en blanco o con error, no importa) y luego vuelve aquí y toca «Iniciar sesión».');
    else syncNow();
  };

  return (
    <Screen>
      <H1>Perfil</H1>
      <Card>
        <Row between><H2>{p.name || 'Mi plan'}</H2><Muted>{GOALS[p.goal].label}</Muted></Row>
        <KV k="Calorías" v={`${t.kcal} kcal`} /><KV k="Proteína" v={`${t.prot} g`} /><KV k="Carbohidratos" v={`${t.carb} g`} /><KV k="Grasas" v={`${t.fat} g`} />
        <KV k="Metabolismo basal" v={`${t.bmr} kcal`} /><KV k="Gasto total estimado" v={`${t.tdee} kcal`} />
        {weeks ? <Muted style={{ marginTop: 8 }}>🎯 Unas {weeks} semanas hasta {p.target} kg si sigues el plan.</Muted> : null}
        <Btn title="Editar datos y objetivo" variant="ghost" onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} />
      </Card>
      <Card>
        <H2>Mis datos</H2>
        <KV k="Edad · Estatura · Peso" v={`${p.age} años · ${p.height} cm · ${p.weight} kg`} />
        <KV k="Actividad" v={ACTIVITY[p.activity].label} />
        <KV k="Alimentación" v={p.diet === 'veg' ? 'Vegetariana' : 'Come de todo'} />
        <KV k="Evito" v={p.avoid.length ? p.avoid.map((k) => AVOID_LABELS[k]).join(', ') : 'Nada'} />
      </Card>
      <StravaCard />
      <Card>
        <H2>Cuenta y sincronización</H2>
        <Muted style={{ marginTop: 4 }}>{SYNC_TEXT[sync]}</Muted>
        {cloudEnabled && sync === 'signed-out' ? (
          <View>
            <Label>Correo</Label><Field value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
            <Label>Contraseña</Label><Field value={pass} onChangeText={setPass} secureTextEntry autoComplete="password" />
            <ErrorText>{err}</ErrorText>{info ? <Muted style={{ marginTop: 8 }}>{info}</Muted> : null}
            <Btn title="Iniciar sesión" onPress={() => auth('in')} /><Btn title="Crear cuenta" variant="ghost" onPress={() => auth('up')} />
          </View>
        ) : null}
        {cloudEnabled && sync !== 'signed-out' ? <Btn title="Cerrar sesión" variant="ghost" onPress={() => supabase?.auth.signOut()} /> : null}
      </Card>
      <Card>
        <Btn title={arm ? '¿Seguro? Toca otra vez para borrar todo' : 'Borrar todos mis datos'} variant="danger" onPress={async () => { if (!arm) return setArm(true); setArm(false); await resetAll(); router.replace('/onboarding'); }} />
      </Card>
      <Muted style={{ textAlign: 'center', marginTop: 18 }}>NutriPlan es una herramienta orientativa y no reemplaza el consejo de un nutricionista o médico.</Muted>
    </Screen>
  );
}

function StravaCard() {
  const { state, busy, err } = useStrava();
  const { s, t } = useStyles();
  const week = Array.from({ length: 7 }, (_, i) => shift(today(), -i));
  const n = week.reduce((a, d) => a + actsOf(state, d).length, 0), k = week.reduce((a, d) => a + burnedOn(state, d), 0);
  if (!state.on) {
    return (
      <Card>
        <H2>Strava</H2>
        <Muted style={{ marginTop: 6 }}>Conecta tu Strava para ver tus entrenamientos en el diario y sumar las calorías que quemas a tu meta del día. Solo se leen tus actividades; no se publica ni se modifica nada.</Muted>
        {!cloudEnabled ? <Muted style={{ marginTop: 8 }}>Requiere conectar Supabase (ver README).</Muted> : null}
        <ErrorText>{err}</ErrorText>
        <Btn title={busy ? 'Conectando…' : 'Conectar Strava'} onPress={() => stravaActions.connect()} disabled={busy || !cloudEnabled} />
      </Card>
    );
  }
  return (
    <Card>
      <Row between><H2>Strava</H2><Text style={{ color: t.greenDark, fontWeight: '700' }}>Conectado ✓</Text></Row>
      <KV k="Últimos 7 días" v={`${n} actividad${n === 1 ? '' : 'es'} · ${Math.round(k)} kcal`} />
      <Label>Sumar a mi meta diaria lo quemado</Label>
      <Seg value={String(state.pct)} options={[['0', '0%'], ['50', '50%'], ['100', '100%']]} onChange={(v) => stravaActions.setPct(Number(v) as StravaPct)} />
      <Muted style={{ marginTop: 8 }}>Strava estima las calorías, así que sumar solo una parte (50%) es una opción prudente.{state.at ? ` Actualizado ${new Date(state.at).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}.` : ''}</Muted>
      <ErrorText>{err}</ErrorText>
      <Row>
        <View style={{ flex: 1, marginRight: 8 }}><Btn title={busy ? 'Actualizando…' : '↻ Actualizar'} variant="ghost" onPress={() => stravaActions.refresh()} disabled={busy} /></View>
        <View style={{ flex: 1 }}><Btn title="Desconectar" variant="ghost" onPress={() => stravaActions.disconnect()} disabled={busy} /></View>
      </Row>
      <Muted style={[s.muted, { marginTop: 8, fontSize: 12 }]}>«Desconectar» revoca el acceso en Strava y borra lo guardado aquí.</Muted>
    </Card>
  );
}
