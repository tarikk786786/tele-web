import { useState, useEffect } from 'react';

export default function Gallery() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [scrapeChatId, setScrapeChatId] = useState('');
  const [scraping, setScraping] = useState(false);
  const [scrapeResult, setScrapeResult] = useState('');

  const fetchGallery = async () => {
    try {
      const res = await fetch('http://localhost:3001/api/scraper/gallery');
      if (!res.ok) throw new Error('Failed to fetch gallery');
      const data = await res.json();
      setRecords(data.records || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGallery();
  }, []);

  const handleScrape = async (e) => {
    e.preventDefault();
    if (!scrapeChatId) return;
    setScraping(true);
    setScrapeResult('Scraping...');
    try {
      const res = await fetch('http://localhost:3001/api/scraper/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceChatId: scrapeChatId, limit: 10 })
      });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setScrapeResult(`Successfully saved ${data.scraped} media files to your cloud!`);
      fetchGallery(); // Refresh gallery
    } catch (err) {
      setScrapeResult(`Error: ${err.message}`);
    } finally {
      setScraping(false);
    }
  };

  if (loading) return <div className="p-4">Loading your private cloud storage...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error}</div>;
  if (records.length === 0) return <div className="p-4">No media saved yet. Use the Scraper to add files!</div>;

  return (
    <div className="gallery-container" style={{ padding: '20px' }}>
      <h2 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '20px' }}>My Private Cloud (Telegram Saved Messages)</h2>
      
      {/* Scraper Form */}
      <div style={{ marginBottom: '30px', padding: '20px', background: '#1e293b', borderRadius: '12px' }}>
        <h3 style={{ fontSize: '18px', marginBottom: '10px' }}>Save Media from a Channel</h3>
        <form onSubmit={handleScrape} style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <input 
            type="text" 
            placeholder="Channel ID or Username (e.g. -100123456 or @mychannel)" 
            value={scrapeChatId}
            onChange={(e) => setScrapeChatId(e.target.value)}
            style={{ flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid #334155', background: '#0f172a', color: '#fff' }}
            required
          />
          <button 
            type="submit" 
            disabled={scraping}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              background: scraping ? '#475569' : '#3b82f6',
              color: '#fff',
              border: 'none',
              cursor: scraping ? 'not-allowed' : 'pointer',
              fontWeight: 'bold'
            }}
          >
            {scraping ? 'Saving...' : 'Save Media to Cloud'}
          </button>
        </form>
        {scrapeResult && <p style={{ marginTop: '10px', fontSize: '14px', color: scrapeResult.startsWith('Error') ? '#ef4444' : '#22c55e' }}>{scrapeResult}</p>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '20px' }}>
        {records.map((record) => {
          // Use the streaming API endpoint from backend
          // The chatId is 'me' (Saved Messages) and messageId is the saved_message_id
          const mediaUrl = `http://localhost:3001/api/media/me/${record.saved_message_id}`;
          
          const isVideo = record.media_type === 'MessageMediaDocument'; 
          // Note: MessageMediaDocument could be video or file, we'll try to render as video fallback to image

          return (
            <div key={record.id} style={{ border: '1px solid #ddd', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#000' }}>
              {isVideo ? (
                <video src={mediaUrl} controls style={{ width: '100%', height: '250px', objectFit: 'contain' }} />
              ) : (
                <img src={mediaUrl} alt="Telegram Media" style={{ width: '100%', height: '250px', objectFit: 'cover' }} loading="lazy" />
              )}
              <div style={{ padding: '10px', backgroundColor: '#fff', color: '#333' }}>
                <p style={{ margin: 0, fontSize: '12px' }}>Original Msg: {record.source_message_id}</p>
                <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>Type: {record.media_type}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
