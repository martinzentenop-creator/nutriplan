import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useStore } from '@/data/store';
import { suppsOn } from '@/domain/supplements';
import { Icon } from './icons';
import { Body, Card, H2, Muted, useStyles } from './kit';

/** Suplementos del día: el círculo marca una toma; tocar el nombre lo edita. */
export function SupplementsCard({ date }: { date: string }) {
  const router = useRouter();
  const { state, day, takeSupp } = useStore();
  const { s, t } = useStyles();
  const taken = day(date).sup ?? {}, list = suppsOn(state.supps, taken, date), done = list.filter((x) => (taken[x.id] ?? 0) >= x.x).length;
  return (
    <Card style={{ paddingVertical: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Agregar suplemento" onPress={() => router.push('/supplement')} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
        <View style={{ flex: 1 }}><H2>Suplementos</H2></View>
        {list.length ? <Muted style={{ marginRight: 12 }}>{done} de {list.length}</Muted> : null}
        <View style={[s.icon, { width: 44, height: 44, backgroundColor: t.greenLight }]}><Icon name="plus" color={t.greenDark} /></View>
      </Pressable>
      {list.map((x, i) => {
        const n = Math.min(x.x, taken[x.id] ?? 0), full = n >= x.x, times = x.x > 1 ? `${n} de ${x.x} tomas` : '';
        return (
          <View key={x.id} style={[s.kv, { alignItems: 'center', minHeight: 60 }, i === 0 && { marginTop: 8 }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${x.n}`} onPress={() => router.push({ pathname: '/supplement', params: { edit: x.id } })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
              <Body>{x.n}</Body>{x.dose || times ? <Muted>{[x.dose, times].filter(Boolean).join(' · ')}</Muted> : null}
            </Pressable>
            <Pressable
              accessibilityRole="checkbox" aria-checked={full} accessibilityLabel={`${x.n}: ${full ? 'desmarcar' : 'marcar toma'}`} onPress={() => takeSupp(date, x.id, full ? 0 : n + 1)}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', borderColor: n ? t.green : t.glass, backgroundColor: full ? t.green : 'transparent' }}>
                {full ? <Icon name="check" size={20} strokeWidth={2.6} color={t.onGreen} /> : n ? <Text style={{ color: t.greenDark, fontWeight: '700' }}>{n}</Text> : null}
              </View>
            </Pressable>
          </View>
        );
      })}
    </Card>
  );
}
