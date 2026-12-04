import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from weather_store import write,read,save,load,publish
from refresh import collect,Truncated


class StoreTests(unittest.TestCase):
    def test_round_trip_and_station_coverage(self):
        at='2026-12-04T03:00:00Z'
        record=dict(schema='coolcode.flightweather.v1',retrievedAt=at,source='AWC',
                    airports=[dict(icao='CYVR',label='Vancouver'),dict(icao='CYHZ',label='Halifax')],
                    observations=[dict(icaoId='CYVR',firstCapturedAt=at)],forecasts=[],
                    captures=[dict(at=at,airports=['CYVR','CYHZ'],requests=['https://example.test/?ids=CYVR%2CCYHZ'],
                                   coverage=[dict(icao='CYVR',metars=1,tafs=0),dict(icao='CYHZ',metars=0,tafs=0)])])
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)
            write(path/'airports.json',dict(records=[]))
            write(path/'ledger.json',record)
            save(path,load(path))
            self.assertFalse((path/'ledger.json').exists())
            self.assertEqual(load(path),record)
            publish(path)
            self.assertEqual(read(path/'ledger.json'),record)
            self.assertEqual(read(path/'status.json')['observationCount'],1)
            self.assertEqual(read(path/'picker.json')['captures'][0]['observations'],1)
            self.assertEqual(read(path/'stations/CYHZ.json')['observations'],[])
            self.assertEqual(read(path/'stations/CYVR.json')['captures'][0]['requests'],record['captures'][0]['requests'])

    @patch('refresh.time.sleep')
    @patch('refresh.fetch')
    def test_split_capped_batch(self,fetch,sleep):
        fetch.side_effect=[Truncated(),([1],'a'),([2],'b'),([3],'c')]
        cfg=dict(airports=[dict(icao='CYVR'),dict(icao='CYHZ')],requestDelaySeconds=1,observationHours=24)
        self.assertEqual(collect(cfg),([1,2],[3],['a','b','c']))
        self.assertEqual(fetch.call_args_list[1].args[1],['CYVR'])
