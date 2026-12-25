import {reportLinks} from './station-link.mjs';
import {measures,display,rank,weatherText,describe,forecastFor,dayReports,segments} from './conditions.mjs';
import {seconds,number,visibility,ceiling,groupsAt,available,compare,airportRecords,validateLedger,csv} from './model.mjs';
const $=id=>document.getElementById(id),fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'UTC',year:'numeric',month:'short',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let ledger,view,airport='CYVR',edition=null,pairs=[],captureAt;
const time=v=>Number.isFinite(seconds(v))?fmt.format(new Date(seconds(v)*1000)):'Not supplied';
const short=v=>new Date(seconds(v)*1000).toISOString().slice(5,16).replace('T',' ');
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const num=v=>number(v)===null?'—':v.toLocaleString('en-CA',{maximumFractionDigits:1});
const wind=r=>r?`${r.wdir==='VRB'?'VRB':number(r.wdir)!==null?String(r.wdir).padStart(3,'0')+'°':'—'} / ${num(r.wspd)}${number(r.wgst)!==null?' G'+r.wgst:''}`:'—';
const vis=r=>{const v=visibility(r?.visib);return v?`${v.bound==='greater'?'>':''}${v.value}`:'—';};
const ceil=r=>{if(!r)return '—';const c=ceiling(r);return c.value!==null?`${num(c.value)}${c.type==='vertical visibility'?' (VV)':''}`:c.type==='no ceiling reported'?'No ceiling':'—';};
const message=s=>$('status').textContent=s;
function option(parent,value,label){const o=el('option',label);o.value=value;parent.append(o);}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
let catalogue, imported=null, options=[], sequence=0;
const clean=value=>String(value||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
async function read(path){
  const response=await fetch(path,{cache:'no-cache'});
  if(!response.ok)throw Error('Saved reports could not be loaded.');
  return response.json();
}
function start(){
  const source=imported||catalogue;
  $('capture').replaceChildren();
  for(const c of [...source.captures].reverse())option($('capture'),c.at,time(c.at)+' UTC');
  $('airport-search').value='';
  return selectCapture();
}
function selectCapture(){
  const source=imported||catalogue;
  captureAt=$('capture').value;
  const ids=new Set(source.captures.filter(c=>seconds(c.at)<=seconds(captureAt)).flatMap(c=>c.airports));
  options=source.airports.filter(a=>ids.has(a.icao));
  if(!options.some(a=>a.icao===airport))airport=options[0]?.icao||'';
  const totals=imported?available(imported,captureAt):source.captures.find(c=>c.at===captureAt);
  $('airport-count').textContent=options.length;
  $('forecast-count').textContent=num(imported?totals.forecasts.length:totals.forecasts);
  $('observation-count').textContent=num(imported?totals.observations.length:totals.observations);
  $('retrieved').textContent=time(captureAt);
  renderAirports();
  renderBoard();
  return choose(airport,false);
}
function renderAirports(){
  const q=clean($('airport-search').value),list=$('airports');
  const regionSearch=q&&options.some(row=>clean(row.regionCode)===q);
  const matches=options.filter(a=>{
    const text=clean([a.icao,a.iata,a.label,a.name,a.region].join(' '));
    return regionSearch?clean(a.regionCode)===q:q.split(' ').every(word=>text.includes(word));
  });
  if(q)matches.sort((a,b)=>Number(clean(b.regionCode)===q)-Number(clean(a.regionCode)===q)||a.label.localeCompare(b.label,'en-CA'));
  list.replaceChildren();
  $('match-count').textContent=q?matches.length+' of '+options.length+' airports':options.length+' airports in this capture';
  for(const a of matches){
    const b=el('button',undefined,'airport-button');
    b.dataset.code=a.icao;
    b.setAttribute('aria-pressed',String(a.icao===airport));
    b.append(el('strong',a.label),el('span',[a.iata,a.icao,a.regionCode||a.region].filter(Boolean).join(' · ')));
    b.onclick=()=>choose(a.icao,true);
    list.append(b);
  }
  if(!matches.length){
    list.append(el('p','No airports match this capture. Try a shorter name, a newer capture or the airport code directory.','small'));
  }
}
function airportURL(code){
  const url=new URL(location.href);
  url.search='';url.searchParams.set('airport',code);url.hash='workspace';
  return url;
}
async function choose(code,focus){
  const token=++sequence;
  resetDayLinks();
  airport=code;
  for(const b of $('airports').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.code===code));
  $('save').disabled=true;
  $('airport-share-note').hidden=!imported;
  const panel=document.querySelector('.reports');
  panel.hidden=true;
  message('Loading '+code+'…');
  try{
    if(!/^[A-Z]{4}$/.test(code))throw Error('Choose a capture with airport reports.');
    const data=imported||(ledger?.airports.length===1&&ledger.airports[0].icao===code?ledger:
      validateLedger(await read('./data/stations/'+code+'.json?at='+encodeURIComponent(catalogue.retrievedAt))));
    if(token!==sequence)return;
    if(!imported&&(data.retrievedAt!==catalogue.retrievedAt||data.airports[0].icao!==code))
      throw Error('The published collection changed. Reload this page for the latest capture.');
    ledger=data;
    view=available(ledger,captureAt);
    renderAirport();
    related(code);
    panel.hidden=false;
    $('save').disabled=false;
    const age=(Date.now()/1000-seconds(ledger.retrievedAt))/3600;
    message(imported?'Imported receipt in this tab only. Reload for the published collection.':
      (age>4?'Latest collection is '+Math.floor(age)+' hours old. ':'')+
      'Viewing '+time(captureAt)+' UTC. Choose an earlier capture to see what was known then.');
    if(focus){
      if(!imported)history.replaceState(null,'',airportURL(code));
      const heading=$('airport-name');
      heading.focus({preventScroll:true});heading.scrollIntoView({block:'start'});
    }
  }catch(error){
    if(token!==sequence)return;
    ledger=null;view=null;
    message(code+' · '+error.message+' Select the airport again to retry.');
  }
}
function related(code){
  const a=catalogue?.airports.find(row=>row.icao===code);
  const list=$('nearby-links');list.replaceChildren();
  function add(text,url){const anchor=el('a',text);anchor.href=url;anchor.referrerPolicy='no-referrer';list.append(anchor);}
  if(imported)return;
  if(a)add('Link to '+a.label+' weather',airportURL(code));
  if(a?.directoryId)add('Airport codes and location','./airports/'+a.directoryId+'/');
  add('Strange Skies · occurrence reports'+(a?' mentioning '+code:''),'https://coolcode.ca/strangeskies/'+(a?'#q='+code+'&year=':''));
  const traffic={CYVR:'(YVR)',CYHZ:'(YHZ)',CYYC:'(YYC)',CYEG:'(YEG)',CYWG:'(YWG)',CYYZ:'(YYZ)',CYOW:'(YOW)',CYUL:'(YUL)',CYQB:'Jean Lesage',CYYT:"St John",CYTZ:'Toronto Billy Bishop',CYYJ:'Victoria International',CYXY:'Erik Nielsen'};
  const term=a&&(traffic[code]||a.label);
  add('Terminal Pulse · search passenger traffic','https://coolcode.ca/terminalpulse/'+(term?'?'+new URLSearchParams({q:term,facet:a.region==="Québec"?"Quebec":a.region}):''));
  add('Plane Here · identify aircraft','https://coolcode.ca/planehere/');
  add('Weather Archive · station history','https://coolcode.ca/weatherarchive/');
}
function renderAirport(){const a=view.airports.find(a=>a.icao===airport);if(!a)return;const records=airportRecords(view,airport),latest=records.observations[0];$('airport-name').textContent=a.label;$('airport-region').textContent=`${a.icao} · ${a.region||'AIRPORT'}`;$('official').href='https://aviationweather.gov/data/metar/?id='+encodeURIComponent(airport);const cap=ledger.captures.find(c=>c.at===captureAt)?.coverage?.find(c=>c.icao===airport);$('airport-note').textContent=latest?`Latest retained observation ${time(latest.obsTime)} UTC · ${latest.metarType||'METAR'}${seconds(captureAt)-latest.obsTime>10800?' · over 3 hours before this capture':''}${cap&&cap.metars===0?' · no reports returned in this collection':''}`:'No observation retained for this airport.';$('wind').textContent=wind(latest);$('visibility').textContent=vis(latest);$('ceiling').textContent=ceil(latest);$('raw-observation').textContent=latest?.rawOb||'No raw observation available.';$('forecast').replaceChildren();for(const f of records.forecasts)option($('forecast'),f.id,time(f.issueTime)+' UTC'+(/\bAMD\b/.test(f.rawTAF)?' · amended':''));$('forecast').disabled=!records.forecasts.length;if(!records.forecasts.length)option($('forecast'),'','No TAF retained');edition=records.forecasts[0]||null;
  renderDay(records);
  const matched=records.forecasts.find(f=>compare(f,records.observations).some(p=>p.forecast));
  const jump=$('matched');
  jump.hidden=!matched;
  jump.onclick=()=>{
    if(!matched)return;
    edition=matched;
    $('forecast').value=matched.id;
    $('mode').value='prospective';
    renderForecast();
    $('comparison-title').focus();
  };
  $('forecast-badge').textContent=`${records.forecasts.length} edition${records.forecasts.length===1?'':'s'}`;renderForecast();}
function renderForecast(){const f=edition;$('periods').replaceChildren();if(!f){$('forecast-date').textContent='No TAF was returned for this airport. Some airports do not issue TAFs; absence is not a failed forecast.';$('raw-forecast').textContent='No TAF retained.';pairs=[];renderComparison();return;}$('forecast-date').textContent=`Valid ${time(f.validTimeFrom)} to ${time(f.validTimeTo)} UTC · first captured ${time(f.firstCapturedAt)} UTC`;$('raw-forecast').textContent=f.rawTAF;for(const g of f.fcsts){const type=g.fcstChange||'PREVAILING';const conditional=!!g.fcstChange&&g.fcstChange!=='FM';const card=el('article',undefined,'period'+(conditional?' conditional':''));card.append(el('h4',type+(g.probability?' '+g.probability+'%':'')),el('small',`${short(g.timeFrom)}–${short(g.timeTo)} UTC`),el('p',`Wind ${wind(g)} kt · visibility ${vis(g)} SM`),el('p',`Ceiling ${ceil(g)} ft${g.wxString?' · '+g.wxString:''}`));if(conditional)card.append(el('small',type==='BECMG'?'Change window; deterministic pairing pauses until next FM.':'Conditional alternative; not a guaranteed outcome.'));$('periods').append(card);}renderComparison();}
function renderComparison(){const mode=$('mode').value;pairs=edition?compare(edition,view.observations,mode):[];const paired=pairs.filter(p=>p.forecast).length;const conditional=pairs.filter(p=>p.conditional.length).length;$('comparison-note').textContent=mode==='prospective'?`${paired} prevailing-condition comparisons from ${pairs.length} reports observed after this forecast was saved. ${conditional} reports overlap conditional periods. Collection must run over time to grow this evidence.`:`Reconstructed: ${paired} prevailing-condition comparisons use forecasts issued before each observation. The tool may have saved them later; this is not a pre-captured prediction record. ${conditional} reports overlap conditional periods.`;$('comparison-caption').textContent=`${pairs.length} observed reports in this edition’s validity window · differences are descriptive, not an accuracy score`;$('comparison-rows').replaceChildren();for(const p of pairs){const tr=el('tr');tr.append(el('td',time(p.observation.obsTime)),el('td',`${wind(p.forecast)} / ${wind(p.observation)} kt`),el('td',`${vis(p.forecast)} / ${vis(p.observation)} SM`),el('td',`${ceil(p.forecast)} / ${ceil(p.observation)} ft`));const context=el('td');context.append(el('span',p.reason||`${p.leadHours.toFixed(1)} h after issue`));if(p.conditional.length)context.append(el('small',p.conditional.map(g=>(g.fcstChange||'')+(g.probability?' '+g.probability+'%':'')).join(' · '),'context'));if(!p.prospective)context.append(el('small','Captured retrospectively'));tr.append(context);$('comparison-rows').append(tr);}if(!pairs.length){const cell=el('td',edition?'No eligible observations yet. The forecast is preserved; future hourly collections can supply the outcomes. Switch to reconstructed comparisons to inspect observations that occurred before the first capture.':'Select an airport with a retained TAF to compare.');cell.colSpan=5;$('comparison-rows').append(el('tr'));$('comparison-rows').lastChild.append(cell);}$('csv').disabled=!pairs.length;drawChart();}
const svgEl=(name,attrs={},text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
function drawChart(){const parent=$('chart');parent.replaceChildren();if(!edition){parent.append(el('p','No forecast chart available.','empty'));return;}const metric=$('metric').value;const value=r=>r?(metric==='wind'?number(r.wspd):ceiling(r).value):null;const f=edition,x0=f.validTimeFrom,x1=f.validTimeTo;const boundaries=[...new Set([x0,x1,...f.fcsts.flatMap(g=>[g.timeFrom,g.timeTo])])].filter(t=>t>=x0&&t<=x1).sort((a,b)=>a-b);const segments=[];for(let i=0;i<boundaries.length-1;i++){const from=boundaries[i],to=boundaries[i+1],g=groupsAt(f,(from+to)/2).base,v=value(g);if(v!==null)segments.push({from,to,v});}const actual=pairs.map(p=>({t:p.observation.obsTime,v:value(p.observation)})).filter(p=>p.v!==null);const values=[...segments.map(p=>p.v),...actual.map(p=>p.v)];if(!values.length){parent.append(el('p','This edition does not include a numeric value for the chosen measure. Missing values stay blank.','empty'));return;}const width=760,height=260,pad={l:64,r:20,t:20,b:42},max=Math.max(1,...values)*1.15,x=t=>pad.l+(t-x0)/(x1-x0)*(width-pad.l-pad.r),y=v=>height-pad.b-v/max*(height-pad.t-pad.b);const svg=svgEl('svg',{viewBox:`0 0 ${width} ${height}`,role:'img','aria-label':`${metric==='wind'?'Wind speed':'Ceiling'} forecast and ${actual.length} observed values. Exact values are in the table.`});for(let i=0;i<=4;i++){const v=max*i/4;svg.append(svgEl('line',{x1:pad.l,y1:y(v),x2:width-pad.r,y2:y(v),stroke:'#dce5ec'}),svgEl('text',{x:pad.l-9,y:y(v)+4,'text-anchor':'end'},Math.round(v).toLocaleString()));}for(let i=0;i<=3;i++){const t=x0+(x1-x0)*i/3;svg.append(svgEl('text',{x:x(t),y:height-13,'text-anchor':i===0?'start':i===3?'end':'middle'},short(t)));}for(const s of segments)svg.append(svgEl('line',{x1:x(s.from),y1:y(s.v),x2:x(s.to),y2:y(s.v),stroke:'#1f5c99','stroke-width':3}));for(const p of actual){const c=svgEl('circle',{cx:x(p.t),cy:y(p.v),r:4.5,fill:'#a93e14',stroke:'white','stroke-width':1});c.append(svgEl('title',{},`${time(p.t)} UTC · ${num(p.v)} ${metric==='wind'?'kt':'ft AGL'}`));svg.append(c);}parent.append(svg);const legend=el('div',undefined,'legend');legend.append(el('span','Blue: prevailing forecast'),el('span','Orange: observation'));parent.append(legend);if(!actual.length)parent.append(el('p','The blue segments preserve the forecast. No eligible observed values have arrived in this comparison mode yet.','small'));}
$('airport-search').oninput=renderAirports;
$('airport-search').onkeydown=e=>{
  if(e.key==='Enter'&&$('airports').querySelectorAll('button').length===1)$('airports').querySelector('button').click();
};
$('capture').onchange=()=>{ $('airport-search').value='';selectCapture(); };
$('forecast').onchange=()=>{edition=view.forecasts.find(f=>f.id===$('forecast').value)||null;renderForecast();};$('mode').onchange=()=>view&&renderComparison();$('metric').onchange=()=>view&&drawChart();$('save').onclick=()=>ledger&&download('flight-weather-'+airport+'-receipt.json',JSON.stringify(ledger),'application/json');$('csv').onclick=()=>download('flight-weather-'+airport+'.csv',csv([['airport','TAF_issue_UTC','TAF_first_captured_UTC','observation_UTC','captured_before_observation','wind_forecast_kt','wind_observed_kt','wind_difference_kt','visibility_forecast_SM','visibility_observed_SM','ceiling_forecast_ft_AGL','ceiling_observed_ft_AGL','conditional_groups','pairing_note'],...pairs.map(p=>[airport,edition.issueTime,edition.firstCapturedAt,new Date(p.observation.obsTime*1000).toISOString(),p.prospective,p.forecast?.wspd,p.observation.wspd,p.windDifference,vis(p.forecast),vis(p.observation),ceil(p.forecast),ceil(p.observation),p.conditional.map(g=>g.fcstChange+(g.probability||'')).join('; '),p.reason||''])]),'text/csv');$('import').onchange=async()=>{const file=$('import').files[0];if(!file)return;try{if(file.size>30_000_000)throw Error('Import limit is 30 MB.');const parsed=validateLedger(JSON.parse(await file.text()));imported=parsed;$('mist').hidden=$('mist-jump').hidden=true;await start();}catch(e){message('Could not import: '+e.message+' The current record is unchanged.');}finally{$('import').value='';}};$('make-config').onclick=()=>{const code=$('new-icao').value.trim().toUpperCase(),label=$('new-label').value.trim();$('config-entry').textContent=/^[A-Z]{4}$/.test(code)&&label?JSON.stringify({icao:code,label,region:''},null,2):'Enter a four-letter ICAO code and an airport label.';};

function renderBoard(){
  const visible=!imported && captureAt===catalogue.retrievedAt && !!catalogue.latestReports;
  $('across-canada').hidden=!visible;
  $('board-link').parentElement.hidden=!visible;
  if(!visible)return;
  const rows=rank(options,catalogue.latestReports,seconds(captureAt),$('rank').value);
  const more=$('more-airports'), expanded=more.getAttribute('aria-expanded')==='true';
  const age=(Date.now()/1000-seconds(captureAt))/3600;
  $('board-note').textContent='Collected '+time(captureAt)+' UTC'+(age>4?' · over '+Math.floor(age)+' hours old':'')+
    '. '+rows.length+' of '+options.length+' airports have a reading within three hours. Select an airport for its day in detail.';
  $('leaders').replaceChildren(...rows.slice(0,expanded?rows.length:3).map(({a,report,value,key})=>{
    const b=el('button',undefined,'leader');
    b.append(el('span',a.label+' · '+(a.iata||a.icao)),el('strong',display(value,key)),
      el('small',time(report.obsTime)+' UTC'+(weatherText(report.wxString)?' · '+weatherText(report.wxString):'')));
    b.onclick=()=>{
      $('day-metric').value=key;
      $('airport-search').value='';renderAirports();choose(a.icao,true);
    };
    return b;
  }));
  more.hidden=rows.length<=3;
  more.textContent=expanded?'Show first three':'Show all '+rows.length+' readings';
}
$('rank').onchange=renderBoard;
$('more-airports').onclick=()=>{
  const b=$('more-airports');
  b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));
  renderBoard();
  if(b.getAttribute('aria-expanded')==='false')$('rank').focus();
  else $('leaders').children[3]?.focus();
};
for(const [key,m] of Object.entries(measures))option($('day-metric'),key,m.label+' · '+m.unit);
let stationIndex,linkVersion=0;
function resetDayLinks(){
  linkVersion++;
  $('station-links').replaceChildren();
  $('station-links').hidden=true;
}
async function showDayLinks(row){
  resetDayLinks();
  if(imported || row.icaoId!==airport || !catalogue.airports.some(a=>a.icao===airport))return;
  const version=linkVersion;
  try{
    stationIndex??=fetch('/forecastreceipt/data/station-days.json',{
      referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)
    }).then(r=>{if(!r.ok)throw Error();return r.json();});
    const links=reportLinks(await stationIndex,row.icaoId,row.obsTime);
    if(!links || version!==linkVersion || imported)return;
    const box=$('station-links');
    function add(text,url){
      const a=el('a',text);a.href=url;a.referrerPolicy='no-referrer';box.append(a);
    }
    box.append(el('strong',links.name+' · '+links.day+' local time'));
    add('Check daily highs and lows in Weather Archive →',links.archive);
    if(links.receipt)add('Check a temperature forecast in Forecast Receipt →',links.receipt);
    box.append(el('small','ECCC station '+links.id+'. Daily records may take a few days to appear.'+
      (links.receipt?' The forecast check uses a separate hourly reading nearest local noon.':'')));
    box.hidden=false;
  }catch{stationIndex=null;}
}
function renderDay(records){
  const at=seconds(captureAt), rows=dayReports(records.observations,at);
  $('day').hidden=!rows.length;
  if(!rows.length)return;
  const picker=$('day-report');
  picker.replaceChildren();
  rows.forEach((r,i)=>option(picker,i,time(r.obsTime).replace(/, \d{4},/, '')+' · '+(r.metarType||'Report')+' ('+(i+1)+'/'+rows.length+')'));
  picker.value=String(rows.indexOf(records.observations.find(r=>rows.includes(r))));
  function show(i){
    const row=rows[i], key=$('day-metric').value;
    picker.value=String(i);
    $('earlier').disabled=i===0;
    $('later').disabled=i===rows.length-1;
    $('reading-time').textContent=time(row.obsTime)+' UTC · '+display(measures[key].read(row),key);
    $('plain').textContent=describe(row);
    $('day-raw').textContent=row.rawOb;
    showDayLinks(row);
    const match=forecastFor(row,records.forecasts);
    $('open-edition').hidden=!match;
    let text='No forecast covering this time was saved before this report.';
    if(match){
      const {f,pair}=match;
      text='Latest matching forecast, issued '+time(f.issueTime)+' UTC and saved before this observation. ';
      if(pair.windDifference!==null){
        const delta=pair.windDifference;
        text+='It expected '+display(measures.wind.read(pair.forecast),'wind')+' wind ('+pair.forecast.wspd+' kt). The observed speed was '+pair.observation.wspd+' kt, '+
          (delta===0?'the same speed':Math.abs(delta)+' '+(Math.abs(delta)===1?'knot':'knots')+(delta>0?' higher':' lower'))+'.';
      }else text+='There is no single comparable wind speed.';
      if(pair.conditional.length)text+=' This time overlaps '+pair.conditional.map(g=>g.fcstChange).join(', ')+' conditions. See the full forecast for alternatives or changes.';
      $('open-edition').onclick=()=>{
        edition=f;$('forecast').value=f.id;$('mode').value='prospective';renderForecast();
        $('forecast').focus();
      };
    }
    $('prediction').textContent=text;
    plotDay(rows,at,key,row,show);
  }
  picker.onchange=()=>show(+picker.value);
  $('day-metric').onchange=()=>show(+picker.value);
  $('earlier').onclick=()=>show(+picker.value-1);
  $('later').onclick=()=>show(+picker.value+1);
  show(+picker.value);
}
function plotDay(rows,at,key,selected,show){
  const parent=$('day-chart'), read=measures[key].read;
  parent.replaceChildren();
  const valid=rows.filter(r=>read(r)!==null), values=valid.map(read);
  if(!values.length){$('day-range').textContent='No comparable readings for this measure. Try another or browse individual reports.';return;}
  const low=Math.min(...values), high=Math.max(...values);
  $('day-range').textContent=time(at-86400)+' to '+time(at)+' UTC. '+values.length+' of '+rows.length+' reports with a value · Low '+display(low,key)+' · High '+display(high,key);
  const width=parent.clientWidth||320, height=205;
  const svg=svgEl('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':measures[key].label+' across 24 hours. Use the observation selector for each reading.'});
  const start=at-86400, x=t=>50+(t-start)/86400*(width-65), y=v=>low===high?85:155-(v-low)/(high-low)*135;
  for(const v of new Set([low,high])){
    svg.append(svgEl('line',{x1:50,y1:y(v),x2:width-15,y2:y(v),stroke:'#bccddd'}),
      svgEl('text',{x:44,y:y(v)+4,'text-anchor':'end'},display(v,key).split(' ')[0]));
  }
  for(const h of [0,12,24]){
    const t=start+h*3600;
    svg.append(svgEl('text',{x:x(t),y:185,'text-anchor':h===0?'start':h===24?'end':'middle'},h===0?'Start':h===24?'End':short(t).slice(-5)+' UTC'));
  }
  for(const [a,b] of segments(rows,key))svg.append(svgEl('line',{x1:x(a.obsTime),y1:y(read(a)),x2:x(b.obsTime),y2:y(read(b)),stroke:'#1f5c99','stroke-width':2}));
  for(const r of valid){
    const active=r===selected;
    const dot=svgEl('circle',{cx:x(r.obsTime),cy:y(read(r)),r:active?6:4,fill:active?'white':'#164f80',stroke:active?'#a93e14':'white','stroke-width':active?3:1});
    dot.append(svgEl('title',{},time(r.obsTime)+' UTC · '+display(read(r),key)));
    svg.append(dot);
  }
  svg.onclick=e=>{
    const box=svg.getBoundingClientRect(),px=(e.clientX-box.left)*width/box.width,py=(e.clientY-box.top)*height/box.height;
    const distance=r=>Math.hypot(px-x(r.obsTime),py-y(read(r)));
    const nearest=valid.reduce((a,b)=>distance(a)<=distance(b)?a:b);
    show(rows.indexOf(nearest));
  };
  parent.append(svg);
}
let dayWidth=0;
new ResizeObserver(([entry])=>{
  const width=entry.contentRect.width;
  if(width>0&&width!==dayWidth){dayWidth=width;$('day-metric').onchange?.();}
}).observe($('day-chart'));

// Keep the historical replay independent of the rotating board and local receipts.
const replay=Promise.all([import('./mist.mjs'),read('./data/fog-days.json')])
  .then(([module,record])=>{
    if(imported)return;
    module.mount(record);
    $('mist').hidden=$('mist-jump').hidden=false;
  }).catch(()=>{ $('mist').hidden=$('mist-jump').hidden=true; });

try{
  const [config,index]=await Promise.all([read('./config.json'),read('./data/picker.json')]);
  catalogue=index;
  const requested=new URL(location.href).searchParams.get('airport')?.toUpperCase();
  const match=requested && index.airports.find(a=>a.icao===requested||a.iata===requested);
  airport=match?.icao||config.defaultAirport;
  await start();
  if(requested && !match && view)message('The airport in this link has no saved reports here. Showing '+airport+' instead. Choose another airport above.');
  if(['#mist','#across-canada','#workspace'].includes(location.hash))await replay;
  if(location.hash==='#mist'&&!$('mist').hidden)$('mist').scrollIntoView();
  if(location.hash==='#across-canada')$('across-canada').scrollIntoView();
  if(location.hash==='#workspace'&&view)$('airport-name').scrollIntoView({block:'start'});
}catch(e){message(e.message);}
