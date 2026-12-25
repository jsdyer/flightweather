// This deliberately handles only the visibility groups used in the five pinned days.
// Read the fraction before rounding. AWC's decoded 0.13 can mean 1/8 SM.
export function distance(r) {
  if (!r || !Number.isFinite(r.visib)) return null;
  const raw = r.rawOb.split(/\sRMK\s/)[0];
  const tokens = [...raw.matchAll(/(?:^|\s)((?:\d+ )?\d+\/\d+|\d+)SM(?=\s|$)/g)];
  if (tokens.length !== 1) return null;
  const text = tokens[0][1];
  const [first,second] = text.split(' ');
  const [n,d=1] = (second ?? first).split('/').map(Number);
  const miles = (second ? +first : 0) + n/d;
  if (!(miles > 0) || !Number.isFinite(miles) || Math.abs(miles-r.visib) > 0.00501) return null;
  return {miles, text, km:miles*1.609344, auto:/\sAUTO\s/.test(raw)};
}

export const names = {
  CYVR:'Vancouver', CYYJ:'Victoria', CYYZ:'Pearson', CYTZ:'Billy Bishop',
  CYHZ:'Halifax', CYQM:'Moncton'
};

export function hours(day) {
  const start = Date.UTC(+day.date.slice(0,4), +day.date.slice(4,6)-1, +day.date.slice(6))/1000;
  return Array.from({length:24}, (_,i) => day.airports.map(code => {
    const rows = day.reports.filter(r => r.icaoId === code && r.metarType === 'METAR' &&
      r.obsTime === start + i*3600);
    // Never decide between two editions or substitute a special observation.
    const report = rows.length === 1 ? rows[0] : null;
    return {code, name:names[code], report, value:distance(report)};
  }));
}

export function compareSight(pair) {
  if (pair.some(s => !s.value || (s.value.auto && s.value.miles >= 9))) return null;
  const [a,b] = pair.map(s => s.value.miles);
  return {ratio:Math.max(a,b)/Math.min(a,b), greater:a>b?0:b>a?1:null};
}

export function selectDay(days,query) {
  const p = new URLSearchParams(query);
  const at = p.get('at') ?? '';
  const day = days.find(d => d.pair === p.get('mist') && /^\d{10}$/.test(at)
    && d.date === at.slice(0,8) && +at.slice(-2) < 24);
  return day ? {day, hour:+at.slice(-2)} : {day:days[0], hour:days[0].hour};
}

export const two = n => String(n).padStart(2,'0');
export const share = (day,h) => '?mist='+day.pair+'&at='+day.date+two(h)+'#mist';
