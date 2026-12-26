import { Hono } from "hono";
import { bacaBody, harusPemilik,pemilikAtauPetugas } from "../bantu.js";

const tarif = new Hono();

tarif.get('/', pemilikAtauPetugas, pemilikAtauPetugas, async (c) => {
    const { results } = await c.env.DB.prepare('SELECT jenis, harga FROM tarif WHERE lahan_id = ? ORDER BY jenis DESC').bind(c.get('sesi').lahan_id).all();
    return c.json(results);
});

tarif.put('/:jenis', harusPemilik, async (c) => {
    const { harga } = await bacaBody(c);
    if (!Number.isInteger(harga) || harga < 500 || harga > 1000000) {
        return c.json({ pesan: 'Harga harus angka bulat 500 sampai 1.000.000' }, 400);
    }
    const hasil = await c.env.DB.prepare('UPDATE tarif SET harga = ? WHERE lahan_id = ? AND jenis = ?').bind(harga, c.get('sesi').lahan_id, c.req.param('jenis')).run();
    if (hasil.meta.changes === 0 ) return c.json({ pesan: 'Jenis kendaraan tidak ditemukan' },404);
    return c.json({ pesan: 'Tarif berhasil diubah' });
});


export default tarif;