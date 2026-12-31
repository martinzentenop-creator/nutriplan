import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { choosePhotoSource, pickPhoto } from '@/data/photo';
import { useStore } from '@/data/store';
import { cloudEnabled } from '@/data/supabase';
import { dayLabel, today } from '@/domain/dates';
import { FOODS } from '@/domain/foods.data';
import { mealName, defaultPortion, entryOf, foodOfEntry, lastMeal, recentEntries, uid } from '@/domain/nutrition';
import { MEAL_LABEL, type Entry, type Food, type MealKey, type SavedMeal } from '@/domain/types';
import { AiView, type AiSource } from '@/ui/add/AiView';
import { AmountView } from '@/ui/add/AmountView';
import { CreateView } from '@/ui/add/CreateView';
import { MealView } from '@/ui/add/MealView';
import { SearchView } from '@/ui/add/SearchView';
import { Btn, SheetHeader, useStyles } from '@/ui/kit';

type View_ = { v: 'list' } | { v: 'amount'; food: Food; from?: Entry } | { v: 'create'; name: string } | { v: 'ai'; src: AiSource } | { v: 'meal'; meal: SavedMeal; isNew: boolean };

/** Lo que se conserva al cambiar la cantidad de un registro: su origen y su foto. */
const extras = (e?: Entry): Partial<Entry> => ({ ...(e?.ai ? { ai: 1 as const } : {}), ...(e?.img ? { img: e.img } : {}) });

/** Agregar alimentos a una comida: buscar, foto, código o repetir. Se pueden agregar varios antes de salir. */
export default function AddFood() {
  const router = useRouter();
  const p = useLocalSearchParams<{ meal: MealKey; date: string; edit?: string; foodId?: string; create?: string }>();
  const { state, sync, day, addEntries, removeEntry, replaceEntry, addCustomFood, saveMeal, removeMeal } = useStore();
  const { s } = useStyles();
  const meal: MealKey = p.meal && p.meal in MEAL_LABEL ? p.meal : 'desayuno', date = p.date ?? today();
  const items = day(date).meals[meal];
  const editing = p.edit ? items.find((e) => e.id === p.edit) : undefined;
  const lookup = (id: string): Food | undefined => FOODS[id] ?? state.custom.find((c) => c.id === id);

  const [view, setView] = useState<View_>(() => {
    const scanned = p.foodId ? lookup(p.foodId) : undefined;
    return scanned ? { v: 'amount', food: scanned } : p.create ? { v: 'create', name: '' } : { v: 'list' };
  });
  const [text, setText] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  /** Lo agregado en esta visita: alimento (o reciente) → registro creado. Permite deshacer con el mismo botón. */
  const [added, setAdded] = useState<Record<string, string[]>>({});
  // Se calculan una vez al abrir, para que la lista no salte mientras agregas.
  const [recents] = useState(() => recentEntries(state.log, meal));
  const [last] = useState(() => (items.length ? null : lastMeal(state.log, meal, date)));

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const list = () => setView({ v: 'list' });
  const isAdded = (key: string) => items.some((e) => added[key]?.includes(e.id));
  const news = items.filter((e) => Object.values(added).flat().includes(e.id));

  const add = (key: string, ...es: Entry[]) => { addEntries(date, meal, es); setAdded((a) => ({ ...a, [key]: es.map((e) => e.id) })); setNotice(null); };
  const undo = (key: string) => added[key].forEach((id) => removeEntry(date, meal, id));
  const remember = (f: Food) => { if (f.source === 'off' || f.source === 'ref') addCustomFood(f); };
  const toggleFood = (f: Food) => {
    if (isAdded(f.id)) return undo(f.id);
    remember(f); add(f.id, entryOf(f, defaultPortion(f).g));
  };
  const copy = (e: Entry): Entry => ({ ...e, id: uid() });
  const toggleMeal = (m: SavedMeal) => (isAdded(m.id) ? undo(m.id) : add(m.id, ...m.items.map(copy)));
  const toggleEntry = (e: Entry) => (isAdded(e.id) ? undo(e.id) : add(e.id, copy(e)));
  const withPhoto = (e: Entry): Food => ({ ...(lookup(e.fid) ?? foodOfEntry(e)), ...(e.img ? { img: e.img } : {}) });

  const photo = async () => {
    setNotice(null);
    try {
      // En web hay que abrir el selector en el mismo toque: Safari lo bloquea si antes se espera algo.
      const source = Platform.OS === 'web' ? 'library' : await choosePhotoSource();
      const shot = source && (await pickPhoto(source));
      if (shot) setView({ v: 'ai', src: { photo: shot } });
    } catch (e) {
      setNotice(e instanceof Error && e.message === 'permission-denied' ? 'Falta permiso para usar la cámara o las fotos. Actívalo en los ajustes del teléfono.' : 'No pudimos abrir la foto. Intenta de nuevo.');
    }
  };

  let body;
  if (p.edit) {
    if (!editing) body = <SheetHeader title={MEAL_LABEL[meal]} onClose={close} />;
    else {
      const food = withPhoto(editing);
      body = (
        <AmountView
          food={food} grams={editing.g} avoid={state.profile?.avoid ?? []} action="Guardar" onBack={close}
          onSave={(g) => { replaceEntry(date, meal, { ...entryOf(food, g), id: editing.id, ...extras(editing) }); close(); }}
          onRemove={() => { removeEntry(date, meal, editing.id); close(); }}
        />
      );
    }
  } else if (view.v === 'amount') {
    const { food, from } = view;
    body = (
      <AmountView
        food={food} grams={from?.g} avoid={state.profile?.avoid ?? []} action="Agregar" onBack={list}
        onSave={(g) => { remember(food); add(from?.id ?? food.id, { ...entryOf(food, g), ...extras(from) }); setText(''); list(); }}
      />
    );
  } else if (view.v === 'create') {
    body = <CreateView name={view.name} onBack={list} onSave={(f) => { addCustomFood(f); setView({ v: 'amount', food: f }); }} />;
  } else if (view.v === 'meal') {
    const { meal: m, isNew } = view;
    body = (
      <MealView
        meal={m} isNew={isNew} onBack={list} onSave={(x) => { saveMeal(x); list(); }}
        onAdd={() => { if (!isAdded(m.id)) toggleMeal(m); list(); }} onRemove={() => { removeMeal(m.id); list(); }}
      />
    );
  } else if (view.v === 'ai') {
    body = <AiView src={view.src} signedOut={sync === 'signed-out'} onBack={list} onAdd={(e) => { addEntries(date, meal, e); close(); }} onLogin={() => router.dismissTo('/profile')} />;
  } else {
    body = (
      <>
        <SheetHeader title={date === today() ? MEAL_LABEL[meal] : `${MEAL_LABEL[meal]} · ${dayLabel(date)}`} onClose={close} />
        <SearchView
          text={text} setText={setText} brand={brand} setBrand={setBrand} custom={state.custom} avoid={state.profile?.avoid ?? []} notice={notice} aiEnabled={cloudEnabled}
          recents={recents} foodOf={lookup} repeat={last && !news.length ? { title: `Repetir ${dayLabel(last.date).toLowerCase()}`, items: last.items } : null}
          meals={state.meals} canSave={items.length > 1 && !state.meals.some((m) => m.n === mealName(items))}
          onToggleMeal={toggleMeal} onOpenMeal={(m) => setView({ v: 'meal', meal: m, isNew: false })}
          onSaveMeal={() => setView({ v: 'meal', meal: { id: `meal:${uid()}`, n: mealName(items), items: items.map(copy) }, isNew: true })}
          isAdded={isAdded} onToggleFood={toggleFood} onToggleEntry={toggleEntry}
          onRepeat={() => { addEntries(date, meal, last!.items.map(copy)); close(); }}
          onOpenFood={(f) => setView({ v: 'amount', food: f })}
          onOpenEntry={(e) => setView({ v: 'amount', food: withPhoto(e), from: e })}
          onPhoto={photo} onScan={() => router.replace({ pathname: '/scan', params: { meal, date } })}
          onAskAi={(q) => setView({ v: 'ai', src: { text: q } })} onCreate={(name) => setView({ v: 'create', name })}
        />
        {news.length ? <Btn title={`Listo · ${Math.round(news.reduce((a, e) => a + e.k, 0)).toLocaleString('es')} kcal`} onPress={close} /> : null}
      </>
    );
  }

  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={{ flex: 1, padding: 16, paddingTop: 8, maxWidth: 560, width: '100%', alignSelf: 'center' }}>{body}</View>
    </SafeAreaView>
  );
}
