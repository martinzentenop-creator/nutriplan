import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { aiErrorText, readLabel } from '@/data/ai';
import type { Photo } from '@/data/photo';
import { cloudEnabled } from '@/data/supabase';
import { liquidName } from '@/domain/liquids';
import { uid } from '@/domain/nutrition';
import type { Food } from '@/domain/types';
import { PhotoButtons } from '@/ui/PhotoButtons';
import { Btn, ErrorText, Field, Label, Seg, SheetHeader } from '@/ui/kit';

const FIELDS = [['k', 'Calorías (kcal)'], ['p', 'Proteína (g)'], ['c', 'Carbohidratos (g)'], ['f', 'Grasas (g)'], ['fi', 'Fibra (g)']] as const;

/** Alimento propio, copiando la etiqueta. Solo el nombre y las calorías son obligatorios. */
export function CreateView({ name, onSave, onBack }: { name: string; onSave: (f: Food) => void; onBack: () => void }) {
  const [n, setN] = useState(name);
  const [v, setV] = useState({ k: '', p: '', c: '', f: '', fi: '' });
  /** Se reconoce por el nombre o la etiqueta, y se puede cambiar */
  const [picked, setPicked] = useState<boolean | null>(null);
  const ml = picked ?? liquidName(n);
  const [err, setErr] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const show = (x: number) => String(x).replace('.', ',');
  const scan = async (shot: Photo) => {
    setReading(true);
    try {
      const r = await readLabel(shot.base64);
      if (r) { setV({ k: show(r.k), p: show(r.p), c: show(r.c), f: show(r.f), fi: show(r.fi) }); if (r.ml) setPicked(true); if (!n.trim() && r.n) setN(r.n); }
      else setErr('No se lee la tabla nutricional. Prueba más cerca, derecha y con buena luz.');
    } catch (e) { setErr(aiErrorText(e, 'No se pudo leer la foto. Intenta de nuevo.')); }
    setReading(false);
  };
  const submit = () => {
    const num = (x: string) => (x.trim() ? parseFloat(x.replace(',', '.')) : 0);
    const [k, p, c, f, fi] = [v.k, v.p, v.c, v.f, v.fi].map(num);
    if (!n.trim()) return setErr('Escribe un nombre.');
    if (!v.k.trim()) return setErr('Escribe las calorías.');
    if ([k, p, c, f, fi].some((x) => !Number.isFinite(x) || x < 0) || k > 900 || p + c + f > 100.5) return setErr('Revisa los valores: deben ser por cada ' + (ml ? '100 ml.' : '100 g.'));
    onSave({ id: `custom:${uid()}`, n: n.trim(), ml, k, p, c, f, ...(v.fi.trim() ? { fi } : {}), source: 'custom' });
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title="Crear alimento" onBack={onBack} />
      <Label>Nombre</Label>
      <Field accessibilityLabel="Nombre" value={n} onChangeText={setN} maxLength={50} />
      {cloudEnabled ? <><Label>{reading ? 'Leyendo etiqueta…' : 'Foto de la etiqueta (opcional)'}</Label><View style={{ flexDirection: 'row', gap: 8 }}><PhotoButtons onPhoto={scan} onError={setErr} disabled={reading} /></View></> : null}
      <Label>Valores por cada</Label>
      <Seg value={ml ? 'ml' : 'g'} options={[['g', '100 g'], ['ml', '100 ml']]} onChange={(x) => setPicked(x === 'ml')} />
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
