#!/usr/bin/env node
/**
 * Scanner pour trouver de nouveaux whales météo sur Polymarket
 */

const https = require('https');

// Wallets déjà connus
const KNOWN_WHALES = [
  '0x906f2454a777600aea6c506247566decef82371a',
  '0x0e7fa09bf44514693b5ecc2420c50abc39b62015',
  '0x584eee598b341109592b985c1a253ab044fa090f',
  '0x594edb9112f526fa6a80b8f858a6379c8a2c1c11',
  '0xcd9d30094d5c30be701c6ce633013c0a5e8206b0',
  '0x4ffe49ba2a4cae123536a8af4fda48faeb609f71'
];

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'WhaleScanner/1.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } 
        catch { reject(new Error('Invalid JSON')); }
      });
    }).on('error', reject);
  });
}

async function scanWallet(address) {
  try {
    const positions = await httpGet(`https://gamma-api.polymarket.com/positions?user=${address}`);
    const weatherPositions = positions.filter(p => 
      /temperature|weather|highest|°F|°C/i.test(p.question || p.title || '')
    );
    return {
      address,
      totalPositions: positions.length,
      weatherPositions: weatherPositions.length,
      weatherValue: weatherPositions.reduce((sum, p) => sum + (parseFloat(p.currentValue) || 0), 0)
    };
  } catch (e) {
    return { address, error: e.message };
  }
}

async function main() {
  console.log('🐋 Scanner Whales Météo\n');
  
  // Méthode: Vérifier les profils connus qui pourraient avoir d'autres positions
  for (const addr of KNOWN_WHALES) {
    const result = await scanWallet(addr);
    console.log(`${addr.substring(0,10)}... | Weather: ${result.weatherPositions || 0} pos | $${(result.weatherValue || 0).toFixed(0)}`);
    await new Promise(r => setTimeout(r, 500)); // Rate limit
  }
  
  console.log('\n✅ Pour trouver NOUVEAUX whales:');
  console.log('1. Va sur un marché météo Polymarket');
  console.log('2. Regarde "Positions" ou "Activity"');
  console.log('3. Note les gros parieurs (>$500)');
  console.log('4. Ajoute leurs adresses ici');
}

main().catch(console.error);
