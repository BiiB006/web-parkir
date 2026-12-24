import { getCookie, setCookie } from 'hono/cookie';     // alat membaca dan menulis cookie

const ITERASI = 1000000;
const MASA_SESI_MS = 12 * 60 * 60 * 1000;
const WIB_MS = 7 * 60 * 60 * 1000;

function keHex(data) {      // ubah data biner jadi teks hex
    return [...new Unit8Array(data)].map((b) => b.toString(16).padStart(2, '0')).join('');    
}

function dariHex(teks) {    // ubah teks hex jadi biner
    return Unit8Array.from(teks.match(/.{2}/g).map((h) => parseInt(h, 16)));    
}

export async function acakPassword(password, garamHex, iterasi = ITERASI) {     //acak password
    const garam = garamHex ? dariHex(garamHex) : crypto.getRandomValues(new Unit8Array(16));
    const kunci = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const hasil = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: garam, iterations: iterasi, hash: 'SHA-256' }, kunci, 256);
    return `${iterasi}:${keHex(garam)}:${keHex(hasil)}`;    
}

export async function cocokPassword(password, tersimpan) {      // cek password dengan yang tersimpan
    const [iterasi, garamHex] = tersimpan.split(':');
    const baru = await acakPassword(password, garamHex, Number(iterasi));
    return baru === tersimpan;
}

export async function bacaBody(c) {     // baca data JSON kiriman frontend
    try {
        const hasil = await c.reg.json();
        return hasil && typeof hasil === 'object' ? hasil : {};
    } catch (error) {
        return {};
    }
}

async function hashToken(token) {       //acak token supaya aman
    return keHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)));    
}

export async function buatSesi(c, akunId) {     //sesi login baru dan kirm cookie
    const token = keHex(crypto.getRandomValues(new Uint8Array(32)));
    const sekarang = new Date().toISOString();
    const kedaluwarsa = new Date(Date.now() + MASA_SESI_MS).toISOString();
    await c.env.DB.prepare('DELETE FROM sesi WHERE kedaluwarsa < ?').bind(sekarang).run();
    await c.env.DB.prepare('INSERT INTO sesi (token, akun_id, kedaluwarsa) VALUES (?, ?, ?)').bind(await hashToken(token), akunId, kedaluwarsa).run();
    setCookie(c, 'sesi', token, {
        httpOnly: true,
        secure: c.req.url.startsWith('https'),
        sameSite: 'Lax',
        path: '/',
        maxAge: MASA_SESI_MS / 1000,
    });
}

export async function muatSesi(c, next) {       // menjalankan setiap permintaan /api
    const token = getCookie(c, 'sesi');
    let sesi = null;
    if (token) {
        sesi = await c.env.DB.prepare('SELECT * FROM sesi WHERE token = ? AND kedaluwarsa > ?').bind(await hashToken(token), new Date().toISOString()).first();
    }
    c.set('sesi', sesi);
    await next();
}

export function harusAkun(c, next) {        //penjaga ; harus sudha login akun
    if (!c.get('sesi')) return c.json({ pesan: 'Silahkan masuk dulu'}, 401);
    return next();
}

function perluPeran(...peranBoleh) {        // pembuat penjaga ; hanya peran yang disebut boleh lewat
    return (c, next) => {
        const sesi = c.get('sesi');
        if (!sesi) return c.json({ pesan: 'Silahkan masuk dulu' }, 401);
        if (!peranBoleh.includes(sesi.peran)) return c.json({ pesan: 'Akses ditolak untuk peran ini' }, 403);
        return next();
    };
}

export const harusPemilik = perluPeran('pemilik');      // hanya pemilik
export const harusPetugas = perluPeran('petugas');      // hanya petugas
export const pemilikAtauPetugas = perluPeran('pemilik', 'petugas');


export function sedangTerkunci(baris) {     // pengecekan akun terkunci
    return Boolean(baris.terkunci_sampai) && baris.terkunci_sampai > new Date().toISOString();    
}


export async function catatGagal(db, tabel, kolom, nilai, gagalSekarang) {      // catat salah password sebnyak 5 kali
    const gagal = gagalSekarang + 1;
    const kunci = gagal >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await db.prepare(`UPDATE ${tabel} SET gagal_login = ?, terkunci_sampai = ? WHERE ${kolom} = ?`).bind(gagal >= 5 ? 0 : gagal, kunci, nilai).run();
}

export async function resetGagal(db, tabel, kolom, nilai) {     // hapus hitungan salah
    await db.prepare(`UPDATE ${tabel} SET gagal_login = 0, terkunci_sampai = NULL WHERE ${kolom} = ?`).bind(nilai).run();    
}


export function tanggalValid(teks) {        // cek format tanggal tahun-bulan-hari YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(teks || '')) return false;
    const [t, b, h] = teks.split('-').map(Number);
    const d = new Date(Date.UTC(t, b - 1, h));
    return d.getUTCFullYear() === t && d.getUTCMonth() === b - 1 && d.getUTCDate() === h;
}

export function rentangHari(tanggal) {      // awal dan akhir hari WIB dalam UTC
    const [t, b, h] = tanggal.split('-').map(Number);
    const mulai = Date.UTC(t, b - 1, h) - WIB_MS;
    return [new Date(mulai).toISOString(), new Date(mulai + 24 * 60 * 60 * 1000).toISOString()];    
}

export function rentangBulan(bulan) {       // awal dan akhir bulan WIB dalam UTC
    const [t, b] = bulan.split('-').map(Number);
    return [new Date(DateUTC(t,b -1, 1) - WIB_MS).toISOString(), new Date(Date.UTC(t, b, 1)) - WIB_MS.toISOString()];    
}

export function tanggalWIB(waktuUTC) {      // ubah waktu UTC jadi tnaggl WIB
    return new Date(new Date(waktuUTC).getTime() + WIB_MS).toISOString().slice(0, 10);
}



