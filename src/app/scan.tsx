import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { lookupBarcode } from '@/data/openfoodfacts';
import { useStore } from '@/data/store';
import { Body, Btn, LinkBtn, Muted, SheetHeader, useStyles } from '@/ui/kit';
import { prepareBarcodeReader } from '@/ui/web';

/** Escanea el código de barras de un producto y lo busca en Open Food Facts. */
export default function Scan() {
  const router = useRouter();
  const { meal, date } = useLocalSearchParams<{ meal: string; date: string }>();
  const { addCustomFood } = useStore();
  const { s } = useStyles();
  const [perm, requestPerm] = useCameraPermissions();
  const [msg, setMsg] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const busy = useRef(false);
  useEffect(prepareBarcodeReader, []);

  const back = (extra?: { create: string }) => router.replace({ pathname: '/add-food', params: { meal, date, ...extra } });

  const onCode = async (code: string) => {
    if (busy.current) return;
    busy.current = true; setMissing(false); setMsg('Buscando producto…');
    try {
      const f = await lookupBarcode(code);
      if (!f) { setMsg('No encontramos ese producto.'); setMissing(true); busy.current = false; return; }
      addCustomFood(f);
      router.replace({ pathname: '/add-food', params: { meal, date, foodId: f.id } });
    } catch { setMsg('Sin conexión. Intenta de nuevo.'); busy.current = false; }
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={{ padding: 16, flex: 1 }}>
        <SheetHeader title="Escanear código" onBack={() => back()} />
        {!perm ? null : !perm.granted ? (
          <View style={{ marginTop: 24 }}>
            <Body>Necesitamos la cámara para leer el código de barras.</Body>
            <Btn title="Permitir cámara" onPress={requestPerm} />
          </View>
        ) : (
          <View style={{ flex: 1, marginTop: 12, borderRadius: 18, overflow: 'hidden' }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={({ data }) => onCode(data)} />
          </View>
        )}
        <Muted style={{ marginTop: 12, textAlign: 'center' }}>{msg ?? 'Apunta al código de barras'}</Muted>
        {missing ? <View style={{ alignItems: 'center' }}><LinkBtn title="Crear el alimento" onPress={() => back({ create: '1' })} /></View> : null}
      </View>
    </SafeAreaView>
  );
}
