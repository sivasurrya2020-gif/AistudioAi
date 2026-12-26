import { BirthProfile, JathagamChart } from '../types/astro';
import { buildPlainLifeTimeline } from './plainLifeTimeline';

export function downloadCosmicStoryCard(profile: BirthProfile, chart: JathagamChart): void {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian cosmic background gradient
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.28, 60, width * 0.5, height * 0.5, height * 0.8);
  bg.addColorStop(0, '#131A38');
  bg.addColorStop(0.45, '#070B1E');
  bg.addColorStop(1, '#03040A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle starfield dust
  for (let i = 0; i < 160; i++) {
    const x = ((i * 7919) % 1000) / 1000 * width;
    const y = ((i * 6271) % 1000) / 1000 * height;
    const r = (i % 4 === 0 ? 2.2 : 1.1);
    ctx.fillStyle = i % 7 === 0 ? 'rgba(229,193,88,0.55)' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft concentric golden astrolabe rings
  ctx.save();
  ctx.translate(width / 2, 540);
  ctx.strokeStyle = 'rgba(229,193,88,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 320, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(229,193,88,0.09)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 410, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < 12; a++) {
    const ang = (a * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 290, Math.sin(ang) * 290);
    ctx.lineTo(Math.cos(ang) * 340, Math.sin(ang) * 340);
    ctx.strokeStyle = 'rgba(229,193,88,0.25)';
    ctx.stroke();
  }
  ctx.restore();

  // Outer champagne gold hairline border
  ctx.strokeStyle = 'rgba(229,193,88,0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, width - 104, height - 104);
  ctx.strokeStyle = 'rgba(229,193,88,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(68, 68, width - 136, height - 136);

  // Header brand
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E5C158';
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText('A S T R O M I N D', width / 2, 160);
  ctx.fillStyle = 'rgba(240,215,136,0.65)';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('SIDEREAL DESTINY CARD · LAHIRI THIRUKANITHAM', width / 2, 205);

  // Center medallion initials / emblem
  ctx.fillStyle = 'rgba(229,193,88,0.08)';
  ctx.beginPath();
  ctx.arc(width / 2, 540, 156, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(229,193,88,0.62)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#F9E8B0';
  ctx.font = '600 58px Georgia, serif';
  ctx.fillText(chart.lagna.rasiName.split(' ')[0].toUpperCase(), width / 2, 535);
  ctx.fillStyle = '#E5C158';
  ctx.font = '400 26px system-ui, sans-serif';
  ctx.fillText(`LAGNA · ${chart.lagna.dms}`, width / 2, 588);

  // Native Name
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 68px Georgia, serif';
  const safeName = profile.name.length > 22 ? `${profile.name.slice(0, 20)}…` : profile.name;
  ctx.fillText(safeName, width / 2, 920);

  ctx.fillStyle = 'rgba(203,213,225,0.85)';
  ctx.font = '400 28px system-ui, sans-serif';
  ctx.fillText(
    `${chart.moonRasi.name.split(' ')[0]} Rasi · ${chart.moonRasi.nakshatraName} Pada ${chart.moonRasi.pada}`,
    width / 2,
    978
  );

  // Compute Top Raja Yoga & Upcoming Golden Period
  const topYoga =
    chart.yogaScan
      .filter((y) => y.type === 'Yoga')
      .sort((a, b) => b.strengthPct - a.strengthPct)[0] || {
      name: 'Dharma-Karma Foundation',
      strengthPct: 72,
      detail: 'Steady sidereal alignment anchored in your natal Lagna.',
    };

  const plainTimeline = buildPlainLifeTimeline(chart, profile.language);

  const drawGlassCard = (y: number, h: number, label: string, title: string, subtitle: string) => {
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.strokeStyle = 'rgba(229,193,88,0.28)';
    ctx.lineWidth = 1.5;
    const x = 108;
    const w = width - 216;
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#E5C158';
    ctx.font = '600 21px monospace';
    ctx.fillText(label, x + 44, y + 54);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 40px Georgia, serif';
    ctx.fillText(title, x + 44, y + 114);

    ctx.fillStyle = 'rgba(226,232,240,0.82)';
    ctx.font = '400 24px system-ui, sans-serif';
    ctx.fillText(subtitle.length > 52 ? `${subtitle.slice(0, 50)}…` : subtitle, x + 44, y + 162);
  };

  drawGlassCard(
    1080,
    205,
    'TOP RAJA YOGA',
    `${topYoga.name} (${topYoga.strengthPct}%)`,
    topYoga.detail
  );

  drawGlassCard(
    1320,
    205,
    'CURRENT MAJOR LIFE CHAPTER',
    plainTimeline.currentChapter.moodLabel,
    `${plainTimeline.currentChapter.dateRange} · ${plainTimeline.currentChapter.headline}`
  );

  drawGlassCard(
    1560,
    185,
    'CURRENT YEAR SHIFTING WAVE',
    plainTimeline.currentWave.moodLabel,
    `${plainTimeline.currentWave.dateRange} · ${plainTimeline.currentWave.headline}`
  );

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(229,193,88,0.75)';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('Generated with AstroMind · Vedic & Tamil Jathagam Studio', width / 2, 1820);

  // Direct download (no window.open / window.alert)
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `AstroMind-Story-${profile.name.replace(/\s+/g, '-')}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadCoupleStoryCard(
  brideName: string,
  groomName: string,
  result: import('../types/astro').CompatibilityResult
): void {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Deep obsidian cosmic background
  const bg = ctx.createRadialGradient(width * 0.5, height * 0.3, 60, width * 0.5, height * 0.5, height * 0.85);
  bg.addColorStop(0, '#181E3E');
  bg.addColorStop(0.45, '#070B1E');
  bg.addColorStop(1, '#03040A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Starfield dust
  for (let i = 0; i < 160; i++) {
    const x = (((i * 7919) % 1000) / 1000) * width;
    const y = (((i * 6271) % 1000) / 1000) * height;
    ctx.fillStyle = i % 7 === 0 ? 'rgba(229,193,88,0.55)' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 2.2 : 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hairline gold borders
  ctx.strokeStyle = 'rgba(229,193,88,0.42)';
  ctx.lineWidth = 2;
  ctx.strokeRect(52, 52, width - 104, height - 104);
  ctx.strokeStyle = 'rgba(229,193,88,0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(68, 68, width - 136, height - 136);

  // Brand header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E5C158';
  ctx.font = '600 32px Georgia, serif';
  ctx.fillText('A S T R O M I N D', width / 2, 160);
  ctx.fillStyle = 'rgba(240,215,136,0.68)';
  ctx.font = '400 22px system-ui, sans-serif';
  ctx.fillText('THIRUMANA PORUTHAM · COUPLE DESTINY CARD', width / 2, 205);

  // Score ring
  const scoreColor = result.verdict === 'YES' ? '#34D399' : '#FB7185';
  ctx.save();
  ctx.translate(width / 2, 540);
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = scoreColor;
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  const start = -Math.PI / 2;
  const sweep = (Math.max(0, Math.min(100, result.overallScore)) / 100) * Math.PI * 2;
  ctx.beginPath();
  ctx.arc(0, 0, 178, start, start + sweep);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 96px Georgia, serif';
  ctx.fillText(`${result.overallScore}%`, 0, 26);
  ctx.fillStyle = '#E5C158';
  ctx.font = '600 24px monospace';
  ctx.fillText(result.verdict, 0, 74);
  ctx.restore();

  // Couple names
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 58px Georgia, serif';
  ctx.fillText(`${brideName.split(' ')[0]}  ×  ${groomName.split(' ')[0]}`, width / 2, 860);
  ctx.fillStyle = '#F0D788';
  ctx.font = '400 28px system-ui, sans-serif';
  ctx.fillText(result.verdictTamil, width / 2, 916);

  const drawBox = (y: number, h: number, label: string, title: string, sub: string) => {
    const x = 108;
    const w = width - 216;
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    ctx.strokeStyle = 'rgba(229,193,88,0.28)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#E5C158';
    ctx.font = '600 21px monospace';
    ctx.fillText(label, x + 44, y + 54);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '600 38px Georgia, serif';
    ctx.fillText(title, x + 44, y + 114);
    ctx.fillStyle = 'rgba(226,232,240,0.82)';
    ctx.font = '400 24px system-ui, sans-serif';
    ctx.fillText(sub.length > 52 ? `${sub.slice(0, 50)}…` : sub, x + 44, y + 162);
  };

  drawBox(
    1040,
    205,
    'JANMA NAKSHATRA & RASI',
    `${result.brideChart.moonRasi.nakshatraName} × ${result.groomChart.moonRasi.nakshatraName}`,
    `${result.brideChart.moonRasi.name.split(' ')[0]} & ${result.groomChart.moonRasi.name.split(' ')[0]}`
  );
  drawBox(
    1280,
    205,
    'LIFELONG COMPATIBILITY CHECK',
    result.lifetimeCheck.isLongLasting ? 'Strong Lifelong Bond' : 'Not Recommended',
    result.verdictLabel
  );
  drawBox(
    1520,
    205,
    'FINAL VERDICT',
    result.verdict === 'YES' ? 'YES — Marriage Pannalam' : 'NO — Marriage Panna Vendam',
    result.finalTakeaway
  );

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(229,193,88,0.75)';
  ctx.font = '500 22px system-ui, sans-serif';
  ctx.fillText('Generated with AstroMind · Vedic & Tamil Jathagam Studio', width / 2, 1820);

  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `AstroMind-Couple-${brideName.split(' ')[0]}-${groomName.split(' ')[0]}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
