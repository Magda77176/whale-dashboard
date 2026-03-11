#!/usr/bin/env node
/**
 * Whale Alert - Détection instantanée des nouveaux paris whale
 * Run toutes les 2 minutes via cron
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const WHALES = [
  // BTC/Crypto Whales (updated 14 Feb)
  { wallet: '0x1979ae6b7e6534de9c4539d0c205e582ca637c9d', name: 'Alpha', emoji: '🐋', type: 'BTC' },
  { wallet: '0x63ce342161250d705dc0b16df89036c8e5f9ba9a', name: 'Beta', emoji: '🦈', type: 'BTC' },
  { wallet: '0xd0d6053c3c37e727402d84c14069780d360993aa', name: 'Gamma', emoji: '🐬', type: 'BTC' },
  { wallet: '0x1d0034134e339a309700ff2d34e99fa2d48b0313', name: 'Delta', emoji: '🦑', type: 'BTC' },
  // Météo Whales (originaux)
  { wallet: '0x906f2454a777600aea6c506247566decef82371a', name: 'Alpha', emoji: '🌤️', type: 'Météo' },
  { wallet: '0x0e7fa09bf44514693b5ecc2420c50abc39b62015', name: 'Beta', emoji: '⛅', type: 'Météo' },
  // Météo Whales (nouveaux - 14 Feb)
  { wallet: '0x584eee598b341109592b985c1a253ab044fa090f', name: 'Delta', emoji: '🌦️', type: 'Météo' },
  { wallet: '0x594edb9112f526fa6a80b8f858a6379c8a2c1c11', name: 'Epsilon', emoji: '⛈️', type: 'Météo' },
  { wallet: '0xcd9d30094d5c30be701c6ce633013c0a5e8206b0', name: 'Zeta', emoji: '🌪️', type: 'Météo' },
  { wallet: '0x4ffe49ba2a4cae123536a8af4fda48faeb609f71', name: 'Eta', emoji: '🌈', type: 'Météo' },
  // VibeTrader - Scalper rentable +$20k/semaine (ajouté 15 Feb)
  { wallet: '0xcbbc5e035504421b084ad9248b660f6e9618b5d0', name: 'VibeTrader', emoji: '🎸', type: 'Météo' },
];

const STATE_FILE = path.join(__dirname, 'data', 'alert-state.json');
const MIN_ALERT_AMOUNT = 100; // Minimum $ pour alerter

// Cache prix crypto (refresh every 2 min)
let cryptoPrices = { btc: null, eth: null, sol: null, timestamp: 0 };

async function fetchCryptoPrices() {
  // Si cache récent (< 2 min), utiliser le cache
  if (Date.now() - cryptoPrices.timestamp < 120000 && cryptoPrices.btc) {
    return cryptoPrices;
  }
  
  try {
    // Binance API - gratuit, pas de clé
    const [btc, eth, sol] = await Promise.all([
      httpGet('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT'),
      httpGet('https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT'),
      httpGet('https://api.binance.com/api/v3/ticker/24hr?symbol=SOLUSDT')
    ]);
    
    cryptoPrices = {
      btc: {
        price: parseFloat(btc.lastPrice),
        change24h: parseFloat(btc.priceChangePercent),
        high24h: parseFloat(btc.highPrice),
        low24h: parseFloat(btc.lowPrice),
        volume24h: parseFloat(btc.volume)
      },
      eth: {
        price: parseFloat(eth.lastPrice),
        change24h: parseFloat(eth.priceChangePercent),
        high24h: parseFloat(eth.highPrice),
        low24h: parseFloat(eth.lowPrice)
      },
      sol: {
        price: parseFloat(sol.lastPrice),
        change24h: parseFloat(sol.priceChangePercent),
        high24h: parseFloat(sol.highPrice),
        low24h: parseFloat(sol.lowPrice)
      },
      timestamp: Date.now()
    };
    
    return cryptoPrices;
  } catch (e) {
    console.error('Failed to fetch crypto prices:', e.message);
    return cryptoPrices; // Return cached if available
  }
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch (e) {
    return { seenTrades: {}, lastCheck: 0 };
  }
}

function saveState(state) {
  const dir = path.dirname(STATE_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 10000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { resolve([]); }
      });
    }).on('error', reject);
  });
}

async function checkWhale(whale, state) {
  const trades = await httpGet(`https://data-api.polymarket.com/trades?user=${whale.wallet}&limit=15`);
  const newTrades = [];
  
  if (!Array.isArray(trades)) return newTrades;
  
  for (const trade of trades) {
    const tradeId = `${whale.wallet}-${trade.timestamp}-${trade.asset}`;
    if (!state.seenTrades[tradeId]) {
      state.seenTrades[tradeId] = true;
      const amount = trade.size * trade.price;
      if (amount >= MIN_ALERT_AMOUNT) {
        newTrades.push({
          whale,
          trade,
          amount
        });
      }
    }
  }
  
  return newTrades;
}

async function formatAlert(item) {
  const { whale, trade, amount } = item;
  const time = new Date(trade.timestamp * 1000).toLocaleTimeString('fr-FR', { 
    hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' 
  });
  const title = (trade.title || '').replace(/\s+/g, ' ').slice(0, 50);
  
  // Get price context
  const prices = await fetchCryptoPrices();
  const titleLower = title.toLowerCase();
  let priceInfo = '';
  
  if (titleLower.includes('bitcoin') && prices.btc) {
    const trend = prices.btc.change24h >= 0 ? '📈' : '📉';
    priceInfo = `\n💵 BTC: $${prices.btc.price.toFixed(0)} (${trend}${prices.btc.change24h.toFixed(1)}%)`;
  } else if (titleLower.includes('ethereum') && prices.eth) {
    const trend = prices.eth.change24h >= 0 ? '📈' : '📉';
    priceInfo = `\n💵 ETH: $${prices.eth.price.toFixed(0)} (${trend}${prices.eth.change24h.toFixed(1)}%)`;
  } else if (titleLower.includes('solana') && prices.sol) {
    const trend = prices.sol.change24h >= 0 ? '📈' : '📉';
    priceInfo = `\n💵 SOL: $${prices.sol.price.toFixed(0)} (${trend}${prices.sol.change24h.toFixed(1)}%)`;
  }
  
  return `${whale.emoji} **${whale.name} ${whale.type}** vient de parier!\n` +
         `💰 **$${amount.toFixed(0)}** ${trade.side} ${trade.outcome}\n` +
         `📍 ${title}${priceInfo}\n` +
         `🕐 ${time}`;
}

// Save trades to alerts log file with external correlations
async function saveToDailyFile(newTrades) {
  const today = new Date().toISOString().split('T')[0];
  const alertsFile = path.join(__dirname, 'data', 'daily', `${today}-alerts.json`);
  
  // Fetch crypto prices for correlation
  const prices = await fetchCryptoPrices();
  
  let alertsData;
  try {
    alertsData = JSON.parse(fs.readFileSync(alertsFile, 'utf8'));
  } catch (e) {
    alertsData = { 
      date: today, 
      alerts: [], 
      summary: { totalAlerts: 0, totalStake: 0 },
      marketContext: {},
      lastUpdate: null 
    };
  }
  
  // Add new alerts with correlation data
  newTrades.forEach(({ whale, trade, amount }) => {
    // Detect which asset this bet is about
    const title = (trade.title || '').toLowerCase();
    let assetPrice = null;
    let asset = null;
    
    if (title.includes('bitcoin') || title.includes('btc')) {
      asset = 'BTC';
      assetPrice = prices.btc;
    } else if (title.includes('ethereum') || title.includes('eth')) {
      asset = 'ETH';
      assetPrice = prices.eth;
    } else if (title.includes('solana') || title.includes('sol')) {
      asset = 'SOL';
      assetPrice = prices.sol;
    }
    
    alertsData.alerts.push({
      time: new Date(trade.timestamp * 1000).toISOString(),
      whale: whale.name,
      emoji: whale.emoji,
      type: whale.type,
      side: trade.side,
      outcome: trade.outcome,
      amount: amount.toFixed(2),
      title: trade.title,
      market: trade.slug,
      // NOUVELLES CORRELATIONS EXTERNES
      correlation: {
        asset: asset,
        priceAtBet: assetPrice?.price || null,
        change24h: assetPrice?.change24h || null,
        high24h: assetPrice?.high24h || null,
        low24h: assetPrice?.low24h || null,
        // Position dans le range 24h (0-100%)
        rangePosition: assetPrice ? 
          (((assetPrice.price - assetPrice.low24h) / (assetPrice.high24h - assetPrice.low24h)) * 100).toFixed(1) : null,
        // Trend: near high = bullish context, near low = bearish context
        context: assetPrice ? 
          (assetPrice.price > (assetPrice.high24h + assetPrice.low24h) / 2 ? 'BULLISH' : 'BEARISH') : null
      }
    });
    alertsData.summary.totalAlerts++;
    alertsData.summary.totalStake += amount;
  });
  
  // Update market context snapshot
  alertsData.marketContext = {
    btc: prices.btc,
    eth: prices.eth,
    sol: prices.sol,
    capturedAt: new Date().toISOString()
  };
  
  alertsData.lastUpdate = new Date().toISOString();
  
  // Ensure directory exists
  const dir = path.dirname(alertsFile);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  fs.writeFileSync(alertsFile, JSON.stringify(alertsData, null, 2));
  console.log(`ALERTS_LOG: ${newTrades.length} alerts saved with market correlation`);
}

async function main() {
  const state = loadState();
  const alerts = [];
  
  // Pre-fetch crypto prices for correlation
  await fetchCryptoPrices();
  
  for (const whale of WHALES) {
    try {
      const newTrades = await checkWhale(whale, state);
      alerts.push(...newTrades);
    } catch (e) {
      // Silently continue
    }
  }
  
  state.lastCheck = Date.now();
  saveState(state);
  
  if (alerts.length > 0) {
    // Save to daily file with correlations
    await saveToDailyFile(alerts);
    
    // NOUVEAU: Envoyer au copy-bot via le bridge
    try {
      const bridge = require('../polymarket-bot/trade-bridge.js');
      for (const alert of alerts) {
        bridge.pushTrade({
          whale: alert.whale.name,
          walletAddress: alert.whale.wallet,
          type: alert.whale.type,
          side: alert.trade.side,
          outcome: alert.trade.outcome,
          amount: alert.amount,
          title: alert.trade.title,
          market: alert.trade.slug,
          asset: alert.trade.asset,
          price: alert.trade.price,
          timestamp: alert.trade.timestamp,
          // Corrélations
          cryptoPrices: await fetchCryptoPrices()
        });
      }
      console.log('BRIDGE: ' + alerts.length + ' trades envoyés au copy-bot');
    } catch (e) {
      console.log('BRIDGE_ERROR: ' + e.message);
    }
    
    // Output alerts for the cron to pick up
    console.log('WHALE_ALERTS:' + alerts.length);
    for (const a of alerts) {
      console.log('---ALERT---');
      console.log(await formatAlert(a));
    }
    return alerts;
  } else {
    console.log('NO_NEW_TRADES');
    return [];
  }
}

main().catch(e => console.error('Error:', e.message));
