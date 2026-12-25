/**
 * pengajuan-pj.js — Logika murni halaman Pengajuan PJ (peminjam).
 * Tanpa akses DOM/storage agar mudah diuji.
 */
import { STATUS_REQUEST_PJ } from './constants.js';

export const MAKS_UKURAN_LAMPIRAN = 2 * 1024 * 1024; // 2 MB
export const EKSTENSI_LAMPIRAN = ['jpg', 'jpeg', 'png', 'pdf'];

export const TAB_PENGAJUAN_PJ = [
  { key: STATUS_REQUEST_PJ.MENUNGGU, label: 'Menunggu' },
  { key: STATUS_REQUEST_PJ.DISETUJUI, label: 'Disetujui' },
  { key: STATUS_REQUEST_PJ.DITOLAK, label: 'Ditolak' },
];

/**
 * Validasi berkas lampiran surat.
 * @param {{ name?: string, size?: number }|null|undefined} file
 * @returns {string} pesan galat, atau '' bila valid
 */
export function validateLampiran(file) {
  const target = file && typeof file === 'object' && file.file ? file.file : file;
  if (!target || !target.name) return 'Lampiran surat wajib diunggah.';
  const ext = String(target.name).split('.').pop().toLowerCase();
  if (!EKSTENSI_LAMPIRAN.includes(ext)) return 'Format lampiran harus JPG, PNG, atau PDF.';
  if (!(Number(target.size) > 0)) return 'Lampiran surat tidak boleh kosong.';
  if (Number(target.size) > MAKS_UKURAN_LAMPIRAN) return 'Ukuran lampiran maksimal 2MB.';
  return '';
}

/** Filter pengajuan milik NIM tertentu pada tab status tertentu. */
export function filterPengajuanPj(rows, { nim, status } = {}) {
  return (rows || []).filter((row) => {
    const rowNim = row.pemohon?.nim || row.nimPemohon || row.nim;
    if (nim && String(rowNim) !== String(nim)) return false;
    return !status || String(row.status).toLowerCase() === String(status).toLowerCase();
  });
}

/** Nama organisasi yang ditampilkan untuk pemohon. */
export function namaOrganisasiPemohon(pemohon, organisasi = null) {
  if (typeof organisasi === 'string' && organisasi.trim()) return organisasi.trim();
  if (typeof pemohon?.organisasi === 'string' && pemohon.organisasi.trim()) return pemohon.organisasi.trim();
  return (
    organisasi?.namaOrganisasi ||
    organisasi?.singkatan ||
    pemohon?.displayOrganization ||
    pemohon?.organisasi?.namaOrganisasi ||
    pemohon?.organisasi?.singkatan ||
    '—'
  );
}

/**
 * Validasi URL lampiran atau media agar hanya memakai skema yang aman.
 * @param {string|null|undefined} value
 * @returns {string}
 */
export function sanitizeMediaUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (raw.startsWith('/') && !raw.startsWith('//')) return raw;
  if (/^(?:https?:|blob:)/i.test(raw)) return raw;
  if (/^data:(?:image\/(?:png|jpe?g|webp|gif)|application\/pdf);base64,/i.test(raw)) return raw;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) && !raw.startsWith('//')) return raw;
  return '';
}

/**
 * Ekstrak metadata tampilan lampiran (url aman, nama berkas, jenis gambar/PDF, ikon).
 * @param {object} row
 * @param {{ emptyLabel?: string, defaultFileLabel?: string }} [options]
 */
export function resolveLampiranMeta(row, { emptyLabel = '', defaultFileLabel = 'Lampiran Surat' } = {}) {
  const url = sanitizeMediaUrl(row?.lampiranUrl);
  const explicitName = String(row?.lampiran?.nama || row?.lampiran?.name || row?.fileName || '').trim();
  const mimeType = String(row?.lampiran?.type || row?.mimeType || '').trim().toLowerCase();
  let urlName = '';
  if (!explicitName && url && !/^(?:blob:|data:)/i.test(url)) {
    const segment = url.split(/[?#]/)[0].split('/').pop() || '';
    try {
      urlName = decodeURIComponent(segment);
    } catch {
      urlName = segment;
    }
  }
  const fileName = explicitName || urlName;
  const target = (fileName || (/^(?:blob:|data:)/i.test(url) ? '' : url.split(/[?#]/)[0])).toLowerCase();
  const isImage = mimeType.startsWith('image/') || /^data:image\//i.test(url) || /\.(jpg|jpeg|png|webp|gif)$/i.test(target);
  const isPdf = !isImage && (mimeType === 'application/pdf' || /^data:application\/pdf/i.test(url) || /\.pdf$/i.test(target));
  const label = fileName || (url ? (isPdf ? `${defaultFileLabel} (PDF)` : defaultFileLabel) : emptyLabel);
  return {
    url,
    fileName,
    label,
    isImage,
    isPdf,
    mimeType,
    icon: isImage ? 'FileImage' : 'FileText',
  };
}
