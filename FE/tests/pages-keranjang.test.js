import test from 'node:test';
import assert from 'node:assert/strict';

import * as KeranjangPage from '../js/pages/keranjang.js';
import { addToKeranjang, getKeranjang, getKeranjangCount, clearKeranjang } from '../js/state/keranjang.js';
import { login as loginSession, logout, _resetSession } from '../js/state/session.js';
import { switchOki } from '../js/services/auth.js';
import { setMockEnabled } from '../js/services/client.js';
import * as store from '../js/state/store.js';

function renderCart({ formState = {}, noAvailable = false } = {}) {
  return KeranjangPage.render({
    items: [{ idInventaris: 'inv-1', namaBarang: 'Proyektor', jumlah: 1 }],
    details: { 'inv-1': { totalBarang: 2 } },
    user: { nim: '123456789012', nama: 'Pengguna', singkatan: 'HMM' },
    formState: {
      startDate: '2026-12-10',
      endDate: '2026-12-12',
      keperluan: '',
      isSubmitting: false,
      errors: {},
      ...formState,
    },
    today: '2026-12-08',
    loading: false,
    noAvailable,
  }).toString();
}

function getSubmitButton(html) {
  return html.match(/<button[^>]*data-action="kirim"[^>]*>/)?.[0] || '';
}

test('keranjang: tombol kirim aktif saat tanggal dipilih meski keperluan kosong', () => {
  const button = getSubmitButton(renderCart());

  assert.ok(button, 'tombol Kirim Pengajuan dirender');
  assert.doesNotMatch(button, /\sdisabled(?:\s|>)/);
});

test('keranjang: tombol kirim tetap nonaktif bila tanggal belum lengkap', () => {
  const button = getSubmitButton(renderCart({
    formState: { endDate: null, keperluan: 'Keperluan kegiatan' },
  }));

  assert.match(button, /\sdisabled(?:\s|>)/);
});

test('keranjang: tombol kirim tetap nonaktif bila tidak ada tanggal tersedia', () => {
  const button = getSubmitButton(renderCart({ noAvailable: true }));

  assert.match(button, /\sdisabled(?:\s|>)/);
});

test('keranjang: hanya terikat ke 1 akun/OKI dan otomatis ter-reset saat switch OKI atau logout', async () => {
  _resetSession();
  store.reset();
  clearKeranjang();
  setMockEnabled(true);

  try {
    const hmsUser = {
      nim: '2441720001',
      namaPengguna: 'Bima',
      idOrganisasi: 5,
      role: 'peminjam',
      isPj: false,
      organisasi: { idOrganisasi: 5, singkatan: 'HMS', namaOrganisasi: 'Himpunan Mahasiswa Sipil' },
      organisasiList: [
        { idOrganisasi: 5, singkatan: 'HMS', namaOrganisasi: 'Himpunan Mahasiswa Sipil', role: 'Peminjam', isPj: false },
        { idOrganisasi: 6, singkatan: 'HMM', namaOrganisasi: 'Himpunan Mahasiswa Mesin', role: 'Peminjam', isPj: false },
      ],
    };

    loginSession(hmsUser, 'tok-hms');
    addToKeranjang({ idInventaris: 'inv-hmm-1', jumlah: 1, namaBarang: 'Las Listrik HMM', oki: 'HMM' });
    assert.equal(getKeranjangCount(), 1);
    assert.equal(getKeranjang()[0].idInventaris, 'inv-hmm-1');

    // Switch dari HMS ke HMM harus mereset keranjang karena katalog/akun OKI berubah.
    await switchOki(6);
    assert.equal(getKeranjangCount(), 0);
    assert.deepEqual(getKeranjang(), []);

    // Menambahkan item baru di HMM hanya terlihat untuk HMM, dan ter-reset saat akun berganti.
    addToKeranjang({ idInventaris: 'inv-hmti-2', jumlah: 2, namaBarang: 'Proyektor', oki: 'HMTI' });
    assert.equal(getKeranjangCount(), 1);

    loginSession({
      nim: '2441720099',
      namaPengguna: 'Citra',
      idOrganisasi: 1,
      role: 'peminjam',
      organisasi: { idOrganisasi: 1, singkatan: 'HMTI' },
    }, 'tok-citra');
    assert.equal(getKeranjangCount(), 0);

    logout();
    assert.equal(getKeranjangCount(), 0);
  } finally {
    setMockEnabled(null);
    _resetSession();
    store.reset();
    clearKeranjang();
  }
});
