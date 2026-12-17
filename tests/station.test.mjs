import test from 'node:test';
import assert from 'node:assert/strict';
import {reportLinks} from '../web/station-link.mjs';

const halifax={icao:'CYHZ',name:'Halifax',station:'halifax',zone:'America/Halifax',
  days:{'2026-12-06':['2026-12-06T14:00:00Z','2026-12-06T15:00:00Z']}};
const data={schema:1,checked:'2026-12-07T12:00:00Z',stations:{8202251:halifax}};
const at=Date.parse('2026-12-07T03:00:00Z')/1000;
test('Use the local airport date even on the next UTC day',()=>{
  const r=reportLinks(data,'CYHZ',at);
  assert.equal(r.day,'2026-12-06');
  assert.match(r.archive,/a=8202251&from=2026-12-06&through=2026-12-06/);
  assert.match(r.receipt,/station=halifax&climate=8202251&provider=noaa-gfs&on=2026-12-06/);
  assert.equal(reportLinks(data,'CYHZ',at+3600).receipt,null);
});
test('Reject missing or ambiguous joins and stale forecasts',()=>{
  assert.equal(reportLinks(data,'CYVR',at),null);
  assert.equal(reportLinks({...data,stations:{...data.stations,8202252:halifax}},'CYHZ',at),null);
  assert.equal(reportLinks({...data,checked:'2026-12-05T00:00:00Z'},'CYHZ',at).receipt,null);
});
