// API Route to fetch whale data from Polymarket
export const dynamic = 'force-dynamic';

// VRAIS whales confirmés avec positions actives (updated 14 Feb)
const WHALES = {
  btc: [
    { wallet: '0x1979ae6b7e6534de9c4539d0c205e582ca637c9d', name: 'BTC Alpha', emoji: '🐋', rank: 1, value: '$128k', positions: 53 },
    { wallet: '0xe041d09715148a9a4a7a881a5580da2c0701f2e5', name: 'BTC Beta', emoji: '🦈', rank: 2, value: '$88k', positions: 100 },
    { wallet: '0x63ce342161250d705dc0b16df89036c8e5f9ba9a', name: 'BTC Gamma', emoji: '🐬', rank: 3, value: '$56k', positions: 36 },
    { wallet: '0xd0d6053c3c37e727402d84c14069780d360993aa', name: 'BTC Delta', emoji: '🦑', rank: 4, value: '$42k', positions: 25 },
    { wallet: '0x1d0034134e339a309700ff2d34e99fa2d48b0313', name: 'BTC Epsilon', emoji: '🐙', rank: 5, value: '$11k', positions: 26 },
    { wallet: '0x5ec1fa0e415bcce50d6ad5a7e00801b212bf1a76', name: 'BTC Zeta', emoji: '🦐', rank: 6, value: '$25k', positions: 40 },
    { wallet: '0x499e9f101bff3a30e61e9f1d3f06f8c96e0ea8f4', name: 'BTC Eta', emoji: '🐠', rank: 7, value: '$18k', positions: 30 },
  ],
  weather: [
    { wallet: '0x906f2454a777600aea6c506247566decef82371a', name: 'Météo Alpha', emoji: '🌤️', rank: 1, value: '$15k', positions: 91 },
    { wallet: '0x0e7fa09bf44514693b5ecc2420c50abc39b62015', name: 'Météo Beta', emoji: '⛅', rank: 2, value: '$9k', positions: 26 },
    { wallet: '0x62e128f31c3e5a64a1829a272066edc54fd14e25', name: 'Météo Gamma', emoji: '🌧️', rank: 3, value: '$1k', positions: 16 },
    // Nouveaux whales météo - 14 Feb
    { wallet: '0x4ffe49ba2a4cae123536a8af4fda48faeb609f71', name: 'Météo Eta', emoji: '🌈', rank: 4, value: '$389k', positions: 100 },
    { wallet: '0x594edb9112f526fa6a80b8f858a6379c8a2c1c11', name: 'Météo Epsilon', emoji: '⛈️', rank: 5, value: '$42k', positions: 100 },
    { wallet: '0x584eee598b341109592b985c1a253ab044fa090f', name: 'Météo Delta', emoji: '🌦️', rank: 6, value: '$28k', positions: 32 },
    { wallet: '0xcd9d30094d5c30be701c6ce633013c0a5e8206b0', name: 'Météo Zeta', emoji: '🌪️', rank: 7, value: '$3k', positions: 18 },
    // VibeTrader - Scalper rentable +$20k/semaine (ajouté 15 Feb)
    { wallet: '0xcbbc5e035504421b084ad9248b660f6e9618b5d0', name: 'VibeTrader', emoji: '🎸', rank: 8, value: '$20k', positions: 100 },
  ]
};

async function fetchJSON(url) {
  try {
    const res = await fetch(url, { next: { revalidate: 30 } });
    return res.json();
  } catch (e) {
    return [];
  }
}

// Weather cities with coordinates
const WEATHER_CITIES = {
  'nyc': { name: 'New York', lat: 40.71, lon: -74.01 },
  'miami': { name: 'Miami', lat: 25.76, lon: -80.19 },
  'atlanta': { name: 'Atlanta', lat: 33.75, lon: -84.39 },
  'seattle': { name: 'Seattle', lat: 47.61, lon: -122.33 },
  'london': { name: 'London', lat: 51.51, lon: -0.13 },
};

async function getWeatherForecasts() {
  const forecasts = {};
  for (const [key, city] of Object.entries(WEATHER_CITIES)) {
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=temperature_2m_max&temperature_unit=fahrenheit&timezone=America/New_York&forecast_days=3`;
      const data = await fetchJSON(url);
      if (data.daily) {
        forecasts[key] = {
          name: city.name,
          today: Math.round(data.daily.temperature_2m_max[0]),
          tomorrow: Math.round(data.daily.temperature_2m_max[1]),
          day3: Math.round(data.daily.temperature_2m_max[2])
        };
      }
    } catch (e) {
      forecasts[key] = { name: city.name, today: '?', tomorrow: '?', day3: '?' };
    }
  }
  return forecasts;
}

async function getWalletData(wallet) {
  const [trades, positions] = await Promise.all([
    fetchJSON(`https://data-api.polymarket.com/trades?user=${wallet}&limit=20`),
    fetchJSON(`https://data-api.polymarket.com/positions?user=${wallet}`)
  ]);
  
  // Calculate totals and track results
  let btcValue = 0, weatherValue = 0;
  let wins = 0, losses = 0, totalProfit = 0;
  const activePositions = [];
  const resolvedResults = [];
  
  positions.forEach(p => {
    const title = (p.title || '').toLowerCase();
    const price = p.curPrice || p.price || 0.5;
    const size = p.size || 0;
    const value = size * price;
    
    const isCrypto = title.includes('up or down') || title.includes('bitcoin') || title.includes('ethereum') || title.includes('solana') || title.includes('xrp');
    const isWeather = title.includes('temperature') || title.includes('°');
    
    if (isCrypto) btcValue += value;
    if (isWeather) weatherValue += value;
    
    // Check if resolved (price close to 0 or 1)
    const isResolved = price < 0.05 || price > 0.95;
    
    if (isResolved && (isCrypto || isWeather)) {
      const won = price > 0.9;
      const profit = won ? value : 0;
      const loss = won ? 0 : size * (1 - price);
      
      if (won) {
        wins++;
        totalProfit += value;
      } else {
        losses++;
        totalProfit -= size; // Lost the stake
      }
      
      // Find matching trade to get timestamp
      const matchingTrade = trades.find(t => 
        t.title === p.title && t.outcome === p.outcome
      );
      resolvedResults.push({
        title: p.title,
        outcome: p.outcome,
        won,
        value: value.toFixed(2),
        type: isCrypto ? 'crypto' : 'weather',
        market: p.slug || p.eventSlug,
        time: matchingTrade ? new Date(matchingTrade.timestamp * 1000).toISOString() : null
      });
    } else if (value > 10) {
      // Filter out past dates - only show TODAY or FUTURE positions
      const titleLower = (p.title || '').toLowerCase();
      const now = new Date();
      const today = now.toISOString().split('T')[0]; // YYYY-MM-DD
      
      // Check if title contains a past date (Feb 13, January 10, etc.)
      const monthMatch = titleLower.match(/(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})/i);
      
      let isPast = false;
      if (monthMatch) {
        const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const monthNum = monthNames.findIndex(m => monthMatch[1].toLowerCase().startsWith(m));
        const day = parseInt(monthMatch[2]);
        const year = now.getFullYear();
        
        if (monthNum >= 0) {
          const positionDate = new Date(year, monthNum, day);
          // If the position date is before today, it's past
          const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          isPast = positionDate < todayStart;
        }
      }
      
      if (!isPast) {
        // Find the most recent trade for this position to get timestamp
        const matchingTrade = trades.find(t => 
          t.title === p.title && t.outcome === p.outcome
        );
        activePositions.push({
          title: p.title,
          outcome: p.outcome,
          size: p.size,
          price: price,
          value,
          market: p.slug || p.eventSlug,
          time: matchingTrade ? new Date(matchingTrade.timestamp * 1000).toISOString() : null
        });
      }
    }
  });
  
  // Group trades by BET DATE (when placed, not resolved)
  const tradesByDate = {};
  trades.forEach(t => {
    const betDate = new Date(t.timestamp * 1000).toISOString().split('T')[0];
    if (!tradesByDate[betDate]) {
      tradesByDate[betDate] = { trades: [], totalStake: 0, wins: 0, losses: 0, profit: 0 };
    }
    tradesByDate[betDate].trades.push(t);
    tradesByDate[betDate].totalStake += (t.size * t.price);
  });
  
  // Format recent trades
  const recentTrades = trades.slice(0, 10).map(t => ({
    time: new Date(t.timestamp * 1000).toISOString(),
    betDate: new Date(t.timestamp * 1000).toISOString().split('T')[0],
    side: t.side,
    amount: (t.size * t.price).toFixed(2),
    title: t.title,
    market: t.slug || t.eventSlug,
    price: t.price
  }));
  
  const winRate = (wins + losses) > 0 ? Math.round((wins / (wins + losses)) * 100) : 0;
  
  return {
    btcValue,
    weatherValue,
    totalPositions: positions.length,
    activePositions: activePositions.sort((a, b) => b.value - a.value).slice(0, 5),
    recentTrades,
    tradesByDate, // NEW: trades grouped by bet placement date
    // New results data
    results: {
      wins,
      losses,
      winRate,
      totalProfit: totalProfit.toFixed(2),
      resolved: resolvedResults.slice(0, 10)
    }
  };
}

// Daily history storage (in-memory for now, persists per deployment)
// Pre-populated with archived results - DATE = quand le pari a été PLACÉ
const dailyHistory = {
  '2026-02-13': {
    timestamp: '2026-02-13T23:15:00.000Z',
    dateType: 'bet_placed', // Paris placés ce jour-là
    totalProfit: 31785,
    totalStake: 30300, // Mise totale (26000+3000+1300)
    totalBets: 9,
    whales: [
      { name: 'BTC Alpha', emoji: '🐋', type: 'BTC', wins: 4, losses: 2, winRate: 67, profit: 29808, stake: 29000 },
      { name: 'BTC Beta', emoji: '🦈', type: 'BTC', wins: 1, losses: 0, winRate: 100, profit: 1260, stake: 1300 },
      { name: 'Météo Alpha', emoji: '🌤️', type: 'Météo', wins: 1, losses: 1, winRate: 50, profit: 717, stake: 500 }
    ],
    categories: {
      btc: { wins: 5, losses: 2, profit: 31068, stake: 30300, winRate: 71 },
      weather: { wins: 1, losses: 1, profit: 717, stake: 500, winRate: 50 }
    },
    topBets: [
      { market: 'BTC 5PM ET UP', stake: 26000, result: 'win', profit: 25647 },
      { market: 'ETH 5PM ET UP', stake: 3000, result: 'win', profit: 2901 },
      { market: 'SOL 4PM ET UP', stake: 1300, result: 'win', profit: 1260 }
    ],
    strategies: [
      '🐋 Alpha whale: +$25,647 sur BTC 5PM UP',
      '🎯 Hedging strategy: 99% sur côté gagnant, hedge minimal sur opposé',
      '📈 Net après hedges: +$31,785 (+$31,800 gains - $15 hedges)',
      '📅 Stats basées sur DATE DU PARI (vendredi), pas résolution (samedi)'
    ]
  }
};

// ALL-TIME STATS - Cumulé de tous les jours (même data que dailyHistory mais cumulé)
// Mis à jour automatiquement à chaque appel API
function computeAllTimeStats() {
  const allTimeWhales = {};
  let totalProfit = 0;
  let totalStake = 0;
  let totalWins = 0;
  let totalLosses = 0;
  let bestDay = { date: null, profit: 0 };
  
  // Cumuler tous les jours de dailyHistory
  Object.entries(dailyHistory).forEach(([date, dayData]) => {
    const dayProfit = dayData.totalProfit || dayData.whales?.reduce((s, w) => s + (w.profit || 0), 0) || 0;
    const dayStake = dayData.totalStake || 0;
    totalProfit += dayProfit;
    totalStake += dayStake;
    
    if (dayProfit > bestDay.profit) {
      bestDay = { date, profit: dayProfit };
    }
    
    // Cumuler par whale
    (dayData.whales || []).forEach(w => {
      const key = w.name;
      if (!allTimeWhales[key]) {
        allTimeWhales[key] = {
          name: w.name,
          emoji: w.emoji,
          type: w.type,
          totalWins: 0,
          totalLosses: 0,
          totalProfit: 0,
          daysTracked: 0,
          history: []
        };
      }
      allTimeWhales[key].totalWins += w.wins || 0;
      allTimeWhales[key].totalLosses += w.losses || 0;
      allTimeWhales[key].totalProfit += w.profit || 0;
      allTimeWhales[key].daysTracked += 1;
      allTimeWhales[key].history.push({ date, wins: w.wins || 0, losses: w.losses || 0, profit: w.profit || 0 });
      
      totalWins += w.wins || 0;
      totalLosses += w.losses || 0;
    });
  });
  
  const dates = Object.keys(dailyHistory).sort();
  
  return {
    lastUpdated: new Date().toISOString(),
    startDate: dates[0] || new Date().toISOString().split('T')[0],
    whales: allTimeWhales,
    globalStats: {
      totalProfit,
      totalStake,
      totalWins,
      totalLosses,
      bestDay,
      daysTracked: dates.length,
      multiplier: totalStake > 0 ? ((totalProfit + totalStake) / totalStake).toFixed(2) : '?',
      roi: totalStake > 0 ? Math.round((totalProfit / totalStake) * 100) : 0
    }
  };
}

function getTodayKey() {
  return new Date().toISOString().split('T')[0];
}

// Analyze whale betting strategies - TRADER LEVEL
function analyzeStrategies(btcWhales, weatherWhales) {
  const strategies = [];
  
  // === BTC ANALYSIS ===
  const allBtcPositions = btcWhales.flatMap(w => w.activePositions || []);
  const btcUp = allBtcPositions.filter(p => p.outcome === 'Up' || p.outcome === 'Yes');
  const btcDown = allBtcPositions.filter(p => p.outcome === 'Down' || p.outcome === 'No');
  const btcUpValue = btcUp.reduce((sum, p) => sum + (p.value || 0), 0);
  const btcDownValue = btcDown.reduce((sum, p) => sum + (p.value || 0), 0);
  const btcTotal = btcUpValue + btcDownValue;
  
  // Get individual whale positions for size analysis
  const whalePositionSizes = btcWhales.map(w => ({
    name: w.name,
    total: w.btcValue || 0,
    avgPosition: (w.btcValue || 0) / Math.max(1, (w.activePositions?.length || 1)),
    maxPosition: Math.max(...(w.activePositions || []).map(p => p.value || 0), 0)
  }));
  
  if (btcTotal > 0) {
    const upPercent = Math.round((btcUpValue / btcTotal) * 100);
    const hedgeRatio = Math.min(btcUpValue, btcDownValue) / Math.max(btcUpValue, btcDownValue);
    
    strategies.push(`📊 BTC DIRECTION: ${upPercent}% UP ($${Math.round(btcUpValue).toLocaleString()}) / ${100-upPercent}% DOWN ($${Math.round(btcDownValue).toLocaleString()})`);
    
    if (hedgeRatio > 0.1 && hedgeRatio < 0.9) {
      strategies.push(`🛡️ HEDGE RATIO: ${Math.round(hedgeRatio * 100)}% - Mise ${Math.round((1-hedgeRatio)*100)}% côté principal, ${Math.round(hedgeRatio*100)}% protection`);
    }
  }
  
  // Position sizing analysis
  const avgPositionSize = btcTotal / Math.max(1, allBtcPositions.length);
  const maxPosition = Math.max(...allBtcPositions.map(p => p.value || 0), 0);
  const minPosition = Math.min(...allBtcPositions.filter(p => p.value > 0).map(p => p.value), maxPosition);
  
  if (maxPosition > 0) {
    strategies.push(`💵 TAILLE POSITIONS: Moy $${Math.round(avgPositionSize).toLocaleString()} | Max $${Math.round(maxPosition).toLocaleString()} | Min $${Math.round(minPosition).toLocaleString()}`);
  }
  
  // Top whale analysis
  const topBtcWhale = btcWhales.sort((a, b) => (b.btcValue || 0) - (a.btcValue || 0))[0];
  if (topBtcWhale && topBtcWhale.btcValue > 10000) {
    const topPositions = topBtcWhale.activePositions || [];
    const topUp = topPositions.filter(p => p.outcome === 'Up').reduce((s,p) => s + (p.value||0), 0);
    const topDown = topPositions.filter(p => p.outcome === 'Down').reduce((s,p) => s + (p.value||0), 0);
    const topDirection = topUp > topDown ? 'UP' : 'DOWN';
    const topConviction = Math.round((Math.max(topUp, topDown) / (topUp + topDown || 1)) * 100);
    strategies.push(`🐋 TOP WHALE (${topBtcWhale.name}): $${Math.round(topBtcWhale.btcValue).toLocaleString()} - ${topConviction}% ${topDirection}`);
  }
  
  // === WEATHER ANALYSIS ===
  const allWeatherPositions = weatherWhales.flatMap(w => w.activePositions || []);
  const weatherYes = allWeatherPositions.filter(p => p.outcome === 'Yes');
  const weatherNo = allWeatherPositions.filter(p => p.outcome === 'No');
  const yesValue = weatherYes.reduce((sum, p) => sum + (p.value || 0), 0);
  const noValue = weatherNo.reduce((sum, p) => sum + (p.value || 0), 0);
  const weatherTotal = yesValue + noValue;
  
  if (weatherTotal > 0) {
    const yesPercent = Math.round((yesValue / weatherTotal) * 100);
    strategies.push(`🌤️ MÉTÉO DIRECTION: ${yesPercent}% YES ($${Math.round(yesValue).toLocaleString()}) / ${100-yesPercent}% NO ($${Math.round(noValue).toLocaleString()})`);
    
    if (noValue > yesValue * 2) {
      strategies.push(`⚠️ SIGNAL FORT: Whales parient massivement CONTRE les seuils météo (fade the market)`);
    }
  }
  
  // === TIMING ANALYSIS ===
  const hourlyPositions = allBtcPositions.filter(p => {
    const t = (p.title || '').toLowerCase();
    return t.match(/\d{1,2}[ap]m/i) && !t.includes(':');
  });
  const minutePositions = allBtcPositions.filter(p => {
    const t = (p.title || '').toLowerCase();
    return t.includes(':') && (t.includes('am') || t.includes('pm'));
  });
  
  const hourlyValue = hourlyPositions.reduce((s,p) => s + (p.value||0), 0);
  const minuteValue = minutePositions.reduce((s,p) => s + (p.value||0), 0);
  
  if (hourlyValue + minuteValue > 0) {
    const hourlyPct = Math.round((hourlyValue / (hourlyValue + minuteValue)) * 100);
    strategies.push(`⏱️ TIMEFRAME: ${hourlyPct}% sur 1h ($${Math.round(hourlyValue).toLocaleString()}) / ${100-hourlyPct}% sur 5min ($${Math.round(minuteValue).toLocaleString()})`);
  }
  
  // === RISK ANALYSIS ===
  const totalExposure = btcTotal + weatherTotal;
  const btcRatio = btcTotal / Math.max(1, totalExposure);
  strategies.push(`📈 EXPOSITION TOTALE: $${Math.round(totalExposure).toLocaleString()} (${Math.round(btcRatio*100)}% BTC / ${Math.round((1-btcRatio)*100)}% Météo)`);
  
  // Win rate weighted recommendation
  const btcWinRate = btcWhales.reduce((s,w) => s + (w.results?.winRate || 0), 0) / Math.max(1, btcWhales.length);
  const weatherWinRate = weatherWhales.reduce((s,w) => s + (w.results?.winRate || 0), 0) / Math.max(1, weatherWhales.length);
  
  if (btcWinRate > 0 || weatherWinRate > 0) {
    const bestCategory = btcWinRate > weatherWinRate ? 'BTC' : 'Météo';
    const bestRate = Math.max(btcWinRate, weatherWinRate);
    strategies.push(`🎯 MEILLEUR WIN RATE: ${bestCategory} à ${Math.round(bestRate)}% - Prioriser cette catégorie`);
  }
  
  return strategies;
}

function saveDailySnapshot(whaleStats, categoryStats, strategies) {
  const today = getTodayKey();
  dailyHistory[today] = {
    timestamp: new Date().toISOString(),
    whales: whaleStats,
    categories: categoryStats || { btc: { wins: 0, losses: 0, profit: 0 }, weather: { wins: 0, losses: 0, profit: 0 } },
    strategies: strategies || []
  };
  // Keep only last 14 days
  const keys = Object.keys(dailyHistory).sort().reverse();
  if (keys.length > 14) {
    keys.slice(14).forEach(k => delete dailyHistory[k]);
  }
}

// Note: Local file loading doesn't work on Vercel serverless
// All data is managed in-memory via dailyHistory + computeAllTimeStats()

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const userWallet = searchParams.get('user');
  
  try {
    const results = { btc: [], weather: [], weatherForecasts: {}, user: null, timestamp: new Date().toISOString(), dailyHistory: {}, localTrades: null };
    
    // Fetch weather forecasts
    results.weatherForecasts = await getWeatherForecasts();
    
    // Fetch BTC whales
    for (const whale of WHALES.btc) {
      const data = await getWalletData(whale.wallet);
      results.btc.push({ ...whale, ...data });
    }
    
    // Fetch Weather whales
    for (const whale of WHALES.weather) {
      const data = await getWalletData(whale.wallet);
      results.weather.push({ ...whale, ...data });
    }
    
    // Fetch user data if provided
    if (userWallet) {
      results.user = await getWalletData(userWallet);
      results.user.wallet = userWallet;
    }
    
    // Fetch recent resolved markets for results tracking
    try {
      const recentTrades = await fetchJSON('https://data-api.polymarket.com/trades?limit=50');
      const resolvedMarkets = recentTrades
        .filter(t => t.outcome_resolved)
        .slice(0, 20)
        .map(t => ({
          market: t.title,
          outcome: t.outcome,
          resolved: t.outcome_resolved,
          timestamp: t.timestamp
        }));
      results.resolvedMarkets = resolvedMarkets;
    } catch (e) {
      results.resolvedMarkets = [];
    }
    
    // Save daily snapshot for tracking
    const allWhalesStats = [...results.btc, ...results.weather].map(w => ({
      name: w.name,
      emoji: w.emoji,
      type: results.btc.includes(w) ? 'BTC' : 'Météo',
      wins: w.results?.wins || 0,
      losses: w.results?.losses || 0,
      winRate: w.results?.winRate || 0,
      profit: parseFloat(w.results?.totalProfit) || 0
    }));
    
    // Calculate category totals for daily snapshot
    const btcStats = results.btc.reduce((acc, w) => ({
      wins: acc.wins + (w.results?.wins || 0),
      losses: acc.losses + (w.results?.losses || 0),
      profit: acc.profit + (parseFloat(w.results?.totalProfit) || 0)
    }), { wins: 0, losses: 0, profit: 0 });
    
    const weatherStats = results.weather.reduce((acc, w) => ({
      wins: acc.wins + (w.results?.wins || 0),
      losses: acc.losses + (w.results?.losses || 0),
      profit: acc.profit + (parseFloat(w.results?.totalProfit) || 0)
    }), { wins: 0, losses: 0, profit: 0 });
    
    // Analyze strategies
    const strategies = analyzeStrategies(results.btc, results.weather);
    
    saveDailySnapshot(allWhalesStats, { btc: btcStats, weather: weatherStats }, strategies);
    
    // Return daily history
    results.dailyHistory = dailyHistory;
    
    // Compute all-time cumulative stats from dailyHistory
    results.allTimeStats = computeAllTimeStats();
    
    return Response.json(results);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
