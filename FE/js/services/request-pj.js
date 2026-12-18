import { mockRequestPj } from '../data/request-pj.js';
import { ROLES, STATUS_REQUEST_PJ } from '../lib/constants.js';
import { isMockEnabled, apiFetch, delay } from './client.js';
import { validateLampiran } from '../lib/pengajuan-pj.js';
import { getCurrentUser } from '../state/session.js';
import * as store from '../state/store.js';
import { mockOrganisasi } from '../data/organisasi.js';
import { mockUsers } from '../data/users.js';

const mockLampiranUrlCache = new Map();

function buildSamplePdfBlob(filename) {
  const safeName = String(filename || 'lampiran.pdf').replace(/[()\\]/g, '_');
  const stream = `BT /F1 16 Tf 50 750 Td (Lampiran Surat Rekomendasi PJ) Tj 0 -28 Td /F1 12 Tf (Berkas: ${safeName}) Tj 0 -20 Td (Dokumen contoh mode simulasi PinjemDulu.) Tj ET`;
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

function resolveMockLampiranUrl(item) {
  if (!item) return null;
  if (item.lampiranUrl) return item.lampiranUrl;
  const nama = item.lampiran?.nama || item.lampiran?.name || '';
  if (!nama) return null;
  if (/\.(jpg|jpeg|png|webp|gif)$/i.test(nama)) {
    return 'assets/img/template-img.png';
  }
  if (/\.pdf$/i.test(nama)) {
    if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
      if (!mockLampiranUrlCache.has(nama)) {
        mockLampiranUrlCache.set(nama, URL.createObjectURL(buildSamplePdfBlob(nama)));
      }
      return mockLampiranUrlCache.get(nama);
    }
  }
  return null;
}

function withMockLampiranUrl(item) {
  if (!item) return item;
  const lampiranUrl = resolveMockLampiranUrl(item);
  return lampiranUrl ? { ...item, lampiranUrl } : { ...item };
}

export async function getRequestPj() {
  if (isMockEnabled()) {
    await delay(50);
    return mockRequestPj.map(withMockLampiranUrl);
  }
  const user = getCurrentUser();
  const isPj = Boolean(user?.isPj || String(user?.role || '').toLowerCase().includes('jawab') || user?.role === 'admin');
  const endpoint = isPj ? '/api/kelola-pengajuan-pj?limit=100' : '/api/pengajuan-pj?limit=100';
  const res = await apiFetch(endpoint);
  const list = Array.isArray(res) ? res : res?.data || [];
  return list.map((item) => ({
    ...item,
    id: String(item.idRequest || item.id),
    idRequest: item.idRequest,
    nama: item.namaPemohon || item.nama || 'Pemohon',
    namaPemohon: item.namaPemohon || item.nama || 'Pemohon',
    nim: item.nimPemohon || item.nim || '',
    nimPemohon: item.nimPemohon || item.nim || '',
    organisasi: item.okiPemohon || item.organisasi || 'Organisasi',
    okiPemohon: item.okiPemohon || item.organisasi || 'Organisasi',
    namaOrganisasi: item.okiPemohon || item.organisasi || 'Organisasi',
    pemohon: {
      nim: item.nimPemohon || item.nim,
      nama: item.namaPemohon || item.nama,
      organisasi: item.okiPemohon || item.organisasi,
    },
    tanggalPengajuan: item.tanggalRequest || item.tanggalPengajuan || item.createdAt,
    status: item.status,
    alasanPenolakan: item.alasanPenolakan,
    namaPemroses: item.namaPemroses,
    lampiranUrl: item.lampiranUrl,
    logoUrl: item.logoUrl || null,
  }));
}

export async function updateMockRequestPjStatus(id, status, alasanPenolakan = null) {
  if (!isMockEnabled()) {
    const cleanId = String(id).replace(/\D/g, '') || id;
    const isApprove = status === STATUS_REQUEST_PJ.DISETUJUI || String(status).toLowerCase() === 'disetujui';
    if (isApprove) {
      return await apiFetch(`/api/kelola-pengajuan-pj/${cleanId}/setujui`, {
        method: 'POST',
      });
    } else {
      return await apiFetch(`/api/kelola-pengajuan-pj/${cleanId}/tolak`, {
        method: 'POST',
        body: { alasan: alasanPenolakan || 'Ditolak oleh PJ' },
      });
    }
  }

  await delay(50);
  if (![STATUS_REQUEST_PJ.MENUNGGU, STATUS_REQUEST_PJ.DISETUJUI, STATUS_REQUEST_PJ.DITOLAK].includes(status)) {
    throw new Error('Status pengajuan PJ tidak valid.');
  }
  const row = mockRequestPj.find((item) => String(item.id) === String(id));
  if (!row) throw new Error('Pengajuan PJ tidak ditemukan.');
  row.status = status;
  if (status === STATUS_REQUEST_PJ.DITOLAK) row.alasanPenolakan = alasanPenolakan || 'Pengajuan ditolak oleh pengelola.';
  else row.alasanPenolakan = null;
  return { ...row };
}

function buatGalat(status, code, message, errors) {
  const err = new Error(message);
  err.status = status;
  err.statusCode = status;
  err.code = code;
  if (errors) err.errors = errors;
  err.response = { status, data: { code, message, ...(errors ? { errors } : {}) } };
  return err;
}

/**
 * Daftar pengajuan PJ milik satu pengguna (terbaru di atas).
 * @param {string} nim
 */
export async function getRequestPjSaya(nim) {
  if (isMockEnabled()) {
    await delay(50);
    return mockRequestPj
      .filter((item) => String(item.pemohon?.nim) === String(nim))
      .map(withMockLampiranUrl);
  }

  const res = await apiFetch('/api/pengajuan-pj?limit=100');
  const list = Array.isArray(res) ? res : res?.data || [];
  return list.map((item) => ({
    ...item,
    id: String(item.idRequest || item.id),
    idRequest: item.idRequest,
    pemohon: {
      nim: item.nimPemohon,
      nama: item.namaPemohon,
    },
    organisasi: {
      namaOrganisasi: item.okiPemohon,
      singkatan: item.okiPemohon,
      logoUrl: item.logoUrl,
    },
    namaOrganisasi: item.okiPemohon,
    logoUrl: item.logoUrl,
    tanggalPengajuan: item.tanggalRequest || item.tanggalPengajuan,
    status: item.status,
    alasanPenolakan: item.alasanPenolakan,
    namaPemroses: item.namaPemroses,
    tanggalDiproses: item.tanggalDiproses,
    lampiranUrl: item.lampiranUrl,
  }));
}

/**
 * Detail pengajuan PJ berdasarkan ID.
 * @param {number|string} id
 */
export async function getRequestPjDetail(id) {
  if (!isMockEnabled()) {
    const cleanId = String(id).replace(/\D/g, '') || id;
    const user = getCurrentUser();
    const isPj = Boolean(user?.isPj || String(user?.role || '').toLowerCase().includes('jawab') || user?.role === 'admin');
    const endpoint = isPj ? `/api/kelola-pengajuan-pj/${cleanId}` : `/api/pengajuan-pj/${cleanId}`;
    return await apiFetch(endpoint);
  }
  const found = mockRequestPj.find((item) => String(item.id) === String(id) || String(item.idRequest) === String(id)) || null;
  return withMockLampiranUrl(found);
}

/**
 * Buat pengajuan menjadi Penanggung Jawab. Pemohon diambil dari sesi login.
 * @param {{ lampiran: { name: string, size: number } | File | Blob }} payload
 * @param {object} [sesi] pengguna pemohon; default pengguna login
 */
export async function createRequestPj({ lampiran, lampiranFile } = {}, sesi = getCurrentUser()) {
  if (!isMockEnabled()) {
    const file = (typeof Blob !== 'undefined' && lampiran instanceof Blob)
      ? lampiran
      : (lampiran?.file || lampiranFile || lampiran);
    const formData = new FormData();
    if (typeof Blob !== 'undefined' && file instanceof Blob && file.name) {
      formData.append('lampiran', file, file.name);
    } else {
      formData.append('lampiran', file);
    }
    return await apiFetch('/api/pengajuan-pj', {
      method: 'POST',
      body: formData,
    });
  }

  await delay(50);
  // Sesi hanya menyimpan data ringkas; profil lengkap (organisasi) diambil dari data pengguna.
  const pemohon = sesi ? mockUsers.find((u) => String(u.nim) === String(sesi.nim)) || sesi : null;
  if (!pemohon) throw buatGalat(401, 'UNAUTHORIZED', 'Anda harus masuk (login) terlebih dahulu.');
  const roleLower = String(pemohon.role || '').trim().toLowerCase();
  if (pemohon.isPj || pemohon.role === ROLES.PENANGGUNG_JAWAB || roleLower === 'penanggung jawab' || roleLower === 'penanggung_jawab') {
    throw buatGalat(403, 'HANYA_PEMINJAM', 'Fitur ini hanya untuk role Peminjam.');
  }
  const pesan = validateLampiran(lampiran);
  if (pesan) throw buatGalat(422, 'VALIDASI_GAGAL', pesan, { lampiran: pesan });

  const organisasi =
    mockOrganisasi.find((o) => o.namaOrganisasi === pemohon.displayOrganization) ||
    pemohon.organisasi ||
    null;
  const rawFile = (typeof Blob !== 'undefined' && lampiran instanceof Blob)
    ? lampiran
    : (typeof Blob !== 'undefined' && lampiran?.file instanceof Blob ? lampiran.file : (typeof Blob !== 'undefined' && lampiranFile instanceof Blob ? lampiranFile : null));
  const lampiranNama = lampiran?.name || lampiran?.nama || lampiran?.file?.name || 'lampiran';
  const uploadedUrl = rawFile && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
    ? URL.createObjectURL(rawFile)
    : resolveMockLampiranUrl({ lampiran: { nama: lampiranNama } });

  const baru = {
    id: `req-pj-${Date.now().toString(36)}-${mockRequestPj.length + 1}`,
    pemohon,
    organisasi,
    tanggalPengajuan: new Date().toISOString().slice(0, 19),
    status: STATUS_REQUEST_PJ.MENUNGGU,
    alasan: '',
    lampiranUrl: uploadedUrl,
    lampiran: {
      nama: lampiranNama,
      ukuran: lampiran?.size || lampiran?.ukuran || lampiran?.file?.size || 0,
    },
  };
  mockRequestPj.unshift(baru);
  try { store.save('data:request-pj', mockRequestPj); } catch (error) {
    if (!store.isQuotaExceededError(error)) throw error;
  }
  return { ...baru };
}
