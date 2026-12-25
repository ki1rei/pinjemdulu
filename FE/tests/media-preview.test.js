import test from 'node:test';
import assert from 'node:assert/strict';

import {
  renderMediaPreviewCard,
  renderUploadPreviewBar,
  resolvePreviewMeta,
  openMediaPreviewModal,
  closeMediaPreviewModal,
  handleMediaPreviewClick,
} from '../js/ui/media-preview.js';
import { sanitizeMediaUrl } from '../js/lib/pengajuan-pj.js';

test('media-preview: mengenali gambar dan PDF baik dari nama file maupun tipe MIME', () => {
  const pdfMeta = resolvePreviewMeta({
    url: 'blob:http://localhost/abc-123',
    file: { name: 'surat-rekomendasi.pdf', type: 'application/pdf', size: 10240 },
  });
  assert.equal(pdfMeta.kind, 'pdf');
  assert.equal(pdfMeta.isPdf, true);
  assert.equal(pdfMeta.isImage, false);
  assert.equal(pdfMeta.icon, 'FileText');

  const imgMeta = resolvePreviewMeta({
    url: 'data:image/jpeg;base64,ZmFrZQ==',
    fileName: 'kondisi.jpg',
    type: 'image/jpeg',
  });
  assert.equal(imgMeta.kind, 'image');
  assert.equal(imgMeta.isImage, true);
  assert.equal(imgMeta.icon, 'FileImage');

  assert.equal(sanitizeMediaUrl('data:application/pdf;base64,JVBERi0='), 'data:application/pdf;base64,JVBERi0=');
  assert.equal(sanitizeMediaUrl('javascript:alert(1)'), '');
});

test('media-preview: renderUploadPreviewBar dan renderMediaPreviewCard menyediakan tombol Lihat untuk gambar & PDF', () => {
  const pdfBar = renderUploadPreviewBar({
    url: 'blob:http://localhost/surat',
    file: { name: 'surat.pdf', type: 'application/pdf', size: 2048 },
    title: 'Preview Lampiran Surat',
  });
  assert.match(pdfBar, /data-action="preview-media"/);
  assert.ok(pdfBar.includes('Lihat PDF'));
  assert.ok(pdfBar.includes('surat.pdf'));

  const imgCard = renderMediaPreviewCard({
    url: 'https://files.example.com/pickup.png',
    fileName: 'pickup.png',
    title: 'Foto Barang Saat Diambil',
  });
  assert.match(imgCard, /data-action="preview-media"/);
  assert.ok(imgCard.includes('Lihat Foto'));
  assert.ok(imgCard.includes('<img src="https://files.example.com/pickup.png"'));
  assert.ok(imgCard.includes('target="_blank"'));

  const pdfCard = renderMediaPreviewCard({
    url: 'https://files.example.com/sk.pdf',
    fileName: 'sk.pdf',
    title: 'Lampiran Surat',
  });
  assert.match(pdfCard, /data-action="preview-media"/);
  assert.ok(pdfCard.includes('Lihat PDF'));
  assert.ok(pdfCard.includes('target="_blank"'));
});

test('media-preview: openMediaPreviewModal merender viewer gambar/PDF dan menutupnya bersih', () => {
  const prevDocument = globalThis.document;
  const appended = [];
  const createEl = (tag) => {
    const attrs = {};
    const listeners = {};
    return {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      innerHTML: '',
      open: false,
      attrs,
      listeners,
      setAttribute(k, v) { attrs[k] = String(v); },
      getAttribute(k) { return attrs[k] ?? null; },
      addEventListener(type, fn) { listeners[type] = fn; },
      showModal() { this.open = true; },
      close() { this.open = false; },
      remove() {
        const idx = appended.indexOf(this);
        if (idx >= 0) appended.splice(idx, 1);
      },
    };
  };

  globalThis.document = {
    body: {
      appendChild(el) { appended.push(el); },
    },
    createElement: createEl,
    getElementById(id) {
      return appended.find((el) => el.id === id) || null;
    },
  };

  try {
    const pdfDlg = openMediaPreviewModal({
      url: 'https://files.example.com/sk-pj.pdf',
      title: 'Lampiran Surat',
      fileName: 'sk-pj.pdf',
      kind: 'pdf',
    });
    assert.ok(pdfDlg);
    assert.equal(appended.length, 1);
    assert.ok(pdfDlg.innerHTML.includes('<iframe src="https://files.example.com/sk-pj.pdf"'));
    assert.ok(pdfDlg.innerHTML.includes('Buka di Tab Baru'));

    const fakeEvent = {
      preventDefault() {},
      stopPropagation() {},
      target: {
        closest(sel) {
          if (sel === '[data-action="preview-media"]') {
            return {
              getAttribute(name) {
                const map = {
                  'data-media-url': 'data:image/jpeg;base64,ZmFrZQ==',
                  'data-media-title': 'Foto Pengambilan',
                  'data-media-name': 'pickup.jpg',
                  'data-media-kind': 'image',
                };
                return map[name] || '';
              },
            };
          }
          return null;
        },
      },
    };

    assert.equal(handleMediaPreviewClick(fakeEvent), true);
    assert.equal(appended.length, 1);
    assert.ok(appended[0].innerHTML.includes('<img src="data:image/jpeg;base64,ZmFrZQ=="'));

    assert.equal(closeMediaPreviewModal(), true);
    assert.equal(appended.length, 0);
  } finally {
    globalThis.document = prevDocument;
  }
});
