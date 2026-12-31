import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { today } from '@/domain/dates';
import { EXERCISES, exerciseKcal, exercisePct } from '@/domain/exercise';
import { uid } from '@/domain/nutrition';
import { Btn, Chip, Field, IconBtn, LinkBtn, Muted, SheetHeader, useStyles } from '@/ui/kit';

/** Anotar un ejercicio: qué hiciste y cuántos minutos. */
export default function ExerciseScreen() {
  const router = useRouter();
  const p = useLocalSearchParams<{ date?: string; edit?: string }>();
  const { state, day, saveExercise, removeExercise } = useStore();
  const { s } = useStyles();
  const date = p.date ?? today(), old = (day(date).ex ?? []).find((x) => x.id === p.edit);
  const [t, setT] = useState(old?.t ?? 'walk');
  const [min, setMin] = useState(String(old?.min ?? 30));
  const m = Math.round(+min.replace(',', '.')) || 0, ok = m > 0 && m <= 600;
  const profile = state.profile;
  const kcal = profile ? exerciseKcal(t, m, profile.weight) : 0, half = profile ? exercisePct(profile.activity, !!profile.tdee) < 1 : false;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const step = (n: number) => setMin(String(Math.max(5, m + n)));
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.scroll, { paddingTop: 8 }]}>
        <SheetHeader title="Ejercicio" onClose={close} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {EXERCISES.map(([k, label]) => <Chip key={k} label={label} on={t === k} onPress={() => setT(k)} />)}
        </View>
        <View style={{ alignItems: 'center', marginTop: 24 }}><Text style={[s.h1, { fontSize: 64, lineHeight: 70 }]}>{kcal}</Text><Muted>kcal</Muted></View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20 }}>
          <IconBtn name="minus" label="Menos minutos" tone="soft" onPress={() => step(-5)} />
          <View style={{ flex: 1 }}><Field accessibilityLabel="Minutos" value={min} onChangeText={setMin} keyboardType="number-pad" selectTextOnFocus style={{ textAlign: 'center', fontSize: 22, fontWeight: '700' }} /></View>
          <IconBtn name="plus" label="Más minutos" tone="soft" onPress={() => step(5)} />
        </View>
        <Muted style={{ textAlign: 'center', marginTop: 10 }}>minutos</Muted>
        <Btn title={old ? 'Guardar' : 'Agregar'} disabled={!ok} onPress={() => { saveExercise(date, { id: old?.id ?? uid(), t, min: m, k: kcal }); close(); }} />
        {old ? <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Quitar" danger onPress={() => { removeExercise(date, old.id); close(); }} /></View> : null}
        {half ? <Muted style={{ textAlign: 'center', marginTop: 14 }}>A tu meta se suma la mitad, porque ya considera tu actividad habitual.</Muted> : null}
      </ScrollView>
    </SafeAreaView>
  );
}
