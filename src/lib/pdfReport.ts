import { BirthProfile, JathagamChart, VargaType } from '../types/astro';
import { RASIS } from './constants';
import { getPublicSingleRemedy } from './singleRemedy';
import { formatTime12Hour } from './timeFormat';

function renderSouthIndianTableHtml(
  chart: JathagamChart,
  varga: VargaType,
  title: string,
  isTamil: boolean
): string {
  const vData = chart.vargas[varga];
  const lagnaIdx = vData.lagnaRasiIndex;
  const byRasi: Record<number, string[]> = {};
  for (let i = 0; i < 12; i++) byRasi[i] = [];
  for (const p of chart.planets) {
    const r = vData.planetRasis[p.id];
    const lbl = isTamil ? p.tamilShort : p.shortCode;
    byRasi[r].push(`${lbl}${p.isRetrograde && p.id !== 'Rahu' && p.id !== 'Ketu' ? '(R)' : ''}`);
  }

  const cellHtml = (row: number, col: number): string => {
    const rIdx = RASIS.findIndex((x) => x.southGridPos.row === row && x.southGridPos.col === col);
    if (rIdx === -1) return '';
    const r = RASIS[rIdx];
    const isLag = rIdx === lagnaIdx;
    return `<td style="border:1px solid #c5a146;padding:8px;vertical-align:top;width:25%;height:74px;background:${isLag ? '#fbf5e3' : '#fff'};">
      <div style="display:flex;justify-content:space-between;font-size:10px;color:#6b5a2e;margin-bottom:4px;">
        <span>${isLag ? (isTamil ? '<strong>லக்</strong>' : '<strong>As</strong>') : ''}</span>
        <span>${isTamil ? r.tamil : r.sanskrit.slice(0, 4)}</span>
      </div>
      <div style="font-size:12px;font-weight:600;color:#111827;line-height:1.4;">${byRasi[rIdx].join(' ')}</div>
    </td>`;
  };

  return `
    <div style="break-inside:avoid;">
      <h3 style="font-family:'Cormorant Garamond',serif;font-size:18px;margin:0 0 8px;color:#1f1606;">${title}</h3>
      <table style="border-collapse:collapse;width:100%;border:2px solid #a8832d;">
        <tr>${cellHtml(0, 0)}${cellHtml(0, 1)}${cellHtml(0, 2)}${cellHtml(0, 3)}</tr>
        <tr>
          ${cellHtml(1, 0)}
          <td colspan="2" rowspan="2" style="border:1px solid #c5a146;text-align:center;vertical-align:middle;background:#fcfaf3;padding:12px;">
            <div style="font-size:11px;letter-spacing:2px;color:#8a6d1f;text-transform:uppercase;">${vData.label}</div>
            <div style="font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:700;margin-top:4px;color:#111827;">${RASIS[lagnaIdx].tamil}</div>
            <div style="font-size:11px;color:#4b5563;">${RASIS[lagnaIdx].name.split(' ')[0]} Lagna</div>
          </td>
          ${cellHtml(1, 3)}
        </tr>
        <tr>${cellHtml(2, 0)}${cellHtml(2, 3)}</tr>
        <tr>${cellHtml(3, 0)}${cellHtml(3, 1)}${cellHtml(3, 2)}${cellHtml(3, 3)}</tr>
      </table>
    </div>
  `;
}

export function buildLuxuryJathagamHtml(profile: BirthProfile, chart: JathagamChart): string {
  const isTa = profile.language === 'ta';
  const singleRemedy = getPublicSingleRemedy(chart, profile.language);

  const planetRows = chart.planets
    .map((p) => {
      const sb = chart.shadbala.find((x) => x.planet === p.id);
      return `<tr>
        <td><strong>${isTa ? p.tamilName : p.sanskritName}</strong><br/><span style="color:#6b7280;font-size:10px;">${isTa ? p.sanskritName : p.tamilName}</span></td>
        <td>${isTa ? p.rasiTamil : p.rasiName.split(' ')[0]}</td>
        <td style="font-family:'JetBrains Mono',monospace;">${p.dms}</td>
        <td>${isTa ? p.nakshatraTamil : p.nakshatraName} P${p.pada}</td>
        <td>H${p.house}</td>
        <td>${isTa ? p.dignityTamil : p.dignity}</td>
        <td>${sb ? `${sb.scorePercent}% (${sb.rupas}R)` : '—'}</td>
        <td>${p.isRetrograde ? 'Vakra' : 'Direct'}${p.isCombust ? ' · Combust' : ''}</td>
      </tr>`;
    })
    .join('');

  const savCells = chart.ashtakavarga.sarvaByHouse
    .map((b, i) => {
      const bg = b >= 30 ? '#dcfce7' : b >= 28 ? '#fef9c3' : b < 25 ? '#fee2e2' : '#f3f4f6';
      return `<td style="border:1px solid #d1d5db;padding:8px 4px;text-align:center;background:${bg};">
        <div style="font-size:10px;color:#4b5563;">H${i + 1}</div>
        <div style="font-family:'JetBrains Mono',monospace;font-size:15px;font-weight:700;color:#111827;">${b}</div>
      </td>`;
    })
    .join('');

  const yogaRows = chart.yogaScan
    .map(
      (y) => `<div style="border:1px solid #e5d8b2;border-radius:8px;padding:10px 12px;margin-bottom:8px;break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;">
          <strong style="color:#111827;">${isTa ? y.tamilName : y.name}</strong>
          <span style="font-size:11px;color:${y.type === 'Yoga' ? '#047857' : '#b45309'};font-weight:600;">${y.status} · ${y.strengthPct}%</span>
        </div>
        <p style="font-size:11px;color:#374151;margin:4px 0;">${y.detail}</p>
        ${y.activationPeriods.length ? `<div style="font-size:10px;color:#6b5a2e;">Activation: ${y.activationPeriods.join(' · ')}</div>` : ''}
      </div>`
    )
    .join('');

  const dasaRows = chart.dashas
    .map(
      (d) => `<tr style="background:${d.isCurrent ? '#fbf5e3' : '#fff'};">
        <td><strong>${isTa ? d.tamilLord : d.lord}</strong>${d.isCurrent ? ' (Active)' : ''}</td>
        <td style="font-family:'JetBrains Mono',monospace;">${d.startDate}</td>
        <td style="font-family:'JetBrains Mono',monospace;">${d.endDate}</td>
        <td style="font-family:'JetBrains Mono',monospace;">${d.durationYears} yrs</td>
      </tr>`
    )
    .join('');

  return `<!doctype html>
<html lang="${isTa ? 'ta' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>AstroMind Luxury Jathagam — ${profile.name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=JetBrains+Mono:wght@400;600&family=Noto+Sans+Tamil:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif; color: #111827; background: #fff; margin: 0; padding: 24px; line-height: 1.5; }
    h1, h2, h3 { font-family: 'Cormorant Garamond', 'Noto Sans Tamil', serif; }
    table.data { border-collapse: collapse; width: 100%; font-size: 11px; margin-top: 8px; }
    table.data th { background: #1c1917; color: #f3e5b5; padding: 7px 8px; text-align: left; font-weight: 600; }
    table.data td { border-bottom: 1px solid #e5e7eb; padding: 7px 8px; }
    .page-break { page-break-before: always; margin-top: 24px; }
    .section { margin-top: 22px; break-inside: avoid; }
    .print-bar { display:flex; justify-content:space-between; align-items:center; padding:10px 16px; background:#111827; color:#f3e5b5; border-radius:8px; margin-bottom:20px; }
    @media print { .print-bar { display:none !important; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <span>AstroMind — Luxury Vedic Jathagam Report</span>
    <button onclick="window.print()" style="background:#e5c158;color:#05060f;border:0;padding:8px 16px;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save as PDF</button>
  </div>

  <!-- Cover & Identity -->
  <div style="border:2px solid #a8832d;padding:24px;border-radius:10px;background:linear-gradient(135deg,#fcfaf2 0%,#ffffff 100%);">
    <div style="font-size:11px;letter-spacing:3px;color:#8a6d1f;text-transform:uppercase;">AstroMind · Classical Sidereal Horoscope</div>
    <h1 style="font-size:38px;margin:6px 0 2px;color:#111827;">${profile.name}</h1>
    <div style="font-size:12px;color:#4b5563;">
      ${profile.dob} · ${profile.timeUnknown ? 'Unknown Time (Prashna Noon)' : formatTime12Hour(profile.tob)} · ${profile.placeName} (${profile.utcOffsetLabel})
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:18px;border-top:1px solid #e5d8b2;padding-top:14px;">
      <div><div style="font-size:10px;color:#6b7280;">Lagna</div><strong style="font-size:14px;">${isTa ? chart.lagna.rasiTamil : chart.lagna.rasiName.split(' ')[0]} (${chart.lagna.dms})</strong></div>
      <div><div style="font-size:10px;color:#6b7280;">Janma Rasi</div><strong style="font-size:14px;">${isTa ? chart.moonRasi.tamil : chart.moonRasi.name.split(' ')[0]}</strong></div>
      <div><div style="font-size:10px;color:#6b7280;">Nakshatra</div><strong style="font-size:14px;">${isTa ? chart.moonRasi.nakshatraTamil : chart.moonRasi.nakshatraName} P${chart.moonRasi.pada}</strong></div>
      <div><div style="font-size:10px;color:#6b7280;">Active Dasa</div><strong style="font-size:14px;">${chart.currentDasa.maha.lord} – ${chart.currentDasa.bhukti.lord}</strong></div>
    </div>
    <div style="font-size:10px;color:#6b7280;margin-top:10px;">Ayanamsa: ${chart.ayanamsaName} (${chart.ayanamsaDegrees.toFixed(4)}°) · Total SAV Bindus: ${chart.ashtakavarga.totalBindus}</div>
  </div>

  <!-- Charts -->
  <div class="section" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">
    ${renderSouthIndianTableHtml(chart, 'D1', isTa ? 'ராசி கட்டம் (D1 Rasi)' : 'D1 Rasi Chart', isTa)}
    ${renderSouthIndianTableHtml(chart, 'D9', isTa ? 'நவாம்சம் (D9 Navamsa)' : 'D9 Navamsa Chart', isTa)}
  </div>

  <!-- Navagraha Table -->
  <div class="section">
    <h2 style="font-size:22px;margin:0 0 6px;">${isTa ? 'நவக்கிரக நிலை & ஷட்பலம்' : 'Navagraha Ephemeris & Shadbala'}</h2>
    <table class="data">
      <thead>
        <tr>
          <th>Planet</th><th>Rasi</th><th>Degree</th><th>Nakshatra</th><th>House</th><th>Dignity</th><th>Shadbala</th><th>State</th>
        </tr>
      </thead>
      <tbody>${planetRows}</tbody>
    </table>
  </div>

  <!-- Sarvashtakavarga Heatmap -->
  <div class="section">
    <h2 style="font-size:22px;margin:0 0 6px;">${isTa ? 'சர்வாஷ்டகவர்க்கம் (SAV பரல்கள்)' : 'Sarvashtakavarga (SAV) 12-House Bindus'}</h2>
    <p style="font-size:11px;color:#4b5563;margin:0 0 8px;">28+ = Strong Positive · 30+ = Exceptional · &lt;25 = Caution (Total = ${chart.ashtakavarga.totalBindus})</p>
    <table style="border-collapse:collapse;width:100%;"><tr>${savCells}</tr></table>
  </div>

  <div class="page-break"></div>

  <!-- Divisional Charts -->
  <div class="section" style="display:grid;grid-template-columns:1fr 1fr;gap:18px;">
    ${renderSouthIndianTableHtml(chart, 'D10', isTa ? 'தசாம்சம் (D10 தொழில்)' : 'D10 Dasamsa (Career & Fame)', isTa)}
    ${renderSouthIndianTableHtml(chart, 'D4', isTa ? 'சதுர்த்தாம்சம் (D4 சொத்து)' : 'D4 Chaturthamsa (Property)', isTa)}
  </div>

  <!-- Yoga & Dosha Scan -->
  <div class="section">
    <h2 style="font-size:22px;margin:0 0 8px;">${isTa ? 'யோகம் & தோஷ பகுப்பாய்வு' : 'Detected Yogas & Doshas'}</h2>
    ${yogaRows || '<p style="font-size:12px;">No extreme doshas detected.</p>'}
  </div>

  <!-- Vimshottari Dasa -->
  <div class="section">
    <h2 style="font-size:22px;margin:0 0 6px;">${isTa ? 'விம்ஷோத்தரி தசா காலம்' : 'Vimshottari Mahadasha Timeline'}</h2>
    <table class="data">
      <thead><tr><th>Mahadasha Lord</th><th>Start Date</th><th>End Date</th><th>Duration</th></tr></thead>
      <tbody>${dasaRows}</tbody>
    </table>
  </div>

  <!-- Single Personal Daily Prayer (Brahma Muhurtham) -->
  <div class="section">
    <h2 style="font-size:22px;margin:0 0 8px;">${isTa ? 'உங்கள் தனிப்பட்ட பிரம்ம முகூர்த்த வழிபாடு' : 'Personal Daily Prayer (Brahma Muhurtham)'}</h2>
    <div style="border:1.5px solid #c5a146;border-radius:10px;padding:18px 20px;background:#fcfaf2;">
      <div style="font-size:11px;letter-spacing:1.5px;color:#8a6d1f;text-transform:uppercase;font-weight:600;">
        ${isTa ? `காலை நேரம்: ${singleRemedy.timeWindow}` : `Daily Quiet Time: ${singleRemedy.timeWindow}`}
      </div>
      <div style="font-family:'Cormorant Garamond','Noto Sans Tamil',serif;font-size:24px;font-weight:700;color:#1f1606;margin-top:4px;">
        ${singleRemedy.deity}
      </div>
      <p style="font-size:12px;color:#374151;margin:8px 0 0;line-height:1.6;">
        ${singleRemedy.message}
      </p>
    </div>
    <p style="font-size:10px;color:#6b7280;margin-top:16px;text-align:center;">Generated by AstroMind · Exact Sidereal Calculations</p>
  </div>
</body>
</html>`;
}

export function downloadLuxuryJathagamHtml(profile: BirthProfile, chart: JathagamChart) {
  const html = buildLuxuryJathagamHtml(profile, chart);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `AstroMind_Jathagam_${profile.name.replace(/\s+/g, '_')}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
