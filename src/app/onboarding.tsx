import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { ACTIVITY, GLASS_ML, GOALS, PACE_LABEL, calcTargets, validateBasics, weeksToTarget } from '@/domain/calc';
import { AVOID_LABELS } from '@/domain/foods.data';
import type { ActivityLevel, Avoid, Diet, Goal, Pace, Profile, Sex } from '@/domain/types';
import { useStore } from '@/data/store';
import { Body, Btn, Card, Chip, ErrorText, Field, H1, H2, KV, Label, Muted, Option, Row, Screen, Seg, useStyles } from '@/ui/kit';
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
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { state, finishOnboarding } = useStore();
  const { s, t } = useStyles();
  const editing = edit === '1' && !!state.profile;
  const [d, setD] = useState<Draft>(editing ? fromProfile(state.profile!) : blank);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [hint] = useState(installHint);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((x) => ({ ...x, [k]: v })); setErr(null); };

  const next = () => {
    if (step === 1) {
      const e = validateBasics({ age: +d.age, height: +d.height, weight: +d.weight });
      if (e) return setErr(e);
    }
    if (step === 3 && d.goal !== 'maintain' && d.target !== '' && !(+d.target >= 35 && +d.target <= 250)) return setErr('El peso objetivo debe estar entre 35 y 250 kg.');
    if (step === 4) {
      finishOnboarding(toProfile(d));
      return router.replace('/');
    }
    setStep(step + 1);
  };

  const dots = (
    <View style={{ flexDirection: 'row', gap: 6, marginVertical: 12 }}>
      {[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ flex: 1, height: 5, borderRadius: 5, backgroundColor: i <= step ? t.green : t.line }} />)}
    </View>
  );

  let body;
  if (step === 0) {
    body = (<>
      <H1>{editing ? 'Editar mi perfil' : 'Come bien, según tu objetivo 🥗'}</H1>
      <Muted>Calculamos tus calorías y macros con tus datos y te ayudamos a cumplirlos cada día.</Muted>
      {hint === 'ios' && !editing ? (
        <Card>
          <H2>📲 Instálala en tu iPhone</H2>
          <Muted style={{ marginTop: 6 }}>Antes de empezar: en Safari toca Compartir (el cuadrado con la flecha hacia arriba), luego «Agregar a inicio», y abre NutriPlan desde el ícono nuevo. Los datos que registres aquí en Safari no pasan solos a la app instalada.</Muted>
        </Card>
      ) : null}
      <Label>¿Cómo te llamas? (opcional)</Label>
      <Field value={d.name} onChangeText={(v) => set('name', v)} placeholder="Tu nombre" maxLength={30} />
      <Label>¿Cuál es tu objetivo?</Label>
      {(Object.keys(GOALS) as Goal[]).map((k) => <Option key={k} title={`${GOALS[k].emoji} ${GOALS[k].label}`} desc={GOALS[k].desc} on={d.goal === k} onPress={() => set('goal', k)} />)}
    </>);
  } else if (step === 1) {
    body = (<>
      <H1>Sobre ti</H1>
      <Muted>Estos datos se usan solo para calcular tu gasto energético.</Muted>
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
      <H1>Tu nivel de actividad</H1>
      <Muted>Piensa en una semana típica, incluyendo trabajo y ejercicio.</Muted>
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
      <Label>Alergias o alimentos que evitas</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(Object.keys(AVOID_LABELS) as Avoid[]).map((k) => (
          <Chip key={k} label={AVOID_LABELS[k]} on={d.avoid.includes(k)} onPress={() => set('avoid', d.avoid.includes(k) ? d.avoid.filter((x) => x !== k) : [...d.avoid, k])} />
        ))}
      </View>
      <Muted style={{ marginTop: 8 }}>Los quitamos de tus menús y te avisamos en la búsqueda. Si tienes una alergia, revisa siempre las etiquetas: nuestras marcas son aproximadas.</Muted>
    </>);
  } else {
    const p = toProfile(d), tg = calcTargets(p), weeks = weeksToTarget(p, tg);
    const pc = (g: number, k: number) => Math.round((g * k) / tg.kcal * 100);
    body = (<>
      <Muted>Tu plan personalizado</Muted>
      <Row><H1>{tg.kcal}</H1><Muted style={{ marginLeft: 8 }}>kcal al día</Muted></Row>
      <Card>
        <KV k="Proteína" v={`${tg.prot} g · ${pc(tg.prot, 4)}%`} />
        <KV k="Carbohidratos" v={`${tg.carb} g · ${pc(tg.carb, 4)}%`} />
        <KV k="Grasas" v={`${tg.fat} g · ${pc(tg.fat, 9)}%`} />
        <KV k="Agua sugerida" v={`${tg.water} vasos de ${GLASS_ML} ml`} />
      </Card>
      <Muted style={{ marginTop: 12 }}>Metabolismo basal ≈ {tg.bmr} kcal · gasto total ≈ {tg.tdee} kcal/día (Mifflin-St Jeor × actividad).{p.goal !== 'maintain' ? ` Ritmo estimado: ${rateText(tg.rate)}` : ''}</Muted>
      {weeks ? <Body>🎯 Llegar a {p.target} kg tomaría unas {weeks} semanas si sigues el plan.</Body> : null}
      {tg.floored ? <View style={s.note}><Muted style={{ color: t.ink }}>Ajustamos tu objetivo al mínimo de {p.sex === 'm' ? 1500 : 1200} kcal por seguridad, así que tu ritmo real será más lento.</Muted></View> : null}
      <View style={s.note}><Muted style={{ color: t.ink }}>Estimación orientativa, no reemplaza a un profesional de la salud. Si estás embarazada, tienes una condición médica o antecedentes de trastornos alimentarios, consulta antes de hacer cambios.</Muted></View>
    </>);
  }

  return (
    <Screen>
      {dots}
      {body}
      <ErrorText>{err}</ErrorText>
      <Btn title={step === 4 ? (editing ? 'Guardar cambios' : 'Empezar') : step === 3 ? 'Ver mi plan' : 'Continuar'} onPress={next} />
      {step > 0 ? <Btn title="Atrás" variant="ghost" onPress={() => { setErr(null); setStep(step - 1); }} /> : editing ? <Btn title="Cancelar" variant="ghost" onPress={() => router.back()} /> : null}
    </Screen>
  );
}
