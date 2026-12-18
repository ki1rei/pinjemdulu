<?php
// Mengaktifkan mode tipe ketat: PHP tidak akan otomatis mengubah tipe data
// (misal "5" jadi 5), jadi bug tipe data lebih cepat ketahuan.
declare(strict_types=1);

/*
 * Kelola Kategori. Kategori bersifat global (dipakai semua OKI), jadi semua PJ boleh mengelolanya.
 * Nama unik tanpa membedakan huruf besar/kecil (indeks uq_kategori_nama).
 */

// ============================================================
// 1. VALIDASI INPUT NAMA KATEGORI
// ============================================================

// Fungsi bantu: mengambil & memvalidasi "namaKategori" dari body request.
// Mengembalikan string nama yang sudah bersih.
function kategori_nama_dari_body(): string
{
    // Wadah untuk menampung pesan error validasi (key = nama field).
    $err = [];

    // Ambil field 'namaKategori' dari body. Parameter (perkiraan): nama field,
    // wadah error, wajib diisi (true), batas panjang mentah 1000, label untuk pesan error.
    // Batasnya sengaja longgar (1000) karena pengecekan 30 karakter dilakukan setelah dirapikan.
    $nama = f_str('namaKategori', $err, true, 1000, 'Nama kategori');

    // Lanjut hanya jika pengambilan field berhasil (tidak null).
    if ($nama !== null) {
        // Rapikan spasi: \s+ = satu atau lebih spasi/tab/newline, diganti 1 spasi.
        // Flag /u = mode Unicode. Hasilnya spasi ganda di tengah jadi satu.
        // trim() membuang spasi di awal/akhir.
        $nama = trim((string) preg_replace('/\s+/u', ' ', $nama));

        // Jika setelah dirapikan ternyata kosong (misal user cuma mengisi spasi)...
        if ($nama === '') {
            $err['namaKategori'] = 'Nama kategori wajib diisi';
        // ...atau lebih dari 30 karakter (mb_strlen menghitung karakter Unicode dengan benar).
        } elseif (mb_strlen($nama) > 30) {
            $err['namaKategori'] = 'Nama kategori maksimal 30 karakter';
        }
    }

    // Jika $err berisi sesuatu, fungsi ini menghentikan proses dan mengirim
    // respons error validasi (kemungkinan 422). Kalau kosong, lanjut.
    validasi_selesai($err);

    // Kembalikan nama yang sudah bersih.
    return (string) $nama;
}

// ============================================================
// 2. HELPER ERROR "KATEGORI SUDAH ADA"
// ============================================================

// Return type "never" = fungsi ini tidak pernah kembali (selalu mengakhiri request).
function kategori_sudah_ada(): never
{
    // fail(status HTTP, kode error, pesan, detail per field).
    // 409 = Conflict. Dipakai di tambah & ubah agar tidak menulis ulang.
    fail(409, 'KATEGORI_SUDAH_ADA', 'Kategori sudah ada', ['namaKategori' => 'Nama kategori sudah digunakan']);
}

// ============================================================
// 3. LIST KATEGORI (GET)
// ============================================================

// $p = parameter route (tidak dipakai di sini, tapi signature handler seragam).
function h_kk_list(array $p): void
{
    // Subquery sebagai sumber data (diberi alias "t").
    $from = '(SELECT k.id_kategori, k.nama_kategori,
                     -- Hitung jumlah barang per kategori, dicast ke integer.
                     COUNT(i.id_inventaris)::integer AS jumlah_barang,
                     -- Kategori boleh dihapus kalau jumlah barangnya 0.
                     (COUNT(i.id_inventaris) = 0) AS bisa_dihapus
              FROM kategori k
              -- LEFT JOIN: kategori tanpa barang tetap muncul (jumlahnya 0).
              -- Hanya barang yang belum dihapus lunak yang dihitung.
              LEFT JOIN inventaris i ON i.id_kategori = k.id_kategori AND i.deleted_at IS NULL
              -- Hanya kategori yang belum dihapus lunak.
              WHERE k.deleted_at IS NULL
              GROUP BY k.id_kategori, k.nama_kategori) t';

    // Objek pembangun klausa WHERE dinamis.
    $w = new Where();
    // Tambahkan filter pencarian (query ?cari=...) pada kolom nama_kategori.
    filter_cari($w, ['nama_kategori']);
    // paginate(kolom, sumber, where, urutan, ukuran halaman 20) menjalankan query
    // berpaginasi, lalu list_out() mengirimnya sebagai JSON.
    list_out(paginate('id_kategori, nama_kategori, jumlah_barang, bisa_dihapus', $from, $w, 'nama_kategori', 20));
}

// ============================================================
// 4. TAMBAH KATEGORI (POST)
// ============================================================

function h_kk_tambah(array $p): void
{
    // Ambil & validasi nama (otomatis berhenti kalau tidak valid).
    $nama = kategori_nama_dari_body();
    try {
        // INSERT dan langsung minta balik id baru (RETURNING, fitur PostgreSQL).
        // :n adalah prepared statement, aman dari SQL injection.
        $id = (int) db_val('INSERT INTO kategori (nama_kategori) VALUES (:n) RETURNING id_kategori', ['n' => $nama]);
    } catch (PDOException $e) {
        // Kode 23505 = pelanggaran unique constraint, artinya nama sudah ada
        // (case-insensitive lewat indeks uq_kategori_nama).
        if (pg_state($e) === '23505') {
            kategori_sudah_ada();
        }
        // Error lain dilempar lagi agar ditangani handler global.
        throw $e;
    }
    // Respons sukses, HTTP 201 (Created).
    json_out(['message' => 'Kategori berhasil ditambahkan', 'idKategori' => $id, 'namaKategori' => $nama], 201);
}

// ============================================================
// 5. UBAH KATEGORI (PUT/PATCH)
// ============================================================

function h_kk_ubah(array $p): void
{
    // Ambil id dari URL (misal /kategori/5), kemungkinan sekaligus divalidasi.
    $id = path_id($p);
    // Ambil & validasi nama baru.
    $nama = kategori_nama_dari_body();
    try {
        // UPDATE hanya pada kategori yang belum terhapus.
        // db_exec mengembalikan jumlah baris yang terpengaruh.
        $n = db_exec(
            'UPDATE kategori SET nama_kategori = :n WHERE id_kategori = :id AND deleted_at IS NULL',
            ['n' => $nama, 'id' => $id]
        );
    } catch (PDOException $e) {
        // Nama baru bentrok dengan kategori lain -> 409.
        if (pg_state($e) === '23505') {
            kategori_sudah_ada();
        }
        throw $e;
    }
    // 0 baris terpengaruh = id tidak ada / sudah dihapus -> 404.
    if ($n === 0) {
        fail(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
    }
    // Sukses (default HTTP 200).
    json_out(['message' => 'Kategori berhasil diperbarui', 'idKategori' => $id, 'namaKategori' => $nama]);
}

// ============================================================
// 6. HAPUS KATEGORI (DELETE, soft delete)
// ============================================================

function h_kk_hapus(array $p): void
{
    // Ambil id dari URL.
    $id = path_id($p);

    // Pastikan kategori ada dan belum terhapus; kalau tidak, otomatis 404.
    ambil_atau_404(
        'SELECT 1 FROM kategori WHERE id_kategori = :id AND deleted_at IS NULL',
        ['id' => $id],
        'Kategori tidak ditemukan'
    );
    try {
        // Hapus lunak (soft delete) lewat stored procedure di database,
        // supaya riwayat barang terhapus yang memakai kategori ini tetap utuh.
        // me() = data user yang sedang login.
        $u = me();
        // CAST eksplisit agar PostgreSQL tidak bingung tipe parameter.
        // Yang dikirim: id kategori, NIM pelaku, dan id organisasinya (untuk pencatatan/audit).
        db_one(
            'SELECT sp_hapus_kategori(CAST(:id AS integer), CAST(:nim AS varchar), CAST(:org AS integer))',
            ['id' => $id, 'nim' => $u['nim'], 'org' => (int) $u['id_organisasi']]
        );
    } catch (PDOException $e) {
        // P0001 = error yang sengaja dilempar stored procedure lewat RAISE EXCEPTION.
        if (pg_state($e) === 'P0001') {
            // Ambil teks pesan errornya untuk dibedakan jenisnya.
            $msg = pg_message($e);
            // Pesan "tidak ditemukan" -> 404.
            if (str_contains($msg, 'Kategori tidak ditemukan')) {
                fail(404, 'NOT_FOUND', 'Kategori tidak ditemukan');
            }
            // Pesan "masih digunakan" -> kategori masih punya barang, tidak boleh dihapus.
            if (str_contains($msg, 'masih digunakan')) {
                // Hitung barang aktif yang memakai kategori ini,
                // dipakai FE untuk dialog "Kategori Tidak Bisa Dihapus".
                $jml = (int) db_val(
                    'SELECT COUNT(*) FROM inventaris WHERE id_kategori = :id AND deleted_at IS NULL',
                    ['id' => $id]
                );
                // 409 Conflict + jumlah barang (dikirim sebagai string).
                fail(
                    409,
                    'KATEGORI_DIPAKAI',
                    'Kategori Tidak Bisa Dihapus karena masih dipakai oleh barang inventaris',
                    ['jumlahBarang' => (string) $jml]
                );
            }
        }
        // Error tak terduga dilempar ulang.
        throw $e;
    }
    // Berhasil dihapus.
    json_out(['message' => 'Kategori berhasil dihapus']);
}