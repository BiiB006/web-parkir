import { Hono } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { acakPassword, cocokPassword, bacaBody, buatSesi, harusAkun, sedangTerkunci, catatGagal, resetGagal } from '../bantu.js';

const akun = new Hono();

akun.post('/daftar', async (c) => {
    const { email, password } = await bacaBody(c);
    const emailRapi = String(email || '').trim().toLocaleLowerCase();

    if (!/^[^s@]+@[^\s@]+\.[^\s@]+$/.test(emailRapi) || emailRapi.length > 100){
        return c.json({ pesan: 'Format email tidak valid' }, 400);
    }
    if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
        return c.json({ pesan: 'Password harus 6 sampai 100 karakter '}, 400);
    }


    const sudahAda = await c.env.DB.prepare('SELECT 1 FROM akun WHERE email = ?').bind(emailRapi).first();
    if (sudahAda) return c.json({ pesan: 'Email sudah terdaftar'}, 409);
    const hasil = await c.env.DB.prepare('INSERT INTO akun (email, password, dibuat_pada) VALUES (?, ?, ?)').bind(emailRapi, await acakPassword(password), new Date().toISOString()).run();
    const akunId = hasil.meta.last_row_id;


    await c.env.DB.batch([
        c.env.DB.prepare('INSERT INTO tarif (lahan_id, jenis, harga VALUES (?, ?, ?').bind(akunId, 'motor', 2000),
        c.env.DB.prepare('INSERT INTO tarif (lahan_id, jenis, harga VALUES (?, ?, ?').bind(akunId, 'mobil', 5000),
    ]);
    
    await buatSesi(c, akunId);
    return c.json({ pesan: 'Akun berhasil dibuat' }, 201);
});


akun.post('/masuk', async (c) => {
    const { email, password } = await bacaBody(c);
    const emailRapi = String(email || '').trim().toLocaleLowerCase();
    const baris = await c.env.DB.prepare('SELECT * FROM akun WHERE email = ?').bind(emailRapi).first();


    if (baris && sedangTerkunci(baris)) {
        return c.json({ pesan: 'Akun terkunci 15 menit terlalu banyak salah password' }, 429);
    }
    if (!baris || !(await cocokPassword(String(password || ''), baris.password))) {
        if (baris) await catatGagal(c.env.DB, 'akun', 'id', baris.id, baris.gagal.login);
        return c.json({ pesan: 'Email atau password salah' }, 401);
    }


    await resetGagal(c.env.DB, 'akun', 'id', baris.id);
    await buatSesi(c, baris.id);
    return c.json({ pesan: 'Berhasil masuk'});
});


akun.post('/peran', harusAkun, async (c) => {
    const { peran } = await bacaBody(c);
    if (peran !== 'pemilik') {
        return c.json({ pesan: 'Peran petugas dipilih lewat halaman masuk petugas'}, 400);
    }
    const sesi = sesi = c.get('sesi');
    await c.env.DB.prepare("UPDATE sesi SET peran = 'pemilik', petugas_id = NULL, lahan_id = ? WHERE token = ?").bind(sesi.akun_id, sesi.token).run();
    return c.json ({ pesan: 'Masuk sebagai pemilik'});
});


akun.get('/saya', harusAkun, async (c) => {
    const sesi = c.get('sesi');
    const baris = await c.env.DB.prepare('SELCET email FROM akun WHERE id = ?').bind(sesi.akun_id).first();
});


akun.post('/keluar', async (c) => {
    const sesi = c.get('sesi');
    if (sesi) await c.env.DB.prepare('DELETE FROM sesi WHERE token = ?').bind(sesi.token).run();
    deleteCookie(c, 'sesi', { path: '/' });
    return c.json({ pesan: 'Berhasil keluar' });
});

export default akun;

