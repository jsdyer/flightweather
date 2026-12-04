"""Keep the source archive in manageable files. Publish both complete and single-airport receipts."""
from bisect import bisect_right
import json
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import parse_qs, urlsplit


def write(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def name(code):
    if not re.fullmatch('[A-Z]{4}', code):
        raise ValueError('Invalid station identifier')
    return code+'.json'


def load(data):
    folder = data/'history'
    if not folder.exists():
        return read(data/'ledger.json') if (data/'ledger.json').exists() else {}
    record = read(folder/'index.json')
    record.update(observations=[], forecasts=[])
    for airport in record['airports']:
        station = read(folder/name(airport['icao']))
        for key in ('observations', 'forecasts'):
            if any(row['icaoId'] != airport['icao'] for row in station[key]):
                raise ValueError('Report in wrong station file')
            record[key].extend(station[key])
    return record


def split(record):
    parts = {a['icao']:dict(observations=[], forecasts=[]) for a in record['airports']}
    for key in ('observations','forecasts'):
        for r in record[key]:
            parts[r['icaoId']][key].append(r)
    return parts


def save(data, record):
    # Stage all files and verify a round trip before replacing any existing history.
    with tempfile.TemporaryDirectory(dir=data) as tmp:
        stage = Path(tmp)
        write(stage/'history/index.json', {k:v for k,v in record.items() if k not in ('observations','forecasts')})
        for code, rows in split(record).items():
            write(stage/'history'/name(code), rows)
        restored = load(stage)
        for key in ('observations','forecasts'):
            restored[key].sort(key=lambda r:r['icaoId'])
        if restored != record:
            raise ValueError('Station archive failed round-trip validation')
        folder = data/'history'
        if folder.exists():
            folder.rename(stage/'previous')
        try:
            (stage/'history').rename(folder)
        except OSError:
            if (stage/'previous').exists():
                (stage/'previous').rename(folder)
            raise
        (data/'ledger.json').unlink(missing_ok=True)


def station_capture(capture, code):
    coverage = [r for r in capture.get('coverage',[]) if r['icao']==code]
    requests = [url for url in capture.get('requests',[])
                if code in parse_qs(urlsplit(url).query).get('ids',[''])[0].split(',')]
    return dict(at=capture['at'], airports=[code], coverage=coverage, requests=requests,
                **{k:sum(r[k] for r in coverage) for k in ('metars','tafs')})


def publish(data):
    record = load(data)
    if not record:
        raise ValueError('Missing weather history')
    if (data/'history').exists():
        shutil.rmtree(data/'history')
    write(data/'ledger.json', record)
    common = {k:record[k] for k in ('schema','source','retrievedAt')}
    status = dict(retrievedAt=record['retrievedAt'], airportCount=len(record['airports']),
                  observationCount=len(record['observations']), forecastCount=len(record['forecasts']))
    write(data/'status.json',status)
    directory = {r['icao']:r for r in read(data/'airports.json')['records'] if r['icao'] and r['type']!='closed'}
    picker = dict(**common, airports=[], captures=[])
    first = {key:sorted(r['firstCapturedAt'] for r in record[key]) for key in ('observations','forecasts')}
    for c in record['captures']:
        picker['captures'].append(dict(at=c['at'], airports=c['airports'],
            observations=bisect_right(first['observations'],c['at']), forecasts=bisect_right(first['forecasts'],c['at'])))
    parts = split(record)
    for a in record['airports']:
        code = a['icao']
        location = directory.get(code,{})
        picker['airports'].append(dict(**a, directoryId=location.get('id'), iata=location.get('iata'),
                                     name=location.get('name'), regionCode=location.get('region','')[-2:]))
        captures = [station_capture(c,code) for c in record['captures'] if code in c['airports']]
        if captures:
            write(data/'stations'/name(code),dict(**common,airports=[a],captures=captures,**parts[code]))
    write(data/'picker.json',picker)
