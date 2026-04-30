const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Helper: generate id from name + timestamp
function generateId(name) {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug}-${Date.now()}`;
}

// Helper: read a set file
function readSet(id) {
  const filePath = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

// Helper: write a set file
function writeSet(id, data) {
  const filePath = path.join(DATA_DIR, `${id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

// GET /api/sets — list all sets (summary)
app.get('/api/sets', (req, res) => {
  try {
    const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
    const sets = files.map(file => {
      try {
        const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8'));
        return {
          id: data.id,
          name: data.name,
          cardCount: Array.isArray(data.cards) ? data.cards.length : 0
        };
      } catch {
        return null;
      }
    }).filter(Boolean);
    res.json(sets);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read sets' });
  }
});

// GET /api/sets/:id — get full set
app.get('/api/sets/:id', (req, res) => {
  const set = readSet(req.params.id);
  if (!set) return res.status(404).json({ error: 'Set not found' });
  res.json(set);
});

// POST /api/sets — create new set
app.post('/api/sets', (req, res) => {
  const { name, cards } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Name is required' });
  }
  if (!Array.isArray(cards) || cards.length === 0) {
    return res.status(400).json({ error: 'At least one card is required' });
  }
  const id = generateId(name.trim());
  const set = { id, name: name.trim(), cards };
  writeSet(id, set);
  res.status(201).json(set);
});

// PUT /api/sets/:id — update existing set
app.put('/api/sets/:id', (req, res) => {
  const existing = readSet(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Set not found' });

  const { name, cards } = req.body;
  if (name !== undefined) {
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Name cannot be empty' });
    }
    existing.name = name.trim();
  }
  if (cards !== undefined) {
    if (!Array.isArray(cards) || cards.length === 0) {
      return res.status(400).json({ error: 'At least one card is required' });
    }
    existing.cards = cards;
  }
  writeSet(req.params.id, existing);
  res.json(existing);
});

// DELETE /api/sets/:id — delete set file
app.delete('/api/sets/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, `${req.params.id}.json`);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'Set not found' });
  fs.unlinkSync(filePath);
  res.json({ success: true });
});

app.listen(PORT, () => {
  console.log(`Flashcard app running at http://localhost:${PORT}`);
});
