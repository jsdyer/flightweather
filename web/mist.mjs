import {hours,compareSight,selectDay,two,share,names} from './mist-model.mjs';
import {weatherText} from './conditions.mjs';

const by=id=>document.getElementById('mist-'+id);
const el=(tag,text,cls)=>{
  const n=document.createElement(tag);
  if(text!==undefined)n.textContent=text;
  if(cls)n.className=cls;
  return n;
};
const labels={coast:'Vancouver + Victoria',toronto:'Toronto airports',east:'Halifax + Moncton'};
const fmt=n=>n.toLocaleString('en-CA',{maximumFractionDigits:1});
const dayLabel=d=>'Dec '+Number(d.date.slice(-2));
const temperature=n=>Number.isFinite(n)?n+'°C':'—';
const metric=v=>v.km<1?Math.round(v.km*1000)+' m':fmt(v.km)+' km';
const wx=r=>r.wxString.split(/\s+/).map(token=>({
  '-SHRA':'light rain showers',MIFG:'shallow fog',PRFG:'partial fog'
}[token]??weatherText(token))).join(', ');

function card(parent,{name,code,value,report}) {
  const title=el('h3',name);
  title.append(el('small',code+(value?.auto?' · AUTO':'')));
  const view=el('div',undefined,'mist-strip');
  view.setAttribute('aria-hidden','true');
  const reading=el('div',undefined,'mist-reading');
  const note=el('div',undefined,'mist-note');
  if(value) {
    view.style.setProperty('--haze',String(.95/(1+value.miles/1.7)));
    reading.append(el('strong',metric(value)),el('span',value.text+' mi'));
  } else {
    view.classList.add('mist-unavailable');
    reading.append(el('strong',report?'Limit flagged':'No report'));
  }
  if(report) {
    const temp=el('span',temperature(report.temp));
    temp.append(el('span','Dew point '+temperature(report.dewp),'mist-dew'));
    note.append(temp);
    if(report.wxString)note.append(el('span',wx(report),'mist-weather'));
  }
  parent.replaceChildren(title,view,reading,note);
}

function finding(pair,comparison){
  const [a,b]=pair;
  if(!a.report||!b.report)return 'A report is missing for this hour. Move the slider to compare another time.';
  if(!comparison)return 'A reporting limit may apply here. Change the hour to compare distances.';
  if(comparison.greater===null)return 'Both airports reported the same visibility at this hour.';
  const winner=pair[comparison.greater];
  const r=comparison.ratio;
  if(r<1.05)return winner.name+' reported slightly better visibility.';
  const words=Number.isInteger(r) ? r+' times' : 'about '+fmt(r)+' times';
  return winner.name+' reported '+words+' the visibility of '+pair[1-comparison.greater].name+'.';
}

function original(s,edition){
  const item=el('div');
  item.append(el('strong',s.name+' · '+s.code));
  if(!s.report){item.append(el('p','No matching hourly METAR.'));return item;}
  const r=s.report;
  item.append(el('pre',r.rawOb),el('p','First saved '+r.firstCapturedAt.replace('T',' ').replace('Z',' UTC')+'.'));
  const source=el('a','Station file at capture edition ↗');
  source.href='https://github.com/jsdyer/flightweather/blob/'+edition+'/web/data/history/'+s.code+'.json';
  item.append(source);
  return item;
}

export function mount(record){
  const {days,edition}=record;
  const select=by('day'),slider=by('slider'),flip=by('flip'),chart=by('chart');
  let {day,hour}=selectDay(days,location.search);
  let slots;
  for(const d of days)select.add(new Option(dayLabel(d)+' · '+labels[d.pair],d.date));

  function draw(){
    const pair=slots[hour],comparison=compareSight(pair);
    const [a,b]=pair;
    const degrees=a.report?.temp;
    const equal=Number.isFinite(degrees)&&degrees===b.report?.temp;
    by('heading').textContent=equal?'Same '+temperature(degrees)+'. Same view?':'Who could see farther?';
    by('clock').textContent=dayLabel(day)+' · '+two(hour)+':00 UTC';
    slider.value=String(hour);
    slider.setAttribute('aria-valuetext',by('clock').textContent);
    by('back').disabled=hour===0;
    by('next').disabled=hour===23;
    chart.querySelector('[aria-current]')?.removeAttribute('aria-current');
    chart.children[hour].setAttribute('aria-current','true');
    card(by('a'),a);
    card(by('b'),b);
    by('finding').textContent=finding(pair,comparison);
    by('link').href=share(day,hour);
    by('raw').replaceChildren(...pair.map(s=>original(s,edition)));
    by('math').textContent=comparison?
      'In statute miles, '+Math.max(a.value.miles,b.value.miles)+' ÷ '+Math.min(a.value.miles,b.value.miles)+(Number.isInteger(comparison.ratio)?' = ':' ≈ ')+fmt(comparison.ratio)+'. We read the original fraction when available. For example, 1/8 mile is 0.125 mile. The data feed rounds it to 0.13.':
      'No ratio is shown when a reading is missing or potentially limited.';
  }

  function prepare(){
    slots=hours(day);
    select.value=day.date;
    const other=days.find(d=>d!==day&&d.pair===day.pair);
    flip.hidden=!other;
    if(other){
      const difference=+other.date.slice(-2)-Number(day.date.slice(-2));
      flip.textContent=Math.abs(difference)*24+' hours '+(difference>0?'later':'earlier');
      flip.onclick=()=>{day=other;prepare();};
    }
    by('key').textContent='Hourly visibility · 0–30 mi. '+names[day.airports[0]]+' left (teal), '+names[day.airports[1]]+' right (orange). Gaps mean unavailable.';
    chart.replaceChildren(...slots.map((pair,i)=>{
      const column=el('div');
      for(const s of pair){
        const bar=el('i');
        if(s.value)bar.style.height=(s.value.miles/30*100)+'%';
        else bar.className='missing';
        column.append(bar);
      }
      column.onclick=()=>{hour=i;draw();};
      return column;
    }));
    draw();
  }
  select.onchange=()=>{day=days[select.selectedIndex];hour=day.hour;prepare();};
  slider.oninput=()=>{hour=+slider.value;draw();};
  by('back').onclick=()=>{hour=Math.max(0,hour-1);draw();};
  by('next').onclick=()=>{hour=Math.min(23,hour+1);draw();};
  by('peak').onclick=()=>{hour=day.hour;draw();};
  prepare();
}
