/**
 * media-preview.js — Komponen pratinjau & penampil modal bersama untuk gambar & PDF.
 * Dipakai pada Pengajuan PJ, Pengambilan, dan Pengembalian (baik setelah unggah maupun modal detail).
 */

import { escapeHtml } from './html.js';
import { renderIcon } from './icons.js';
import { resolveLampiranMeta, sanitizeMediaUrl } from '../lib/pengajuan-pj.js';

const PREVIEW_MODAL_ID = 'pd-media-preview-dialog';

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  if (n >= 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${n} B`;
}

export function resolvePreviewMeta({
  url = '',
  file = null,
  fileName = '',
  type = '',
  defaultLabel = 'Berkas Dokumentasi',
  emptyLabel = 'Berkas belum tersedia.',
} = {}) {
  const meta = resolveLampiranMeta(
    {
      lampiranUrl: url,
      fileName: fileName || file?.name || file?.nama || '',
      mimeType: type || file?.type || '',
    },
    { emptyLabel, defaultFileLabel: defaultLabel }
  );
  const kind = meta.isImage ? 'image' : meta.isPdf ? 'pdf' : 'file';
  return { ...meta, kind };
}

/**
 * Render kartu pratinjau media/dokumen lengkap dengan tombol Lihat (modal preview) & Buka (tab baru).
 */
export function renderMediaPreviewCard({
  url = '',
  file = null,
  fileName = '',
  type = '',
  title = 'Pratinjau Berkas',
  defaultLabel = 'Berkas Dokumentasi',
  emptyMessage = 'Berkas belum tersedia.',
  showInlineImage = true,
  allowOpenTab = true,
} = {}) {
  const meta = resolvePreviewMeta({ url, file, fileName, type, defaultLabel, emptyLabel: emptyMessage });
  if (!meta.url) {
    return `<div class="flex min-h-[56px] items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 px-4 py-3 text-sm text-slate-500">
      <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-400">${renderIcon(meta.icon, 'h-4 w-4')}</span>
      <span class="break-words">${escapeHtml(meta.label || emptyMessage)}</span>
    </div>`;
  }

  const safeUrl = escapeHtml(meta.url);
  const safeLabel = escapeHtml(meta.label || defaultLabel);
  const safeTitle = escapeHtml(title || meta.label || defaultLabel);
  const safeKind = escapeHtml(meta.kind);
  const viewText = meta.isPdf ? 'Lihat PDF' : meta.isImage ? 'Lihat Foto' : 'Lihat Berkas';

  const headerBar = `
    <div class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
      <div class="flex min-w-0 flex-1 items-center gap-3">
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
          ${renderIcon(meta.icon, 'h-5 w-5')}
        </span>
        <span class="min-w-0 truncate text-sm font-medium text-slate-800" title="${safeLabel}">${safeLabel}</span>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          data-action="preview-media"
          data-media-url="${safeUrl}"
          data-media-name="${safeLabel}"
          data-media-title="${safeTitle}"
          data-media-kind="${safeKind}"
          class="inline-flex items-center gap-1.5 rounded-xl border border-primary/25 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary transition hover:bg-primary/10 active:scale-95"
        >
          ${renderIcon('Eye', 'h-3.5 w-3.5')}
          <span>${viewText}</span>
        </button>
        ${allowOpenTab
          ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-slate-900">
              <span>Buka</span>${renderIcon('ExternalLink', 'h-3.5 w-3.5')}
            </a>`
          : ''}
      </div>
    </div>`;

  const inlineImageBlock = meta.isImage && showInlineImage
    ? `<button
        type="button"
        data-action="preview-media"
        data-media-url="${safeUrl}"
        data-media-name="${safeLabel}"
        data-media-title="${safeTitle}"
        data-media-kind="image"
        title="Klik untuk memperbesar gambar"
        class="mt-2.5 block w-full overflow-hidden rounded-2xl border border-slate-100 bg-slate-50 p-2 text-center transition hover:border-primary/40"
      >
        <img src="${safeUrl}" alt="${safeLabel}" class="mx-auto max-h-56 rounded-xl object-contain" />
      </button>`
    : '';

  return `${headerBar}${inlineImageBlock}`;
}

/**
 * Bilah aksi pratinjau ringkas tepat setelah pengguna memilih / menjatuhkan file di form unggahan.
 */
export function renderUploadPreviewBar({
  url = '',
  file = null,
  title = 'Preview Berkas Terpilih',
  defaultLabel = 'Berkas Terpilih',
} = {}) {
  const meta = resolvePreviewMeta({ url, file, defaultLabel, emptyLabel: '' });
  if (!meta.url) return '';
  const sizeLabel = formatFileSize(file?.size ?? file?.ukuran);
  const safeUrl = escapeHtml(meta.url);
  const safeName = escapeHtml(meta.fileName || meta.label || defaultLabel);
  const safeTitle = escapeHtml(title || defaultLabel);
  const safeKind = escapeHtml(meta.kind);
  const buttonLabel = meta.isPdf ? 'Lihat PDF' : meta.isImage ? 'Lihat Foto' : 'Lihat File';

  return `
    <div class="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
      <div class="flex min-w-0 items-center gap-2.5">
        <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-slate-500 shadow-sm">
          ${renderIcon(meta.icon, 'h-4 w-4')}
        </span>
        <div class="min-w-0">
          <p class="truncate text-xs font-semibold text-slate-800" title="${safeName}">${safeName}</p>
          ${sizeLabel ? `<p class="text-[11px] text-slate-500">${escapeHtml(sizeLabel)}</p>` : ''}
        </div>
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          data-action="preview-media"
          data-media-url="${safeUrl}"
          data-media-name="${safeName}"
          data-media-title="${safeTitle}"
          data-media-kind="${safeKind}"
          class="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-white px-3 py-1.5 text-xs font-semibold text-primary shadow-sm transition hover:bg-primary/5 active:scale-95"
        >
          ${renderIcon('Eye', 'h-3.5 w-3.5')}
          <span>${buttonLabel}</span>
        </button>
      </div>
    </div>`;
}

export function closeMediaPreviewModal() {
  if (typeof document === 'undefined') return false;
  const el = document.getElementById(PREVIEW_MODAL_ID);
  if (!el) return false;
  if (typeof el.close === 'function' && el.open) {
    try { el.close(); } catch { /* abaikan */ }
  }
  el.remove();
  return true;
}

/**
 * Buka modal penampil media (JPG/PNG lightbox atau PDF viewer) di layer teratas.
 */
export function openMediaPreviewModal({
  url = '',
  title = 'Pratinjau Berkas',
  fileName = '',
  kind = '',
} = {}) {
  if (typeof document === 'undefined') return null;
  const safeUrlRaw = sanitizeMediaUrl(url);
  if (!safeUrlRaw) return null;

  closeMediaPreviewModal();

  const inferred = resolvePreviewMeta({ url: safeUrlRaw, fileName, defaultLabel: title });
  const mediaKind = kind || inferred.kind;
  const isPdf = mediaKind === 'pdf';
  const safeUrl = escapeHtml(safeUrlRaw);
  const safeTitle = escapeHtml(title || inferred.label || 'Pratinjau Berkas');
  const safeName = escapeHtml(fileName || inferred.fileName || '');

  const dialog = document.createElement('dialog');
  dialog.id = PREVIEW_MODAL_ID;
  dialog.setAttribute('aria-labelledby', `${PREVIEW_MODAL_ID}-title`);
  dialog.setAttribute('data-media-preview-modal', 'true');
  dialog.className =
    'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 m-0 z-[10100] w-[94vw] max-w-3xl max-h-[90dvh] overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 shadow-2xl backdrop:bg-slate-950/60 backdrop:backdrop-blur-sm';

  const bodyMarkup = isPdf
    ? `<div class="rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
         <iframe src="${safeUrl}" title="${safeTitle}" class="h-[68dvh] w-full bg-white"></iframe>
       </div>
       <p class="mt-2 text-center text-xs text-slate-500">Jika dokumen PDF tidak tampil di browser ini, klik tombol <strong>Buka di Tab Baru</strong>.</p>`
    : `<div class="flex max-h-[70dvh] items-center justify-center overflow-auto rounded-xl border border-slate-100 bg-slate-50 p-3">
         <img src="${safeUrl}" alt="${safeName || safeTitle}" class="max-h-[65dvh] w-auto max-w-full rounded-lg object-contain" />
       </div>`;

  dialog.innerHTML = `
    <div class="pd-pop-in flex max-h-[90dvh] flex-col">
      <div class="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div class="min-w-0">
          <h2 id="${PREVIEW_MODAL_ID}-title" class="truncate text-base font-semibold text-slate-900">${safeTitle}</h2>
          ${safeName && safeName !== safeTitle ? `<p class="mt-0.5 truncate text-xs text-slate-500">${safeName}</p>` : ''}
        </div>
        <button type="button" data-action="close-media-preview" aria-label="Tutup pratinjau" class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-95">
          ${renderIcon('X', 'h-5 w-5')}
        </button>
      </div>
      <div class="flex-1 overflow-y-auto p-4 sm:p-5">
        ${bodyMarkup}
      </div>
      <div class="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 px-5 py-3.5">
        <a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
          <span>Buka di Tab Baru</span>${renderIcon('ExternalLink', 'h-4 w-4')}
        </a>
        <button type="button" data-action="close-media-preview" class="rounded-xl bg-primary px-5 py-2 text-xs sm:text-sm font-semibold text-primary-foreground transition button-hover-soft-neutral">
          Tutup
        </button>
      </div>
    </div>`;

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.closest('[data-action="close-media-preview"]')) {
      event.stopPropagation();
      closeMediaPreviewModal();
    }
  });
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    event.stopPropagation();
    closeMediaPreviewModal();
  });

  document.body.appendChild(dialog);
  if (typeof dialog.showModal === 'function') {
    try { dialog.showModal(); } catch { dialog.setAttribute('open', 'true'); }
  } else {
    dialog.setAttribute('open', 'true');
  }
  return dialog;
}

/**
 * Delegator global klik untuk membuka/menutup pratinjau media.
 * @param {Event} event
 * @returns {boolean} true jika event ditangani
 */
export function handleMediaPreviewClick(event) {
  const trigger = event?.target?.closest?.('[data-action="preview-media"]');
  if (trigger) {
    event.preventDefault?.();
    event.stopPropagation?.();
    openMediaPreviewModal({
      url: trigger.getAttribute('data-media-url') || '',
      title: trigger.getAttribute('data-media-title') || 'Pratinjau Berkas',
      fileName: trigger.getAttribute('data-media-name') || '',
      kind: trigger.getAttribute('data-media-kind') || '',
    });
    return true;
  }
  const closeBtn = event?.target?.closest?.('[data-action="close-media-preview"]');
  if (closeBtn) {
    event.preventDefault?.();
    event.stopPropagation?.();
    closeMediaPreviewModal();
    return true;
  }
  return false;
}
