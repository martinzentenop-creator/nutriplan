import { useMemo, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconName } from './icons';
import { DISPLAY_FONT, useTheme, type Theme } from './theme';

export function useStyles() {
  const t = useTheme();
  return useMemo(() => ({ t, s: makeStyles(t) }), [t]);
}

const makeStyles = (t: Theme) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.bg },
  scroll: { padding: 16, paddingBottom: 40, maxWidth: 560, width: '100%', alignSelf: 'center' },
  card: { backgroundColor: t.card, borderRadius: 18, padding: 16, marginTop: 12 },
  h1: { fontFamily: DISPLAY_FONT, fontSize: 33, fontWeight: 'normal', color: t.ink, lineHeight: 38 },
  h2: { fontFamily: DISPLAY_FONT, fontSize: 23, fontWeight: 'normal', color: t.ink },
  text: { fontSize: 16, color: t.ink },
  muted: { fontSize: 14, color: t.muted },
  btn: { backgroundColor: t.green, borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 14 },
  btnGhost: { backgroundColor: t.greenLight },
  btnDanger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: t.bad },
  btnText: { fontFamily: DISPLAY_FONT, color: t.onGreen, fontWeight: 'normal', fontSize: 20 },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  input: { backgroundColor: t.card, borderRadius: 12, borderWidth: 1.5, borderColor: t.line, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: t.ink },
  label: { fontSize: 13, color: t.muted, marginTop: 12, marginBottom: 4 },
  seg: { flexDirection: 'row', backgroundColor: t.line, borderRadius: 10, padding: 3, gap: 3 },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  segOn: { backgroundColor: t.card },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 99, backgroundColor: t.card, borderWidth: 1.5, borderColor: t.line },
  chipOn: { backgroundColor: t.greenLight, borderColor: t.green },
  opt: { backgroundColor: t.card, borderRadius: 16, padding: 14, marginTop: 10, borderWidth: 2, borderColor: 'transparent' },
  optOn: { borderColor: t.green, backgroundColor: t.greenLight },
  track: { height: 7, borderRadius: 9, backgroundColor: t.line, marginTop: 4, overflow: 'hidden' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.line },
  icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  err: { color: t.bad, fontSize: 14, marginTop: 10 },
  note: { backgroundColor: t.greenLight, borderRadius: 12, padding: 12, marginTop: 12 },
});

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { s } = useStyles();
  return (
    <SafeAreaView style={s.screen} edges={['top']}>
      {scroll ? <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">{children}</ScrollView> : children}
    </SafeAreaView>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => {
  const { s } = useStyles();
  return <View style={[s.card, style]}>{children}</View>;
};
export const H1 = ({ children }: { children: ReactNode }) => <Text style={useStyles().s.h1}>{children}</Text>;
export const H2 = ({ children }: { children: ReactNode }) => <Text style={useStyles().s.h2}>{children}</Text>;
export function Body({ children, bold }: { children: ReactNode; bold?: boolean }) {
  const { s } = useStyles();
  return <Text style={bold ? [s.text, { fontWeight: '700' }] : s.text}>{children}</Text>;
}
export const Muted = ({ children, style }: { children: ReactNode; style?: object }) => <Text style={[useStyles().s.muted, style]}>{children}</Text>;
export const Label = ({ children }: { children: ReactNode }) => <Text style={useStyles().s.label}>{children}</Text>;
export function ErrorText({ children }: { children?: string | null }) {
  const { s } = useStyles();
  return children ? <Text style={s.err}>{children}</Text> : null;
}

export function Btn({ title, onPress, variant = 'solid', disabled }: { title: string; onPress: () => void; variant?: 'solid' | 'ghost' | 'danger'; disabled?: boolean }) {
  const { t, s } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={[s.btn, variant === 'ghost' && s.btnGhost, variant === 'danger' && s.btnDanger, disabled && { opacity: 0.5 }]}>
      <Text style={[s.btnText, variant === 'ghost' && { color: t.greenDark }, variant === 'danger' && { color: t.bad }]}>{title}</Text>
    </Pressable>
  );
}

/** Botón redondeado de solo ícono; `label` es lo que lee el lector de pantalla. */
export function IconBtn({ name, label, onPress, tone = 'plain', disabled }: { name: IconName; label: string; onPress: () => void; tone?: 'plain' | 'soft' | 'solid'; disabled?: boolean }) {
  const { t, s } = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled} style={[s.icon, tone !== 'plain' && { backgroundColor: tone === 'soft' ? t.greenLight : t.green }, disabled && { opacity: 0.25 }]}>
      <Icon name={name} color={tone === 'solid' ? t.onGreen : tone === 'soft' ? t.greenDark : t.ink} />
    </Pressable>
  );
}

/** Acción secundaria en texto. */
export function LinkBtn({ title, onPress, danger, disabled }: { title: string; onPress: () => void; danger?: boolean; disabled?: boolean }) {
  const { t } = useStyles();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} style={{ minHeight: 44, marginVertical: -8, justifyContent: 'center', opacity: disabled ? 0.5 : 1 }}>
      <Text style={{ color: danger ? t.bad : t.greenDark, fontWeight: '700', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

/** Encabezado de pantallas que se abren encima: título y un solo botón para salir. */
export function SheetHeader({ title, onBack, onClose }: { title: string; onBack?: () => void; onClose?: () => void }) {
  const { s } = useStyles();
  return (
    <View style={[s.row, { gap: 4, minHeight: 44 }]}>
      {onBack ? <View style={{ marginLeft: -12 }}><IconBtn name="back" label="Volver" onPress={onBack} /></View> : null}
      <Text accessibilityRole="header" numberOfLines={2} style={[s.h2, { flex: 1, fontSize: 26 }]}>{title}</Text>
      {onClose ? <View style={{ marginRight: -12 }}><IconBtn name="close" label="Cerrar" onPress={onClose} /></View> : null}
    </View>
  );
}

export function Field(props: TextInputProps) {
  const { t, s } = useStyles();
  return <TextInput placeholderTextColor={t.muted} {...props} style={[s.input, props.style]} />;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const { t, s } = useStyles();
  return (
    <View style={s.seg}>
      {options.map(([k, l]) => (
        <Pressable key={k} accessibilityRole="button" onPress={() => onChange(k)} style={[s.segItem, value === k && s.segOn]}>
          <Text style={{ fontWeight: '600', color: value === k ? t.ink : t.muted }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  const { t, s } = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <Text style={{ color: on ? t.greenDark : t.ink, fontWeight: on ? '700' : '400' }}>{label}</Text>
    </Pressable>
  );
}

export function Option({ title, desc, on, onPress }: { title: string; desc?: string; on: boolean; onPress: () => void }) {
  const { s } = useStyles();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.opt, on && s.optOn]}>
      <Body bold>{title}</Body>
      {desc ? <Muted>{desc}</Muted> : null}
    </Pressable>
  );
}

export function Row({ children, between }: { children: ReactNode; between?: boolean }) {
  const { s } = useStyles();
  return <View style={between ? s.between : s.row}>{children}</View>;
}

export function KV({ k, v }: { k: string; v: string }) {
  const { s } = useStyles();
  return <View style={s.kv}><Text style={s.text}>{k}</Text><Text style={[s.text, { fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 }]}>{v}</Text></View>;
}

export function MacroBar({ label, value, target, color }: { label: string; value: number; target: number; color: string }) {
  const { s } = useStyles();
  return (
    <View>
      <View style={s.between}>
        <Text style={s.muted}>{label}</Text>
        <Text style={[s.text, { fontWeight: '700', fontSize: 14 }]}>{Math.round(value)}<Text style={s.muted}> / {target} g</Text></Text>
      </View>
      <View style={s.track}><View style={{ width: `${Math.min(100, (value / Math.max(1, target)) * 100)}%`, height: '100%', backgroundColor: color, borderRadius: 9 }} /></View>
    </View>
  );
}

export function Ring({ value, target, size = 140 }: { value: number; target: number; size?: number }) {
  const { t, s } = useStyles();
  const r = (size - 14) / 2, C = 2 * Math.PI * r, pct = Math.min(1, value / Math.max(1, target)), over = value > target * 1.05;
  const left = Math.round(target - value);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={t.line} strokeWidth={12} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={over ? t.warn : t.green} strokeWidth={12} fill="none" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
      </Svg>
      <Text style={[s.h1, { fontSize: 32 }]}>{Math.abs(left)}</Text>
      <Text style={[s.muted, { fontSize: 13 }]}>{left >= 0 ? 'kcal restantes' : 'kcal de más'}</Text>
      <Text style={[s.muted, { fontSize: 12 }]}>de {target.toLocaleString('es')}</Text>
    </View>
  );
}
