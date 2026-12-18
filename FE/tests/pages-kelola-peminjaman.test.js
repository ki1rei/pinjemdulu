import test from 'node:test';
import assert from 'node:assert/strict';

import * as KelolaPeminjamanPage from '../js/pages/kelola-peminjaman.js';
import { setMockEnabled } from '../js/services/client.js';
import { STATUS_PEMINJAMAN } from '../js/lib/constants.js';
import { mockPeminjaman } from '../js/data/peminjaman.js';

test('pages-kelola-peminjaman: render merender judul, search input, filter button, tabel, dan filter modal', () => {
  const html = KelolaPeminjamanPage.render();
  assert.ok(typeof html === 'string');
  assert.ok(html.includes('Kelola Peminjaman'));
  assert.ok(html.includes('search-peminjam'));
  assert.ok(html.includes('btn-filter-peminjaman'));
  assert.ok(html.includes('dialog-filter-peminjaman'));
  assert.ok(html.includes('Filter Kelola Peminjaman'));
  assert.ok(html.includes('OKI Peminjam'));
  assert.ok(html.includes('Tanggal Peminjaman'));
  assert.ok(html.includes('Status'));
  assert.ok(html.includes('Pilih OKI'));
  assert.ok(html.includes('Pilih Tanggal'));
  assert.ok(html.includes('Pilih status'));
  assert.ok(html.includes('Diajukan'));
  assert.ok(html.includes('Disetujui'));
  assert.ok(html.includes('Dipinjam'));
  assert.ok(html.includes('Ditolak'));
  assert.ok(html.includes('Reset'));
  assert.ok(html.includes('Terapkan'));
});

test('pages-kelola-peminjaman: modal pengambilan menonaktifkan datepicker dan attach foto sebelum tanggal mulai', async () => {
  setMockEnabled(true);
  const futureDate = '2099-12-22';
  const futureEnd = '2099-12-25';
  const tempRow = {
    id: 'pinjam-future-test',
    idPeminjaman: 'pinjam-future-test',
    status: STATUS_PEMINJAMAN.DISETUJUI,
    startDate: futureDate,
    endDate: futureEnd,
    mulai: futureDate,
    selesai: futureEnd,
    jumlahPinjam: 1,
    pengguna: { nama: 'Peminjam Uji', displayOrganization: 'HMTI' },
    inventaris: { namaBarang: 'Proyektor Uji', namaOrganisasi: 'BEM' },
  };
  mockPeminjaman.unshift(tempRow);

  const listeners = {};
  let pickerOpened = false;
  let fileDialogOpened = false;
  const root = {
    innerHTML: '',
    addEventListener(evt, fn) { listeners[evt] = fn; },
    removeEventListener(evt) { delete listeners[evt]; },
    querySelector(sel) {
      if (sel === '#tanggal-pengambilan') {
        return {
          showPicker() { pickerOpened = true; },
          focus() {},
          click() { pickerOpened = true; },
        };
      }
      if (sel === '#pickup-photo') {
        return {
          click() { fileDialogOpened = true; },
        };
      }
      return null;
    },
  };

  try {
    await KelolaPeminjamanPage.mount(root);
    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'pickup', id: 'pinjam-future-test' } } : null) },
    });

    assert.ok(root.innerHTML.includes('Pengambilan barang belum dapat diproses sebelum tanggal mulai'));
    assert.match(root.innerHTML, /data-action="open-pickup-date"[^>]*aria-disabled="true"/);
    assert.match(root.innerHTML, /id="tanggal-pengambilan"[^>]*disabled/);
    assert.match(root.innerHTML, /data-action="choose-pickup-photo"[^>]*disabled/);
    assert.match(root.innerHTML, /id="pickup-photo"[^>]*disabled/);
    assert.match(root.innerHTML, /data-action="submit-pickup"\s+disabled/);

    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'open-pickup-date' } } : null) },
    });
    await listeners.click({
      target: { closest: (s) => (s === '[data-action]' ? { dataset: { action: 'choose-pickup-photo' } } : null) },
    });

    assert.equal(pickerOpened, false, 'Datepicker tidak boleh terbuka sebelum tanggal mulai');
    assert.equal(fileDialogOpened, false, 'Attach foto tidak boleh terbuka sebelum tanggal mulai');
  } finally {
    KelolaPeminjamanPage.unmount();
    mockPeminjaman.shift();
    setMockEnabled(null);
  }
});

test('pages-kelola-peminjaman: menyembunyikan status fase pengembalian (Pengembalian, Selesai, Menunggu Pengembalian)', async () => {
  setMockEnabled(true);
  const extraRows = [
    {
      id: 'pinjam-aktif-test',
      idPeminjaman: 'pinjam-aktif-test',
      status: 'Dipinjam',
      startDate: '2026-12-17',
      endDate: '2026-12-20',
      jumlahPinjam: 1,
      pengguna: { nama: 'Peminjam Aktif Uji', displayOrganization: 'HMTI' },
      inventaris: { namaBarang: 'Barang Dipinjam Uji', namaOrganisasi: 'BEM' },
    },
    {
      id: 'pinjam-pengembalian-test',
      idPeminjaman: 'pinjam-pengembalian-test',
      status: 'Pengembalian',
      startDate: '2026-12-15',
      endDate: '2026-12-18',
      jumlahPinjam: 1,
      pengguna: { nama: 'Peminjam Pengembalian Uji', displayOrganization: 'HMTI' },
      inventaris: { namaBarang: 'Barang Pengembalian Uji', namaOrganisasi: 'BEM' },
    },
    {
      id: 'pinjam-selesai-test',
      idPeminjaman: 'pinjam-selesai-test',
      status: 'Selesai',
      startDate: '2026-12-14',
      endDate: '2026-12-17',
      jumlahPinjam: 1,
      pengguna: { nama: 'Peminjam Selesai Uji', displayOrganization: 'HMTI' },
      inventaris: { namaBarang: 'Barang Selesai Uji', namaOrganisasi: 'BEM' },
    },
  ];
  mockPeminjaman.unshift(...extraRows);

  const root = {
    innerHTML: '',
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
  };

  try {
    await KelolaPeminjamanPage.mount(root);
    assert.ok(root.innerHTML.includes('Barang Dipinjam Uji'), 'Status Dipinjam harus tampil di Kelola Peminjaman');
    assert.equal(root.innerHTML.includes('Barang Pengembalian Uji'), false, 'Status Pengembalian tidak boleh tampil di Kelola Peminjaman');
    assert.equal(root.innerHTML.includes('Barang Selesai Uji'), false, 'Status Selesai tidak boleh tampil di Kelola Peminjaman');
  } finally {
    KelolaPeminjamanPage.unmount();
    mockPeminjaman.splice(0, extraRows.length);
    setMockEnabled(null);
  }
});
