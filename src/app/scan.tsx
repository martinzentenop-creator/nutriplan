import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { lookupBarcode } from '@/data/openfoodfacts';
import { useStore } from '@/data/store';
import { Body, Btn, Muted, useStyles } from '@/ui/kit';
import { prepareBarcodeReader } from '@/ui/web';

/** Escanea el código de barras de un producto y lo busca en Open Food Facts. */
export default function Scan() {
  const router = useRouter();
  const { meal, date } = useLocalSearchParams<{ meal: string; date: string }>();
  const { addCustomFood } = useStore();
  const { s, t } = useStyles();
  const [perm, requestPerm] = useCameraPermissions();
  const [msg, setMsg] = useState<string | null>(null);
  const busy = useRef(false);
  useEffect(prepareBarcodeReader, []);

  const back = () => router.replace({ pathname: '/add-food', params: { meal, date } });

  const onCode = async (code: string) => {
    if (busy.current) return;
    busy.current = true; setMsg('Buscando producto…');
    try {
      const f = await lookupBarcode(code);
      if (!f) { setMsg('No encontramos ese producto o no tiene datos nutricionales. Puedes crearlo a mano.'); busy.current = false; return; }
      addCustomFood(f);
      router.replace({ pathname: '/add-food', params: { meal, date, foodId: f.id } });
    } catch { setMsg('No pudimos conectar con Open Food Facts.'); busy.current = false; }
  };

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={{ padding: 16, flex: 1 }}>
        <Pressable accessibilityLabel="Volver" onPress={back}><Text style={{ color: t.ink, fontSize: 22 }}>←</Text></Pressable>
        {!perm ? null : !perm.granted ? (
          <View style={{ marginTop: 24 }}>
            <Body>Necesitamos la cámara solo para leer códigos de barras. No guardamos imágenes.</Body>
            <Btn title="Permitir cámara" onPress={requestPerm} />
          </View>
        ) : (
          <View style={{ flex: 1, marginTop: 12, borderRadius: 18, overflow: 'hidden' }}>
            <CameraView style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }} onBarcodeScanned={({ data }) => onCode(data)} />
          </View>
        )}
        {msg ? <Muted style={{ marginTop: 12, textAlign: 'center' }}>{msg}</Muted> : null}
      </View>
    </SafeAreaView>
  );
}
