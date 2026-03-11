/**
 * 📊 Capture Results
 * Enregistre CHAQUE win/loss des whales dans la mémoire
 * Run: toutes les heures ou après chaque résolution
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const RESULTS_DIR = path.join(__dirname, 'data', 'results');
const MEMORY_FILE = '/home/node/openclaw/memory/whale-results-history.json';

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 15000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { resolve(null); }
      });
    }).on('error', reject);
  });
}

// Charger l'historique existant
function loadHistory() {
  try {
    return JSON.parse(fs.readFileSync(MEMORY_FILE, 'utf8'));
  } catch (e) {
    return {
      lastUpdate: null,
      totalRecorded: 0,
      whales: {},
      dailyResults: {}
    };
  }
}

// Sauvegarder l'historique
function saveHistory(history) {
  // Créer le dossier si nécessaire
  const dir = path.dirname(MEMORY_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(history, null, 2));
}

async function captureResults() {
  console.log('📊 Capture des résultats whales...\n');
  
  const history = loadHistory();
  const today = new Date().toISOString().split('T')[0];
  
  // Fetch dashboard data
  const data = await httpGet('https://whale-dashboard-ivory.vercel.app/api/whales');
  if (!data) {
    console.log('❌ Impossible de récupérer les données');
    return;
  }
  
  let newResults = 0;
  
  // Process BTC whales
  for (const whale of [...(data.btc || []), ...(data.weather || [])]) {
    const whaleId = whale.wallet || whale.name;
    
    if (!history.whales[whaleId]) {
      history.whales[whaleId] = {
        name: whale.name,
        type: whale.emoji?.includes('🌤') || whale.emoji?.includes('⛈') ? 'Weather' : 'BTC',
        results: [],
        stats: { wins: 0, losses: 0, profit: 0 }
      };
    }
    
    // Capturer les résultats résolus
    if (whale.results?.resolved) {
      for (const result of whale.results.resolved) {
        // Créer un ID unique pour ce résultat
        const resultId = `${whaleId}-${result.title}-${result.outcome}`;
        
        // Vérifier si déjà enregistré
        const existing = history.whales[whaleId].results.find(r => r.id === resultId);
        if (existing) continue;
        
        // Nouveau résultat !
        const newResult = {
          id: resultId,
          date: today,
          capturedAt: new Date().toISOString(),
          title: result.title,
          outcome: result.outcome,
          won: result.won,
          value: parseFloat(result.value) || 0,
          type: result.type || 'unknown',
          time: result.time || null,
          market: result.market || null
        };
        
        history.whales[whaleId].results.push(newResult);
        
        // Update stats
        if (result.won) {
          history.whales[whaleId].stats.wins++;
          history.whales[whaleId].stats.profit += newResult.value;
        } else {
          history.whales[whaleId].stats.losses++;
          history.whales[whaleId].stats.profit -= newResult.value;
        }
        
        newResults++;
        
        const emoji = result.won ? '✅' : '❌';
        console.log(`${emoji} ${whale.name}: ${result.outcome} - $${newResult.value.toFixed(0)} (${result.won ? 'WIN' : 'LOSS'})`);
      }
    }
    
    // Update whale global stats from API
    if (whale.results) {
      history.whales[whaleId].apiStats = {
        wins: whale.results.wins,
        losses: whale.results.losses,
        winRate: whale.results.winRate,
        totalProfit: whale.results.totalProfit
      };
    }
  }
  
  // Update daily summary
  if (!history.dailyResults[today]) {
    history.dailyResults[today] = { wins: 0, losses: 0, profit: 0, trades: [] };
  }
  
  history.lastUpdate = new Date().toISOString();
  history.totalRecorded += newResults;
  
  saveHistory(history);
  
  console.log(`\n💾 ${newResults} nouveaux résultats enregistrés`);
  console.log(`📊 Total historique: ${history.totalRecorded} résultats`);
  
  // Sauvegarder aussi un snapshot quotidien
  const dailyFile = path.join(RESULTS_DIR, `${today}-results.json`);
  if (!fs.existsSync(RESULTS_DIR)) fs.mkdirSync(RESULTS_DIR, { recursive: true });
  
  const dailySnapshot = {
    date: today,
    capturedAt: new Date().toISOString(),
    whales: Object.entries(history.whales).map(([id, w]) => ({
      name: w.name,
      type: w.type,
      todayResults: w.results.filter(r => r.date === today).map(r => ({
        ...r,
        time: r.time,
        market: r.market
      })),
      stats: w.apiStats
    }))
  };
  
  fs.writeFileSync(dailyFile, JSON.stringify(dailySnapshot, null, 2));
  console.log(`📁 Snapshot quotidien: ${dailyFile}`);
  
  return history;
}

// Run
captureResults();
