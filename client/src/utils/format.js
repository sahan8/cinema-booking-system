// All times are shown in cinema (Sri Lanka) time, whatever the viewer's device says
const TIME_ZONE = 'Asia/Colombo';

const dayKeyFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }); // gives YYYY-MM-DD
const dayLabelFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, weekday: 'short', day: 'numeric', month: 'short' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' });

export function dayKey(date) {
  return dayKeyFormat.format(new Date(date));
}

export function formatDay(date) {
  const key = dayKey(date);
  if (key === dayKey(new Date())) return 'Today';
  if (key === dayKey(Date.now() + 24 * 60 * 60 * 1000)) return 'Tomorrow';
  return dayLabelFormat.format(new Date(date));
}

export function formatTime(date) {
  return timeFormat.format(new Date(date));
}

export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

export function formatPrice(amount) {
  return `LKR ${Number(amount).toLocaleString('en-LK')}`;
}

export function formatCountdown(seconds) {
  const m = Math.floor(seconds / 60);
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

// Groups showtimes by cinema day, keeping their order: [{ key, label, showtimes }]
export function groupByDay(showtimes) {
  const groups = [];
  for (const showtime of showtimes) {
    const key = dayKey(showtime.startTime);
    let group = groups.find((g) => g.key === key);
    if (!group) {
      group = { key, label: formatDay(showtime.startTime), showtimes: [] };
      groups.push(group);
    }
    group.showtimes.push(showtime);
  }
  return groups;
}
