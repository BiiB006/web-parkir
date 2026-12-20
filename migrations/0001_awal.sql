CREATE TABLE akun (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    dibuat_pada TEXT NOT NULL,
    gagal_login INTEGER NOT NULL DEFAULT 0,
    terkunci_sampai TEXT
);

CREATE TABLE petugas (
    id_petugas TEXT PRIMARY KEY,
    lahan_id INTEGER NOT NULL,
    password TEXT NOT NULL,
    aktif INTEGER NOT NULL DEFAULT 1,
    dibuat_pada TEXT NOT NULL,
    gagal_login INTEGER NOT NULL DEFAULT 0,
    terkunci_sampai TEXT
);

CREATE TABLE tarif (
    lahan_id INTEGER NOT NULL,
    jenis TEXT NOT NULL,
    harga INTEGER NOT NULL,
    PRIMARY KEY (lahan_id, jenis)
);

CREATE TABLE kendaraan (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lahan_id INTEGER NOT NULL,
    petugas_id TEXT NOT NULL,
    nopol TEXT NOT NULL,
    jenis TEXT NOT NULL,
    tarif INTEGER NOT NULL,
    waktu_masuk TEXT NOT NULL,
    waktu_keluar TEXT
);

CREATE INDEX idx_kendaraan_keluar ON kendaraan (lahan_id, waktu_keluar);

CREATE TABLE sesi (
    token TEXT PRIMARY KEY,
    akun_id INTEGER NOT NULL,
    peran TEXT,
    lahan_id INTEGER,
    kadaluwarsa TEXT NOT NULL
);