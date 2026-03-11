const https = require('https');
const fs = require('fs');

const MEMORY_FILE = '/home/node/openclaw/memory/whale-results-history.json';
const RESULTS_DIR = '/home/node/openclaw/projects/whale-dashboard/data/results';

async function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 30000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { resolve(null); }
      });
    }).on('error', reject);
  });
}

async function enrichTimes() {
  console.log('🔄 Enriching results with bet times...');
  
  const data = await httpGet('https://whale-dashboard-ivory.vercel.app/api/whales');
  if (!data) return console.log('❌ Failed to fetch API');
  
  // Build time lookup from API
  const timeLookup = {};
  for (const whale of [...(data.btc || []), ...(data.weather || [])]) {
    if (whale.results?.resolved) {
      for (const r of whale.results.resolved) {
        const key = `${r.title}-${r.outcome}`;
        if (r.time) timeLookup[key] = r.time;
      }
    }
  }
  
  console.log(`Found ${Object.keys(timeLookup).length} times in API`);
  
  // Update history file
  const history = JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
  let updated = 0;
  
  for (const [walletId, whale] of Object.entries(history.whales)) {
    for (const result of whale.results) {
      if (!result.time) {
        const key = `${result.title}-${result.outcome}`;
        if (timeLookup[key]) {
          result.time = timeLookup[key];
          updated++;
        }
      }
    }
  }
  
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(history, null, 2));
  console.log(`✅ Updated ${updated} results with times`);
  
  // Re-export daily snapshot
  const today = new Date().toISOString().split('T')[0];
  const dailySnapshot = {
    date: today,
    capturedAt: new Date().toISOString(),
    whales: Object.entries(history.whales).map(([id, w]) => ({
      name: w.name,
      type: w.type,
      todayResults: w.results.filter(r => r.date === today),
      stats: w.apiStats
    }))
  };
  fs.writeFileSync(`${RESULTS_DIR}/${today}-results.json`, JSON.stringify(dailySnapshot, null, 2));
  console.log('📁 Updated daily snapshot');
}

enrichTimes();
