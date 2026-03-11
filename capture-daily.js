#!/usr/bin/env node
/**
 * Daily Whale Trades Capture
 * Run at end of day to save whale trades for historical tracking
 */

const fs = require('fs');
const https = require('https');
const path = require('path');

const WHALES = {
  btc: [
    { wallet: '0x1979ae6b7e6534de9c4539d0c205e582ca637c9d', name: 'BTC Alpha', emoji: '🐋' },
    { wallet: '0xe041d09715148a9a4a7a881a5580da2c0701f2e5', name: 'BTC Beta', emoji: '🦈' },
    { wallet: '0x63ce342161250d705dc0b16df89036c8e5f9ba9a', name: 'BTC Gamma', emoji: '🐬' },
  ],
  weather: [
    { wallet: '0x906f2454a777600aea6c506247566decef82371a', name: 'Météo Alpha', emoji: '🌤️' },
    { wallet: '0x0e7fa09bf44514693b5ecc2420c50abc39b62015', name: 'Météo Beta', emoji: '⛅' },
    { wallet: '0x62e128f31c3e5a64a1829a272066edc54fd14e25', name: 'Météo Gamma', emoji: '🌧️' },
  ]
};

const DATA_DIR = path.join(__dirname, 'data', 'daily');

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve([]);
        }
      });
    }).on('error', reject);
  });
}

async function captureWhaleTrades(date) {
  const dateStr = date || new Date().toISOString().split('T')[0];
  const dayStart = new Date(dateStr + 'T00:00:00Z').getTime() / 1000;
  const dayEnd = new Date(dateStr + 'T23:59:59Z').getTime() / 1000;
  
  console.log(`\n📊 Capturing whale trades for ${dateStr}`);
  console.log(`Period: ${new Date(dayStart * 1000).toISOString()} to ${new Date(dayEnd * 1000).toISOString()}`);
  
  const dailyData = {
    date: dateStr,
    capturedAt: new Date().toISOString(),
    whales: {},
    summary: {
      totalTrades: 0,
      totalStake: 0,
      btc: { trades: 0, stake: 0 },
      weather: { trades: 0, stake: 0 }
    }
  };
  
  // Process all whales
  for (const [category, whales] of Object.entries(WHALES)) {
    for (const whale of whales) {
      console.log(`\nFetching ${whale.emoji} ${whale.name}...`);
      
      const trades = await fetchJSON(
        `https://data-api.polymarket.com/trades?user=${whale.wallet}&limit=1000`
      );
      
      // Filter trades for the target date
      const dayTrades = trades.filter(t => t.timestamp >= dayStart && t.timestamp < dayEnd);
      
      let totalStake = 0;
      const formattedTrades = dayTrades.map(t => {
        const stake = t.size * t.price;
        totalStake += stake;
        return {
          time: new Date(t.timestamp * 1000).toISOString(),
          side: t.side,
          outcome: t.outcome,
          stake: stake.toFixed(2),
          title: t.title,
          market: t.slug
        };
      });
      
      dailyData.whales[whale.wallet] = {
        name: whale.name,
        emoji: whale.emoji,
        category,
        tradesCount: dayTrades.length,
        totalStake: totalStake.toFixed(2),
        trades: formattedTrades
      };
      
      dailyData.summary.totalTrades += dayTrades.length;
      dailyData.summary.totalStake += totalStake;
      dailyData.summary[category].trades += dayTrades.length;
      dailyData.summary[category].stake += totalStake;
      
      console.log(`  Found ${dayTrades.length} trades, $${totalStake.toFixed(2)} stake`);
    }
  }
  
  // Ensure data directory exists
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  
  // Save to file
  const filename = path.join(DATA_DIR, `${dateStr}.json`);
  fs.writeFileSync(filename, JSON.stringify(dailyData, null, 2));
  console.log(`\n✅ Saved to ${filename}`);
  
  console.log('\n📈 Summary:');
  console.log(`  Total trades: ${dailyData.summary.totalTrades}`);
  console.log(`  Total stake: $${dailyData.summary.totalStake.toFixed(2)}`);
  console.log(`  BTC: ${dailyData.summary.btc.trades} trades, $${dailyData.summary.btc.stake.toFixed(2)}`);
  console.log(`  Weather: ${dailyData.summary.weather.trades} trades, $${dailyData.summary.weather.stake.toFixed(2)}`);
  
  return dailyData;
}

// Run if called directly
if (require.main === module) {
  const targetDate = process.argv[2]; // Optional: YYYY-MM-DD
  captureWhaleTrades(targetDate).catch(console.error);
}

module.exports = { captureWhaleTrades };
