import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded/600SemiBold';
import { useFonts } from '@expo-google-fonts/unbounded/useFonts';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '@/data/store';
import { useTheme } from '@/ui/theme';

export default function RootLayout() {
  const t = useTheme();
  const [fontsLoaded] = useFonts({ Unbounded_600SemiBold });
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
