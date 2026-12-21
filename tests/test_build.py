import json
import re
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata
from airport_pages import build_airports


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertRegex(page, r'href="\./style\.css(?:\?v=[a-z0-9]+)?"')
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_reporting_is_scoped_to_initialized_coolcode_tools(self):
        for owner, slug, enabled in [
            ("jsdyer", "coolcode-tool-template", False),
            ("another-owner", "my-tool", False),
            ("jsdyer", "my-tool", True),
        ]:
            with self.subTest(owner=owner, slug=slug):
                self.edit(id=slug, url=f"/{slug}/", source=f"https://github.com/{owner}/{slug}")
                build(self.root)
                page = (self.root / "dist/index.html").read_text()
                self.assertEqual('/assets/tool-metrics.js' in page, enabled)
                self.assertEqual(f'https://coolcode.ca/report/?tool={slug}' in page, enabled)
                self.assertNotIn("{{", page)

    def test_national_board_matches_station_and_stays_compact(self):
        build(self.root)
        data = self.root / "dist/data"
        index = json.loads((data / "picker.json").read_text())
        for code, latest in index["latestReports"].items():
            station = json.loads((data / "stations" / (code + ".json")).read_text())
            report = max(station["observations"], key=lambda r: r["obsTime"])
            self.assertEqual(latest, {k: report[k] for k in latest})
            self.assertNotIn("rawOb", latest)

    def test_directory_distinguishes_names_and_links_same_place(self):
        site = self.root / 'dist'
        (site / 'data').mkdir(parents=True)
        (site / 'data/picker.json').write_text('{"airports":[{"icao":"CYFB"}]}')
        build_airports(self.root, site)
        directory = site / 'airports'
        index = (directory / 'index.html').read_text()
        self.assertIn('href="#region-CA-BC"', index)
        records = json.loads((self.root / 'web/data/airports.json').read_text())['records']
        lookup = {row['id']: row for row in records}
        titles = set()
        list_labels = dict(re.findall(r'<li id="record-([0-9]+)"><a href="\./\1/">(.*?)</a>', index))
        for key, row in lookup.items():
            html = (directory / key / 'index.html').read_text()
            heading = re.search('<h1>(.*?)</h1>', html)[1]
            self.assertNotIn(heading.casefold(), titles)
            titles.add(heading.casefold())
            self.assertIn(f'<title>{heading} · Flight Weather</title>', html)
            self.assertEqual(list_labels[key], heading)
            self.assertIn(f'href="../#record-{key}"', html)
            self.assertIn(f'rel="canonical" href="https://coolcode.ca/flightweather/airports/{key}/"', html)
            if row['type'] == 'closed':
                self.assertIn('listed closed', heading)
                self.assertNotIn('?airport=', html)
            others = re.findall(r'href="\.\./([0-9]+)/"', html)
            self.assertEqual(len(set(others)), len(others))
            self.assertLessEqual(len(others), 4)
            for other in others:
                self.assertNotEqual(other, key)
                candidate = lookup[other]
                if row['name'].casefold() != candidate['name'].casefold():
                    self.assertEqual(row['region'], candidate['region'])
                    self.assertTrue(row['municipality'].strip())
                    self.assertEqual(row['municipality'].strip().casefold(), candidate['municipality'].strip().casefold())
        twin = (directory / '40036/index.html').read_text()
        self.assertIn('Twin Lakes Airport · Cariboo, BC · CA-0390 · listed closed', twin)
        self.assertIn('href="../508872/">Twin Lakes Airport · 150 Mile House, BC · CA-0856', twin)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()
