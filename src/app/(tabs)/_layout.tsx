import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { useStore } from '@/data/store';
import { useTheme } from '@/ui/theme';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>;
}
const icon = (emoji: string) => function Icon({ focused }: { focused: boolean }) { return <TabIcon emoji={emoji} focused={focused} />; };

export default function TabsLayout() {
  const t = useTheme();
  const { ready, state } = useStore();
  if (!ready) return null;
  if (!state.profile) return <Redirect href="/onboarding" />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: t.greenDark, tabBarInactiveTintColor: t.muted, tabBarStyle: { backgroundColor: t.card, borderTopColor: t.line } }}>
      <Tabs.Screen name="index" options={{ title: 'Hoy', tabBarIcon: icon('📅') }} />
      <Tabs.Screen name="plan" options={{ title: 'Menú', tabBarIcon: icon('🍽️') }} />
      <Tabs.Screen name="progress" options={{ title: 'Progreso', tabBarIcon: icon('📈') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon('👤') }} />
    </Tabs>
  );
}
