import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { isLiquid, measure } from '@/domain/liquids';
import { portionOf } from '@/domain/nutrition';
import type { SavedMeal } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { Body, Btn, Field, IconBtn, Label, LinkBtn, Muted, SheetHeader, useStyles } from '@/ui/kit';

/** Comida propia: al guardarla se elige el nombre y, si rinde varias porciones, se guarda una sola. */
export function MealView({ meal, isNew, onSave, onAdd, onRemove, onBack }: { meal: SavedMeal; isNew: boolean; onSave: (m: SavedMeal) => void; onAdd: () => void; onRemove: () => void; onBack: () => void }) {
  const { s } = useStyles();
  const [n, setN] = useState(meal.n);
  const [portions, setPortions] = useState(1);
  const items = portionOf(meal.items, portions), kcal = Math.round(items.reduce((a, e) => a + e.k, 0));
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title={isNew ? 'Guardar comida' : meal.n} onBack={onBack} />
      {isNew ? (
        <>
          <Label>Nombre</Label>
          <Field accessibilityLabel="Nombre de la comida" value={n} onChangeText={setN} maxLength={50} />
          <Label>¿Para cuántas porciones es?</Label>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <IconBtn name="minus" label="Menos porciones" tone="soft" disabled={portions <= 1} onPress={() => setPortions(portions - 1)} />
            <Body bold>{portions}</Body>
            <IconBtn name="plus" label="Más porciones" tone="soft" disabled={portions >= 20} onPress={() => setPortions(portions + 1)} />
          </View>
        </>
      ) : null}
      <Muted style={{ marginTop: 18, marginBottom: 6 }}>{portions > 1 ? 'Cada porción' : 'Total'}: {kcal.toLocaleString('es')} kcal</Muted>
      {items.map((e) => (
        <View key={e.id} style={[s.kv, { alignItems: 'center', gap: 12, minHeight: 56 }]}>
          <FoodPic food={{ id: e.fid, n: e.n, img: e.img }} size={36} />
          <View style={{ flex: 1 }}><Body>{e.n}</Body><Muted>{measure(e.g, isLiquid(e))}</Muted></View>
          <Body bold>{Math.round(e.k)}</Body>
        </View>
      ))}
      {isNew ? <Btn title="Guardar" disabled={!n.trim()} onPress={() => onSave({ ...meal, n: n.trim(), items })} /> : <Btn title={`Agregar · ${kcal.toLocaleString('es')} kcal`} onPress={onAdd} />}
      {isNew ? null : <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Eliminar de mis comidas" danger onPress={onRemove} /></View>}
    </ScrollView>
  );
}
