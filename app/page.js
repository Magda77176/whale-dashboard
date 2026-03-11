'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

// Mobile-first responsive styles
const styles = {
  container: { maxWidth: '1400px', margin: '0 auto', padding: '10px' },
  header: { textAlign: 'center', marginBottom: '20px' },
  title: { fontSize: '1.5rem', margin: '0 0 5px 0' },
  subtitle: { color: '#888', margin: 0, fontSize: '0.85rem' },
  grid: { display: 'grid', gridTemplateColumns: '1fr', gap: '15px' },
  card: { backgroundColor: '#1a1a1a', borderRadius: '12px', padding: '15px', border: '1px solid #333' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' },
  cardTitle: { margin: 0, fontSize: '1rem' },
  badge: { padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold' },
  badgeGreen: { backgroundColor: '#0f5132', color: '#75b798' },
  badgeBlue: { backgroundColor: '#084298', color: '#6ea8fe' },
  badgeYellow: { backgroundColor: '#664d03', color: '#ffda6a' },
  stat: { display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #333' },
  statLabel: { color: '#888', fontSize: '0.85rem' },
  statValue: { fontWeight: 'bold', fontSize: '1rem' },
  tradeList: { maxHeight: '150px', overflowY: 'auto' },
  trade: { padding: '6px 0', borderBottom: '1px solid #222', fontSize: '0.8rem' },
  tradeBuy: { color: '#75b798' },
  tradeSell: { color: '#ea868f' },
  input: { width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #333', backgroundColor: '#111', color: '#fff', fontSize: '16px', marginBottom: '10px' },
  button: { padding: '10px 20px', borderRadius: '8px', border: 'none', backgroundColor: '#0d6efd', color: '#fff', fontSize: '1rem', cursor: 'pointer', width: '100%' },
  positionRow: { display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #222', flexWrap: 'wrap', gap: '5px' },
  outcome: { padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem' },
  outcomeUp: { backgroundColor: '#0f5132', color: '#75b798' },
  outcomeDown: { backgroundColor: '#842029', color: '#ea868f' },
  refresh: { padding: '8px 12px', borderRadius: '6px', border: '1px solid #333', backgroundColor: 'transparent', color: '#888', cursor: 'pointer' },
  timestamp: { color: '#666', fontSize: '0.75rem', textAlign: 'center', marginTop: '15px' },
  loading: { textAlign: 'center', padding: '40px', color: '#888' },
  userSection: { marginTop: '20px', padding: '15px', backgroundColor: '#1a1a2e', borderRadius: '12px', border: '1px solid #4a4a6a' },
  sectionTitle: { fontSize: '1.2rem', marginBottom: '15px', borderBottom: '2px solid #4a4a6a', paddingBottom: '8px' }
};

// Convert ET time to Paris time (add 6 hours)
const toParisTime = (etTime) => {
  if (!etTime) return etTime;
  const match = etTime.match(/(\d{1,2})(?::(\d{2}))?([AP]M)/i);
  if (!match) return etTime;
  
  let hours = parseInt(match[1]);
  const minutes = match[2] || '00';
  const ampm = match[3].toUpperCase();
  
  if (ampm === 'PM' && hours !== 12) hours += 12;
  if (ampm === 'AM' && hours === 12) hours = 0;
  
  hours = (hours + 6) % 24;
  return `${hours}h${minutes !== '00' ? minutes : ''}`;
};

// Format trade time to show when whale placed the bet
const formatTradeTime = (timeStr) => {
  if (!timeStr) return '';
  const d = new Date(timeStr);
  const h = d.getUTCHours().toString().padStart(2, '0');
  const m = d.getUTCMinutes().toString().padStart(2, '0');
  return `${h}:${m} UTC`;
};

// Format market title to show duration clearly (keep ET times)
// Can pass slug (market) to extract duration from it
const formatTitle = (title, slug) => {
  if (!title) return title;
  
  // Extract crypto name
  const cryptoMatch = title.match(/^(Bitcoin|Ethereum|Solana|XRP|BTC|ETH|SOL)/i);
  const crypto = cryptoMatch ? cryptoMatch[1] : '';
  const cryptoShort = { 'Bitcoin': 'BTC', 'Ethereum': 'ETH', 'Solana': 'SOL', 'XRP': 'XRP' }[crypto] || crypto;
  
  // Try to get duration from slug first (most reliable)
  // Slugs like: btc-updown-5m-xxx, eth-updown-15m-xxx, btc-updown-4h-xxx
  let durationFromSlug = '';
  if (slug) {
    const slugDuration = slug.match(/-(\d+)(m|h)-/i);
    if (slugDuration) {
      const val = parseInt(slugDuration[1]);
      const unit = slugDuration[2].toLowerCase();
      if (unit === 'm') durationFromSlug = `${val}min`;
      else if (unit === 'h') durationFromSlug = `${val}h`;
    }
  }
  
  // Check if title has time range (e.g., "5:45PM-5:50PM ET")
  const rangeMatch = title.match(/(\d{1,2}):?(\d{2})?([AP]M)-(\d{1,2}):?(\d{2})?([AP]M)\s*ET/i);
  if (rangeMatch) {
    const startTime = `${rangeMatch[1]}${rangeMatch[2] ? ':'+rangeMatch[2] : ''}${rangeMatch[3]}`;
    const endTime = `${rangeMatch[4]}${rangeMatch[5] ? ':'+rangeMatch[5] : ''}${rangeMatch[6]}`;
    
    // Calculate duration from time range
    let startH = parseInt(rangeMatch[1]);
    let endH = parseInt(rangeMatch[4]);
    const startM = parseInt(rangeMatch[2]) || 0;
    const endM = parseInt(rangeMatch[5]) || 0;
    if (rangeMatch[3].toUpperCase() === 'PM' && startH !== 12) startH += 12;
    if (rangeMatch[6].toUpperCase() === 'PM' && endH !== 12) endH += 12;
    if (rangeMatch[3].toUpperCase() === 'AM' && startH === 12) startH = 0;
    if (rangeMatch[6].toUpperCase() === 'AM' && endH === 12) endH = 0;
    const durationMin = (endH * 60 + endM) - (startH * 60 + startM);
    
    let durationStr = durationFromSlug; // Prefer slug if available
    if (!durationStr) {
      if (durationMin === 5) durationStr = '5min';
      else if (durationMin === 15) durationStr = '15min';
      else if (durationMin === 60) durationStr = '1h';
      else if (durationMin === 240) durationStr = '4h';
      else if (durationMin > 0) durationStr = `${durationMin}min`;
    }
    
    return `${cryptoShort} ${startTime}-${endTime} ET (${durationStr})`;
  }
  
  // Single time (e.g., "5PM ET") - use slug duration or default to 1h
  const singleMatch = title.match(/(\d{1,2})([AP]M)\s*ET/i);
  if (singleMatch) {
    const time = `${singleMatch[1]}${singleMatch[2]}`;
    const durationStr = durationFromSlug || '1h'; // Default 1h for hourly markets
    return `${cryptoShort} ${time} ET (${durationStr})`;
  }
  
  // Fallback: return shortened title
  return title.replace('Up or Down - ', '').replace('February ', 'Feb ');
};

function WhaleCard({ whale, type }) {
  const value = type === 'btc' ? whale.btcValue : whale.weatherValue;
  const badgeStyle = type === 'btc' ? styles.badgeBlue : styles.badgeYellow;
  const results = whale.results || { wins: 0, losses: 0, winRate: 0, totalProfit: '0', resolved: [] };
  const profitNum = parseFloat(results.totalProfit) || 0;
  
  return (
    <div style={styles.card}>
      <div style={styles.cardHeader}>
        <h3 style={styles.cardTitle}>{whale.emoji} {whale.name}</h3>
        <span style={{...styles.badge, ...badgeStyle}}>${value?.toFixed(0) || 0}</span>
      </div>
      
      {/* Results Summary - Compact */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        marginBottom: '10px',
        padding: '8px',
        backgroundColor: '#0d1117',
        borderRadius: '6px',
        fontSize: '0.75rem'
      }}>
        <span style={{color: '#75b798'}}>{results.wins}✅</span>
        <span style={{color: '#ea868f'}}>{results.losses}❌</span>
        <span style={{color: results.winRate >= 50 ? '#75b798' : '#ea868f'}}>{results.winRate}%</span>
        <span style={{color: profitNum >= 0 ? '#75b798' : '#ea868f', fontWeight: 'bold'}}>
          {profitNum >= 0 ? '+' : ''}${Math.abs(profitNum).toFixed(0)}
        </span>
      </div>
      
      {/* Recent Resolved */}
      {results.resolved?.length > 0 && (
        <>
          <h4 style={{marginTop: '10px', marginBottom: '6px', color: '#6c63ff', fontSize: '0.8rem'}}>📊 Résultats Récents</h4>
          <div style={{maxHeight: '150px', overflowY: 'auto'}}>
            {results.resolved.slice(0, 3).map((r, i) => (
              <div key={i} style={{
                padding: '6px 8px',
                marginBottom: '4px',
                backgroundColor: r.won ? 'rgba(117, 183, 152, 0.15)' : 'rgba(234, 134, 143, 0.15)',
                borderRadius: '6px',
                borderLeft: `3px solid ${r.won ? '#75b798' : '#ea868f'}`
              }}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                  <span style={{fontWeight: 'bold', fontSize: '0.75rem', color: r.won ? '#75b798' : '#ea868f'}}>
                    {r.won ? '✅' : '❌'} {r.outcome}
                  </span>
                  <span style={{color: r.won ? '#75b798' : '#ea868f', fontWeight: 'bold', fontSize: '0.85rem'}}>
                    {r.won ? '+' : '-'}${r.value}
                  </span>
                </div>
                <div style={{fontSize: '0.7rem', color: '#aaa', lineHeight: '1.2', marginTop: '2px', display: 'flex', justifyContent: 'space-between'}}>
                  <span>{formatTitle(r.title, r.market)}</span>
                  {r.time && <span style={{color: '#6c757d', marginLeft: '5px'}}>🕐{formatTradeTime(r.time)}</span>}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      
      <h4 style={{marginTop: '12px', marginBottom: '8px', color: '#888', fontSize: '0.8rem'}}>📍 Positions Actives</h4>
      {whale.activePositions?.map((p, i) => {
        const invested = p.size * p.price; // Coût d'achat
        const multiplier = p.price > 0 ? (1 / p.price).toFixed(1) : '?';
        const potentialWin = p.size; // Si gagné, reçoit size * $1
        return (
          <div key={i} style={{
            padding: '8px',
            marginBottom: '6px',
            backgroundColor: '#161b22',
            borderRadius: '6px',
            borderLeft: `3px solid ${p.outcome === 'Up' || p.outcome === 'Yes' ? '#75b798' : '#ea868f'}`
          }}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px'}}>
              <span style={{
                padding: '2px 6px',
                borderRadius: '4px',
                fontSize: '0.7rem',
                fontWeight: 'bold',
                backgroundColor: p.outcome === 'Up' || p.outcome === 'Yes' ? '#0f5132' : '#842029',
                color: p.outcome === 'Up' || p.outcome === 'Yes' ? '#75b798' : '#ea868f'
              }}>
                {p.outcome}
              </span>
              <div style={{textAlign: 'right'}}>
                <span style={{fontWeight: 'bold', fontSize: '0.85rem', color: '#6ea8fe'}}>${invested?.toFixed(0)}</span>
                <span style={{color: '#ffd700', fontWeight: 'bold', fontSize: '0.85rem', marginLeft: '8px'}}>×{multiplier}</span>
              </div>
            </div>
            <div style={{fontSize: '0.75rem', color: '#ccc', lineHeight: '1.3', wordBreak: 'break-word'}}>
              {formatTitle(p.title, p.market)}
            </div>
            <div style={{fontSize: '0.7rem', color: '#888', marginTop: '3px', display: 'flex', justifyContent: 'space-between'}}>
              <span>Gain si ✅: <span style={{color: '#75b798', fontWeight: 'bold'}}>${potentialWin?.toFixed(0)}</span></span>
              {p.time && <span style={{color: '#6c757d'}}>🕐 {formatTradeTime(p.time)}</span>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function UserDashboard({ data, wallet }) {
  if (!data) return null;
  
  const totalValue = (data.btcValue || 0) + (data.weatherValue || 0);
  
  return (
    <div style={styles.userSection}>
      <h2 style={styles.sectionTitle}>💼 Mon Portefeuille</h2>
      
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '15px', marginBottom: '20px'}}>
        <div style={{...styles.card, textAlign: 'center'}}>
          <div style={{color: '#888', fontSize: '0.9rem'}}>Total</div>
          <div style={{fontSize: '1.8rem', fontWeight: 'bold', color: '#75b798'}}>${totalValue.toFixed(2)}</div>
        </div>
        <div style={{...styles.card, textAlign: 'center'}}>
          <div style={{color: '#888', fontSize: '0.9rem'}}>Crypto</div>
          <div style={{fontSize: '1.8rem', fontWeight: 'bold', color: '#6ea8fe'}}>${data.btcValue?.toFixed(2) || 0}</div>
        </div>
        <div style={{...styles.card, textAlign: 'center'}}>
          <div style={{color: '#888', fontSize: '0.9rem'}}>Weather</div>
          <div style={{fontSize: '1.8rem', fontWeight: 'bold', color: '#ffda6a'}}>${data.weatherValue?.toFixed(2) || 0}</div>
        </div>
        <div style={{...styles.card, textAlign: 'center'}}>
          <div style={{color: '#888', fontSize: '0.9rem'}}>Positions</div>
          <div style={{fontSize: '1.8rem', fontWeight: 'bold'}}>{data.totalPositions || 0}</div>
        </div>
      </div>
      
      <div style={styles.grid}>
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📊 Mes Positions Actives</h3>
          {data.activePositions?.map((p, i) => (
            <div key={i} style={styles.positionRow}>
              <span style={{...styles.outcome, ...(p.outcome === 'Up' || p.outcome === 'Yes' ? styles.outcomeUp : styles.outcomeDown)}}>
                {p.outcome}
              </span>
              <span style={{flex: 1, marginLeft: '10px', fontSize: '0.85rem'}}>{formatTitle(p.title, p.market)}</span>
              <span style={{fontWeight: 'bold'}}>${p.value?.toFixed(2)}</span>
            </div>
          ))}
          {(!data.activePositions || data.activePositions.length === 0) && (
            <div style={{color: '#666', padding: '20px', textAlign: 'center'}}>Aucune position active</div>
          )}
        </div>
        
        <div style={styles.card}>
          <h3 style={styles.cardTitle}>📈 Mes Derniers Trades</h3>
          {data.recentTrades?.map((t, i) => (
            <div key={i} style={styles.trade}>
              <span style={t.side === 'BUY' ? styles.tradeBuy : styles.tradeSell}>{t.side}</span>
              {' '}${t.amount} - {formatTitle(t.title, t.market)}
              <div style={{fontSize: '0.75rem', color: '#666'}}>{new Date(t.time).toLocaleString()}</div>
            </div>
          ))}
          {(!data.recentTrades || data.recentTrades.length === 0) && (
            <div style={{color: '#666', padding: '20px', textAlign: 'center'}}>Aucun trade récent</div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Home() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userWallet, setUserWallet] = useState('');
  const [inputWallet, setInputWallet] = useState('');
  const [lastUpdate, setLastUpdate] = useState(null);
  const [whaleCount, setWhaleCount] = useState(3); // Slider: 1-8 whales to show

  const fetchData = async (wallet = '', isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);
    
    try {
      const url = wallet ? `/api/whales?user=${wallet}&t=${Date.now()}` : `/api/whales?t=${Date.now()}`;
      const res = await fetch(url, { cache: 'no-store' });
      const json = await res.json();
      setData(json);
      setLastUpdate(new Date());
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(userWallet), 60000); // Refresh every minute
    return () => clearInterval(interval);
  }, [userWallet]);

  const handleRefresh = () => {
    fetchData(userWallet, true);
  };

  const handleAddWallet = () => {
    if (inputWallet.startsWith('0x')) {
      setUserWallet(inputWallet);
      fetchData(inputWallet);
    }
  };

  if (loading && !data) {
    return <div style={styles.loading}>🐋 Chargement des whales...</div>;
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>🐋 Whale Tracker</h1>
        <p style={styles.subtitle}>Copy-Trading Polymarket</p>
        <Link href="/tracking" style={{
          display: 'inline-block',
          marginTop: '10px',
          padding: '8px 16px',
          backgroundColor: '#6c63ff',
          color: '#fff',
          borderRadius: '8px',
          textDecoration: 'none',
          fontSize: '0.9rem',
          fontWeight: 'bold'
        }}>
          📊 Suivi Détaillé par Whale
        </Link>
      </header>
      
      {/* Big Refresh Button */}
      <button 
        onClick={handleRefresh}
        disabled={refreshing}
        style={{
          width: '100%',
          padding: '15px',
          marginBottom: '15px',
          borderRadius: '10px',
          border: 'none',
          backgroundColor: refreshing ? '#333' : '#6c63ff',
          color: '#fff',
          fontSize: '1rem',
          fontWeight: 'bold',
          cursor: refreshing ? 'wait' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '10px'
        }}
      >
        {refreshing ? (
          <>⏳ Mise à jour...</>
        ) : (
          <>🔄 Mettre à jour les paris</>
        )}
      </button>
      
      {/* Whale Count Slider */}
      <div style={{
        backgroundColor: '#1a1a2e',
        borderRadius: '10px',
        padding: '15px',
        marginBottom: '15px'
      }}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px'}}>
          <span style={{color: '#888', fontSize: '0.9rem'}}>🐋 Whales à suivre</span>
          <span style={{
            backgroundColor: '#6c63ff',
            color: '#fff',
            padding: '4px 12px',
            borderRadius: '20px',
            fontWeight: 'bold',
            fontSize: '1rem'
          }}>{Math.min(whaleCount, 4)} BTC + {whaleCount} Météo</span>
        </div>
        <input 
          type="range" 
          min="1" 
          max="8" 
          value={whaleCount}
          onChange={(e) => setWhaleCount(Number(e.target.value))}
          style={{
            width: '100%',
            height: '8px',
            borderRadius: '4px',
            appearance: 'none',
            background: `linear-gradient(to right, #6c63ff 0%, #6c63ff ${(whaleCount-1)*16.67}%, #333 ${(whaleCount-1)*16.67}%, #333 100%)`,
            cursor: 'pointer'
          }}
        />
        <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#666', marginTop: '5px'}}>
          <span>1</span>
          <span>3</span>
          <span>5</span>
          <span>Tous (7)</span>
        </div>
        <div style={{marginTop: '10px', fontSize: '0.8rem', color: '#888', textAlign: 'center'}}>
          💰 BTC: $237k (4) | Météo: $462k (7) → 🌈Eta $389k 🔥
        </div>
      </div>

      {/* User Wallet Input */}
      <div style={{...styles.card, marginBottom: '30px'}}>
        <h3 style={{marginTop: 0}}>👤 Ajouter mon wallet Polymarket</h3>
        <div style={{display: 'flex', gap: '10px'}}>
          <input 
            style={{...styles.input, flex: 1, marginBottom: 0}}
            placeholder="0x..." 
            value={inputWallet}
            onChange={(e) => setInputWallet(e.target.value)}
          />
          <button style={{...styles.button, width: 'auto'}} onClick={handleAddWallet}>
            Suivre
          </button>
        </div>
      </div>

      {/* User Dashboard */}
      {data?.user && <UserDashboard data={data.user} wallet={userWallet} />}

      {/* BTC Whales - Horizontal Slider */}
      <h2 style={styles.sectionTitle}>🪙 Bitcoin Whales ({Math.min(whaleCount, data?.btc?.length || 0)})</h2>
      <div style={{
        display: 'flex',
        overflowX: 'auto',
        gap: '10px',
        paddingBottom: '10px',
        scrollSnapType: 'x mandatory',
        WebkitOverflowScrolling: 'touch'
      }}>
        {data?.btc?.slice(0, whaleCount).map((whale, i) => (
          <div key={i} style={{minWidth: 'calc(100vw - 40px)', maxWidth: '350px', flex: '0 0 auto', scrollSnapAlign: 'start'}}>
            <WhaleCard whale={whale} type="btc" />
          </div>
        ))}
      </div>

      {/* Weather Whales - Horizontal Slider */}
      <h2 style={{...styles.sectionTitle, marginTop: '20px'}}>🌤️ Météo Whales ({Math.min(whaleCount, data?.weather?.length || 0)})</h2>
      <div style={{
        display: 'flex',
        overflowX: 'auto',
        gap: '10px',
        paddingBottom: '10px',
        scrollSnapType: 'x mandatory',
        WebkitOverflowScrolling: 'touch'
      }}>
        {data?.weather?.slice(0, whaleCount).map((whale, i) => (
          <div key={i} style={{minWidth: 'calc(100vw - 40px)', maxWidth: '350px', flex: '0 0 auto', scrollSnapAlign: 'start'}}>
            <WhaleCard whale={whale} type="weather" />
          </div>
        ))}
      </div>

      {/* Copy Trading Simulation */}
      <CopySimulator 
        btcWhales={(data?.btc || []).slice(0, whaleCount)} 
        weatherWhales={(data?.weather || []).slice(0, whaleCount)} 
        weatherForecasts={data?.weatherForecasts || {}}
        dailyHistory={data?.dailyHistory || {}}
      />

      {/* All-Time Ranking */}
      {data?.allTimeStats && (
        <div style={{
          marginTop: '20px',
          padding: '20px',
          backgroundColor: '#0d1117',
          borderRadius: '12px',
          border: '2px solid #ffd700'
        }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '15px',
            borderBottom: '2px solid #ffd700',
            paddingBottom: '10px'
          }}>
            <span style={{color: '#ffd700', fontWeight: 'bold', fontSize: '1.2rem'}}>🏆 CLASSEMENT PERMANENT</span>
            <span style={{color: '#888', fontSize: '0.8rem'}}>Depuis {data.allTimeStats.startDate}</span>
          </div>
          
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '10px'}}>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>Mise Totale</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#6ea8fe'}}>${(data.allTimeStats.globalStats?.totalStake || 0).toLocaleString()}</div>
            </div>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>Multiplicateur</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#ffd700'}}>×{data.allTimeStats.globalStats?.multiplier || '?'}</div>
            </div>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>ROI</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#75b798'}}>{data.allTimeStats.globalStats?.roi || 0}%</div>
            </div>
          </div>
          
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '15px'}}>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>Jours</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#fff'}}>{data.allTimeStats.globalStats?.daysTracked || 0}</div>
            </div>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>Win Rate</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#75b798'}}>
                {data.allTimeStats.globalStats?.totalWins && data.allTimeStats.globalStats?.totalLosses
                  ? Math.round((data.allTimeStats.globalStats.totalWins / (data.allTimeStats.globalStats.totalWins + data.allTimeStats.globalStats.totalLosses)) * 100)
                  : 0}%
              </div>
            </div>
            <div style={{textAlign: 'center', padding: '8px', backgroundColor: '#161b22', borderRadius: '8px'}}>
              <div style={{color: '#888', fontSize: '0.7rem'}}>Profit Total</div>
              <div style={{fontSize: '1.2rem', fontWeight: 'bold', color: '#75b798'}}>+${(data.allTimeStats.globalStats?.totalProfit || 0).toLocaleString()}</div>
            </div>
          </div>
          
          {/* Whale Leaderboard All-Time */}
          <div style={{backgroundColor: '#161b22', borderRadius: '8px', overflow: 'hidden'}}>
            {Object.entries(data.allTimeStats.whales || {})
              .sort((a, b) => (b[1].totalProfit || 0) - (a[1].totalProfit || 0))
              .slice(0, 5)
              .map(([wallet, w], i) => (
                <div key={wallet} style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px',
                  borderBottom: i < 4 ? '1px solid #333' : 'none',
                  backgroundColor: i === 0 ? 'rgba(255, 215, 0, 0.15)' : 'transparent'
                }}>
                  <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
                    <span style={{fontSize: '1.2rem'}}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '  '}</span>
                    <span>{w.emoji} {w.name}</span>
                    <span style={{
                      fontSize: '0.7rem',
                      padding: '2px 6px',
                      borderRadius: '4px',
                      backgroundColor: w.type === 'BTC' ? '#084298' : '#664d03',
                      color: w.type === 'BTC' ? '#6ea8fe' : '#ffda6a'
                    }}>{w.type}</span>
                  </div>
                  <div style={{textAlign: 'right'}}>
                    <div style={{fontSize: '0.75rem', color: '#888'}}>{w.totalWins}✅ {w.totalLosses}❌ | {w.daysTracked}j</div>
                    <div style={{color: '#ffd700', fontWeight: 'bold'}}>+${(w.totalProfit || 0).toLocaleString()}</div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      <div style={styles.timestamp}>
        Mis à jour: {lastUpdate?.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })} (Paris) • Auto-refresh 60s
      </div>
    </div>
  );
}

function CopySimulator({ btcWhales, weatherWhales, weatherForecasts, dailyHistory }) {
  return (
    <ResultsTracker btcWhales={btcWhales} weatherWhales={weatherWhales} dailyHistory={dailyHistory} />
  );
}

function ResultsTracker({ btcWhales, weatherWhales, dailyHistory }) {
  const [results, setResults] = useState([]);
  const [pendingBets, setPendingBets] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  
  // Calculate whale results automatically - by whale and category
  const btcWhalesList = btcWhales || [];
  const weatherWhalesList = weatherWhales || [];
  
  // Individual whale stats
  const whaleStats = [...btcWhalesList, ...weatherWhalesList].map(w => {
    const r = w.results || { wins: 0, losses: 0, totalProfit: '0' };
    const total = (r.wins || 0) + (r.losses || 0);
    return {
      name: w.name,
      emoji: w.emoji,
      type: btcWhalesList.includes(w) ? 'BTC' : 'Météo',
      wins: r.wins || 0,
      losses: r.losses || 0,
      winRate: total > 0 ? Math.round((r.wins / total) * 100) : 0,
      profit: parseFloat(r.totalProfit) || 0
    };
  }).sort((a, b) => b.profit - a.profit);
  
  // Category totals
  const btcTotal = btcWhalesList.reduce((acc, w) => {
    const r = w.results || {};
    acc.wins += r.wins || 0;
    acc.losses += r.losses || 0;
    acc.profit += parseFloat(r.totalProfit) || 0;
    return acc;
  }, { wins: 0, losses: 0, profit: 0 });
  btcTotal.winRate = (btcTotal.wins + btcTotal.losses) > 0 
    ? Math.round((btcTotal.wins / (btcTotal.wins + btcTotal.losses)) * 100) : 0;
  
  const weatherTotal = weatherWhalesList.reduce((acc, w) => {
    const r = w.results || {};
    acc.wins += r.wins || 0;
    acc.losses += r.losses || 0;
    acc.profit += parseFloat(r.totalProfit) || 0;
    return acc;
  }, { wins: 0, losses: 0, profit: 0 });
  weatherTotal.winRate = (weatherTotal.wins + weatherTotal.losses) > 0 
    ? Math.round((weatherTotal.wins / (weatherTotal.wins + weatherTotal.losses)) * 100) : 0;
  
  // Overall totals
  const whaleResults = {
    wins: btcTotal.wins + weatherTotal.wins,
    losses: btcTotal.losses + weatherTotal.losses,
    profit: btcTotal.profit + weatherTotal.profit,
    resolved: [...btcWhalesList, ...weatherWhalesList].flatMap(w => w.results?.resolved || [])
  };
  
  const whaleWinRate = (whaleResults.wins + whaleResults.losses) > 0 
    ? Math.round((whaleResults.wins / (whaleResults.wins + whaleResults.losses)) * 100) 
    : 0;
  
  useEffect(() => {
    // Load saved results and pending bets from localStorage
    const saved = localStorage.getItem('whaleResults');
    if (saved) setResults(JSON.parse(saved));
    const pending = localStorage.getItem('whalePending');
    if (pending) setPendingBets(JSON.parse(pending));
  }, []);
  
  // Save a new bet to pending
  const saveBet = (market, stake, direction) => {
    const bet = {
      id: Date.now(),
      market,
      stake,
      direction,
      savedAt: new Date().toISOString()
    };
    const updated = [...pendingBets, bet];
    setPendingBets(updated);
    localStorage.setItem('whalePending', JSON.stringify(updated));
  };
  
  // Mark a bet as won or lost
  const resolveBet = (betId, won, odds = 1.8) => {
    const bet = pendingBets.find(b => b.id === betId);
    if (!bet) return;
    
    const result = {
      ...bet,
      won,
      profit: won ? bet.stake * (odds - 1) : 0,
      resolvedAt: new Date().toISOString()
    };
    
    const newResults = [...results, result];
    setResults(newResults);
    localStorage.setItem('whaleResults', JSON.stringify(newResults));
    
    const newPending = pendingBets.filter(b => b.id !== betId);
    setPendingBets(newPending);
    localStorage.setItem('whalePending', JSON.stringify(newPending));
  };
  
  // Clear all data
  const clearAll = () => {
    if (confirm('Effacer tous les résultats ?')) {
      setResults([]);
      setPendingBets([]);
      localStorage.removeItem('whaleResults');
      localStorage.removeItem('whalePending');
    }
  };
  
  // Calculate stats
  const totalBets = results.length;
  const wins = results.filter(r => r.won).length;
  const losses = totalBets - wins;
  const winRate = totalBets > 0 ? Math.round((wins / totalBets) * 100) : 0;
  const totalProfit = results.reduce((sum, r) => sum + (r.won ? r.profit : -r.stake), 0);
  
  const resultBoxStyle = {
    marginTop: '30px',
    padding: '20px',
    backgroundColor: '#0d1117',
    borderRadius: '12px',
    border: '1px solid #30363d'
  };
  
  const statGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '10px',
    marginBottom: '15px'
  };
  
  const statCardStyle = {
    textAlign: 'center',
    padding: '10px',
    backgroundColor: '#161b22',
    borderRadius: '8px'
  };

  return (
    <div style={resultBoxStyle}>
      <div style={{borderBottom: '2px solid #6c63ff', paddingBottom: '10px', marginBottom: '20px'}}>
        <span style={{color: '#6c63ff', fontWeight: 'bold', fontSize: '1.2rem'}}>📊 RÉSULTATS WHALES - Aujourd'hui</span>
      </div>
      
      {/* Whale Results - Automatic */}
      <div style={statGridStyle}>
        <div style={statCardStyle}>
          <div style={{color: '#888', fontSize: '0.85rem'}}>Total Paris</div>
          <div style={{fontSize: '2rem', fontWeight: 'bold'}}>{whaleResults.wins + whaleResults.losses}</div>
        </div>
        <div style={statCardStyle}>
          <div style={{color: '#888', fontSize: '0.85rem'}}>Gagnés</div>
          <div style={{fontSize: '2rem', fontWeight: 'bold', color: '#75b798'}}>{whaleResults.wins} ✅</div>
        </div>
        <div style={statCardStyle}>
          <div style={{color: '#888', fontSize: '0.85rem'}}>Perdus</div>
          <div style={{fontSize: '2rem', fontWeight: 'bold', color: '#ea868f'}}>{whaleResults.losses} ❌</div>
        </div>
        <div style={statCardStyle}>
          <div style={{color: '#888', fontSize: '0.85rem'}}>Win Rate</div>
          <div style={{fontSize: '2rem', fontWeight: 'bold', color: whaleWinRate >= 50 ? '#75b798' : '#ea868f'}}>{whaleWinRate}%</div>
        </div>
      </div>
      
      <div style={{...statCardStyle, marginBottom: '20px'}}>
        <div style={{color: '#888', fontSize: '0.85rem'}}>Profit Whales Total</div>
        <div style={{fontSize: '2.5rem', fontWeight: 'bold', color: '#75b798'}}>
          +${whaleResults.profit.toLocaleString('en-US', {maximumFractionDigits: 0})}
        </div>
      </div>
      
      {/* Category Breakdown */}
      <div style={{marginBottom: '20px'}}>
        <div style={{fontSize: '0.9rem', color: '#6c63ff', marginBottom: '10px', fontWeight: 'bold'}}>📊 Par Catégorie:</div>
        <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px'}}>
          <div style={{padding: '12px', backgroundColor: 'rgba(110, 168, 254, 0.15)', borderRadius: '8px', border: '1px solid #6ea8fe'}}>
            <div style={{fontSize: '0.85rem', color: '#6ea8fe', fontWeight: 'bold'}}>🪙 Bitcoin</div>
            <div style={{display: 'flex', justifyContent: 'space-between', marginTop: '8px'}}>
              <span style={{fontSize: '0.8rem'}}>{btcTotal.wins}✅ / {btcTotal.losses}❌</span>
              <span style={{color: btcTotal.winRate >= 50 ? '#75b798' : '#ea868f', fontWeight: 'bold'}}>{btcTotal.winRate}%</span>
            </div>
            <div style={{color: '#75b798', fontWeight: 'bold', fontSize: '1.1rem', marginTop: '5px'}}>
              +${btcTotal.profit.toLocaleString('en-US', {maximumFractionDigits: 0})}
            </div>
          </div>
          <div style={{padding: '12px', backgroundColor: 'rgba(255, 218, 106, 0.15)', borderRadius: '8px', border: '1px solid #ffda6a'}}>
            <div style={{fontSize: '0.85rem', color: '#ffda6a', fontWeight: 'bold'}}>🌤️ Météo</div>
            <div style={{display: 'flex', justifyContent: 'space-between', marginTop: '8px'}}>
              <span style={{fontSize: '0.8rem'}}>{weatherTotal.wins}✅ / {weatherTotal.losses}❌</span>
              <span style={{color: weatherTotal.winRate >= 50 ? '#75b798' : '#ea868f', fontWeight: 'bold'}}>{weatherTotal.winRate}%</span>
            </div>
            <div style={{color: '#75b798', fontWeight: 'bold', fontSize: '1.1rem', marginTop: '5px'}}>
              +${weatherTotal.profit.toLocaleString('en-US', {maximumFractionDigits: 0})}
            </div>
          </div>
        </div>
      </div>
      
      {/* Whale Leaderboard */}
      <div style={{marginBottom: '20px'}}>
        <div style={{fontSize: '0.9rem', color: '#6c63ff', marginBottom: '10px', fontWeight: 'bold'}}>🏆 Classement Whales:</div>
        <div style={{backgroundColor: '#161b22', borderRadius: '8px', overflow: 'hidden'}}>
          {whaleStats.map((w, i) => (
            <div key={i} style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '10px 12px',
              borderBottom: i < whaleStats.length - 1 ? '1px solid #333' : 'none',
              backgroundColor: i === 0 ? 'rgba(255, 215, 0, 0.1)' : 'transparent'
            }}>
              <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                <span style={{fontSize: '1rem'}}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : '  '}</span>
                <span>{w.emoji} {w.name}</span>
                <span style={{
                  fontSize: '0.7rem',
                  padding: '2px 6px',
                  borderRadius: '4px',
                  backgroundColor: w.type === 'BTC' ? '#084298' : '#664d03',
                  color: w.type === 'BTC' ? '#6ea8fe' : '#ffda6a'
                }}>{w.type}</span>
              </div>
              <div style={{textAlign: 'right'}}>
                <div style={{fontSize: '0.75rem', color: '#888'}}>{w.wins}✅ {w.losses}❌ ({w.winRate}%)</div>
                <div style={{color: '#75b798', fontWeight: 'bold'}}>+${w.profit.toLocaleString('en-US', {maximumFractionDigits: 0})}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Daily History Toggle */}
      <div style={{marginBottom: '20px'}}>
        <button
          onClick={() => setShowHistory(!showHistory)}
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: '#1a1a2e',
            color: '#6c63ff',
            border: '1px solid #6c63ff',
            borderRadius: '8px',
            fontSize: '0.9rem',
            fontWeight: 'bold',
            cursor: 'pointer'
          }}
        >
          📅 {showHistory ? 'Masquer' : 'Voir'} Historique Journalier
        </button>
        
        {showHistory && dailyHistory && Object.keys(dailyHistory).length > 0 && (
          <div style={{marginTop: '15px', backgroundColor: '#161b22', borderRadius: '8px', padding: '15px'}}>
            <div style={{fontSize: '0.9rem', color: '#6c63ff', marginBottom: '15px', fontWeight: 'bold'}}>📊 Performance par Jour:</div>
            {Object.entries(dailyHistory).sort((a, b) => b[0].localeCompare(a[0])).map(([date, data]) => {
              const dayWhales = data.whales || [];
              const categories = data.categories || { btc: { wins: 0, losses: 0, profit: 0 }, weather: { wins: 0, losses: 0, profit: 0 } };
              const dayTotal = dayWhales.reduce((acc, w) => ({
                wins: acc.wins + (w.wins || 0),
                losses: acc.losses + (w.losses || 0),
                profit: acc.profit + (w.profit || 0)
              }), { wins: 0, losses: 0, profit: 0 });
              const dayWinRate = (dayTotal.wins + dayTotal.losses) > 0 
                ? Math.round((dayTotal.wins / (dayTotal.wins + dayTotal.losses)) * 100) : 0;
              const topWhale = [...dayWhales].sort((a, b) => b.profit - a.profit)[0];
              
              // Category win rates
              const btcWinRate = (categories.btc.wins + categories.btc.losses) > 0 
                ? Math.round((categories.btc.wins / (categories.btc.wins + categories.btc.losses)) * 100) : 0;
              const weatherWinRate = (categories.weather.wins + categories.weather.losses) > 0 
                ? Math.round((categories.weather.wins / (categories.weather.wins + categories.weather.losses)) * 100) : 0;
              
              const dayStake = data.totalStake || 0;
              const dayMultiplier = dayStake > 0 ? ((dayTotal.profit + dayStake) / dayStake).toFixed(2) : '?';
              
              return (
                <div key={date} style={{
                  padding: '12px',
                  marginBottom: '10px',
                  backgroundColor: '#0d1117',
                  borderRadius: '8px',
                  border: '1px solid #333'
                }}>
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px'}}>
                    <span style={{fontWeight: 'bold', color: '#fff'}}>📆 {new Date(date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                    <div style={{textAlign: 'right'}}>
                      <span style={{color: '#75b798', fontWeight: 'bold'}}>+${dayTotal.profit.toLocaleString('en-US', {maximumFractionDigits: 0})}</span>
                    </div>
                  </div>
                  
                  {/* Mise + Multiplicateur */}
                  {dayStake > 0 && (
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-around',
                      padding: '8px',
                      marginBottom: '8px',
                      backgroundColor: 'rgba(108, 99, 255, 0.15)',
                      borderRadius: '6px',
                      fontSize: '0.8rem'
                    }}>
                      <div style={{textAlign: 'center'}}>
                        <div style={{color: '#888', fontSize: '0.7rem'}}>Mise</div>
                        <div style={{color: '#6ea8fe', fontWeight: 'bold'}}>${dayStake.toLocaleString()}</div>
                      </div>
                      <div style={{textAlign: 'center'}}>
                        <div style={{color: '#888', fontSize: '0.7rem'}}>Multiplicateur</div>
                        <div style={{color: '#ffd700', fontWeight: 'bold'}}>×{dayMultiplier}</div>
                      </div>
                      <div style={{textAlign: 'center'}}>
                        <div style={{color: '#888', fontSize: '0.7rem'}}>ROI</div>
                        <div style={{color: '#75b798', fontWeight: 'bold'}}>{dayStake > 0 ? Math.round((dayTotal.profit / dayStake) * 100) : 0}%</div>
                      </div>
                    </div>
                  )}
                  
                  {/* Category breakdown per day */}
                  <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px'}}>
                    <div style={{padding: '6px 8px', backgroundColor: 'rgba(110, 168, 254, 0.1)', borderRadius: '4px', fontSize: '0.75rem'}}>
                      <span style={{color: '#6ea8fe'}}>🪙 BTC</span>
                      <div style={{display: 'flex', justifyContent: 'space-between'}}>
                        <span>{categories.btc.wins}✅/{categories.btc.losses}❌</span>
                        <span style={{color: '#75b798'}}>+${Math.round(categories.btc.profit).toLocaleString()}</span>
                      </div>
                      {categories.btc.stake > 0 && (
                        <div style={{fontSize: '0.65rem', color: '#888', marginTop: '2px'}}>
                          Mise: ${categories.btc.stake?.toLocaleString()} | ×{((categories.btc.profit + categories.btc.stake) / categories.btc.stake).toFixed(1)}
                        </div>
                      )}
                    </div>
                    <div style={{padding: '6px 8px', backgroundColor: 'rgba(255, 218, 106, 0.1)', borderRadius: '4px', fontSize: '0.75rem'}}>
                      <span style={{color: '#ffda6a'}}>🌤️ Météo</span>
                      <div style={{display: 'flex', justifyContent: 'space-between'}}>
                        <span>{categories.weather.wins}✅/{categories.weather.losses}❌</span>
                        <span style={{color: '#75b798'}}>+${Math.round(categories.weather.profit).toLocaleString()}</span>
                      </div>
                      {categories.weather.stake > 0 && (
                        <div style={{fontSize: '0.65rem', color: '#888', marginTop: '2px'}}>
                          Mise: ${categories.weather.stake?.toLocaleString()} | ×{((categories.weather.profit + categories.weather.stake) / categories.weather.stake).toFixed(1)}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: '#888', marginBottom: data.strategies?.length > 0 ? '8px' : '0'}}>
                    <span>Total: {dayWinRate}%</span>
                    {topWhale && (
                      <span style={{color: '#ffda6a'}}>🏆 {topWhale.emoji} {topWhale.name}</span>
                    )}
                  </div>
                  
                  {/* Strategy Notes */}
                  {data.strategies && data.strategies.length > 0 && (
                    <div style={{
                      marginTop: '8px',
                      padding: '8px',
                      backgroundColor: 'rgba(108, 99, 255, 0.1)',
                      borderRadius: '6px',
                      borderLeft: '3px solid #6c63ff'
                    }}>
                      <div style={{fontSize: '0.75rem', color: '#6c63ff', fontWeight: 'bold', marginBottom: '4px'}}>📝 Stratégies observées:</div>
                      {data.strategies.map((s, idx) => (
                        <div key={idx} style={{fontSize: '0.7rem', color: '#aaa', marginBottom: '2px'}}>{s}</div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        
        {showHistory && (!dailyHistory || Object.keys(dailyHistory).length === 0) && (
          <div style={{marginTop: '15px', padding: '20px', textAlign: 'center', color: '#666', backgroundColor: '#161b22', borderRadius: '8px'}}>
            Les données s'accumulent au fil des jours. Reviens demain pour voir l'historique !
          </div>
        )}
      </div>
      
      <div style={{borderTop: '1px solid #333', paddingTop: '20px'}}>
        <div style={{color: '#888', fontSize: '0.9rem', marginBottom: '10px'}}>📝 Mes paris personnels ({totalBets}):</div>
        {totalBets > 0 && (
          <div style={{display: 'flex', justifyContent: 'space-around', marginBottom: '15px'}}>
            <span style={{color: '#75b798'}}>{wins}✅</span>
            <span style={{color: '#ea868f'}}>{losses}❌</span>
            <span style={{color: totalProfit >= 0 ? '#75b798' : '#ea868f'}}>
              {totalProfit >= 0 ? '+' : ''}€{totalProfit.toFixed(2)}
            </span>
          </div>
        )}
      </div>
      
      {/* Pending Bets - Mark as Win/Loss */}
      {pendingBets.length > 0 && (
        <div style={{marginBottom: '20px'}}>
          <div style={{fontSize: '0.9rem', color: '#ffda6a', marginBottom: '10px'}}>⏳ Paris en attente ({pendingBets.length}):</div>
          {pendingBets.map((bet) => (
            <div key={bet.id} style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
              padding: '12px',
              marginBottom: '8px',
              backgroundColor: '#1a1a2e',
              borderRadius: '8px',
              border: '1px solid #4a4a6a'
            }}>
              <div style={{display: 'flex', justifyContent: 'space-between'}}>
                <span style={{fontWeight: 'bold'}}>{bet.market}</span>
                <span style={{color: '#6ea8fe'}}>€{bet.stake}</span>
              </div>
              <div style={{display: 'flex', gap: '10px'}}>
                <button 
                  onClick={() => resolveBet(bet.id, true)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: '#238636',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  ✅ GAGNÉ
                </button>
                <button 
                  onClick={() => resolveBet(bet.id, false)}
                  style={{
                    flex: 1,
                    padding: '10px',
                    backgroundColor: '#da3633',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    fontWeight: 'bold',
                    cursor: 'pointer'
                  }}
                >
                  ❌ PERDU
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {/* Quick Add Bet */}
      <div style={{marginBottom: '20px', padding: '15px', backgroundColor: '#1a1a2e', borderRadius: '8px'}}>
        <div style={{fontSize: '0.9rem', color: '#888', marginBottom: '10px'}}>➕ Ajouter un pari:</div>
        <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
          <input 
            type="text" 
            id="betMarket"
            placeholder="Ex: BTC Up 19h"
            style={{
              padding: '12px',
              borderRadius: '6px',
              border: '1px solid #4a4a6a',
              backgroundColor: '#0d1117',
              color: '#fff',
              fontSize: '16px'
            }}
          />
          <div style={{display: 'flex', gap: '10px'}}>
            <input 
              type="number" 
              id="betStake"
              placeholder="Mise €"
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '6px',
                border: '1px solid #4a4a6a',
                backgroundColor: '#0d1117',
                color: '#fff',
                fontSize: '16px'
              }}
            />
            <button 
              onClick={() => {
                const market = document.getElementById('betMarket').value;
                const stake = parseFloat(document.getElementById('betStake').value);
                if (market && stake > 0) {
                  saveBet(market, stake, 'copy');
                  document.getElementById('betMarket').value = '';
                  document.getElementById('betStake').value = '';
                }
              }}
              style={{
                padding: '12px 20px',
                backgroundColor: '#6c63ff',
                color: '#fff',
                border: 'none',
                borderRadius: '6px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              💾 Sauver
            </button>
          </div>
        </div>
      </div>

      {/* Recent Results */}
      <div style={{fontSize: '0.9rem', color: '#888', marginBottom: '10px'}}>📜 Historique ({results.length}):</div>
      {results.length === 0 ? (
        <div style={{textAlign: 'center', padding: '20px', color: '#666'}}>
          Aucun résultat encore. Ajoute un pari ci-dessus puis marque-le gagné ou perdu.
        </div>
      ) : (
        <div style={{maxHeight: '200px', overflowY: 'auto'}}>
          {results.slice(-10).reverse().map((r, i) => (
            <div key={i} style={{
              display: 'flex',
              justifyContent: 'space-between',
              padding: '8px 10px',
              borderBottom: '1px solid #222',
              backgroundColor: r.won ? 'rgba(117, 183, 152, 0.1)' : 'rgba(234, 134, 143, 0.1)'
            }}>
              <span>{r.won ? '✅' : '❌'} {r.market}</span>
              <span style={{color: r.won ? '#75b798' : '#ea868f'}}>
                {r.won ? `+€${r.profit.toFixed(2)}` : `-€${r.stake.toFixed(2)}`}
              </span>
            </div>
          ))}
        </div>
      )}
      
      <div style={{marginTop: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
        <span style={{fontSize: '0.8rem', color: '#666'}}>💾 Sauvegardé dans ton navigateur</span>
        <button 
          onClick={clearAll}
          style={{
            padding: '8px 15px',
            backgroundColor: 'transparent',
            color: '#ea868f',
            border: '1px solid #ea868f',
            borderRadius: '6px',
            fontSize: '0.8rem',
            cursor: 'pointer'
          }}
        >
          🗑️ Reset
        </button>
      </div>
    </div>
  );
}
