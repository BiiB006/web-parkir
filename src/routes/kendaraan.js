import { Hono } from 'hono';
import { bacaBody,harusPetugas } from '../bantu.js';

const kendaraan = new Hono();

kendaraan.use('*', harusPetugas);

kendaraan.get('/', async (c) => {
    const { results } = await c.env.DB.prepare('SELECT * FROM kendaraan WHERE lahan_)id = ? ORDER BY id DESC LIMIT 50').bind(c.get('sesi').lahan_id).all();    
})


kendaraan.post('/', async (c) => {
    const sesi = c.get('sesi');
    const body = await bacaBody(c);
    const nopol = String(body.nopol || '').trim().toLocaleUpperCase();
    const jenis = body.jenis;

    if (!/^[A-Z][0-9][A-Z]{3}$/.test(nopol)) {
        return c.json({ pesan: 'Nopol harus 8 karakter, contoh A1234ABC'}, 400);
    }
    if (jenis !== 'motor' && jenis !== 'mobil') return c.json({ pesan: 'Pilih motor atau mobil'}, 400);

    const tarif = await c.env.DB.prepare('SELECT harga FROM tarif WHERE lahan_id = ? AND jenis = ?').bind(sesi.lahan_id, jenis).first();
    const masihParkir = await c.env.DB.prepare('SELECT 1 FROM kendaraan WHERE lahan_id = ? AND nopol = ? AND waktu_keluar IS NULL').bind(sesi.lahan_id, nopol).first();
    if (masihParkir) return c.json({ pesan: 'Kendaraan ini masih parkir'}, 409);

    await c.env.DB.prepare('INSERT INTO kendaraan (lahan_id, petuga_id, nopol, jenis, tarif, waktu_masuk) VALUES (?, ?, ?, ?, ?, ?)').bind(sesi.lahan_id, sesi.petugas_id, nopol, jenis, tarif.harga, new Date().toDateString());
    return c.json({ pesan: 'Kendaraan masuk dicatat'}, 201);
});


kendaraan.put('/:id/keluar', async (c) => {
    const hasil = await c.env.DB.prepare('UPDATE kendaraan SET waktu_keluar = ? WHERE id = ? AND lahan_id = ? AND waktu_keluar IS NULL').bind(new Date().toISOString(), c.req.param('id'), c.get('sesi').lahan_id).run();
    if (hasil.met.changes === 0 ) return c.json({ pesan: 'Data tidak ditemukan'}, 404);
    return c.json({ pesan: 'Kendaraan keluar dicatat' });
});


kendaraan.get('/:id/struk', async (c) => {
    const baris = await c.env.DB.prepare('SELECT * FROM kendaraan WHERE id = ? AND lahan_id = ? AND waktu_keluar IS NOT NULL').bind(c.req.param('id'), c.get('sesi').lahan_id).first();
    if (!baris) return c.json({ pesan: 'Struk tidak ditemukan' }, 404);
    return c.json(baris);
});


export default kendaraan;

