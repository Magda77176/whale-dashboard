#!/usr/bin/env node
/**
 * Update All-Time Whale Stats
 * Run daily after capture-daily.js to accumulate stats
 */

const fs = require('fs');
const path = require('path');

const ALLTIME_FILE = path.join(__dirname, 'data', 'all-time-stats.json');
const DAILY_DIR = path.join(__dirname, 'data', 'daily');

function loadAllTimeStats() {
  try {
    return JSON.parse(fs.readFileSync(ALLTIME_FILE, 'utf8'));
  } catch (e) {
    return {
      lastUpdated: null,
      startDate: new Date().toISOString().split('T')[0],
      whales: {},
      globalStats: {
        totalProfit: 0,
        totalWins: 0,
        totalLosses: 0,
        bestDay: null,
        daysTracked: 0
      }
    };
  }
}

function loadDailyStats(date) {
  try {
    const file = path.join(DAILY_DIR, `${date}.json`);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return null;
  }
}

function updateAllTimeStats(date) {
  const allTime = loadAllTimeStats();
  const daily = loadDailyStats(date);
  
  if (!daily) {
    console.log(`No daily stats found for ${date}`);
    return null;
  }
  
  // Check if this date was already processed
  if (allTime.lastProcessedDate === date) {
    console.log(`${date} already processed`);
    return allTime;
  }
  
  console.log(`Processing ${date}...`);
  
  let dayProfit = 0;
  let dayWins = 0;
  let dayLosses = 0;
  
  // Process each trade from daily file
  if (daily.trades) {
    daily.trades.forEach(trade => {
      // We'd need resolved status to know wins/losses
      // For now, just track the volume
    });
  }
  
  // If we have summary data
  if (daily.summary) {
    dayProfit = daily.summary.totalStake || 0;
  }
  
  // Update global stats
  allTime.globalStats.daysTracked++;
  allTime.lastUpdated = new Date().toISOString();
  allTime.lastProcessedDate = date;
  
  // Save
  fs.writeFileSync(ALLTIME_FILE, JSON.stringify(allTime, null, 2));
  console.log(`Updated all-time stats with ${date}`);
  
  return allTime;
}

function getYesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().split('T')[0];
}

// Run
const targetDate = process.argv[2] || getYesterday();
const result = updateAllTimeStats(targetDate);

if (result) {
  console.log('\n📊 All-Time Stats:');
  console.log(`Days tracked: ${result.globalStats.daysTracked}`);
  console.log(`Total profit: $${result.globalStats.totalProfit}`);
  console.log(`Whales: ${Object.keys(result.whales).length}`);
}
