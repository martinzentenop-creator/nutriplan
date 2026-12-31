import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ACTIVITY, GLASS_ML, GOALS, PACE_LABEL, calcTargets, minHealthyWeight, validateBasics, weeksToTarget } from '@/domain/calc';
import { AVOID_LABELS } from '@/domain/foods.data';
import type { ActivityLevel, Avoid, Diet, Goal, Pace, Profile, Sex } from '@/domain/types';
import { useStore } from '@/data/store';
import { cloudEnabled } from '@/data/supabase';
import { AccountForm } from '@/ui/AccountForm';
import { Body, Btn, Card, Chip, ErrorText, Field, H1, H2, KV, Label, LinkBtn, Muted, Option, Row, Screen, Seg, useStyles } from '@/ui/kit';
import { installHint } from '@/ui/web';

interface Draft { name: string; goal: Goal; sex: Sex; age: string; height: string; weight: string; activity: ActivityLevel; pace: Pace; target: string; diet: Diet; avoid: Avoid[] }

const fromProfile = (p: Profile): Draft => ({ ...p, age: String(p.age), height: String(p.height), weight: String(p.weight), target: p.target ? String(p.target) : '' });
const blank: Draft = { name: '', goal: 'lose', sex: 'f', age: '', height: '', weight: '', activity: 'light', pace: 'mod', target: '', diet: 'omni', avoid: [] };
const toProfile = (d: Draft): Profile => ({
  name: d.name.trim(), goal: d.goal, sex: d.sex, age: +d.age, height: +d.height, weight: +d.weight, activity: d.activity,
  pace: d.goal === 'maintain' ? 'mod' : d.pace, target: d.goal === 'maintain' || d.target === '' ? null : +d.target, diet: d.diet, avoid: d.avoid,
});
const rateText = (r: number) => `${r > 0 ? '+' : '−'}${Math.abs(r).toLocaleString('es', { maximumFractionDigits: 2 })} kg por semana aprox.`;

export default function Onboarding() {
  const router = useRouter();
  const { edit, login: fromWidget } = useLocalSearchParams<{ edit?: string; login?: string }>();
  const { state, sync, syncNow, finishOnboarding } = useStore();
  const { s, t } = useStyles();
  const editing = edit === '1' && !!state.profile;
  const [d, setD] = useState<Draft>(editing ? fromProfile(state.profile!) : blank);
  const [step, setStep] = useState(0);
  const [login, setLogin] = useState(cloudEnabled && fromWidget === '1');
  const [err, setErr] = useState<string | null>(null);
  const [hint] = useState(installHint);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setErr(null); };

  const next = () => {
    if (step === 1) {
      const e = validateBasics({ age: +d.age, height: +d.height, weight: +d.weight });
      if (e) return setErr(e);
    }
    if (step === 3 && d.goal !== 'maintain' && d.target !== '' && !(+d.target >= 35 && +d.target <= 250)) return setErr('El peso objetivo debe estar entre 35 y 250 kg.');
    if (step === 3 && d.goal === 'lose' && d.target !== '' && +d.target < minHealthyWeight(+d.height)) return setErr(`Para tu estatura, lo saludable es desde ${minHealthyWeight(+d.height)} kg. Elige ese peso o uno mayor.`);
    if (step === 4) {
      finishOnboarding(toProfile(d));
      return router.replace('/');
    }
    setStep(step + 1);
  };

  // Ya tiene cuenta: entra y se trae su plan. Si la cuenta no tiene ninguno, sigue con las preguntas.
  if (login && state.profile) return <Redirect href="/" />;
  if (login && sync !== 'ok') return (
    <Screen>
      <H1>Entra con tu cuenta</H1>
      {sync === 'syncing' ? <Muted style={{ marginTop: 12 }}>Cargando tus datos…</Muted> : null}
      {sync === 'error' ? <><Body>No pudimos cargar tus datos. Revisa tu internet.</Body><Btn title="Reintentar" onPress={syncNow} /></> : null}
      {sync === 'signed-out' ? <><AccountForm /><View style={{ alignItems: 'center', marginTop: 6 }}><LinkBtn title="No tengo cuenta" onPress={() => setLogin(false)} /></View></> : null}
    </Screen>
  );

  const dots = (
    <View style={{ flexDirection: 'row', gap: 6, marginVertical: 12 }}>
      {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 5, backgroundColor: i <= step ? t.green : t.line }} />)}
    </View>
  );

  let body;
  if (step === 0) {
    body = (<>
      <H1>¿Cuál es tu objetivo?</H1>
      {hint === 'ios' && !editing ? (
        <Card>
          <H2>Instálala en tu iPhone</H2>
          <Muted style={{ marginTop: 6 }}>Toca Compartir y luego «Agregar a inicio». Después ábrela desde el ícono nuevo.</Muted>
        </Card>
      ) : null}
      {(Object.keys(GOALS) as Goal[]).map((k) => <Option key={k} title={GOALS[k].label} desc={GOALS[k].desc} on={d.goal === k} onPress={() => set('goal', k)} />)}
    </>);
  } else if (step === 1) {
    body = (<>
      <H1>Sobre ti</H1>
      <Label>Sexo biológico</Label>
      <Seg value={d.sex} options={[['f', 'Mujer'], ['m', 'Hombre']]} onChange={(v) => set('sex', v)} />
      <Label>Edad (años)</Label>
      <Field value={d.age} onChangeText={(v) => set('age', v)} keyboardType="number-pad" />
      <Label>Estatura (cm)</Label>
      <Field value={d.height} onChangeText={(v) => set('height', v)} keyboardType="number-pad" />
      <Label>Peso actual (kg)</Label>
      <Field value={d.weight} onChangeText={(v) => set('weight', v.replace(',', '.'))} keyboardType="decimal-pad" />
    </>);
  } else if (step === 2) {
    body = (<>
      <H1>¿Cuánto te mueves?</H1>
      {(Object.keys(ACTIVITY) as ActivityLevel[]).map((k) => <Option key={k} title={ACTIVITY[k].label} desc={ACTIVITY[k].desc} on={d.activity === k} onPress={() => set('activity', k)} />)}
    </>);
  } else if (step === 3) {
    const base = toProfile(d);
    body = (<>
      <H1>Ajusta tu plan</H1>
      {d.goal !== 'maintain' && (<>
        <Label>Ritmo</Label>
        {(['soft', 'mod', 'fast'] as Pace[]).map((k) => {
          const tg = calcTargets({ ...base, pace: k });
          return <Option key={k} title={PACE_LABEL[k]} desc={`${tg.kcal} kcal/día · ${rateText(tg.rate)}`} on={d.pace === k} onPress={() => set('pace', k)} />;
        })}
        <Label>Peso objetivo (kg, opcional)</Label>
        <Field value={d.target} onChangeText={(v) => set('target', v.replace(',', '.'))} keyboardType="decimal-pad" />
      </>)}
      <Label>Tipo de alimentación</Label>
      <Seg value={d.diet} options={[['omni', 'Come de todo'], ['veg', 'Vegetariana']]} onChange={(v) => set('diet', v)} />
      <Label>¿Evitas algo?</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(AVOID_LABELS) as Avoid[]).map((k) => (
          <Chip key={k} label={AVOID_LABELS[k]} on={d.avoid.includes(k)} onPress={() => set('avoid', d.avoid.includes(k) ? d.avoid.filter((x) => x !== k) : [...d.avoid, k])} />
        ))}
      </View>
      <Muted style={{ marginTop: 8 }}>Si tienes una alergia, revisa siempre la etiqueta.</Muted>
    </>);
  } else {
    const p = toProfile(d), tg = calcTargets(p), weeks = weeksToTarget(p, tg);
    const pc = (g: number, k: number) => Math.round((g * k) / tg.kcal * 100);
    body = (<>
      <Muted>Tu plan</Muted>
      <Row><H1>{tg.kcal}</H1><Muted style={{ marginLeft: 8 }}>kcal al día</Muted></Row>
      <Card>
        <KV k="Proteína" v={`${tg.prot} g · ${pc(tg.prot, 4)}%`} />
        <KV k="Carbohidratos" v={`${tg.carb} g · ${pc(tg.carb, 4)}%`} />
        <KV k="Grasas" v={`${tg.fat} g · ${pc(tg.fat, 9)}%`} />
        <KV k="Agua" v={`${tg.water} vasos de ${GLASS_ML} ml`} />
      </Card>
      {weeks ? <View style={{ marginTop: 12 }}><Body>Llegarías a {p.target} kg en unas {weeks} semanas.</Body></View> : null}
      {tg.floored ? <View style={s.note}><Muted style={{ color: t.ink }}>Por seguridad no bajamos de {p.sex === 'm' ? 1500 : 1200} kcal, así que avanzarás más lento.</Muted></View> : null}
      <View style={s.note}><Muted style={{ color: t.ink }}>Es una estimación. Si estás embarazada, tienes una condición médica o antecedentes de trastornos alimentarios, consulta antes a un profesional.</Muted></View>
    </>);
  }

  return (
    <Screen>
      {dots}
      {body}
      <ErrorText>{err}</ErrorText>
      <Btn title={step === 4 ? (editing ? 'Guardar cambios' : 'Empezar') : step === 3 ? 'Ver mi plan' : 'Continuar'} onPress={next} />
      <View style={{ alignItems: 'center', marginTop: 6 }}>{step > 0 ? <LinkBtn title="Atrás" onPress={() => { setErr(null); setStep(step - 1); }} /> : editing ? <LinkBtn title="Cancelar" onPress={() => router.back()} /> : cloudEnabled && sync === 'signed-out' ? <LinkBtn title="Ya tengo cuenta" onPress={() => setLogin(true)} /> : null}</View>
    </Screen>
  );
}
