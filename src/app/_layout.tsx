import { InstrumentSerif_400Regular, useFonts } from '@expo-google-fonts/instrument-serif';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '@/data/store';
import { useTheme } from '@/ui/theme';

export default function RootLayout() {
  const t = useTheme();
  const [fontsLoaded] = useFonts({ InstrumentSerif_400Regular });
  if (!fontsLoaded) return null;
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="add-food" options={{ presentation: 'modal' }} />
        <Stack.Screen name="exercise" options={{ presentation: 'modal' }} />
        <Stack.Screen name="supplement" options={{ presentation: 'modal' }} />
        <Stack.Screen name="coach" options={{ presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ presentation: 'modal' }} />
      </Stack>
    </StoreProvider>
  );
}
