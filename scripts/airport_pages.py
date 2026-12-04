"""Build a Canadian airport-code directory from OurAirports."""
from html import escape
import json
from pathlib import Path
from urllib.parse import quote
import xml.etree.ElementTree as ET

BASE = 'https://coolcode.ca/flightweather/'


def page(title, url, body, prefix):
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} · Flight Weather</title><meta name="description" content="{escape(title, quote=True)} and published airport identifiers."><link rel="canonical" href="{url}"><link rel="stylesheet" href="{prefix}style.css"><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head><body data-tool-id="flightweather"><header><a href="https://coolcode.ca/">CoolCode.ca</a> · <a href="{prefix}">Flight Weather</a></header><main><section><h1>{escape(title)}</h1>{body}<p>No CoolCode account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></p></section></main></body></html>'''


def build_airports(root, stage):
    data = json.loads((Path(root) / 'web/data/airports.json').read_text(encoding='utf-8'))
    weather = {a['icao'] for a in json.loads((Path(stage)/'data/picker.json').read_text())['airports']}
    directory = Path(stage) / 'airports'
    directory.mkdir()
    links, indexed = [], []
    for record in sorted(data['records'], key=lambda x: (x['name'], x['id'])):
        identifier = record['id']
        if not identifier.isascii() or not identifier.isdigit():
            raise ValueError('Invalid airport identifier')
        folder = directory / identifier
        folder.mkdir()
        fields = [('Municipality', record['municipality']), ('Region', record['region']), ('Type', record['type'].replace('_', ' ')), ('IATA code', record['iata']), ('ICAO code', record['icao']), ('Other identifier', record['ident']), ('Scheduled service flag', record['scheduled_service'])]
        facts = ''.join(f'<dt>{escape(label)}</dt><dd>{escape(value)}</dd>' for label, value in fields if value)
        official = 'https://ourairports.com/airports/' + quote(record['ident'], safe='') + '/'
        body = f'''<dl>{facts}</dl><p>OurAirports community data retrieved {escape(data['retrieved'])}. The scheduled-service field is a catalogue flag and does not show current flights or airport operating status.</p><p><a href="{official}">OurAirports source record</a> · <a href="../">Search airport codes</a> · <a href="../../">Compare saved airport weather</a> · <a href="https://coolcode.ca/planehere/">Explore Plane Here</a></p>'''
        if record['icao'] in weather and record['type']!='closed':
            body = body.replace('<a href="../../">Compare saved airport weather</a>',
                                f'<a href="../../?airport={quote(record["icao"])}#workspace">See {escape(record["icao"])} forecasts and observations</a>')
        url = f'{BASE}airports/{identifier}/'
        (folder / 'index.html').write_text(page(record['name'], url, body, '../../'), encoding='utf-8')
        links.append(f'<li><a href="./{identifier}/">{escape(record["name"])}</a> · {escape(record["iata"] or record["icao"] or record["ident"])}</li>')
        if (record['iata'] or record['icao']) and record['type'] != 'closed':
            indexed.append(url)
    body = f'''<p>Search {len(data['records']):,} Canadian airport, airfield and heliport records. Closed facilities are included and identified by type.</p><p>OurAirports data retrieved {escape(data['retrieved'])}; the community-published data is under the Unlicense.</p><label for="airport-query">Airport, code or city <input id="airport-query" type="search" value="YFB"></label><p id="airport-status" role="status">Loading the directory…</p><ul id="airport-results"></ul><h2>Browse all records</h2><ul>{''.join(links)}</ul><p><a href="{escape(data['source'], quote=True)}">OurAirports data and terms</a></p><script type="module" src="../airports.mjs"></script>'''
    (directory / 'index.html').write_text(page('Canadian airport codes and locations', BASE + 'airports/', body, '../'), encoding='utf-8')
    sitemap = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for url in [BASE, BASE + 'airports/'] + indexed:
        ET.SubElement(ET.SubElement(sitemap, 'url'), 'loc').text = url
    ET.ElementTree(sitemap).write(Path(stage) / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
