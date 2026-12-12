import type { KitchenStatusInfo, OpeningHour, RestaurantSettings } from '../src/types.ts';

function parseHHMM(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function format12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  return `${displayH}:${String(m).padStart(2, '0')} ${period}`;
}

function getCalabarNow(): { dayOfWeek: number; minutesSinceMidnight: number; formattedTime: string; dayName: string } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Lagos',
    weekday: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const weekdayStr = parts.find((p) => p.type === 'weekday')?.value ?? 'Monday';
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const minuteStr = parts.find((p) => p.type === 'minute')?.value ?? '00';

  const dayMap: Record<string, number> = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
  };
  const h = Number(hourStr) % 24;
  const m = Number(minuteStr);

  return {
    dayOfWeek: dayMap[weekdayStr] ?? 1,
    minutesSinceMidnight: h * 60 + m,
    formattedTime: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} WAT`,
    dayName: weekdayStr,
  };
}

export function evaluateNightKitchenStatus(
  settings: RestaurantSettings,
  hours: OpeningHour[]
): KitchenStatusInfo {
  const now = getCalabarNow();
  const byDay = new Map(hours.map((h) => [h.day_of_week, h]));
  const todayRule = byDay.get(now.dayOfWeek);
  const prevDay = (now.dayOfWeek + 6) % 7;
  const yesterdayRule = byDay.get(prevDay);

  const todayHoursLabel =
    todayRule && todayRule.is_open
      ? `${format12Hour(todayRule.open_time)} – ${format12Hour(todayRule.close_time)}`
      : 'Closed today';

  // Find next opening window
  let nextOpenLabel = 'Today at 4:00 PM';
  for (let offset = 0; offset < 7; offset++) {
    const candidateDay = (now.dayOfWeek + offset) % 7;
    const rule = byDay.get(candidateDay);
    if (!rule || !rule.is_open) continue;
    const openMins = parseHHMM(rule.open_time);
    if (offset === 0 && now.minutesSinceMidnight < openMins) {
      nextOpenLabel = `Today at ${format12Hour(rule.open_time)}`;
      break;
    }
    if (offset > 0) {
      nextOpenLabel = `${offset === 1 ? 'Tomorrow' : rule.day_name} at ${format12Hour(rule.open_time)}`;
      break;
    }
  }

  if (settings.manual_status === 'paused') {
    return {
      is_currently_open: false,
      status_label: 'Orders Paused',
      reason: 'The kitchen has temporarily paused incoming orders.',
      current_wat_time: now.formattedTime,
      current_day_name: now.dayName,
      today_hours: todayHoursLabel,
      next_open_label: nextOpenLabel,
      can_order_now: false,
      can_schedule: Boolean(settings.allow_scheduled_orders),
    };
  }

  if (settings.manual_status === 'open') {
    return {
      is_currently_open: true,
      status_label: 'Open Now',
      reason: 'Night Kitchen is live and accepting immediate orders in Calabar.',
      current_wat_time: now.formattedTime,
      current_day_name: now.dayName,
      today_hours: todayHoursLabel,
      next_open_label: nextOpenLabel,
      can_order_now: true,
      can_schedule: Boolean(settings.allow_scheduled_orders),
    };
  }

  // Automatic Night Kitchen calculation supporting overnight shifts (e.g., 16:00 -> 01:00)
  let openNow = false;
  if (todayRule && todayRule.is_open) {
    const openM = parseHHMM(todayRule.open_time);
    const closeM = parseHHMM(todayRule.close_time);
    if (closeM > openM) {
      openNow = now.minutesSinceMidnight >= openM && now.minutesSinceMidnight < closeM;
    } else {
      // Overnight shift: open from openM until 24:00 today
      openNow = now.minutesSinceMidnight >= openM;
    }
  }

  // Also check yesterday's overnight spillover (00:00 until closeM today)
  if (!openNow && yesterdayRule && yesterdayRule.is_open) {
    const yOpenM = parseHHMM(yesterdayRule.open_time);
    const yCloseM = parseHHMM(yesterdayRule.close_time);
    if (yCloseM <= yOpenM && now.minutesSinceMidnight < yCloseM) {
      openNow = true;
    }
  }

  return {
    is_currently_open: openNow,
    status_label: openNow ? 'Open Now' : 'Closed',
    reason: openNow
      ? 'Night Kitchen is open and cooking fresh orders right now.'
      : `Night Kitchen opens ${nextOpenLabel}.`,
    current_wat_time: now.formattedTime,
    current_day_name: now.dayName,
    today_hours: todayHoursLabel,
    next_open_label: nextOpenLabel,
    can_order_now: openNow,
    can_schedule: Boolean(settings.allow_scheduled_orders),
  };
}
