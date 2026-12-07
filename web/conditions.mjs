import {number, visibility, ceiling, compare} from './model.mjs';

export const measures = {
  wind: {label:'Wind speed', unit:'km/h', read:r=>speed(r.wspd)},
  gust: {label:'Reported gust', unit:'km/h', read:r=>speed(r.wgst)},
  temperature: {label:'Temperature', unit:'°C', read:r=>number(r.temp)},
  visibility: {label:'Visibility', unit:'km', read:r=>{
    const v=visibility(r.visib);
    return v?.bound==='exact' ? v.value*1.609344 : null;
  }},
  ceiling: {label:'Cloud ceiling or vertical visibility', unit:'ft', read:r=>ceiling(r).value}
};
function speed(knots){return number(knots)===null ? null : knots*1.852;}
const fmt=(v,places=0)=>v.toLocaleString('en-CA',{maximumFractionDigits:places});
export function display(value,key) {
  if(value===null)return '—';
  const places=key==='temperature'?1:key==='visibility'?2:0;
  return fmt(value,places)+' '+measures[key].unit;
}
export function rank(airports,reports,at,order){
  const key=order==='cold'?'temperature':order;
  const sign=['cold','visibility','ceiling'].includes(order)?1:-1;
  return airports.flatMap(a=>{
    const report=reports[a.icao];
    if(!report||report.obsTime>at||report.obsTime<at-10800)return [];
    const value=measures[key].read(report);
    return value===null?[]:[{a,report,value,key}];
  }).sort((a,b)=>sign*(a.value-b.value)||a.a.label.localeCompare(b.a.label));
}
const weather={
  RA:'rain',SN:'snow',DZ:'drizzle',BR:'mist',FG:'fog',HZ:'haze',FU:'smoke',
  BLSN:'blowing snow',DRSN:'drifting snow',FZFG:'freezing fog',FZRA:'freezing rain',
  FZDZ:'freezing drizzle',SHSN:'snow showers',SHRA:'rain showers',RASN:'rain and snow',
  SNRA:'snow and rain',TS:'thunderstorm',TSRA:'thunderstorm with rain',PL:'ice pellets',
  GR:'hail',IC:'ice crystals',SG:'snow grains',VCSH:'nearby showers',VCFG:'nearby fog'
};
export function weatherText(code){
  if(typeof code!=='string'||!code.trim())return '';
  return code.trim().split(/\s+/).map(token=>{
    const name=weather[token.replace(/^[+-]/,'')];
    return name?(token.startsWith('-')?'light ':token.startsWith('+')?'heavy ':'')+name:token;
  }).join(', ');
}
export function describe(r){
  const lines=[];
  if(number(r.temp)!==null)lines.push('Temperature '+display(r.temp,'temperature')+
    (number(r.dewp)!==null?', dew point '+display(r.dewp,'temperature'):''));
  const wx=weatherText(r.wxString);
  if(wx)lines.push('Weather reported as '+wx+' ('+r.wxString+')');
  if(number(r.wspd)!==null){
    const direction=number(r.wdir)!==null?['north','northeast','east','southeast','south','southwest','west','northwest'][Math.round(r.wdir/45)%8]:null;
    const from=direction?' from the '+direction:r.wdir==='VRB'?' with variable direction':'';
    lines.push((r.wspd===0?'Calm wind':'Wind '+display(speed(r.wspd),'wind')+from)+
      (number(r.wgst)!==null?', gusting to '+display(speed(r.wgst),'gust'):''));
  }
  const v=visibility(r.visib);
  if(v)lines.push('Visibility '+(v.bound==='greater'?'over ':'')+display(v.value*1.609344,'visibility'));
  const c=ceiling(r);
  if(c.value!==null)lines.push((c.type==='vertical visibility'?'Vertical visibility ':'Cloud ceiling ')+fmt(c.value)+' ft above the airport');
  else if(c.type==='no ceiling reported')lines.push('No ceiling reported. There can still be scattered clouds');
  return lines.length?lines.join('. ')+'.':'See the original report for this observation.';
}
// Keep corrected reports individually selectable. Use the latest eligible edition,
// even if its changing conditions prevent a single wind comparison.
export function forecastFor(observation,forecasts){
  for(const f of forecasts){
    const [pair]=compare(f,[observation]);
    if(pair)return {f,pair};
  }
  return null;
}
export function dayReports(observations,at){
  return observations.filter(r=>r.obsTime>=at-86400&&r.obsTime<=at).sort((a,b)=>a.obsTime-b.obsTime);
}
export function segments(rows,key){
  const read=measures[key].read;
  return rows.flatMap((r,i)=>{
    const prev=rows[i-1];
    return prev&&r.obsTime>prev.obsTime&&r.obsTime-prev.obsTime<=5400&&read(r)!==null&&read(prev)!==null?[[prev,r]]:[];
  });
}
