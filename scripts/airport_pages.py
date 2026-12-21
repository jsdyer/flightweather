"""Build a Canadian airport-code directory from OurAirports."""
from collections import defaultdict
from html import escape
import json
from pathlib import Path
from urllib.parse import quote
import xml.etree.ElementTree as ET

BASE = 'https://coolcode.ca/flightweather/'
REGIONS = {
    'CA-AB': 'Alberta', 'CA-BC': 'British Columbia', 'CA-MB': 'Manitoba',
    'CA-NB': 'New Brunswick', 'CA-NL': 'Newfoundland and Labrador',
    'CA-NT': 'Northwest Territories', 'CA-NS': 'Nova Scotia', 'CA-NU': 'Nunavut',
    'CA-ON': 'Ontario', 'CA-PE': 'Prince Edward Island', 'CA-QC': 'Quebec',
    'CA-SK': 'Saskatchewan', 'CA-YT': 'Yukon',
}


def page(title, url, body, prefix):
    return f'''<!doctype html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{escape(title)} · Flight Weather</title><meta name="description" content="{escape(title, quote=True)} and published airport identifiers."><link rel="canonical" href="{url}"><link rel="stylesheet" href="{prefix}style.css"><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head><body data-tool-id="flightweather" class="airport-directory"><header><a href="https://coolcode.ca/">CoolCode.ca</a> · <a href="{prefix}">Flight Weather</a></header><main><section><h1>{escape(title)}</h1>{body}<p>No CoolCode account · No ads · <a href="/about/#our-commitments">How CoolCode works</a></p></section></main></body></html>'''


def airport_label(record, shared_name):
    area = record['region'].removeprefix('CA-')
    if shared_name and record['municipality']:
        area = f"{record['municipality']}, {area}"
    codes = ' / '.join(dict.fromkeys(code for code in (record['iata'], record['ident']) if code))
    suffix = ' · listed closed' if record['type'] == 'closed' else ''
    return f"{record['name']} · {area} · {codes}{suffix}"


def related_records(record, namesakes, municipality, labels):
    """Group catalogue entries by name or reported place only, never proximity."""
    seen = {record['id']}
    parts = []
    for heading, group in [('Other records with this name', namesakes),
                           ('Also listed in '+record['municipality'], municipality)]:
        links = []
        for other in group:
            identifier = other['id']
            if identifier in seen:
                continue
            seen.add(identifier)
            links.append(f'<li><a href="../{identifier}/">{escape(labels[identifier])}</a></li>')
            if len(seen) == 5:
                break
        if links:
            parts.append(f'<h2>{escape(heading)}</h2><ul>{"".join(links)}</ul>')
        if len(seen) == 5:
            break
    return ''.join(parts)


def build_airports(root, stage):
    data = json.loads((Path(root) / 'web/data/airports.json').read_text(encoding='utf-8'))
    weather = {a['icao'] for a in json.loads((Path(stage)/'data/picker.json').read_text())['airports']}
    directory = Path(stage) / 'airports'
    directory.mkdir()
    regions, names, places = defaultdict(list), defaultdict(list), defaultdict(list)
    records = sorted(data['records'], key=lambda x: (x['name'], x['id']))
    for record in records:
        identifier = record['id']
        if not identifier.isascii() or not identifier.isdigit():
            raise ValueError('Invalid airport identifier')
        names[record['name'].casefold()].append(record)
        city = record['municipality'].strip().casefold()
        if city:
            places[record['region'], city].append(record)
    labels = {r['id']: airport_label(r, len(names[r['name'].casefold()]) > 1) for r in records}
    if len({title.casefold() for title in labels.values()}) != len(records):
        raise ValueError('Ambiguous airport record titles')

    indexed = []
    for record in records:
        identifier = record['id']
        region = record['region']
        province = REGIONS.get(region, region)
        folder = directory / identifier
        folder.mkdir()
        fields = [('Municipality', record['municipality']), ('Region', region), ('Type', record['type'].replace('_', ' ')), ('IATA code', record['iata']), ('ICAO code', record['icao']), ('Other identifier', record['ident']), ('Scheduled service flag', record['scheduled_service'])]
        facts = ''.join(f'<dt>{escape(label)}</dt><dd>{escape(value)}</dd>' for label, value in fields if value)
        official = 'https://ourairports.com/airports/' + quote(record['ident'], safe='') + '/'
        body = f'''<dl>{facts}</dl><p>OurAirports community data retrieved {escape(data['retrieved'])}. The scheduled-service field is a catalogue flag and does not show current flights or airport operating status.</p><p><a href="{official}">OurAirports source record</a> · <a href="../">Search airport codes</a> · <a href="../../">Compare saved airport weather</a> · <a href="https://coolcode.ca/planehere/">Explore Plane Here</a></p>'''
        if record['icao'] in weather and record['type']!='closed':
            body = body.replace('<a href="../../">Compare saved airport weather</a>',
                                f'<a href="../../?airport={quote(record["icao"])}#workspace">See {escape(record["icao"])} forecasts and observations</a>')
        body += related_records(record, names[record['name'].casefold()],
                                places.get((region, record['municipality'].strip().casefold()), ()), labels)
        body += f'<p><a href="../#record-{identifier}">Find this record in the {escape(province)} directory</a></p>'
        url = f'{BASE}airports/{identifier}/'
        (folder / 'index.html').write_text(page(labels[identifier], url, body, '../../'), encoding='utf-8')
        regions[region].append(f'<li id="record-{identifier}"><a href="./{identifier}/">{escape(labels[identifier])}</a></li>')
        if (record['iata'] or record['icao']) and record['type'] != 'closed':
            indexed.append(url)

    jumps, sections = [], []
    for region, links in sorted(regions.items(), key=lambda item: REGIONS.get(item[0], item[0])):
        province = escape(REGIONS.get(region, region))
        anchor = escape('region-'+region, quote=True)
        jumps.append(f'<a href="#{anchor}">{province} ({len(links):,})</a>')
        sections.append(f'<h2 id="{anchor}">{province}</h2><p><a href="#regions">All provinces and territories</a></p><ul>{"".join(links)}</ul>')
    body = f'''<p>Search {len(records):,} Canadian airport, airfield and heliport records. Closed facilities are included and identified by type.</p><p>OurAirports data retrieved {escape(data['retrieved'])}. The community-published data is under the Unlicense.</p><label for="airport-query">Airport, code or city <input id="airport-query" type="search" value="YFB"></label><p id="airport-status" role="status">Loading the directory…</p><ul id="airport-results"></ul><h2 id="regions">Browse by province or territory</h2><p>{' · '.join(jumps)}</p>{''.join(sections)}<p><a href="{escape(data['source'], quote=True)}">OurAirports data and terms</a></p><script type="module" src="../airports.mjs"></script>'''
    (directory / 'index.html').write_text(page('Canadian airport codes and locations', BASE + 'airports/', body, '../'), encoding='utf-8')
    sitemap = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for url in [BASE, BASE + 'airports/'] + indexed:
        ET.SubElement(ET.SubElement(sitemap, 'url'), 'loc').text = url
    ET.ElementTree(sitemap).write(Path(stage) / 'sitemap.xml', encoding='utf-8', xml_declaration=True)
