import type { DayLog } from '@/domain/types';
import { supabase } from './supabase';

export async function widgetCount(): Promise<number> {
  const { count, error } = await supabase!.from('widget_links').select('id', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}

/** false = el código no existe o venció. */
export async function linkWidget(code: string): Promise<boolean> {
  const { data, error } = await supabase!.rpc('link_widget', { p_code: code });
  if (error) throw error;
  return data === true;
}

export async function unlinkWidgets(): Promise<void> {
  const { error } = await supabase!.from('widget_links').delete().not('id', 'is', null);
  if (error) throw error;
}

export interface WidgetChange { day: string; water: number; sup: Record<string, number> }
/** Recoge lo tocado en el widget desde la última vez. El servidor lo borra al entregarlo: hay que guardarlo enseguida. */
export async function takeWidgetChanges(): Promise<WidgetChange[]> {
  const { data, error } = await supabase!.rpc('take_widget_changes');
  if (error) throw error;
  return (data ?? []) as WidgetChange[];
}

export const applyWidgetChange = (d: DayLog, c: WidgetChange): DayLog => ({
  ...d, water: Math.max(0, Math.min(30, d.water + c.water)), ...(Object.keys(c.sup).length ? { sup: { ...d.sup, ...c.sup } } : {}),
});
