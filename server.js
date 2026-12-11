// Backend: Express + JSON file database
const express = require('express');
const fs = require('fs');
const app = express();
app.use(express.json());
app.use(express.static('public'));

const DB = './data.json';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const load = () => fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : { places: [] };
const save = d => fs.writeFileSync(DB, JSON.stringify(d, null, 2));
const auth = (req, res, next) =>
  req.headers['x-admin-token'] === ADMIN_PASSWORD ? next() : res.status(401).json({ error: 'ไม่มีสิทธิ์' });
const fields = ['name','category','address','phone','hours','website','desc','lat','lng'];
const pick = b => { const o = {}; fields.forEach(k => o[k] = b[k] ?? ''); o.lat = +o.lat; o.lng = +o.lng; return o; };

// ---------- Public API ----------
app.get('/api/places', (req, res) => {
  const q = (req.query.q || '').toLowerCase(), c = req.query.category || '';
  res.json(load().places.filter(p =>
    (!c || p.category === c) && (p.name + p.category + p.address).toLowerCase().includes(q)));
});
app.get('/api/places/:id', (req, res) => {
  const p = load().places.find(x => x.id == req.params.id);
  p ? res.json(p) : res.status(404).json({ error: 'ไม่พบสถานที่' });
});
app.post('/api/places/:id/reviews', (req, res) => {
  const d = load(), p = d.places.find(x => x.id == req.params.id);
  const { name, rating, text } = req.body;
  if (!p) return res.status(404).json({ error: 'ไม่พบสถานที่' });
  if (!name || !text || !(rating >= 1 && rating <= 5)) return res.status(400).json({ error: 'ข้อมูลรีวิวไม่ครบ' });
  const r = { id: Date.now(), name, rating: +rating, text, date: new Date().toISOString() };
  p.reviews.push(r); save(d); res.json(r);
});

// ---------- Admin API ----------
app.post('/api/admin/login', (req, res) =>
  req.body.password === ADMIN_PASSWORD ? res.json({ token: ADMIN_PASSWORD }) : res.status(401).json({ error: 'รหัสผ่านไม่ถูกต้อง' }));
app.post('/api/admin/places', auth, (req, res) => {
  const d = load(), p = { id: Date.now(), ...pick(req.body), reviews: [] };
  if (!p.name || isNaN(p.lat) || isNaN(p.lng)) return res.status(400).json({ error: 'กรอกชื่อและพิกัดให้ครบ' });
  d.places.push(p); save(d); res.json(p);
});
app.put('/api/admin/places/:id', auth, (req, res) => {
  const d = load(), p = d.places.find(x => x.id == req.params.id);
  if (!p) return res.status(404).json({ error: 'ไม่พบสถานที่' });
  Object.assign(p, pick(req.body)); save(d); res.json(p);
});
app.delete('/api/admin/places/:id', auth, (req, res) => {
  const d = load(); d.places = d.places.filter(x => x.id != req.params.id); save(d); res.json({ ok: true });
});
app.delete('/api/admin/places/:pid/reviews/:rid', auth, (req, res) => {
  const d = load(), p = d.places.find(x => x.id == req.params.pid);
  if (p) p.reviews = p.reviews.filter(r => r.id != req.params.rid);
  save(d); res.json({ ok: true });
});

app.listen(process.env.PORT || 3000, () => console.log('http://localhost:3000'));
