#!/usr/bin/env python3
"""Refresh the Canadian subset of the community-maintained OurAirports data."""
import argparse
import csv
from datetime import datetime, timezone
import io
import json
from pathlib import Path
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
URL = 'https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv'


def refresh(path=None):
    if path:
        raw = Path(path).read_bytes()
    else:
        request = urllib.request.Request(URL, headers={'User-Agent': 'CoolCode.ca Flight Weather'})
        with urllib.request.urlopen(request, timeout=120) as response:
            raw = response.read()
    reader = csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
    required = {'id', 'ident', 'type', 'name', 'iso_country', 'iso_region', 'municipality', 'iata_code', 'icao_code', 'scheduled_service'}
    if not required.issubset(reader.fieldnames or []):
        raise ValueError('The OurAirports file is missing required fields')
    records = []
    for row in reader:
        if row['iso_country'] != 'CA' or not row['id'].isdigit():
            continue
        records.append({'id': row['id'], 'ident': row['ident'], 'name': row['name'], 'type': row['type'], 'region': row['iso_region'], 'municipality': row['municipality'], 'iata': row['iata_code'], 'icao': row['icao_code'], 'local_code': row.get('local_code', ''), 'scheduled_service': row['scheduled_service'], 'latitude': row.get('latitude_deg', ''), 'longitude': row.get('longitude_deg', '')})
    if len(records) < 2500 or len({r['id'] for r in records}) != len(records):
        raise ValueError('The Canadian airport file is incomplete')
    target = ROOT / 'web/data/airports.json'
    payload = {'source': 'https://github.com/davidmegginson/ourairports-data', 'retrieved': datetime.now(timezone.utc).date().isoformat(), 'records': records}
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=target.parent, delete=False) as handle:
        json.dump(payload, handle, ensure_ascii=False, separators=(',', ':'))
        temporary = Path(handle.name)
    temporary.replace(target)
    print(f'Saved {len(records):,} Canadian airport and airfield records')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--file', help='Use a downloaded OurAirports airports.csv')
    refresh(parser.parse_args().file)
