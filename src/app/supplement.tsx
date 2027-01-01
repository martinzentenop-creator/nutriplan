import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { fixedSupps } from '@/domain/supplements';
import { Body, Btn, Field, IconBtn, Label, Muted, SheetHeader, useStyles } from '@/ui/kit';

/** Cantidad y veces al día de uno de los suplementos. */
export default function SupplementScreen() {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { state, saveSupp } = useStore();
  const { s } = useStyles();
  const list = fixedSupps(state.supps), old = list.find((x) => x.id === edit) ?? list[0];
  const [dose, setDose] = useState(old.dose ?? '');
  const [x, setX] = useState(old.x);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const save = () => { saveSupp({ id: old.id, n: old.n, x, d: old.d, ...(dose.trim() ? { dose: dose.trim() } : {}) }); close(); };
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.scroll, { paddingTop: 8 }]}>
        <SheetHeader title={old.n} onClose={close} />
        <Label>Cantidad (opcional)</Label>
        <Field accessibilityLabel="Cantidad" value={dose} onChangeText={setDose} maxLength={30} placeholder="1 cápsula" onSubmitEditing={save} />
        <Label>Veces al día</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <IconBtn name="minus" label="Menos veces" tone="soft" disabled={x <= 1} onPress={() => setX(x - 1)} />
          <Body bold>{x}</Body>
          <IconBtn name="plus" label="Más veces" tone="soft" disabled={x >= 6} onPress={() => setX(x + 1)} />
        </View>
        <Btn title="Guardar" onPress={save} />
        <Muted style={{ textAlign: 'center', marginTop: 14 }}>Sigue la dosis del envase o de tu médico.</Muted>
      </ScrollView>
    </SafeAreaView>
  );
}
