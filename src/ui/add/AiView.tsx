import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { aiErrorText, estimateMeal, estimatePhoto, NEEDS_LOGIN, type AiItem, type Plate } from '@/data/ai';
import type { Photo } from '@/data/photo';
import { isLiquid, measure } from '@/domain/liquids';
import { portionOf, uid } from '@/domain/nutrition';
import { MEALS, MEAL_LABEL, type Entry, type MealKey } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { Icon } from '@/ui/icons';
import { MacroRow, NutrientList } from '@/ui/Nutrients';
import { Body, Btn, Field, H2, Label, LinkBtn, Muted, Seg, SheetHeader, useStyles } from '@/ui/kit';

export type AiSource = { photo: Photo; text?: undefined } | { text: string; photo?: undefined };
interface Request { note: string }
interface Result { req: Request; items: (AiItem & Partial<Plate> & { on: boolean })[]; err: string | null; login?: boolean }

/** Una foto es un solo plato; un texto, la lista de lo que describes. */
const run = (src: AiSource, note: string): Promise<(AiItem & Partial<Plate>)[]> =>
  src.photo ? estimatePhoto(src.photo.base64, note).then((x) => (x ? [x] : [])) : estimateMeal(note ? `${src.text}. Aclaración: ${note}` : src.text);

type Portion = '0.5' | '1' | '1.5' | '2';
const PORTIONS: [Portion, string][] = [['0.5', '½'], ['1', '1'], ['1.5', '1½'], ['2', '2']];

/** Analiza la foto o el texto apenas se abre; solo queda agregar. Con `meal` se puede cambiar a qué comida va. */
export function AiView({ src, meal: initial, signedOut, onAdd, onBack, onLogin }: { src: AiSource; meal?: MealKey; signedOut: boolean; onAdd: (e: Entry[], meal?: MealKey) => void; onBack: () => void; onLogin: () => void }) {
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
  const [meal, setMeal] = useState(initial);
  const [portion, setPortion] = useState<Portion>('1');
  const [fixing, setFixing] = useState(false);
  const items = done ? portionOf(done.items, 1 / +portion) : [];
  const plate = src.photo ? items[0] : undefined;
  const picked = items.filter((x) => x.on);
  const toggle = (i: number) => done && setRes({ ...done, items: done.items.map((x, j) => (j === i ? { ...x, on: !x.on } : x)) });
  const redo = () => { if (!note.trim()) return; setReq({ note: note.trim() }); setPortion('1'); setFixing(false); };
  const add = () => onAdd(picked.map(({ on: _, parts: __, ...x }) => ({ ...x, id: uid(), fid: `ai:${uid()}`, ai: 1 as const })), meal);

  return (
    <View style={{ flex: 1 }}>
    <ScrollView keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 16 }}>
      <SheetHeader title={src.photo ? 'Tu foto' : 'Tu comida'} onBack={onBack} />
      {src.photo
        ? <Image source={{ uri: src.photo.uri }} accessibilityLabel="Foto de tu comida" accessibilityIgnoresInvertColors style={{ width: '100%', height: 160, borderRadius: 16, marginTop: 8, backgroundColor: t.card }} resizeMode="cover" />
        : <Muted style={{ marginTop: 4, fontSize: 16 }}>«{src.text}»</Muted>}
      {login ? (
        <View style={{ marginTop: 20 }}><Body>Inicia sesión para calcular tu comida con IA.</Body><Btn title="Iniciar sesión" onPress={onLogin} /></View>
      ) : !done ? (
        <View style={{ alignItems: 'center', marginTop: 28, gap: 10 }}><ActivityIndicator color={t.green} /><Muted>Calculando…</Muted></View>
      ) : done.err ? (
        <View style={{ marginTop: 20 }}><Body>{done.err}</Body><Btn title="Reintentar" onPress={() => setReq({ note: req.note })} /></View>
      ) : (
        <View style={{ marginTop: 14 }}>
          {plate ? (
            <View style={{ marginBottom: 12, gap: 12 }}>
              <View><H2>{plate.n}</H2>{plate.parts && plate.parts.length > 1 ? <Muted style={{ marginTop: 4 }}>{plate.parts.join(' · ')}</Muted> : null}</View>
              <MacroRow v={plate} />
            </View>
          ) : null}
          {meal ? <View style={{ marginBottom: 10 }}><Seg value={meal} options={MEALS.map((m): [MealKey, string] => [m, MEAL_LABEL[m]])} onChange={setMeal} /></View> : null}
          {plate ? null : items.map((x, i) => (
            <Pressable key={i} accessibilityRole="checkbox" aria-checked={x.on} onPress={() => toggle(i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.card, borderRadius: 14, padding: 12, minHeight: 60, marginBottom: 6, opacity: x.on ? 1 : 0.45 }}>
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: x.on ? t.green : t.muted, backgroundColor: x.on ? t.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{x.on ? <Icon name="check" color={t.onGreen} size={18} strokeWidth={2.6} /> : null}</View>
              <FoodPic food={{ n: x.n }} />
              <View style={{ flex: 1 }}><Body>{x.n}</Body><Muted>{measure(Math.round(x.g), isLiquid(x))}</Muted></View>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 16 }}>{Math.round(x.k)}</Text>
            </Pressable>
          ))}
          <Label>Porción</Label>
          <Seg value={portion} options={PORTIONS} onChange={setPortion} />
          {fixing ? (
            <View style={{ marginTop: 16 }}>
              <Field accessibilityLabel="Corregir" value={note} onChangeText={setNote} maxLength={200} autoFocus placeholder="Ej: era pavo, no pollo" returnKeyType="done" onSubmitEditing={redo} />
              <Btn title="Volver a calcular" variant="ghost" onPress={redo} disabled={!note.trim()} />
            </View>
          ) : <View style={{ alignItems: 'center', marginTop: 8 }}><LinkBtn title="Corregir algo" onPress={() => setFixing(true)} /></View>}
          {plate?.mi ? <NutrientList fi={plate.fi} mi={plate.mi} /> : null}
          {plate ? null : <Muted style={{ marginTop: 12, textAlign: 'center' }}>Son valores aproximados.</Muted>}
        </View>
      )}
    </ScrollView>
    {done && !done.err && !login ? <Btn title={`Agregar · ${Math.round(picked.reduce((a, x) => a + x.k, 0)).toLocaleString('es')} kcal`} onPress={add} disabled={!picked.length} /> : null}
    </View>
  );
}
