import { NextResponse } from 'next/server';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

const WHALE_NAMES = {
  'delta': 'BTC Delta',
  'beta': 'BTC Beta', 
  'epsilon': 'BTC Epsilon',
  'gamma': 'BTC Gamma',
  'alpha': 'BTC Alpha',
  'meteo-alpha': 'Météo Alpha',
  'meteo-beta': 'Météo Beta',
  'meteo-gamma': 'Météo Gamma',
  'meteo-delta': 'Météo Delta',
  'meteo-epsilon': 'Météo Epsilon',
  'meteo-zeta': 'Météo Zeta',
  'meteo-eta': 'Météo Eta',
  'vibetrader': 'VibeTrader',
};

const WHALE_WALLETS = {
  'alpha': '0x1979ae6b7e6534de9c4539d0c205e582ca637c9d',
  'beta': '0xe041d09715148a9a4a7a881a5580da2c0701f2e5',
  'gamma': '0x63ce342161250d705dc0b16df89036c8e5f9ba9a',
  'delta': '0xd0d6053c3c37e727402d84c14069780d360993aa',
  'epsilon': '0x1d0034134e339a309700ff2d34e99fa2d48b0313',
  'meteo-alpha': '0x906f2454a777600aea6c506247566decef82371a',
  'meteo-beta': '0x0e7fa09bf44514693b5ecc2420c50abc39b62015',
  'meteo-gamma': '0x62e128f31c3e5a64a1829a272066edc54fd14e25',
  'meteo-delta': '0x584eee598b341109592b985c1a253ab044fa090f',
  'meteo-epsilon': '0x594edb9112f526fa6a80b8f858a6379c8a2c1c11',
  'meteo-zeta': '0xcd9d30094d5c30be701c6ce633013c0a5e8206b0',
  'meteo-eta': '0x4ffe49ba2a4cae123536a8af4fda48faeb609f71',
  'vibetrader': '0xcbbc5e035504421b084ad9248b660f6e9618b5d0',
};

async function fetchLiveData(wallet) {
  try {
    const [tradesRes, positionsRes] = await Promise.all([
      fetch(`https://data-api.polymarket.com/trades?user=${wallet}&limit=1000`),
      fetch(`https://data-api.polymarket.com/positions?user=${wallet}`)
    ]);
    const trades = await tradesRes.json();
    const positions = await positionsRes.json();
    return { trades, positions };
  } catch (e) {
    return { trades: [], positions: [] };
  }
}

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const whaleId = searchParams.get('whale') || 'alpha';
  const dateParam = searchParams.get('date');
  const whaleName = WHALE_NAMES[whaleId];
  const wallet = WHALE_WALLETS[whaleId];
  
  const today = new Date().toISOString().split('T')[0];
  const selectedDate = dateParam || today;
  const isToday = selectedDate === today;
  
  const resultsDir = join(process.cwd(), 'data', 'results');
  
  // Get available dates
  let availableDates = [];
  try {
    if (existsSync(resultsDir)) {
      const files = readdirSync(resultsDir);
      availableDates = files
        .filter(f => f.endsWith('-results.json'))
        .map(f => f.replace('-results.json', ''))
        .sort()
        .reverse();
    }
  } catch (e) {}
  
  // Always include today at the start if not already present
  if (!availableDates.includes(today)) {
    availableDates = [today, ...availableDates];
  } else {
    // Make sure today is first
    availableDates = [today, ...availableDates.filter(d => d !== today)];
  }
  
  let results = [];
  let stats = { wins: 0, losses: 0, winRate: 0, totalProfit: 0, totalGains: 0, totalLosses: 0 };
  
  // For TODAY: fetch LIVE from Polymarket API to get times
  if (isToday && wallet) {
    try {
      const { trades, positions } = await fetchLiveData(wallet);
      
      // Build time lookup from trades - use slug+outcome as key (more reliable)
      const timeLookup = {};
      for (const t of trades) {
        const slug = t.slug || t.eventSlug;
        const key = `${slug}-${t.outcome}`;
        if (!timeLookup[key]) {
          timeLookup[key] = new Date(t.timestamp * 1000).toISOString();
        }
      }
      
      // Process resolved positions
      for (const p of positions) {
        const title = (p.title || '').toLowerCase();
        const curPrice = p.curPrice || p.price || 0.5;
        const avgPrice = p.avgPrice || 0.5; // Original purchase price
        const size = p.size || 0;
        
        const isCrypto = title.includes('up or down') || title.includes('bitcoin') || title.includes('ethereum') || title.includes('solana') || title.includes('xrp');
        const isWeather = title.includes('temperature') || title.includes('°');
        
        if (!isCrypto && !isWeather) continue;
        
        // Check if resolved (price close to 0 or 1)
        const isResolved = curPrice < 0.05 || curPrice > 0.95;
        if (!isResolved) continue;
        
        // For crypto: filter to today only (dynamic date)
        // For weather: show ALL resolved results (they trade on many dates)
        const titleLower = p.title || '';
        const todayDate = new Date();
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const todayDateStr = `${monthNames[todayDate.getUTCMonth()]} ${todayDate.getUTCDate()}`;
        if (isCrypto && !titleLower.includes(todayDateStr)) continue;
        
        const won = curPrice > 0.9;
        const slug = p.slug || p.eventSlug;
        const key = `${slug}-${p.outcome}`;
        
        // Calculate properly:
        // - invested = what they paid (size * avgPrice)
        // - gain = what they get back (size if won, 0 if lost)
        // - profit = gain - invested
        const invested = Math.round(size * avgPrice);
        const gain = won ? Math.round(size) : 0;
        const loss = won ? 0 : invested;
        
        results.push({
          title: p.title,
          outcome: p.outcome,
          won,
          value: won ? gain : loss, // What they won or lost
          invested: invested, // What they paid
          profit: won ? (gain - invested) : -invested, // Net profit/loss
          avgPrice: avgPrice, // Original purchase price (for multiplier calc)
          multiplier: avgPrice > 0 ? Math.round((1 / avgPrice) * 100) / 100 : 1, // True multiplier
          type: isCrypto ? 'crypto' : 'weather',
          time: timeLookup[key] || null,
          market: slug
        });
      }
      
      // Calculate stats using PROFIT (not just value)
      const wins = results.filter(r => r.won).length;
      const losses = results.filter(r => !r.won).length;
      // Total profit from wins (gain - invested)
      const totalGains = results.filter(r => r.won).reduce((sum, r) => sum + (r.profit || 0), 0);
      // Total loss from losses (what they lost = invested)
      const totalLosses = results.filter(r => !r.won).reduce((sum, r) => sum + r.invested, 0);
      
      stats = {
        wins,
        losses,
        winRate: wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0,
        totalGains: Math.round(totalGains), // Profit from wins
        totalLosses: Math.round(totalLosses), // Lost stakes
        totalProfit: Math.round(totalGains - totalLosses)
      };
    } catch (e) {
      console.error('Live fetch error:', e);
    }
  } else {
    // For past dates: read from file
    try {
      const filePath = join(resultsDir, `${selectedDate}-results.json`);
      if (existsSync(filePath)) {
        const data = JSON.parse(readFileSync(filePath, 'utf8'));
        const whaleData = data.whales?.find(w => w.name === whaleName);
        
        if (whaleData) {
          results = (whaleData.todayResults || []).map(r => ({
            title: r.title,
            outcome: r.outcome,
            won: r.won,
            value: Math.round(r.value || 0),
            invested: Math.round(r.invested || r.size || r.value * 0.5 || 0),
            type: r.type || 'crypto',
            time: r.time || null,
            market: r.market || null
          }));
          
          const wins = results.filter(r => r.won).length;
          const losses = results.filter(r => !r.won).length;
          const totalGains = results.filter(r => r.won).reduce((sum, r) => sum + r.value, 0);
          const totalLosses = results.filter(r => !r.won).reduce((sum, r) => sum + r.value, 0);
          
          stats = {
            wins,
            losses,
            winRate: wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0,
            totalGains: Math.round(totalGains),
            totalLosses: Math.round(totalLosses),
            totalProfit: Math.round(totalGains - totalLosses)
          };
        }
      }
    } catch (e) {
      console.error('File read error:', e);
    }
  }
  
  return NextResponse.json({
    whale: whaleId,
    whaleName,
    date: selectedDate,
    isToday,
    availableDates,
    stats,
    results: results.sort((a, b) => b.value - a.value),
    lastUpdate: new Date().toISOString()
  });
}
