export function matchesAirport(record, query) {
  const value = query.trim().toLocaleLowerCase('en-CA');
  return [record.name, record.ident, record.iata, record.icao, record.local_code, record.region, record.municipality].some(field => String(field || '').toLocaleLowerCase('en-CA').includes(value));
}

async function initialise() {
  const input = document.getElementById('airport-query');
  const status = document.getElementById('airport-status');
  const results = document.getElementById('airport-results');
  if (!input || !status || !results) return;
  try {
    const response = await fetch(new URL('./data/airports.json', import.meta.url));
    if (!response.ok) throw new Error('Directory unavailable');
    const data = await response.json();
    function render() {
      const hits = data.records.filter(row => matchesAirport(row, input.value));
      status.textContent = `${hits.length} matching records. Showing up to 40.`;
      results.replaceChildren();
      for (const record of hits.slice(0, 40)) {
        const item = document.createElement('li');
        const link = document.createElement('a'); link.href = `./${encodeURIComponent(record.id)}/`; link.textContent = document.getElementById(`record-${record.id}`)?.textContent || record.name;
        const info = document.createElement('span');
        const extra = [record.icao, record.municipality].filter(field => field && !link.textContent.includes(field));
        if (extra.length) info.textContent = ' — ' + extra.join(' · ');
        item.append(link, info); results.append(item);
      }
    }
    input.addEventListener('input', render); render();
  } catch { status.textContent = 'The airport directory could not be loaded. Reload the page to try again.'; }
}
if (typeof document !== 'undefined') initialise();
