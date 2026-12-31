import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { today } from '@/domain/dates';
import { uid } from '@/domain/nutrition';
import { SUPPLEMENTS } from '@/domain/supplements';
import { Body, Btn, Chip, Field, IconBtn, Label, LinkBtn, Muted, SheetHeader, useStyles } from '@/ui/kit';

/** Agregar o editar un suplemento de la lista diaria. */
export default function SupplementScreen() {
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { state, saveSupp, removeSupp } = useStore();
  const { s } = useStyles();
  const old = state.supps.find((x) => x.id === edit);
  const [n, setN] = useState(old?.n ?? '');
  const [dose, setDose] = useState(old?.dose ?? '');
  const [x, setX] = useState(old?.x ?? 1);
  const name = n.trim(), same = (a: string) => a.toLowerCase() === name.toLowerCase();
  const repeated = !!name && state.supps.some((o) => o.id !== old?.id && same(o.n));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const save = () => {
    if (!name || repeated) return;
    saveSupp({ id: old?.id ?? uid(), n: name, x, d: old?.d ?? today(), ...(dose.trim() ? { dose: dose.trim() } : {}) });
    close();
  };
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.scroll, { paddingTop: 8 }]}>
        <SheetHeader title={old ? old.n : 'Suplemento'} onClose={close} />
        {old ? null : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {SUPPLEMENTS.filter((q) => !state.supps.some((o) => o.n.toLowerCase() === q.toLowerCase())).map((q) => <Chip key={q} label={q} on={same(q)} onPress={() => setN(q)} />)}
          </View>
        )}
        <Label>Nombre</Label>
        <Field accessibilityLabel="Nombre del suplemento" value={n} onChangeText={setN} maxLength={40} placeholder="Escribe otro" />
        <Label>Cantidad (opcional)</Label>
        <Field accessibilityLabel="Cantidad" value={dose} onChangeText={setDose} maxLength={30} placeholder="1 cápsula" onSubmitEditing={save} />
        <Label>Veces al día</Label>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <IconBtn name="minus" label="Menos veces" tone="soft" disabled={x <= 1} onPress={() => setX(x - 1)} />
          <Body bold>{x}</Body>
          <IconBtn name="plus" label="Más veces" tone="soft" disabled={x >= 6} onPress={() => setX(x + 1)} />
        </View>
        {repeated ? <Muted style={{ marginTop: 14 }}>Ya lo tienes en tu lista.</Muted> : null}
        <Btn title={old ? 'Guardar' : 'Agregar'} disabled={!name || repeated} onPress={save} />
        {old ? <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Quitar de mi lista" danger onPress={() => { removeSupp(old.id); close(); }} /></View> : null}
        <Muted style={{ textAlign: 'center', marginTop: 14 }}>La proteína en polvo anótala como comida, así suma a tu meta. Sigue la dosis del envase o de tu médico.</Muted>
      </ScrollView>
    </SafeAreaView>
  );
}
