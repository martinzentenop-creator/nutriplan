import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { aiErrorText, estimateMeal, estimatePhoto, NEEDS_LOGIN, type AiItem } from '@/data/ai';
import { savePhoto, type Photo } from '@/data/photo';
import { isLiquid, measure } from '@/domain/liquids';
import { uid } from '@/domain/nutrition';
import type { Entry } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { Icon } from '@/ui/icons';
import { Body, Btn, Field, Muted, SheetHeader, useStyles } from '@/ui/kit';

export type AiSource = { photo: Photo; text?: undefined } | { text: string; photo?: undefined };
interface Request { note: string }
interface Result { req: Request; items: (AiItem & { on: boolean })[]; err: string | null; login?: boolean }

const run = (src: AiSource, note: string) =>
  src.photo ? estimatePhoto(src.photo.base64, note) : estimateMeal(note ? `${src.text}. Aclaración: ${note}` : src.text);

/** Analiza la foto o el texto apenas se abre; solo queda desmarcar lo que sobre y agregar. */
export function AiView({ src, signedOut, onAdd, onBack, onLogin }: { src: AiSource; signedOut: boolean; onAdd: (e: Entry[]) => void | Promise<void>; onBack: () => void; onLogin: () => void }) {
  const { t } = useStyles();
  const [note, setNote] = useState('');
  const [req, setReq] = useState<Request>({ note: '' });
  const [res, setRes] = useState<Result | null>(null);

  useEffect(() => {
    if (signedOut) return;
    let live = true;
    run(src, req.note)
      .then((r) => live && setRes({ req, items: r.map((x) => ({ ...x, on: true })), err: r.length ? null : src.photo ? 'No reconocí comida en la foto. Prueba más cerca y con buena luz.' : 'No reconocí alimentos. Escríbelo con más detalle.' }))
      .catch((e) => live && setRes({ req, items: [], err: aiErrorText(e, 'No se pudo analizar. Revisa tu conexión.'), login: e instanceof Error && e.message === NEEDS_LOGIN }));
    return () => { live = false; };
  }, [src, req, signedOut]);

  const done = res?.req === req ? res : null;
  const login = signedOut || !!done?.login;
  const picked = done?.items.filter((x) => x.on) ?? [];
  const toggle = (i: number) => done && setRes({ ...done, items: done.items.map((x, j) => (j === i ? { ...x, on: !x.on } : x)) });
  const [saving, setSaving] = useState(false);
  const add = async () => {
    setSaving(true);
    const img = src.photo ? await savePhoto(src.photo) : null;
    onAdd(picked.map(({ on: _, ...x }) => ({ ...x, id: uid(), fid: `ai:${uid()}`, ai: 1 as const, ...(img ? { img } : {}) })));
  };

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <SheetHeader title={src.photo ? 'Tu foto' : 'Tu comida'} onBack={onBack} />
      {src.photo
        ? <Image source={{ uri: src.photo.uri }} accessibilityLabel="Foto de tu comida" accessibilityIgnoresInvertColors style={{ width: '100%', height: 200, borderRadius: 16, marginTop: 8, backgroundColor: t.card }} resizeMode="cover" />
        : <Muted style={{ marginTop: 4, fontSize: 16 }}>«{src.text}»</Muted>}
      {login ? (
        <View style={{ marginTop: 20 }}><Body>Inicia sesión para calcular tu comida con IA.</Body><Btn title="Iniciar sesión" onPress={onLogin} /></View>
      ) : !done ? (
        <View style={{ alignItems: 'center', marginTop: 28, gap: 10 }}><ActivityIndicator color={t.green} /><Muted>Calculando…</Muted></View>
      ) : done.err ? (
        <View style={{ marginTop: 20 }}><Body>{done.err}</Body><Btn title="Reintentar" onPress={() => setReq({ note: req.note })} /></View>
      ) : (
        <View style={{ marginTop: 14 }}>
          {done.items.map((x, i) => (
            <Pressable key={i} accessibilityRole="checkbox" aria-checked={x.on} onPress={() => toggle(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.card, borderRadius: 14, padding: 12, minHeight: 60, marginBottom: 6, opacity: x.on ? 1 : 0.45 }}>
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: x.on ? t.green : t.muted, backgroundColor: x.on ? t.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{x.on ? <Icon name="check" color={t.onGreen} size={18} strokeWidth={2.6} /> : null}</View>
              {src.photo ? null : <FoodPic food={{ n: x.n }} />}
              <View style={{ flex: 1 }}><Body>{x.n}</Body><Muted>{measure(Math.round(x.g), isLiquid(x))}</Muted></View>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>{Math.round(x.k)}</Text>
            </Pressable>
          ))}
          <Btn title={saving ? 'Agregando…' : `Agregar · ${Math.round(picked.reduce((a, x) => a + x.k, 0)).toLocaleString('es')} kcal`} onPress={add} disabled={saving || !picked.length} />
          <View style={{ marginTop: 20 }}>
            <Field accessibilityLabel="Corregir" value={note} onChangeText={setNote} maxLength={200} placeholder="¿Algo que corregir? Ej: era media porción" />
            {note.trim() ? <Btn title="Volver a calcular" variant="ghost" onPress={() => setReq({ note: note.trim() })} /> : null}
          </View>
          <Muted style={{ marginTop: 12, textAlign: 'center' }}>Son valores aproximados.</Muted>
        </View>
      )}
    </ScrollView>
  );
}
