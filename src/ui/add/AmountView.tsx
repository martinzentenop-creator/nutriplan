import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AVOID_LABELS } from '@/domain/foods.data';
import { isLiquid } from '@/domain/liquids';
import { scaleMicros } from '@/domain/micros';
import { defaultPortion, foodConflicts } from '@/domain/nutrition';
import type { Avoid, Food } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { NutrientList } from '@/ui/Nutrients';
import { Btn, Field, IconBtn, LinkBtn, Muted, Seg, SheetHeader, useStyles } from '@/ui/kit';

const show = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');

/** Cantidad de un alimento, en unidades o gramos; los líquidos, siempre en ml. Sirve para agregar y para editar lo ya registrado. */
export function AmountView({ food, grams, avoid, action, onSave, onRemove, onBack }: { food: Food; grams?: number; avoid: Avoid[]; action: string; onSave: (g: number) => void; onRemove?: () => void; onBack: () => void }) {
  const { t, s } = useStyles();
  const ml = isLiquid(food), portion = ml ? undefined : food.u, per = portion?.[2] ?? 0;
  const startG = grams ?? defaultPortion(food).g;
  // Se abre en unidades solo si lo registrado calza con medias unidades (p. ej. 1,5 huevos).
  const [unit, setUnit] = useState<'u' | 'g'>(per && Math.abs((startG / per) * 2 - Math.round((startG / per) * 2)) < 0.01 ? 'u' : 'g');
  const [qty, setQty] = useState(show(unit === 'u' ? startG / per : startG));
  const q = parseFloat(qty.replace(',', '.')) || 0;
  const g = unit === 'u' ? q * per : q;
  const ok = g > 0 && g <= 5000;
  const of = (v: number) => Math.round((v * g) / 100);
  const step = (dir: 1 | -1) => {
    // Los ml avanzan de 50 en 50 (cucharadas: de 5 en 5) y quedan en números redondos.
    if (ml) { const by = q + dir < 50 ? 5 : 50; return setQty(show(Math.max(5, dir > 0 ? (Math.floor(q / by) + 1) * by : (Math.ceil(q / by) - 1) * by))); }
    if (unit === 'g') return setQty(show(Math.max(5, q + dir * (q + dir * 10 < 20 ? 5 : 10))));
    setQty(show(dir > 0 ? (q < 1 ? 1 : q + 1) : q <= 1 ? 0.5 : q - 1));
  };
  const change = (u: 'u' | 'g') => { if (u === unit) return; setUnit(u); setQty(show(u === 'g' ? Math.round(g) || 100 : Math.max(0.5, Math.round((g / per) * 2) / 2))); };
  const hit = foodConflicts(food, avoid);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title={food.n} onBack={onBack} />
      {hit.length ? <Text style={{ color: t.bad, marginTop: 6 }}>Contiene {hit.map((x) => AVOID_LABELS[x].toLowerCase()).join(', ')}</Text> : null}
      <View style={{ alignItems: 'center', marginTop: 16 }}>
        <FoodPic food={food} size={112} />
        <Text style={[s.h1, { marginTop: 14, fontSize: 64, lineHeight: 70 }]}>{of(food.k)}</Text>
        <Muted>kcal</Muted>
        <Muted style={{ marginTop: 10 }}>Proteína {of(food.p)} g · Carbos {of(food.c)} g · Grasas {of(food.f)} g</Muted>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 28 }}>
        <IconBtn name="minus" label="Menos" tone="soft" onPress={() => step(-1)} />
        <View style={{ flex: 1 }}><Field accessibilityLabel="Cantidad" value={qty} onChangeText={setQty} keyboardType="decimal-pad" selectTextOnFocus style={{ textAlign: 'center', fontSize: 22, fontWeight: '700' }} /></View>
        <IconBtn name="plus" label="Más" tone="soft" onPress={() => step(1)} />
      </View>
      <View style={{ marginTop: 12 }}>
        {portion ? <Seg value={unit} options={[['u', `${portion[1]} (${per} g)`], ['g', 'gramos']]} onChange={change} /> : <Muted style={{ textAlign: 'center' }}>{ml ? 'ml' : 'gramos'}</Muted>}
      </View>
      {food.source === 'ref' ? <Muted style={{ marginTop: 14, textAlign: 'center' }}>Valores aproximados; revisa la etiqueta.</Muted> : null}
      <View style={{ marginTop: 14 }}><Btn title={action} onPress={() => onSave(g)} disabled={!ok} /></View>
      {onRemove ? <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Quitar" danger onPress={onRemove} /></View> : null}
      {food.mi && ok ? <NutrientList fi={food.fi == null ? undefined : (food.fi * g) / 100} mi={scaleMicros(food.mi, g / 100)} /> : null}
    </ScrollView>
  );
}
