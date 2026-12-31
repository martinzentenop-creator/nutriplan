import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { linkWidget, unlinkWidgets, widgetCount } from '@/data/widget';
import { Btn, Card, ErrorText, Field, H2, LinkBtn, Muted, Row } from './kit';

/** Une el widget del iPhone con esta cuenta mediante el código que el widget muestra. */
export function WidgetCard() {
  const [n, setN] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { widgetCount().then(setN, () => {}); }, []);
  if (n === null) return null;

  const run = async (fn: () => Promise<string | null>) => {
    setBusy(true); setErr(null);
    try { setErr(await fn()); setN(await widgetCount()); } catch { setErr('Sin conexión. Intenta de nuevo.'); }
    setBusy(false);
  };
  const link = () => run(async () => {
    if (!(await linkWidget(code))) return 'Ese código no sirve. Actualiza el widget y copia el que aparece.';
    setCode(''); return null;
  });
  return (
    <Card>
      <Row between><H2>Widget del iPhone</H2>{n ? <LinkBtn title="Desconectar" disabled={busy} onPress={() => run(async () => { await unlinkWidgets(); return null; })} /> : null}</Row>
      {n ? <Muted>Conectado a tu cuenta.</Muted> : (
        <>
          <Muted style={{ marginTop: 4 }}>Escribe el código que muestra el widget.</Muted>
          <View style={{ marginTop: 10 }}><Field accessibilityLabel="Código del widget" value={code} onChangeText={(v) => setCode(v.toUpperCase())} maxLength={8} autoCapitalize="characters" autoCorrect={false} autoComplete="off" onSubmitEditing={link} /></View>
          <Btn title={busy ? 'Conectando…' : 'Conectar'} disabled={busy || code.replace(/[^A-Z0-9]/g, '').length !== 6} onPress={link} />
        </>
      )}
      <ErrorText>{err}</ErrorText>
    </Card>
  );
}
