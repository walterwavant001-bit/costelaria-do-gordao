// Cálculo de horário de funcionamento (usado na página e no painel).
import { WEEKDAYS } from '../data/schema.js?v=8';

export function hasDetailedHours(hours) {
  return hours.some((h) => h.closed || (h.open && h.close));
}

const toMin = (t) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };

/**
 * Diz se está aberto agora. Só calcula se o horário do dia estiver completo;
 * caso contrário devolve null (não inventa status).
 */
export function openStatus(hours, now = new Date()) {
  if (!hasDetailedHours(hours)) return null;
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  const today = hours[day];
  const yesterday = hours[(day + 6) % 7];
  // madrugada: horário de ontem que passa da meia-noite
  if (yesterday && !yesterday.closed && yesterday.open && yesterday.close && toMin(yesterday.close) < toMin(yesterday.open) && mins < toMin(yesterday.close)) {
    return { open: true, label: `Aberto · fecha às ${yesterday.close}` };
  }
  if (!today || today.closed) return { open: false, label: 'Fechado hoje' };
  if (!today.open || !today.close) return null;
  const o = toMin(today.open);
  let c = toMin(today.close);
  if (c <= o) c += 24 * 60;
  if (mins >= o && mins < c) return { open: true, label: `Aberto agora · fecha às ${today.close}` };
  if (mins < o) return { open: false, label: `Fechado · abre às ${today.open}` };
  return { open: false, label: 'Fechado agora' };
}

export function hoursRows(hours, now = new Date()) {
  // começa na segunda-feira
  return [1, 2, 3, 4, 5, 6, 0].map((d) => {
    const h = hours[d];
    let value = 'A confirmar';
    if (h.closed) value = 'Fechado';
    else if (h.open && h.close) value = `${h.open} – ${h.close}`;
    else if (h.close) value = `Até ${h.close}`;
    return { day: WEEKDAYS[d], value, today: d === now.getDay() };
  });
}
