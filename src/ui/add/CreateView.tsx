import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { uid } from '@/domain/nutrition';
import type { Food } from '@/domain/types';
import { Btn, ErrorText, Field, Label, Muted, SheetHeader } from '@/ui/kit';

const FIELDS = [['k', 'Calorías (kcal)'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasas (g)']] as const;

/** Alimento propio, copiando la etiqueta. Solo el nombre y las calorías son obligatorios. */
export function CreateView({ name, onSave, onBack }: { name: string; onSave: (f: Food) => void; onBack: () => void }) {
  const [n, setN] = useState(name);
  const [v, setV] = useState({ k: '', p: '', c: '', f: '' });
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    const num = (x: string) => (x.trim() ? parseFloat(x.replace(',', '.')) : 0);
    const [k, p, c, f] = [v.k, v.p, v.c, v.f].map(num);
    if (!n.trim()) return setErr('Escribe un nombre.');
    if (!v.k.trim()) return setErr('Escribe las calorías.');
    if ([k, p, c, f].some((x) => !Number.isFinite(x) || x < 0) || k > 900 || p + c + f > 100.5) return setErr('Revisa los valores: deben ser por cada 100 g.');
    onSave({ id: `custom:${uid()}`, n: n.trim(), k, p, c, f, source: 'custom' });
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title="Crear alimento" onBack={onBack} />
      <Label>Nombre</Label>
      <Field accessibilityLabel="Nombre" value={n} onChangeText={setN} maxLength={50} />
      <Muted style={{ marginTop: 20 }}>Copia la etiqueta, por cada 100 g</Muted>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
        {FIELDS.map(([key, label]) => (
          <View key={key} style={{ flexBasis: '45%', flexGrow: 1 }}><Label>{label}</Label><Field accessibilityLabel={label} value={v[key]} onChangeText={(x) => setV({ ...v, [key]: x })} keyboardType="decimal-pad" /></View>
        ))}
      </View>
      <ErrorText>{err}</ErrorText>
      <Btn title="Continuar" onPress={submit} />
    </ScrollView>
  );
}
