import test from 'node:test';
import assert from 'node:assert/strict';
import {rank,dayReports,segments,describe,forecastFor,weatherText} from '../web/conditions.mjs';

test('rank only recent readings, keep zero, avoid lower bounds and distinguish missing gusts',()=>{
  const a=['F','B','C','D','E','A'].map(icao=>({icao,label:icao}));
  const rows={A:{obsTime:9200,wspd:0,visib:'6+'},B:{obsTime:9199,wspd:50},
    C:{obsTime:20001,wspd:70},D:{obsTime:19999,wspd:0,visib:0},F:{obsTime:20000,wspd:5}};
  const codes=order=>rank(a,rows,20000,order).map(r=>r.a.icao);
  assert.deepEqual(codes('wind'),['F','A','D']);
  assert.deepEqual(codes('visibility'),['D']);
  assert.deepEqual(codes('gust'),[]);
});
test('chart respects capture boundaries, gaps, duplicate times and missing readings',()=>{
  const rows=dayReports([90000,3600,3599,90001,3600,9000,14401,14500,14600].map(obsTime=>({obsTime,temp:obsTime===14500?null:-10})),90000);
  assert.equal(rows.length,7);
  assert.deepEqual(segments(rows,'temperature').map(pair=>pair.map(r=>r.obsTime)),[[3600,9000]]);
});
test('weather explanations retain unfamiliar codes and visibility limits',()=>{
  assert.equal(weatherText('-SN BLSN XX'),'light snow, blowing snow, XX');
  assert.match(describe({visib:'6+',wdir:360,wspd:10,temp:-8}),/19 km\/h from the north. Visibility over 9.66 km/);
});
test('newest issued eligible forecast must be saved strictly before the observation',()=>{
  const f={icaoId:'CYVR',issueTime:20,firstCapturedAt:30,validTimeFrom:20,validTimeTo:100,fcsts:[{timeFrom:20,timeTo:100,wspd:12}]};
  const r={icaoId:'CYVR',obsTime:40,wspd:14};
  const later={...f,issueTime:35,firstCapturedAt:40};
  assert.equal(forecastFor(r,[later]),null);
  assert.equal(forecastFor(r,[later,f]).pair.windDifference,2);
});
