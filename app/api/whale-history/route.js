import { NextResponse } from 'next/server';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const WHALES = [
  { id: 'delta', name: 'Delta', emoji: '🦑', wallet: '0x1d0034134e339a309700ff2d34e99fa2d48b0313' },
  { id: 'beta', name: 'Beta', emoji: '🦈', wallet: '0x63ce342161250d705dc0b16df89036c8e5f9ba9a' },
  { id: 'epsilon', name: 'Epsilon', emoji: '🐙', wallet: '0x594edb9112f526fa6a80b8f858a6379c8a2c1c11' },
  { id: 'gamma', name: 'Gamma', emoji: '🐬', wallet: '0xd0d6053c3c37e727402d84c14069780d360993aa' },
  { id: 'alpha', name: 'Alpha', emoji: '🐋', wallet: '0x1979ae6b7e6534de9c4539d0c205e582ca637c9d' },
];

// Charger les résultats capturés (données fiables)
function loadCapturedResults() {
  try {
    const resultsPath = join(process.cwd(), 'data', 'results');
    const today = new Date().toISOString().split('T')[0];
    const filePath = join(resultsPath, `${today}-results.json`);
    
    if (existsSync(filePath)) {
      return JSON.parse(readFileSync(filePath, 'utf8'));
    }
    return null;
  } catch (e) {
    console.error('Error loading results:', e);
    return null;
  }
}

async function fetchWhaleData(wallet) {
  try {
    const res = await fetch(`https://data-api.polymarket.com/positions?user=${wallet}`, {
      headers: { 'User-Agent': 'WhaleDashboard/1.0' }
    });
    return await res.json();
  } catch (e) {
    return [];
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const whaleId = searchParams.get('whale');
  
  // Charger les stats capturées
  const capturedData = loadCapturedResults();
  
  if (whaleId) {
    const whale = WHALES.find(w => w.id === whaleId);
    if (!whale) {
      return NextResponse.json({ error: 'Whale not found' }, { status: 404 });
    }
    
    // Positions actives depuis l'API
    const positions = await fetchWhaleData(whale.wallet);
    const activePositions = (Array.isArray(positions) ? positions : []).map(p => ({
      title: p.title || 'Unknown',
      outcome: p.outcome,
      size: parseFloat(p.size || 0),
      initialValue: parseFloat(p.initialValue || 0),
      currentValue: parseFloat(p.currentValue || 0),
    })).filter(p => p.size > 0);
    
    // Stats depuis les données capturées (fiables)
    const whaleKey = `BTC ${whale.name.charAt(0).toUpperCase() + whale.name.slice(1)}`;
    const capturedStats = capturedData?.whales?.[whaleKey] || null;
    
    let stats;
    if (capturedStats) {
      stats = {
        wins: capturedStats.wins || 0,
        losses: capturedStats.losses || 0,
        winRate: capturedStats.winRate || 0,
        totalPnl: capturedStats.totalProfit || 0,
        source: 'captured'
      };
    } else {
      stats = {
        wins: 0,
        losses: 0,
        winRate: 0,
        totalPnl: 0,
        source: 'no_data'
      };
    }
    
    // Résultats capturés pour ce whale
    const resolved = (capturedData?.results || [])
      .filter(r => r.whale?.toLowerCase().includes(whale.name.toLowerCase()))
      .map(r => ({
        title: r.title,
        outcome: r.outcome,
        result: r.won ? 'WIN' : 'LOSS',
        pnl: r.won ? r.value : -r.value,
        date: r.timestamp
      }));
    
    return NextResponse.json({
      whale,
      stats,
      active: activePositions.sort((a,b) => b.size - a.size).slice(0, 20),
      resolved: resolved.slice(0, 20),
      lastUpdate: new Date().toISOString(),
      note: stats.source === 'captured' ? 
        '✅ Stats basées sur les résultats réels capturés' : 
        '⚠️ Pas de données capturées disponibles'
    });
  }
  
  return NextResponse.json({ whales: WHALES });
}
