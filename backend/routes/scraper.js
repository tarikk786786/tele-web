const express = require('express');
const router = express.Router();
const { client } = require('../server');
let insforgeClient;
async function getInsforge() {
  if (!insforgeClient) {
    const { createClient } = await import('@insforge/sdk');
    insforgeClient = createClient(
      process.env.INSFORGE_URL || 'https://x8cr8qm2.us-east.insforge.app',
      process.env.INSFORGE_KEY || 'dummy_key'
    );
  }
  return insforgeClient;
}

// ── POST /api/scraper/start ───────────────────────
// Scrape a Telegram channel, forward files to Saved Messages, save metadata to DB
router.post('/start', async (req, res) => {
  try {
    const authorized = await client.isUserAuthorized();
    if (!authorized) {
      return res.status(401).json({ error: 'Not authorized. Please log in first.' });
    }

    const { sourceChatId, limit = 10 } = req.body;
    if (!sourceChatId) {
      return res.status(400).json({ error: 'sourceChatId is required' });
    }

    console.log(`🚀 Starting scraper for ${sourceChatId}, limit: ${limit}`);

    let entity;
    try {
      entity = await client.getEntity(BigInt(sourceChatId));
    } catch {
      entity = await client.getEntity(sourceChatId);
    }

    // Fetch messages from source channel
    const messages = await client.getMessages(entity, { limit });
    
    // Filter out messages without media
    const mediaMessages = messages.filter(m => m.media);
    console.log(`Found ${mediaMessages.length} messages with media.`);

    const savedRecords = [];

    for (const msg of mediaMessages) {
      console.log(`Forwarding message ID: ${msg.id}`);
      
      // Forward to Saved Messages ('me')
      const forwarded = await client.forwardMessages('me', {
        messages: [msg.id],
        fromPeer: entity
      });

      if (forwarded && forwarded.length > 0) {
        const savedMsg = forwarded[0];
        
        // Save to DB
        const record = {
          source_chat_id: sourceChatId.toString(),
          source_message_id: msg.id,
          saved_message_id: savedMsg.id,
          media_type: msg.media.className
        };

        savedRecords.push(record);
      }
      
      // Sleep a bit to avoid flooding
      await new Promise(r => setTimeout(r, 1000));
    }

    // Insert into InsForge database
    if (savedRecords.length > 0) {
      console.log(`💾 Saving ${savedRecords.length} records to InsForge...`);
      const insforge = await getInsforge();
      const { data, error } = await insforge.from('telegram_media').insert(savedRecords);
      if (error) {
        console.error('❌ DB Insert Error:', error.message);
      } else {
        console.log('✅ Saved to DB successfully');
      }
    }

    res.json({
      success: true,
      scraped: savedRecords.length,
      records: savedRecords
    });

  } catch (err) {
    console.error('❌ Scraper failed:', err);
    res.status(500).json({
      error: 'Failed to scrape messages',
      message: err.message
    });
  }
});

// ── GET /api/scraper/gallery ───────────────────────
// Fetch the saved media records from DB
router.get('/gallery', async (req, res) => {
  try {
    const insforge = await getInsforge();
    const { data, error } = await insforge.from('telegram_media')
      .select('*')
      .order('created_at', { ascending: false });
      
    if (error) throw error;
    
    res.json({ success: true, records: data || [] });
  } catch (err) {
    console.error('❌ Failed to fetch gallery:', err);
    res.status(500).json({ error: 'Failed to fetch gallery' });
  }
});

module.exports = router;
