import Svg, { Circle, Path } from 'react-native-svg';

/** Íconos de línea propios (24×24), para no depender de emojis que cambian en cada teléfono. */
const SHAPES = {
  today: <><Path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" /></>,
  menu: <><Path d="M7 4v6a2 2 0 0 0 2 2v8M5 4v4M9 4v4M11 4v6a2 2 0 0 1-2 2" /><Path d="M17 20v-6h-2.5V9c0-3 1.2-4.6 2.5-5z" /></>,
  chart: <Path d="M5 20v-7M12 20V5M19 20v-10" />,
  user: <><Circle cx={12} cy={8.5} r={3.5} /><Path d="M5 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.900 7 5.5" /></>,
  plus: <Path d="M12 5.500v13M5.500 12h13" />,
  minus: <Path d="M5.500 12h13" />,
  check: <Path d="m5.500 12.500 4.200 4.200L18.500 7.500" />,
  close: <Path d="m6.500 6.500 11 11M17.500 6.500l-11 11" />,
  back: <Path d="m14.500 5.500-6.500 6.500 6.500 6.500" />,
  next: <Path d="m9.500 5.500 6.500 6.500-6.500 6.500" />,
  down: <Path d="m6 9.500 6 6 6-6" />,
  up: <Path d="m6 14.500 6-6 6 6" />,
  camera: <><Path d="M4 8.500a1.500 1.500 0 0 1 1.500-1.500H8l1.500-2.500h5L16 7h2.500A1.500 1.500 0 0 1 20 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 17.500z" /><Circle cx={12} cy={12.800} r={3.300} /></>,
  image: <><Path d="M5.500 4.500h13A1.500 1.500 0 0 1 20 6v12a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 18V6a1.500 1.500 0 0 1 1.500-1.500z" /><Path d="m4.500 17 4.500-4.500 3 3 3-3 4.500 4.500" /><Circle cx={9} cy={8.800} r={1.300} /></>,
  barcode: <Path d="M4 6v12M7.500 6v12M11 6v12M13.500 6v12M17 6v12M20 6v12" />,
  sparkle: <Path d="M11 4.500c.7 4.300 2.200 5.800 6.500 6.500-4.300.7-5.800 2.200-6.500 6.500-.7-4.300-2.200-5.800-6.500-6.500 4.300-.7 5.800-2.200 6.500-6.500zM18.500 15.500v4M16.500 17.500h4" />,
  send: <Path d="M12 19V5.500M6 11.500l6-6 6 6" />,
  repeat: <><Path d="M5 11a7 7 0 0 1 12-4l2 2M19 13a7 7 0 0 1-12 4l-2-2" /><Path d="M19 5v4h-4M5 19v-4h4" /></>,
} as const;
export type IconName = keyof typeof SHAPES;

export function Icon({ name, color, size = 24, strokeWidth = 1.9 }: { name: IconName; color: string; size?: number; strokeWidth?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">{SHAPES[name]}</Svg>;
}
