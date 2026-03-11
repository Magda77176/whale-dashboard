'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';

const WHALES = [
  { id: 'alpha', name: 'Alpha', emoji: '🐋', type: 'crypto' },
  { id: 'delta', name: 'Delta', emoji: '🦑', type: 'crypto' },
  { id: 'gamma', name: 'Gamma', emoji: '🐬', type: 'crypto' },
  { id: 'beta', name: 'Beta', emoji: '🦈', type: 'crypto' },
  { id: 'epsilon', name: 'Epsilon', emoji: '🐙', type: 'crypto' },
  { id: 'meteo-alpha', name: 'Météo α', emoji: '🌤️', type: 'weather' },
  { id: 'meteo-beta', name: 'Météo β', emoji: '⛅', type: 'weather' },
  { id: 'meteo-gamma', name: 'Météo γ', emoji: '🌧️', type: 'weather' },
  { id: 'meteo-delta', name: 'Météo δ', emoji: '🌦️', type: 'weather' },
  { id: 'meteo-epsilon', name: 'Météo ε', emoji: '⛈️', type: 'weather' },
  { id: 'meteo-zeta', name: 'Météo ζ', emoji: '🌪️', type: 'weather' },
  { id: 'meteo-eta', name: 'Météo η', emoji: '🌈', type: 'weather' },
  { id: 'vibetrader', name: 'VibeTrader', emoji: '🎸', type: 'weather' },
];

function formatTitle(title, type) {
  if (!title) return { text: 'Inconnu', badge: null };
  
  if (type === 'weather' || title.includes('temperature') || title.includes('highest')) {
    const cityMatch = title.match(/in\s+([A-Za-z\s]+)\s+be/i);
    const city = cityMatch ? cityMatch[1].trim() : '?';
    const tempMatch = title.match(/(\d+)°?([CF])/);
    const temp = tempMatch ? `${tempMatch[1]}°${tempMatch[2]}` : '?';
    return { text: `${city} ${temp}`, badge: '🌡️ MÉTÉO', badgeColor: '#60a5fa' };
  }
  
  let asset = '?';
  if (title.includes('Bitcoin')) asset = 'BTC';
  else if (title.includes('Ethereum')) asset = 'ETH';
  else if (title.includes('Solana')) asset = 'SOL';
  else if (title.includes('XRP')) asset = 'XRP';
  
  const timeMatch = title.match(/(\d{1,2}(?::\d{2})?(?:AM|PM))(?:-(\d{1,2}(?::\d{2})?(?:AM|PM)))?\s*ET/i);
  
  if (timeMatch) {
    const startET = timeMatch[1];
    const endET = timeMatch[2];
    
    function etToParis(etTime) {
      const m = etTime.match(/(\d{1,2})(?::(\d{2}))?([AP]M)/i);
      if (!m) return etTime;
      let h = parseInt(m[1]);
      const min = m[2] || '00';
      if (m[3].toUpperCase() === 'PM' && h !== 12) h += 12;
      if (m[3].toUpperCase() === 'AM' && h === 12) h = 0;
      h = (h + 6) % 24;
      return `${h}h${min !== '00' ? min : ''}`;
    }
    
    const startParis = etToParis(startET);
    if (endET) {
      const endParis = etToParis(endET);
      return { text: `${asset} ${startParis} → ${endParis}`, badge: '⏱️ Créneau', badgeColor: '#a78bfa' };
    } else {
      return { text: `${asset} à ${startParis}`, badge: '🎯 Horaire', badgeColor: '#fbbf24' };
    }
  }
  return { text: title.substring(0, 30), badge: null };
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  const days = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];
  return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
}

export default function TrackingPage() {
  const [selectedWhale, setSelectedWhale] = useState('alpha');
  const [selectedDate, setSelectedDate] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const dateParam = selectedDate ? `&date=${selectedDate}` : '';
        const res = await fetch(`/api/whale-results?whale=${selectedWhale}${dateParam}`);
        const json = await res.json();
        setData(json);
        if (!selectedDate && json.date) {
          setSelectedDate(json.date);
        }
      } catch (e) { console.error(e); }
      setLoading(false);
    }
    fetchData();
    const interval = setInterval(fetchData, 60000);
    return () => clearInterval(interval);
  }, [selectedWhale, selectedDate]);

  const whale = WHALES.find(w => w.id === selectedWhale);
  const cryptoWhales = WHALES.filter(w => w.type === 'crypto');
  const weatherWhales = WHALES.filter(w => w.type === 'weather');

  return (
    <>
      <style jsx global>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 100%); min-height: 100vh; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
      `}</style>
      
      <div style={{ padding: '16px', maxWidth: '600px', margin: '0 auto' }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h1 style={{ color: '#fff', fontSize: '1.4rem', fontWeight: '700' }}>📊 Résultats</h1>
          <Link href="/" style={{ color: '#6c63ff', textDecoration: 'none', fontSize: '0.9rem' }}>← Retour</Link>
        </div>

        {/* Date Selector */}
        {data?.availableDates?.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '6px' }}>📅 DATE</div>
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px' }}>
              {data.availableDates.map(date => (
                <button 
                  key={date} 
                  onClick={() => setSelectedDate(date)}
                  style={{
                    padding: '8px 14px', borderRadius: '12px', border: 'none', cursor: 'pointer',
                    fontWeight: '600', fontSize: '0.8rem', whiteSpace: 'nowrap',
                    backgroundColor: selectedDate === date ? '#10b981' : 'rgba(255,255,255,0.1)',
                    color: selectedDate === date ? '#fff' : 'rgba(255,255,255,0.7)',
                  }}
                >
                  {formatDate(date)}
                  {data.isToday && date === data.date && ' (Auj.)'}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Crypto Whales */}
        <div style={{ marginBottom: '12px' }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '6px' }}>🪙 CRYPTO</div>
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px' }}>
            {cryptoWhales.map(w => (
              <button key={w.id} onClick={() => setSelectedWhale(w.id)} style={{
                padding: '8px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer',
                fontWeight: '600', fontSize: '0.85rem', whiteSpace: 'nowrap',
                backgroundColor: selectedWhale === w.id ? '#6c63ff' : 'rgba(255,255,255,0.1)',
                color: selectedWhale === w.id ? '#fff' : 'rgba(255,255,255,0.7)',
              }}>{w.emoji} {w.name}</button>
            ))}
          </div>
        </div>

        {/* Weather Whales */}
        <div style={{ marginBottom: '20px' }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.7rem', marginBottom: '6px' }}>🌤️ MÉTÉO</div>
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px' }}>
            {weatherWhales.map(w => (
              <button key={w.id} onClick={() => setSelectedWhale(w.id)} style={{
                padding: '8px 14px', borderRadius: '20px', border: 'none', cursor: 'pointer',
                fontWeight: '600', fontSize: '0.85rem', whiteSpace: 'nowrap',
                backgroundColor: selectedWhale === w.id ? '#60a5fa' : 'rgba(255,255,255,0.1)',
                color: selectedWhale === w.id ? '#fff' : 'rgba(255,255,255,0.7)',
              }}>{w.emoji} {w.name}</button>
            ))}
          </div>
        </div>

        {/* Stats */}
        {data?.stats && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '12px' }}>
              <div style={{ background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.2) 0%, rgba(74, 222, 128, 0.05) 100%)', borderRadius: '14px', padding: '14px', border: '1px solid rgba(74, 222, 128, 0.3)', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.7rem', marginBottom: '4px' }}>WINS</div>
                <div style={{ color: '#4ade80', fontSize: '1.6rem', fontWeight: '700' }}>{data.stats.wins}</div>
              </div>
              <div style={{ background: 'linear-gradient(135deg, rgba(248, 113, 113, 0.2) 0%, rgba(248, 113, 113, 0.05) 100%)', borderRadius: '14px', padding: '14px', border: '1px solid rgba(248, 113, 113, 0.3)', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.7rem', marginBottom: '4px' }}>LOSSES</div>
                <div style={{ color: '#f87171', fontSize: '1.6rem', fontWeight: '700' }}>{data.stats.losses}</div>
              </div>
              <div style={{ background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.2) 0%, rgba(251, 191, 36, 0.05) 100%)', borderRadius: '14px', padding: '14px', border: '1px solid rgba(251, 191, 36, 0.3)', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.6)', fontSize: '0.7rem', marginBottom: '4px' }}>WIN RATE</div>
                <div style={{ color: '#fbbf24', fontSize: '1.6rem', fontWeight: '700' }}>{data.stats.winRate}%</div>
              </div>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '24px' }}>
              <div style={{ background: 'rgba(74, 222, 128, 0.1)', borderRadius: '14px', padding: '12px', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.65rem', marginBottom: '2px' }}>💰 GAINS</div>
                <div style={{ color: '#4ade80', fontSize: '1.1rem', fontWeight: '700' }}>+${data.stats.totalGains?.toLocaleString() || 0}</div>
              </div>
              <div style={{ background: 'rgba(248, 113, 113, 0.1)', borderRadius: '14px', padding: '12px', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.65rem', marginBottom: '2px' }}>💸 PERTES</div>
                <div style={{ color: '#f87171', fontSize: '1.1rem', fontWeight: '700' }}>-${data.stats.totalLosses?.toLocaleString() || 0}</div>
              </div>
              <div style={{ background: data.stats.totalProfit >= 0 ? 'rgba(74, 222, 128, 0.15)' : 'rgba(248, 113, 113, 0.15)', borderRadius: '14px', padding: '12px', textAlign: 'center' }}>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.65rem', marginBottom: '2px' }}>📊 NET</div>
                <div style={{ color: data.stats.totalProfit >= 0 ? '#4ade80' : '#f87171', fontSize: '1.1rem', fontWeight: '700' }}>{data.stats.totalProfit >= 0 ? '+' : ''}{data.stats.totalProfit?.toLocaleString() || 0}$</div>
              </div>
            </div>
          </>
        )}

        {loading && <div style={{ textAlign: 'center', padding: '60px 20px', color: 'rgba(255,255,255,0.5)' }}>⏳ Chargement...</div>}

        {/* Results */}
        {!loading && data?.results?.length > 0 && (
          <div>
            <h2 style={{ color: 'rgba(255,255,255,0.9)', fontSize: '1rem', fontWeight: '600', marginBottom: '16px' }}>📋 Paris du {formatDate(data.date)}</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {data.results.map((r, i) => {
                const fmt = formatTitle(r.title, r.type);
                return (
                  <div key={i} style={{ background: r.won ? 'linear-gradient(135deg, rgba(74, 222, 128, 0.12) 0%, rgba(74, 222, 128, 0.03) 100%)' : 'linear-gradient(135deg, rgba(248, 113, 113, 0.12) 0%, rgba(248, 113, 113, 0.03) 100%)', borderRadius: '14px', padding: '14px', borderLeft: `4px solid ${r.won ? '#4ade80' : '#f87171'}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                      <span style={{ padding: '4px 10px', borderRadius: '20px', fontWeight: '700', fontSize: '0.75rem', backgroundColor: r.won ? 'rgba(74, 222, 128, 0.3)' : 'rgba(248, 113, 113, 0.3)', color: r.won ? '#4ade80' : '#f87171' }}>{r.won ? '✅ WIN' : '❌ LOSS'}</span>
                      <span style={{ fontWeight: '700', fontSize: '1.2rem', fontFamily: 'SF Mono, monospace', color: r.won ? '#4ade80' : '#f87171' }}>{r.profit >= 0 ? '+' : ''}${(r.profit || (r.won ? r.value - r.invested : -r.invested))?.toLocaleString()}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ color: 'rgba(255,255,255,0.9)', fontSize: '0.95rem', fontWeight: '500' }}>{fmt.text}</span>
                      {fmt.badge && <span style={{ padding: '3px 8px', borderRadius: '10px', fontSize: '0.65rem', fontWeight: '600', backgroundColor: 'rgba(255,255,255,0.1)', color: fmt.badgeColor }}>{fmt.badge}</span>}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ padding: '3px 10px', borderRadius: '6px', fontSize: '0.7rem', fontWeight: '700', backgroundColor: r.outcome === 'Up' || r.outcome === 'Yes' ? 'rgba(74, 222, 128, 0.2)' : 'rgba(248, 113, 113, 0.2)', color: r.outcome === 'Up' || r.outcome === 'Yes' ? '#4ade80' : '#f87171' }}>{r.outcome === 'Up' ? '📈 UP' : r.outcome === 'Down' ? '📉 DOWN' : r.outcome === 'Yes' ? '✓ OUI' : '✗ NON'}</span>
                      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                        {r.time && <span style={{ color: '#a78bfa', fontSize: '0.75rem', fontWeight: '600' }}>🕐 {new Date(r.time).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}</span>}
                        <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.8rem' }}>Mise: <span style={{ color: 'rgba(255,255,255,0.8)', fontWeight: '600' }}>${r.invested?.toLocaleString() || '?'}</span></span>
                        <span style={{ color: '#fbbf24', fontSize: '0.8rem', fontWeight: '700' }}>×{r.multiplier ? r.multiplier.toFixed(2) : (r.invested > 0 ? (r.value / r.invested).toFixed(1) : '?')}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {!loading && (!data?.results || data.results.length === 0) && (
          <div style={{ textAlign: 'center', padding: '60px 20px', color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.05)', borderRadius: '16px' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '10px' }}>🔍</div>
            Aucun résultat pour cette date
          </div>
        )}

        <div style={{ textAlign: 'center', marginTop: '30px', paddingBottom: '20px', color: 'rgba(255,255,255,0.3)', fontSize: '0.75rem' }}>
          {whale?.emoji} {whale?.name} • {data?.isToday ? 'Auto-refresh 60s' : 'Historique'}
        </div>
      </div>
    </>
  );
}
