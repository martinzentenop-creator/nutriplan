import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { aiErrorText, readLabel } from '@/data/ai';
import { choosePhotoSource, pickPhoto } from '@/data/photo';
import { cloudEnabled } from '@/data/supabase';
import { uid } from '@/domain/nutrition';
import type { Food } from '@/domain/types';
import { Btn, ErrorText, Field, Label, Muted, SheetHeader } from '@/ui/kit';

const FIELDS = [['k', 'Calorías (kcal)'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasas (g)'], ['fi', 'Fibra (g)']] as const;

/** Alimento propio, copiando la etiqueta. Solo el nombre y las calorías son obligatorios. */
export function CreateView({ name, onSave, onBack }: { name: string; onSave: (f: Food) => void; onBack: () => void }) {
  const [n, setN] = useState(name);
  const [v, setV] = useState({ k: '', p: '', c: '', f: '', fi: '' });
  const [err, setErr] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const show = (x: number) => String(x).replace('.', ',');
  const scan = async () => {
    setErr(null);
    try {
      // En web hay que abrir el selector en el mismo toque (Safari).
      const from = Platform.OS === 'web' ? 'library' : await choosePhotoSource();
      const shot = from && (await pickPhoto(from));
      if (!shot) return;
      setReading(true);
      const r = await readLabel(shot.base64);
      if (r) { setV({ k: show(r.k), p: show(r.p), c: show(r.c), f: show(r.f), fi: show(r.fi) }); if (!n.trim() && r.n) setN(r.n); }
      else setErr('No se lee la tabla nutricional. Prueba más cerca, derecha y con buena luz.');
    } catch (e) { setErr(aiErrorText(e, 'No se pudo leer la foto. Intenta de nuevo.')); }
    setReading(false);
  };
  const submit = () => {
    const num = (x: string) => (x.trim() ? parseFloat(x.replace(',', '.')) : 0);
    const [k, p, c, f, fi] = [v.k, v.p, v.c, v.f, v.fi].map(num);
    if (!n.trim()) return setErr('Escribe un nombre.');
    if (!v.k.trim()) return setErr('Escribe las calorías.');
    if ([k, p, c, f, fi].some((x) => !Number.isFinite(x) || x < 0) || k > 900 || p + c + f > 100.5) return setErr('Revisa los valores: deben ser por cada 100 g.');
    onSave({ id: `custom:${uid()}`, n: n.trim(), k, p, c, f, ...(v.fi.trim() ? { fi } : {}), source: 'custom' });
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title="Crear alimento" onBack={onBack} />
      <Label>Nombre</Label>
      <Field accessibilityLabel="Nombre" value={n} onChangeText={setN} maxLength={50} />
      {cloudEnabled ? <Btn title={reading ? 'Leyendo etiqueta…' : 'Leer etiqueta con una foto'} variant="ghost" onPress={scan} disabled={reading} /> : null}
      <Muted style={{ marginTop: 20 }}>Valores por cada 100 g</Muted>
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
