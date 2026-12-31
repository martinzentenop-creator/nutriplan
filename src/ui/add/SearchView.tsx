import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { MARKET_BRANDS, searchMarket } from '@/data/market';
import { brandTag, browseOff, POPULAR_BRANDS, type OffPage } from '@/data/openfoodfacts';
import { AVOID_LABELS } from '@/domain/foods.data';
import { amountLabel, defaultPortion, foodConflicts, looksLikeMeal, searchFoods } from '@/domain/nutrition';
import type { Avoid, Entry, Food, SavedMeal } from '@/domain/types';
import { FoodPic } from '@/ui/FoodPic';
import { Icon, type IconName } from '@/ui/icons';
import { Body, Chip, Field, IconBtn, LinkBtn, Muted, useStyles } from '@/ui/kit';

const BRANDS = [...MARKET_BRANDS, ...POPULAR_BRANDS.filter((b) => !MARKET_BRANDS.some((m) => brandTag(m) === brandTag(b)))];
/** Búsquedas ya hechas en esta sesión: volver a una es inmediato y no gasta datos. */
const pages = new Map<string, OffPage>();
const keyOf = (term: string, brand: string | null) => `${term.toLowerCase()}|${brand ? brandTag(brand) : ''}`;

interface Props {
  text: string; setText: (v: string) => void;
  brand: string | null; setBrand: (v: string | null) => void;
  custom: Food[]; avoid: Avoid[];
  recents: Entry[]; foodOf: (fid: string) => Food | undefined;
  repeat: { title: string; items: Entry[] } | null;
  meals: SavedMeal[]; canSave: boolean; onToggleMeal: (m: SavedMeal) => void; onOpenMeal: (m: SavedMeal) => void; onSaveMeal: () => void;
  isAdded: (key: string) => boolean;
  onToggleFood: (f: Food) => void; onToggleEntry: (e: Entry) => void; onRepeat: () => void;
  onOpenFood: (f: Food) => void; onOpenEntry: (e: Entry) => void;
  onPhoto: () => void; onScan: () => void; onAskAi: (text: string) => void; onCreate: (name: string) => void;
  aiEnabled: boolean; notice: string | null;
}

/** Fila de alimento: tocar el texto abre la cantidad; el botón la agrega (o la quita) de inmediato. */
function FoodRow({ food, detail, warn, on, onOpen, onToggle }: { food: { id?: string; n: string; img?: string }; detail: string; warn?: string; on: boolean; onOpen: () => void; onToggle: () => void }) {
  const { t } = useStyles();
  const title = food.n;
  return (
    <View style={{ backgroundColor: t.card, borderRadius: 14, marginBottom: 6, paddingRight: 8, flexDirection: 'row', alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityHint="Elegir cantidad" onPress={onOpen} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, minHeight: 64 }}>
        <FoodPic food={food} />
        <View style={{ flex: 1 }}>
          <Body>{title}</Body>
          <Muted>{detail}</Muted>
          {warn ? <Text style={{ color: t.bad, fontSize: 13 }}>Contiene {warn}</Text> : null}
        </View>
      </Pressable>
      <IconBtn name={on ? 'check' : 'plus'} label={on ? `Quitar ${title}` : `Agregar ${title}`} tone={on ? 'solid' : 'soft'} onPress={onToggle} />
    </View>
  );
}

function Shortcut({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ flex: 1, flexDirection: 'row', gap: 8, minHeight: 52, borderRadius: 14, backgroundColor: t.greenLight, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} color={t.greenDark} /><Text style={{ color: t.greenDark, fontWeight: '700', fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

const Title = ({ children }: { children: ReactNode }) => <Muted style={{ marginTop: 14, marginBottom: 8, fontWeight: '600' }}>{children}</Muted>;

/**
 * Un solo buscador para todo: alimentos básicos, productos de supermercado de todas las marcas y, si describes
 * una comida completa, la IA. Sin escribir nada, muestra lo que sueles comer.
 */
export function SearchView(p: Props) {
  const { t } = useStyles();
  const { text, brand, custom } = p;
  const typed = text.trim();
  const [term, setTerm] = useState(typed);
  const [res, setRes] = useState<{ key: string; page: OffPage } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [tick, setTick] = useState(0);
  const key = keyOf(term, brand);

  // Espera a que dejes de escribir antes de consultar.
  useEffect(() => {
    const id = setTimeout(() => setTerm(typed.length >= 2 ? typed : ''), 450);
    return () => clearTimeout(id);
  }, [typed]);

  useEffect(() => {
    if (pages.has(key)) return;
    const ctl = new AbortController();
    browseOff({ text: term, brand }, ctl.signal)
      .then((page) => { pages.set(key, page); setRes({ key, page }); setFailed(null); })
      .catch(() => { if (!ctl.signal.aborted) setFailed(key); });
    return () => ctl.abort();
  }, [key, term, brand, tick]);

  const current = res?.key === key ? res.page : pages.get(key) ?? null;
  const offline = failed === key && !current;
  const busy = !current && !offline;
  const data = useMemo(() => {
    const have = new Set<string>();
    const basics = typed && !brand ? searchFoods(typed, custom, 20) : [];
    // El catálogo incluido sale al instante y no depende de internet.
    return [...basics, ...searchMarket({ text: typed, brand }), ...(current?.foods ?? [])].filter((f) => !have.has(f.id) && !!have.add(f.id));
  }, [typed, brand, custom, current]);

  const loadMore = async () => {
    if (!current?.hasMore || more) return;
    setMore(true);
    try {
      const r = await browseOff({ text: term, brand, page: current.page + 1 });
      const have = new Set(current.foods.map((f) => f.id));
      const page = { ...r, foods: [...current.foods, ...r.foods.filter((f) => !have.has(f.id))] };
      pages.set(key, page); setRes({ key, page });
    } catch { /* se vuelve a intentar al seguir bajando */ }
    setMore(false);
  };

  const meal = p.aiEnabled && looksLikeMeal(typed);
  const askAi = p.aiEnabled && typed.length >= 3 ? (
    <Pressable accessibilityRole="button" onPress={() => p.onAskAi(typed)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.greenLight, borderRadius: 14, padding: 14, minHeight: 60, marginBottom: 6 }}>
      <Icon name="sparkle" color={t.greenDark} />
      <Text style={{ flex: 1, color: t.greenDark, fontWeight: '700', fontSize: 16 }}>Calcular «{typed}»</Text>
      <Icon name="next" color={t.greenDark} size={20} />
    </Pressable>
  ) : null;

  const header = (
    <View>
      {p.notice ? <Text style={{ color: t.bad, marginTop: 12 }}>{p.notice}</Text> : null}
      {typed ? <View style={{ height: 12 }} /> : null}
      {meal ? askAi : null}
      {!typed && !brand ? (
        <>
          {p.repeat ? (
            <Pressable accessibilityRole="button" onPress={p.onRepeat} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.card, borderRadius: 14, padding: 12, paddingRight: 8, marginTop: 14 }}>
              <View style={{ flex: 1 }}><Body bold>{p.repeat.title}</Body><Text numberOfLines={1} style={{ color: t.muted, fontSize: 14 }}>{p.repeat.items.map((e) => e.n).join(', ')}</Text></View>
              <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon name="repeat" color={t.greenDark} /></View>
            </Pressable>
          ) : null}
          {p.meals.length || p.canSave ? <Title>Mis comidas</Title> : null}
          {p.meals.map((m) => <FoodRow key={m.id} food={{ n: m.n, img: m.items.find((e) => e.img)?.img }} detail={`${Math.round(m.items.reduce((a, e) => a + e.k, 0))} kcal`} on={p.isAdded(m.id)} onOpen={() => p.onOpenMeal(m)} onToggle={() => p.onToggleMeal(m)} />)}
          {p.canSave ? <View style={{ paddingVertical: 4 }}><LinkBtn title="Guardar lo de hoy como comida" onPress={p.onSaveMeal} /></View> : null}
          {p.recents.length ? <Title>Recientes</Title> : null}
          {p.recents.map((e) => (
            <FoodRow key={e.id} food={{ id: e.fid, n: e.n, img: e.img ?? p.foodOf(e.fid)?.img }} detail={`${amountLabel(e.g, p.foodOf(e.fid)?.u)} · ${Math.round(e.k)} kcal`} on={p.isAdded(e.id)} onOpen={() => p.onOpenEntry(e)} onToggle={() => p.onToggleEntry(e)} />
          ))}
          <Title>Productos del supermercado</Title>
        </>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <View style={{ marginTop: 8 }}>
        <Field
          value={text} onChangeText={p.setText} placeholder="Busca un alimento o marca" accessibilityLabel="Buscar alimento o marca"
          autoCorrect={false} maxLength={300} returnKeyType={meal ? 'go' : 'search'} clearButtonMode="while-editing"
          onSubmitEditing={() => { if (meal) p.onAskAi(typed); }}
        />
      </View>
      {typed ? null : (
        <>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {p.aiEnabled ? <Shortcut icon="camera" label="Foto" onPress={p.onPhoto} /> : null}
            <Shortcut icon="barcode" label="Código" onPress={p.onScan} />
          </View>
          <View style={{ marginTop: 12, marginHorizontal: -16 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
              {BRANDS.map((b) => <Chip key={b} label={b} on={brand === b} onPress={() => p.setBrand(brand === b ? null : b)} />)}
            </ScrollView>
          </View>
        </>
      )}
      <FlatList
        data={data}
        keyExtractor={(f) => f.id}
        style={{ flex: 1, marginTop: brand ? 12 : 0 }}
        renderItem={({ item: f }) => {
          const d = defaultPortion(f), hit = foodConflicts(f, p.avoid);
          return <FoodRow food={f} detail={`${d.label} · ${Math.round((f.k * d.g) / 100)} kcal`} warn={hit.map((x) => AVOID_LABELS[x].toLowerCase()).join(', ')} on={p.isAdded(f.id)} onOpen={() => p.onOpenFood(f)} onToggle={() => p.onToggleFood(f)} />;
        }}
        extraData={p.isAdded}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onEndReached={loadMore}
        onEndReachedThreshold={0.6}
        ListHeaderComponent={header}
        ListFooterComponent={
          <View style={{ paddingBottom: 16 }}>
            {busy || more ? <ActivityIndicator color={t.green} style={{ marginVertical: 12 }} /> : null}
            {offline ? <View style={{ alignItems: 'center', marginTop: 8 }}><Muted>No pudimos cargar más productos.</Muted><LinkBtn title="Reintentar" onPress={() => { setFailed(null); setTick((x) => x + 1); }} /></View> : null}
            {typed && !busy ? (
              <View style={{ marginTop: 8 }}>
                {data.length ? null : <Muted style={{ textAlign: 'center', marginVertical: 12 }}>Sin resultados</Muted>}
                {meal ? null : askAi}
                <View style={{ alignItems: 'center' }}><LinkBtn title={`Crear «${typed.slice(0, 50)}»`} onPress={() => p.onCreate(typed.slice(0, 50))} /></View>
              </View>
            ) : null}
          </View>
        }
      />
    </View>
  );
}
