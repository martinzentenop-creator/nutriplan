import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AVOID_LABELS, FOODS } from '@/domain/foods.data';
import { entryOf, foodConflicts, r1, searchFoods, uid } from '@/domain/nutrition';
import { MEAL_LABEL, type Entry, type Food, type MealKey } from '@/domain/types';
import { cloudEnabled } from '@/data/supabase';
import { brandTag, browseOff, MARKET_CATEGORIES, POPULAR_BRANDS, type OffPage } from '@/data/openfoodfacts';
import { MARKET_BRANDS, searchMarket } from '@/data/market';
import { estimateMeal, estimatePhoto, NEEDS_LOGIN, type AiItem } from '@/data/ai';
import { pickPhoto, type Photo } from '@/data/photo';
import { useStore } from '@/data/store';
import { Body, Btn, Chip, ErrorText, Field, H2, Label, Muted, Row, Seg, useStyles } from '@/ui/kit';

type Tab = 'search' | 'photo' | 'ai' | 'custom';

export default function AddFood() {
  const router = useRouter();
  const p = useLocalSearchParams<{ meal: MealKey; date: string; edit?: string; foodId?: string }>();
  const { state, day, addEntries, replaceEntry, addCustomFood } = useStore();
  const { s, t } = useStyles();
  const meal = p.meal ?? 'desayuno', date = p.date as string;
  const avoid = state.profile?.avoid ?? [];
  const existing = p.edit ? day(date).meals[meal].find((e) => e.id === p.edit) : undefined;

  const lookup = (id: string): Food | undefined => FOODS[id] ?? state.custom.find((c) => c.id === id);
  const initial = useMemo<Food | null>(() => {
    if (existing) return lookup(existing.fid) ?? { id: existing.fid, n: existing.n, k: (existing.k / existing.g) * 100, p: (existing.p / existing.g) * 100, c: (existing.c / existing.g) * 100, f: (existing.f / existing.g) * 100 };
    if (p.foodId) return lookup(p.foodId) ?? null;
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [tab, setTab] = useState<Tab>('search');
  const [sel, setSel] = useState<Food | null>(initial);
  const [unit, setUnit] = useState<'g' | 'u'>('g');
  const [qty, setQty] = useState(existing ? String(existing.g) : '100');
  const [msg, setMsg] = useState<string | null>(null);


  const pick = (f: Food) => { setSel(f); setMsg(null); if (f.u) { setUnit('u'); setQty('1'); } else { setUnit('g'); setQty('100'); } };
  const grams = () => { const v = parseFloat(qty.replace(',', '.')) || 0; return unit === 'u' && sel?.u ? v * sel.u[2] : v; };
  const close = () => router.back();

  const save = () => {
    const g = grams();
    if (!sel || !(g > 0)) return setMsg('Ingresa una cantidad mayor a 0.');
    if (sel.source === 'off' || sel.source === 'ref') addCustomFood(sel);
    const e = entryOf(sel, g);
    if (existing) replaceEntry(date, meal, { ...e, id: existing.id, ...(existing.ai ? { ai: 1 as const } : {}) });
    else addEntries(date, meal, [e]);
    close();
  };

  const row = (f: Food) => {
    const hit = foodConflicts(f, avoid);
    return (
      <Pressable key={f.id} accessibilityRole="button" onPress={() => pick(f)} style={{ backgroundColor: t.card, borderRadius: 12, padding: 12, marginBottom: 6, flexDirection: 'row', alignItems: 'center' }}>
        {f.img ? <Image source={{ uri: f.img }} accessibilityIgnoresInvertColors style={{ width: 48, height: 48, borderRadius: 8, marginRight: 12, backgroundColor: '#fff' }} resizeMode="contain" /> : null}
        <View style={{ flex: 1 }}>
          <Body>{f.n}</Body>
          <Muted>{Math.round(f.k)} kcal · P {f.p} · C {f.c} · G {f.f} (por 100 g){f.source === 'ref' ? ' · ≈' : ''}</Muted>
          {hit.length ? <Text style={{ color: t.bad, fontSize: 13 }}>⚠️ Contiene: {hit.map((x) => AVOID_LABELS[x].toLowerCase()).join(', ')}</Text> : null}
        </View>
      </Pressable>
    );
  };

  // ---- Paso de cantidad ----
  if (sel) {
    const g = grams();
    const m = (v: number) => r1((v * g) / 100);
    return (
      <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
        <View style={{ padding: 16 }}>
          <Row between>
            <Pressable accessibilityLabel="Volver" onPress={() => (existing || p.foodId ? close() : setSel(null))}><Text style={{ color: t.ink, fontSize: 22 }}>←</Text></Pressable>
            <H2>{sel.n}</H2>
            <Pressable accessibilityLabel="Cerrar" onPress={close}><Text style={{ color: t.muted, fontSize: 20 }}>✕</Text></Pressable>
          </Row>
          <Muted style={{ marginTop: 8 }}>Por 100 g: {Math.round(sel.k)} kcal · P {sel.p} · C {sel.c} · G {sel.f}</Muted>
          {sel.source === 'ref' ? <Muted style={{ marginTop: 4 }}>≈ Valores referenciales de este tipo de producto. Revisa la etiqueta de tu envase.</Muted> : null}
          {foodConflicts(sel, avoid).length ? <Text style={{ color: t.bad, marginTop: 6 }}>⚠️ Contiene: {foodConflicts(sel, avoid).map((x) => AVOID_LABELS[x].toLowerCase()).join(', ')}</Text> : null}
          <Label>Cantidad</Label>
          <Field value={qty} onChangeText={setQty} keyboardType="decimal-pad" selectTextOnFocus autoFocus />
          {sel.u ? (
            <View style={{ marginTop: 8 }}>
              <Seg value={unit} options={[['g', 'Gramos'], ['u', `${sel.u[1]} (${sel.u[2]} g)`]]} onChange={(v) => { const cur = grams(); setUnit(v); setQty(v === 'u' ? String(Math.max(0.5, Math.round((cur / sel.u![2]) * 2) / 2)) : String(Math.round(cur) || 100)); }} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', backgroundColor: t.card, borderRadius: 14, padding: 12, marginTop: 12 }}>
            {[[Math.round((sel.k * g) / 100), 'kcal'], [m(sel.p), 'Prot.'], [m(sel.c), 'Carb.'], [m(sel.f), 'Grasa'], [r1(g), 'g']].map(([v, l]) => (
              <View key={String(l)} style={{ alignItems: 'center' }}><Body bold>{String(v)}</Body><Muted>{String(l)}</Muted></View>
            ))}
          </View>
          <ErrorText>{msg}</ErrorText>
          <Btn title={existing ? 'Guardar cambios' : `Agregar a ${MEAL_LABEL[meal].toLowerCase()}`} onPress={save} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={{ padding: 16, flex: 1 }}>
        <Row between><H2>Agregar a {MEAL_LABEL[meal].toLowerCase()}</H2><Pressable accessibilityLabel="Cerrar" onPress={close}><Text style={{ color: t.muted, fontSize: 20 }}>✕</Text></Pressable></Row>
        <View style={{ marginTop: 10 }}>
          <Seg value={tab} options={[['search', 'Buscar'], ['photo', '📷 Foto'], ...(cloudEnabled ? ([['ai', '✨ IA']] as [Tab, string][]) : []), ['custom', 'Crear']]} onChange={(v) => { setTab(v); setMsg(null); }} />
        </View>
        {tab === 'search' && <SearchTab row={row} custom={state.custom} onScan={() => router.replace({ pathname: '/scan', params: { meal, date } })} />}
        {tab === 'photo' && <PhotoTab onAdd={(items) => { addEntries(date, meal, items); close(); }} />}
        {tab === 'ai' && <AiTab onAdd={(items) => { addEntries(date, meal, items); close(); }} />}
        {tab === 'custom' && <CustomTab onSave={(f) => { addCustomFood(f); pick(f); setTab('search'); }} />}
      </View>
    </SafeAreaView>
  );
}

/**
 * Buscador principal: una sola barra para todo. Mezcla tus alimentos básicos con los productos de supermercado
 * (Open Food Facts, país configurado en COUNTRY) de todas las marcas. Escribir una marca también funciona;
 * los chips de marca y categoría acotan la lista.
 */
const BRANDS = [...MARKET_BRANDS, ...POPULAR_BRANDS.filter((b) => !MARKET_BRANDS.some((m) => brandTag(m) === brandTag(b)))];

function SearchTab({ row, custom, onScan }: { row: (f: Food) => React.ReactElement; custom: Food[]; onScan: () => void }) {
  const { t } = useStyles();
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [cat, setCat] = useState<string | null>(null);
  const [brand, setBrand] = useState<string | null>(null);
  const [res, setRes] = useState<(OffPage & { key: string }) | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const brandKey = brand ? brandTag(brand) : '';
  const key = `${term}|${cat ?? ''}|${brandKey}|${tick}`;

  // Espera a que dejes de escribir antes de consultar.
  useEffect(() => {
    const id = setTimeout(() => setTerm(text.trim().length >= 2 ? text.trim() : ''), 450);
    return () => clearTimeout(id);
  }, [text]);

  useEffect(() => {
    const ctl = new AbortController();
    browseOff({ text: term, category: cat, brand }, ctl.signal)
      .then((r) => { setRes({ ...r, key }); setFailed(null); })
      .catch(() => { if (!ctl.signal.aborted) setFailed(key); });
    return () => ctl.abort();
  }, [key, term, cat, brand]);

  // Los alimentos básicos aparecen al instante mientras escribes; con marca o categoría elegida solo van productos.
  const basics = useMemo(() => (text.trim() && !cat && !brand ? searchFoods(text, custom, 20) : []), [text, cat, brand, custom]);
  const current = res?.key === key ? res : null;
  const busy = !current && failed !== key;
  // Catálogo incluido (sin conexión): sale al instante y no depende de Open Food Facts.
  const catalog = useMemo(() => searchMarket({ text, brand, category: cat }), [text, brand, cat]);
  const data = useMemo(() => {
    const have = new Set<string>();
    return [...basics, ...catalog, ...(current?.foods ?? [])].filter((f) => !have.has(f.id) && !!have.add(f.id));
  }, [basics, catalog, current]);

  const loadMore = async () => {
    if (!current || more || !current.hasMore) return;
    setMore(true);
    try {
      const r = await browseOff({ text: term, category: cat, brand, page: current.page + 1 });
      const have = new Set(current.foods.map((f) => f.id));
      setRes({ ...r, foods: [...current.foods, ...r.foods.filter((f) => !have.has(f.id))], key });
    } catch { /* se puede volver a intentar al seguir bajando */ }
    setMore(false);
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ marginTop: 10 }}><Field value={text} onChangeText={setText} placeholder="Buscar producto o marca…" autoCorrect={false} /></View>
      <Muted style={{ marginTop: 8, marginBottom: 4 }}>Marcas</Muted>
      <View style={{ height: 40 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Chip label="Todas" on={brand === null} onPress={() => setBrand(null)} />
          {BRANDS.map((b) => <Chip key={b} label={b} on={brand === b} onPress={() => setBrand(brand === b ? null : b)} />)}
        </ScrollView>
      </View>
      <View style={{ marginTop: 8, height: 40 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Chip label="Todo" on={cat === null} onPress={() => setCat(null)} />
          {MARKET_CATEGORIES.map(([label, value]) => <Chip key={value} label={label} on={cat === value} onPress={() => setCat(cat === value ? null : value)} />)}
        </ScrollView>
      </View>
      <Row>
        <Pressable accessibilityRole="button" onPress={onScan} style={{ paddingVertical: 10, marginRight: 16 }}><Text style={{ color: t.greenDark, fontWeight: '700' }}>📷 Escanear código</Text></Pressable>
        <Muted>Chile · Open Food Facts</Muted>
      </Row>
      <FlatList
        data={data}
        keyExtractor={(f) => f.id}
        renderItem={({ item }) => row(item)}
        keyboardShouldPersistTaps="handled"
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListFooterComponent={
          <>
            {busy || more ? <ActivityIndicator color={t.green} style={{ marginVertical: 12 }} /> : null}
            {failed === key ? (
              <View style={{ marginVertical: 12, alignItems: 'center' }}>
                <Muted style={{ textAlign: 'center' }}>No pudimos cargar más productos en línea (Open Food Facts). Arriba ves los del catálogo incluido en la app.</Muted>
                <Btn title="Reintentar" onPress={() => { setFailed(null); setTick((x) => x + 1); }} />
              </View>
            ) : null}
          </>
        }
        ListEmptyComponent={<>{busy || failed === key ? null : <Muted style={{ textAlign: 'center', marginTop: 24 }}>No encontramos “{text.trim()}”{brand ? ` en ${brand}` : ''}. Prueba otra palabra o marca, escanea el código o crea un alimento propio.</Muted>}</>}
      />
    </View>
  );
}

function CustomTab({ onSave }: { onSave: (f: Food) => void }) {
  const [n, setN] = useState(''); const [v, setV] = useState({ k: '', p: '', c: '', f: '' }); const [err, setErr] = useState<string | null>(null);
  const num = (x: string) => parseFloat(x.replace(',', '.'));
  const submit = () => {
    const [k, p, c, f] = [v.k, v.p, v.c, v.f].map(num);
    if (!n.trim()) return setErr('Escribe un nombre.');
    if ([k, p, c, f].some((x) => !Number.isFinite(x) || x < 0) || k > 900 || p + c + f > 100.5) return setErr('Revisa los valores: no pueden ser negativos y proteína + carbos + grasas no pueden superar 100 g por cada 100 g.');
    onSave({ id: `custom:${uid()}`, n: n.trim(), k, p, c, f, source: 'custom' });
  };
  return (
    <View>
      <Label>Nombre</Label><Field value={n} onChangeText={setN} maxLength={50} />
      <Label>Valores por cada 100 g</Label>
      <Row><View style={{ flex: 1, marginRight: 6 }}><Field value={v.k} onChangeText={(x) => setV({ ...v, k: x })} placeholder="kcal" keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field value={v.p} onChangeText={(x) => setV({ ...v, p: x })} placeholder="Prot. g" keyboardType="decimal-pad" /></View></Row>
      <View style={{ height: 8 }} />
      <Row><View style={{ flex: 1, marginRight: 6 }}><Field value={v.c} onChangeText={(x) => setV({ ...v, c: x })} placeholder="Carbos g" keyboardType="decimal-pad" /></View><View style={{ flex: 1 }}><Field value={v.f} onChangeText={(x) => setV({ ...v, f: x })} placeholder="Grasas g" keyboardType="decimal-pad" /></View></Row>
      <ErrorText>{err}</ErrorText>
      <Btn title="Guardar y usar" onPress={submit} />
    </View>
  );
}

type Reviewed = AiItem & { sel: boolean };

const toEntries = (items: Reviewed[]): Entry[] =>
  items.filter((x) => x.sel).map((x) => ({ id: uid(), fid: `ai:${uid()}`, n: x.n, g: x.g, k: x.k, p: x.p, c: x.c, f: x.f, ai: 1 as const }));

/** Lista de alimentos estimados por IA: se pueden desmarcar los que no correspondan antes de agregar. */
function AiReview({ items, setItems, onAdd }: { items: Reviewed[]; setItems: (x: Reviewed[]) => void; onAdd: (e: Entry[]) => void }) {
  const { t } = useStyles();
  return (
    <View>
      <Muted style={{ marginTop: 12 }}>Revisa y desmarca lo que no corresponda:</Muted>
      {items.map((x, i) => (
        <Pressable key={i} accessibilityRole="checkbox" accessibilityState={{ checked: x.sel }} onPress={() => setItems(items.map((y, j) => (j === i ? { ...y, sel: !y.sel } : y)))} style={{ backgroundColor: t.card, borderRadius: 12, padding: 12, marginTop: 8, opacity: x.sel ? 1 : 0.5 }}>
          <Body bold>{x.sel ? '☑︎' : '☐'} {x.n}</Body>
          <Muted>{x.g} g · {Math.round(x.k)} kcal · P {x.p} · C {x.c} · G {x.f}</Muted>
        </Pressable>
      ))}
      <Btn title="Agregar seleccionados" onPress={() => onAdd(toEntries(items))} disabled={!items.some((x) => x.sel)} />
      <Muted style={{ marginTop: 8 }}>Valores estimados por IA a partir de lo que se ve: son aproximados.</Muted>
    </View>
  );
}

/** Agregar por foto: tomas o eliges una foto del plato y la IA estima alimentos, cantidades y macros. */
function PhotoTab({ onAdd }: { onAdd: (e: Entry[]) => void }) {
  const { t } = useStyles();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [items, setItems] = useState<Reviewed[] | null>(null);

  const choose = async (source: 'camera' | 'library') => {
    setErr(null);
    try {
      const p = await pickPhoto(source);
      if (p) { setPhoto(p); setItems(null); }
    } catch (e) {
      setErr(e instanceof Error && e.message === 'permission-denied'
        ? `Necesitamos permiso para usar ${source === 'camera' ? 'la cámara' : 'tus fotos'}. Puedes activarlo en los ajustes del teléfono.`
        : 'No pudimos abrir la foto. Intenta de nuevo.');
    }
  };
  const analyze = async () => {
    if (!photo) return;
    setBusy(true); setErr(null); setItems(null);
    try {
      const r = await estimatePhoto(photo.base64, note);
      if (!r.length) setErr('No pude identificar alimentos en la foto. Prueba con otra más cercana y con buena luz.');
      else setItems(r.map((x) => ({ ...x, sel: true })));
    } catch (e) { setErr(e instanceof Error && e.message === NEEDS_LOGIN ? 'Inicia sesión en Perfil → Cuenta para usar la IA.' : 'No se pudo analizar la foto. Revisa tu conexión e intenta de nuevo.'); }
    setBusy(false);
  };

  if (!cloudEnabled) {
    return <Muted style={{ marginTop: 16 }}>Para agregar por foto hay que conectar Supabase y activar la función de IA (ver README). Mientras tanto puedes buscar productos o escanear su código.</Muted>;
  }
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <Label>Fotografía tu plato y estimo qué es y cuántas calorías tiene.</Label>
      {photo ? <Image source={{ uri: photo.uri }} accessibilityLabel="Foto de tu comida" accessibilityIgnoresInvertColors style={{ width: '100%', height: 220, borderRadius: 14, backgroundColor: t.card }} resizeMode="cover" /> : null}
      <Row>
        <View style={{ flex: 1, marginRight: 8 }}><Btn title="📷 Tomar foto" onPress={() => choose('camera')} variant={photo ? 'ghost' : 'solid'} /></View>
        <View style={{ flex: 1 }}><Btn title="🖼️ Galería" onPress={() => choose('library')} variant="ghost" /></View>
      </Row>
      {photo ? (
        <>
          <Label>Algo que aclarar (opcional)</Label>
          <Field value={note} onChangeText={setNote} maxLength={200} placeholder="Ej: el arroz es integral, 1 taza" />
          <ErrorText>{err}</ErrorText>
          <Btn title={busy ? 'Analizando…' : '✨ Analizar foto'} onPress={analyze} disabled={busy} />
        </>
      ) : <ErrorText>{err}</ErrorText>}
      {busy ? <ActivityIndicator color={t.green} style={{ marginTop: 12 }} /> : null}
      {items ? <AiReview items={items} setItems={setItems} onAdd={onAdd} /> : null}
    </ScrollView>
  );
}

function AiTab({ onAdd }: { onAdd: (e: Entry[]) => void }) {
  const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const [items, setItems] = useState<Reviewed[] | null>(null);
  const go = async () => {
    if (!text.trim()) return setErr('Describe lo que comiste.');
    setBusy(true); setErr(null); setItems(null);
    try { const r = await estimateMeal(text.trim()); if (!r.length) setErr('No pude identificar alimentos. Intenta con más detalle.'); else setItems(r.map((x) => ({ ...x, sel: true }))); }
    catch (e) { setErr(e instanceof Error && e.message === NEEDS_LOGIN ? 'Inicia sesión en Perfil → Cuenta para usar la IA.' : 'No se pudo analizar. Intenta de nuevo.'); }
    setBusy(false);
  };
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 24 }}>
      <Label>Cuéntame qué comiste y estimo calorías y macros.</Label>
      <Field value={text} onChangeText={setText} multiline numberOfLines={3} placeholder="Ej: 2 huevos revueltos, 1 tostada con palta y un café con leche" style={{ minHeight: 80, textAlignVertical: 'top' }} />
      <ErrorText>{err}</ErrorText>
      <Btn title={busy ? 'Analizando…' : '✨ Analizar con IA'} onPress={go} disabled={busy} />
      {items ? <AiReview items={items} setItems={setItems} onAdd={onAdd} /> : null}
    </ScrollView>
  );
}
