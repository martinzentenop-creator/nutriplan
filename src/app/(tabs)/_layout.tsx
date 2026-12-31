import { Redirect, Tabs, useGlobalSearchParams } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from '@/data/store';
import { Icon, type IconName } from '@/ui/icons';
import { useTheme } from '@/ui/theme';

const icon = (name: IconName) => function TabIcon({ color }: { color: ColorValue }) { return <Icon name={name} color={String(color)} />; };

export default function TabsLayout() {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  const { ready, state } = useStore();
  const { desde } = useGlobalSearchParams<{ desde?: string }>();
  if (!ready) return null;
  if (!state.profile) return <Redirect href={desde === 'widget' ? '/onboarding?login=1' : '/onboarding'} />; // quien llega del widget ya tiene cuenta
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.green, tabBarInactiveTintColor: t.muted, tabBarStyle: { backgroundColor: t.bg, borderTopColor: t.line, height: 66 + bottom, paddingTop: 4, paddingBottom: bottom + 4 }, tabBarLabelStyle: { fontSize: 12, lineHeight: 20 } }}>
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: icon('today') }} />
      <Tabs.Screen name="plan" options={{ title: 'Menú', tabBarIcon: icon('menu') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progreso', tabBarIcon: icon('chart') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
