// Only an explicit airport / climate station pair can join these collections.
export function reportLinks(index,code,seconds){
  if(index?.schema!==1 || !/^[A-Z]{4}$/.test(code) || !Number.isSafeInteger(seconds))return null;
  const matches=Object.entries(index.stations||{}).filter(([,s])=>s?.icao===code);
  if(matches.length!==1)return null;
  const [id,s]=matches[0];
  if(!/^[A-Z0-9]{7}$/.test(id)|| !/^[a-z]+$/.test(s.station||'') || !s.zone || !s.name)return null;
  let dateAt;
  try{
    const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:s.zone,year:'numeric',month:'2-digit',day:'2-digit'});
    dateAt=time=>{
      const p=Object.fromEntries(fmt.formatToParts(new Date(time)).map(x=>[x.type,x.value]));
      return [p.year,p.month,p.day].join('-');
    };
    const day=dateAt(seconds*1000);
    const archive='https://coolcode.ca/weatherarchive/?'+new URLSearchParams({
      a:id,from:day,through:day,metric:'MEAN_TEMPERATURE'
    })+'#results';
    const pair=s.days?.[day];
    let receipt=null;
    if(Array.isArray(pair) && pair.length===2 && Date.parse(pair[0])<Date.parse(pair[1]) &&
        Date.parse(pair[1])<=Date.parse(index.checked) && dateAt(pair[1])===day){
      receipt='https://coolcode.ca/forecastreceipt/?'+new URLSearchParams({
        station:s.station,climate:id,provider:'noaa-gfs',on:day
      })+'#hour-panel';
    }
    return {id,name:s.name,day,archive,receipt};
  }catch{return null;}
}
