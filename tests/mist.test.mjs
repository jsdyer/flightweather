import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {distance,hours,compareSight,selectDay,share} from '../web/mist-model.mjs';

const {days} = JSON.parse(readFileSync(new URL('../web/data/fog-days.json',import.meta.url)));
test('The two coasts of the strait traded fog at the same hour, 48 hours apart',()=>{
  const [late,early]=days.slice(0,2).map(d=>hours(d)[12]);
  assert.deepEqual(late.map(s=>[s.report.temp,s.report.dewp,s.value.text]),[[4,4,'25'],[4,4,'1/8']]);
  assert.deepEqual(early.map(s=>[s.report.temp,s.report.dewp,s.value.text]),[[2,2,'1/4'],[2,2,'20']]);
  assert.equal(late[0].report.obsTime-early[0].report.obsTime,48*3600);
  assert.equal(late[1].report.visib,.13);
  assert.equal(late[1].value.km,.201168);
  assert.deepEqual(compareSight(late),{ratio:200,greater:0});
  assert.deepEqual(compareSight(early),{ratio:80,greater:1});
  assert.equal(compareSight(hours(days[1])[13]).ratio,160);
});

test('The five frozen days contain 237 real UTC reports and every hour round-trips',()=>{
  const ids=new Set();
  let ratios=0;
  for(const day of days){
    const entries=hours(day);
    assert.equal(entries.length,24);
    for(const [hour,pair] of entries.entries()){
      for(const {report:r,code,value} of pair){
        if(!r)continue;
        assert.ok(!ids.has(r.id));
        ids.add(r.id);
        const time=new Date(r.obsTime*1000);
        assert.equal(time.getUTCHours(),hour);
        assert.equal(time.toISOString().slice(0,10).replaceAll('-',''),day.date);
        assert.ok(r.rawOb.startsWith('METAR '+code+' '+day.date.slice(-2)+String(hour).padStart(2,'0')+'00Z'));
        if(!value)assert.equal(r.visib,'10+');
        else assert.ok(Math.abs(value.miles-r.visib)<.00501);
      }
      if(compareSight(pair))ratios++;
      const query=share(day,hour).split('#')[0];
      assert.deepEqual(selectDay(days,query),{day,hour});
    }
  }
  assert.equal(ids.size,237);
  assert.equal(ratios,99);
  for(const q of ['?mist=east&at=2026120622','?mist=coast&at=2026120499','?at=20261206xx'])
    assert.deepEqual(selectDay(days,q),{day:days[0],hour:12});
});

test('Do not guess through missing, duplicate, special, conflicting or bounded readings',()=>{
  const day=days[0];
  assert.equal(compareSight(hours(day)[8]),null);
  const sample=hours(day)[12][0].report;
  const append=r=>hours({...day,reports:day.reports.concat(r)})[12];
  assert.equal(compareSight(append(sample)),null);
  assert.equal(compareSight(append({...sample,metarType:'SPECI'})).ratio,200);
  for(const rawOb of ['P6SM','M1/4SM','R08R/1200FT RMK 10SM','1/0SM','25SM 10SM','2SM'])assert.equal(distance({...sample,rawOb}),null);
  assert.equal(distance({rawOb:'2 1/2SM',visib:2.5}).miles,2.5);
  assert.equal(distance({rawOb:'10SM',visib:'10+'}),null);
  assert.equal(compareSight(hours(days[2])[14]),null);
  assert.equal(compareSight(hours(days[2])[10]).ratio,60);
  assert.equal(compareSight(hours(days[3])[1]).ratio,120);
  assert.equal(compareSight(hours(days[4])[7]).ratio,60);
});
