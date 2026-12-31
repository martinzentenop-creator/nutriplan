import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useStore } from '@/data/store';
import { GLASS_ML } from '@/domain/calc';
import { Card, H2, IconBtn, Muted, useStyles } from './kit';

const litres = (glasses: number) => ((glasses * GLASS_ML) / 1000).toLocaleString('es', { maximumFractionDigits: 1 });
const MAX_GLASSES = 30;

/** Vaso visto de frente; lleno muestra el agua con su superficie ondulada. */
function Glass({ full }: { full: boolean }) {
  const { t } = useStyles();
  return (
    <Svg width={34} height={42} viewBox="0 0 34 42">
      {full ? <Path d="M4.200 11.500c4.300-2.400 8.500-2.400 12.800 0s8.500 2.400 12.800 0L27.700 36a4 4 0 0 1-4 3.700H10.300a4 4 0 0 1-4-3.700z" fill={t.water} /> : null}
      <Path d="M3.500 3 6.300 36a4 4 0 0 0 4 3.700h13.400a4 4 0 0 0 4-3.700L30.500 3" fill="none" stroke={full ? '#d4effb' : t.glass} strokeWidth={2.200} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function WaterCard({ date }: { date: string }) {
  const { state, day, addWater } = useStore();
  const goal = state.targets!.water, now = day(date).water;
  // Al completar la meta aparece un vaso más, por si sigues tomando.
  const glasses = Math.min(MAX_GLASSES, Math.max(goal, now + 1));
  return (
    <Card style={{ paddingTop: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
        <View style={{ flex: 1 }}><H2>Agua</H2></View>
        <Muted style={{ marginRight: 12 }}>{litres(now)} de {litres(goal)} L</Muted>
        <IconBtn name="plus" label="Agregar un vaso de agua" tone="soft" disabled={now >= MAX_GLASSES} onPress={() => addWater(date, 1)} />
      </View>
      {/* Tocar un vaso llena hasta ahí; tocar el último lleno lo vacía. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6, marginHorizontal: -4 }}>
        {Array.from({ length: glasses }, (_, i) => {
          const full = i < now, to = i + 1 === now ? i : i + 1;
          return (
            <Pressable key={i} accessibilityRole="button" aria-selected={full} accessibilityLabel={`Vaso ${i + 1} de ${GLASS_ML} ml`} onPress={() => addWater(date, to - now)} style={{ width: `${100 / 7}%`, paddingVertical: 5, alignItems: 'center' }}>
              <Glass full={full} />
            </Pressable>
          );
        })}
      </View>
    </Card>
  );
}
