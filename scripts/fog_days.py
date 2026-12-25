"""Pin the selected UTC days from a local copy of the rolling station archive."""
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITION = '95af4a0fd20d5fc0d82267c31949d02837fe7beb'
DAYS = [
    ('coast', '20261206', 12, 'CYVR', 'CYYJ'),
    ('coast', '20261204', 12, 'CYVR', 'CYYJ'),
    ('toronto', '20261205', 10, 'CYYZ', 'CYTZ'),
    ('east', '20261217', 1, 'CYHZ', 'CYQM'),
    ('east', '20261220', 7, 'CYHZ', 'CYQM'),
]
FIELDS = ('icaoId', 'obsTime', 'temp', 'dewp', 'visib', 'wxString',
          'rawOb', 'metarType', 'firstCapturedAt', 'id')


def extract(folder):
    archive = json.loads((folder / 'index.json').read_text())
    days = []
    for region, date, highlight, a, b in DAYS:
        start = int(datetime.strptime(date, '%Y%m%d').replace(tzinfo=timezone.utc).timestamp())
        reports = []
        for code in (a, b):
            source = json.loads((folder / (code + '.json')).read_text())
            seen = set()
            for r in source['observations']:
                t = r['obsTime']
                if r['metarType'] != 'METAR' or t % 3600 or not start <= t < start+86400:
                    continue
                if r['icaoId'] != code or t in seen:
                    raise ValueError(f'Check conflicting reports for {code} at {t}')
                seen.add(t)
                reports.append({k: r[k] for k in FIELDS if k in r})
            if start + highlight*3600 not in seen:
                raise ValueError(f'Missing selected hour at {code} on {date}')
        days.append(dict(pair=region, date=date, hour=highlight, airports=[a,b], reports=reports))
    return dict(edition=EDITION, source=archive['source'], retrievedAt=archive['retrievedAt'], days=days)


if __name__ == '__main__':
    # The CLI reads the original revision to avoid silently changing a published comparison.
    import subprocess
    import tempfile
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder)
        for key in {'index'} | {k for day in DAYS for k in day[3:]}:
            filename = f'{key}.json'
            content = subprocess.check_output(
                ['git', 'show', f'{EDITION}:web/data/history/{filename}'], cwd=ROOT)
            (path / filename).write_bytes(content)
        record = extract(path)
        print(json.dumps(record, separators=(',', ':')))
