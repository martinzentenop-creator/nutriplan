import { Text, View } from 'react-native';
import { FIBER, MICRO_GROUPS, MICROS, microAmount, microPct, type MicroInfo, type Micros } from '@/domain/micros';
import type { Macros } from '@/domain/nutrition';
import { Body, Muted, useStyles } from '@/ui/kit';

/** Proteína primero y en grande, junto a los demás macros y las calorías. */
export function MacroRow({ v }: { v: Macros }) {
  const { t } = useStyles();
  const cells: [string, string, string][] = [['Proteína', `${Math.round(v.p)} g`, t.green], ['Carbos', `${Math.round(v.c)} g`, t.ink], ['Grasas', `${Math.round(v.f)} g`, t.ink], ['Calorías', Math.round(v.k).toLocaleString('es'), t.ink]];
  return (
    <View style={{ flexDirection: 'row', backgroundColor: t.card, borderRadius: 14, paddingVertical: 14 }}>
      {cells.map(([n, x, color]) => (
        <View key={n} accessible accessibilityLabel={`${n}: ${x}`} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color, fontWeight: '700', fontSize: 22 }}>{x}</Text><Muted>{n}</Muted>
        </View>
      ))}
    </View>
  );
}

function Line({ info, v, first }: { info: MicroInfo; v: number; first: boolean }) {
  const { s } = useStyles();
  return (
    <View style={[s.kv, { alignItems: 'center' }, first && { borderTopWidth: 0 }]}>
      <View style={{ flex: 1 }}><Body>{info.n}</Body></View>
      <Body bold>{microAmount(v, info.u)}</Body>
      <Muted style={{ width: 62, textAlign: 'right' }}>{microPct(v, info.dv)}</Muted>
    </View>
  );
}

/** Fibra, azúcares, tipos de grasa, vitaminas y minerales, con el porcentaje del valor diario. */
export function NutrientList({ fi, mi }: { fi?: number; mi: Micros }) {
  const { t } = useStyles();
  return (
    <View>
      {MICRO_GROUPS.map(([title, keys], i) => {
        const rows: [MicroInfo, number | undefined][] = keys.map((k) => [MICROS[k], mi[k]]);
        if (i === 0) rows.unshift([FIBER, fi]);
        const known = rows.filter((r): r is [MicroInfo, number] => r[1] != null);
        return known.length ? (
          <View key={title} style={{ marginTop: 18 }}>
            <Muted style={{ fontWeight: '600', marginBottom: 6 }}>{title}</Muted>
            <View style={{ backgroundColor: t.card, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 4 }}>
              {known.map(([info, v], j) => <Line key={info.n} info={info} v={v} first={j === 0} />)}
            </View>
          </View>
        ) : null;
      })}
      <Muted style={{ marginTop: 12, textAlign: 'center' }}>Valores aproximados. El % es sobre lo recomendado al día para un adulto.</Muted>
    </View>
  );
}
