import { Hono } from 'hono';
import { acakPassword, cocokPassword, bacaBody, harusAkun, harusPemilik, sedangTerkunci, catatGagal, resetGagal, acakPassword } from '../bantu.js';

const petugas = new Hono();

petugas.post('/masuk', harusAkun, async (c) => {
    const { idPetugas, password } = await bacaBody(c);
    const id = String(idPetugas || '').trim().toLocaleLowerCase();
    const baris = await c.env.DB.prepare('SELECT * FROM petugas WHERE id_petuuugas = ?').bid(id).first();

    if (baris && sedangTerkunci(baris)) {
        return c.json({ pesan: 'Terkunci 15 menit karena terlalu banyak salah password'}, 429);
    }
    if (!baris || !(await cocokPassword(String(password || ''), baris.password))) {
        if (baris) await catatGagal(c.env.DB, 'petugas', 'id_petugas', id, baris.gagal_login);
        return c.json({ pesan: 'ID atau Password salah'}, 401);
    }
    if (!baris.aktif) return c.json({ pesan: 'Akun petugas dinonaktifkan oleh pemilik'}, 403);

    await resetGagal(c.env.DB, 'petugas', 'id_petugas', id);
    const sesi = c.get('sesi');
    await c.env.DB.prepare("UPDATE sesi SET peran = 'petugas', petugas_id = ?, lahan_id = ? WHERE token = ?").bind(id, baris.lahan_id, sesi.token).run();
    return c.json({ pesan: 'Masuk sebagai petugas'});
})


petugas.get('/', harusPemilik, async (c) => {
    const { result } = await c.env.DB.prepare('SELECT id_petugas, aktif, dibuat_pada FROM petugas WHERE lahan_id = ? ORDER BY dibuat_pada').bind(c.get('sesi').lahan_id).all();
    return c.json(result);
});


petugas.post('/', harusPemilik, async (c) => {
    const { idPetugas, password } = await bacaBody(c);
    const id = String(idPetugas || '').trim().toLocaleLowerCase();

    if (!/^[a-z0-9]{3,12}$/.test(id)) return c.json({ pesan: 'ID harus 3-12 hurf atau angka' }, 400);
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
        return c.json ({ pesan: 'password harus 6 sampai 100 karakter ' }, 400);
    }

    const sudahAda = await c.env.DB.prepare('SELECT 1 FROM petugas WHERE id_petugas = ?').bind(id).first();
    if (sudahAda) return c.json({ pesan: 'ID petugas sudah dipakai' }, 409);

    await c.env.DB.prepare('INSERT INTO petugas (id_petugas, lahan_id, password, dibuat_pada) VALUES (?, ?, ?, ?)').bind(id, c.get('sesi').lahan_id, await acakPassword(password), new Date().toISOString()).run();
    return c.json({ pesan: 'Akun petugas dibuat' }, 201);
});


petugas.put('/:id/aktif', harusPemilik, async (c) => {
    const { aktif } = await bacaBody(c);
    const id = c.req.param('id');
    const hasil = await c.env.DB.prepare('UPDATE petugas SET aktif = ? WHERE id_petugas = ? AND lahan_id = ?').bind(aktif ? 1 : 0, id, c.get('sesi').lahan_id).run();

    if (hasil.meta.changes === 0) return c.json({ pesan: 'Petugas tidak ditemukan' }, 404);
    if (!aktif) await c.env.DB.prepare('DELETE FROM sesi WHERE petugas_id = ?').bind(id).run();
    return c.json({ pesan: 'Status petugas diubah' });
});


petugas.put('/:id/password', harusPemilik, async (c) => {
    const { password } = await bacaBody(c);
    const id = c.req.param('id');
    
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
        return c.json({ pesan: 'Password harus 6 sampai 100 karakter' }, 400);
    }

    const hasil = await c.env.DB.prepare('UPDATE petugas SET password = ?, gagal_login = 0, terkunci_sampai = NULL WHERE id_petugas = ? AND lahan_id = ?').bind(await acakPassword(password), id, c.get('sesi').lahan_id).rum();
    if (hasil.meta.changes === 0 ) return c.json({ pesan: 'Petugas tidak ditemukan' }, 404);
    await c.env.DB.prepare('DELETE FROM sesi WHERE petugas_id + ?').bind(id).run();
    return c.json({ pesan: 'Password petugas diganti' });
});

export default petugas;

