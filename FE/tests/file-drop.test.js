import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mountFileDropZones, unmountFileDropZones } from '../js/ui/file-drop.js';

class MockClassList {
  values = new Set();

  add(...names) {
    names.forEach((name) => this.values.add(name));
  }

  remove(...names) {
    names.forEach((name) => this.values.delete(name));
  }
}

function createRoot({ disabled = false } = {}) {
  const listeners = new Map();
  const dispatchedEvents = [];
  const input = {
    id: 'photo-input',
    disabled,
    files: [],
    dispatchEvent(event) {
      dispatchedEvents.push(event);
    },
  };
  const zone = {
    dataset: { fileDropInput: 'photo-input' },
    classList: new MockClassList(),
    contains(target) {
      return target === this;
    },
    closest(selector) {
      return selector === '[data-file-drop]' ? this : null;
    },
  };
  const root = {
    ownerDocument: { defaultView: { Event } },
    addEventListener(type, handler) {
      listeners.set(type, handler);
    },
    removeEventListener(type, handler) {
      if (listeners.get(type) === handler) listeners.delete(type);
    },
    contains(target) {
      return target === zone;
    },
    querySelectorAll(selector) {
      return selector === 'input[type="file"]' ? [input] : [];
    },
    emit(type, event) {
      listeners.get(type)?.({ target: zone, preventDefault() {}, ...event });
    },
    listeners,
    input,
    zone,
    dispatchedEvents,
  };
  return root;
}

test('file drop: assigns dropped files and dispatches the existing change flow', () => {
  const root = createRoot();
  const files = [{ name: 'photo.png' }];
  mountFileDropZones(root);

  root.emit('dragenter', {});
  assert.ok(root.zone.classList.values.has('border-primary'));

  root.emit('drop', { dataTransfer: { files } });
  assert.equal(root.input.files, files);
  assert.equal(root.dispatchedEvents.length, 1);
  assert.equal(root.dispatchedEvents[0].type, 'change');
  assert.equal(root.dispatchedEvents[0].bubbles, true);
  assert.equal(root.zone.classList.values.has('border-primary'), false);

  unmountFileDropZones(root);
  assert.equal(root.listeners.size, 0);
});

test('file drop: disabled inputs do not receive dropped files', () => {
  const root = createRoot({ disabled: true });
  mountFileDropZones(root);
  root.emit('drop', { dataTransfer: { files: [{ name: 'photo.png' }] } });

  assert.deepEqual(root.input.files, []);
  assert.equal(root.dispatchedEvents.length, 0);
  unmountFileDropZones(root);
});

test('file drop: ignores non-file drags and clears active highlight on dragleave/unmount', () => {
  const root = createRoot();
  mountFileDropZones(root);

  root.emit('dragenter', { dataTransfer: { types: ['text/plain'], files: [] } });
  assert.equal(root.zone.classList.values.has('border-primary'), false);

  root.emit('dragenter', { dataTransfer: { types: ['Files'], files: [] } });
  assert.equal(root.zone.classList.values.has('border-primary'), true);

  root.emit('dragleave', { relatedTarget: null });
  assert.equal(root.zone.classList.values.has('border-primary'), false);

  root.emit('dragover', { dataTransfer: { types: ['Files'], files: [] } });
  assert.equal(root.zone.classList.values.has('border-primary'), true);

  unmountFileDropZones(root);
  assert.equal(root.zone.classList.values.has('border-primary'), false);
});

test('file drop: seluruh halaman unggah berkas tetap terpasang mountFileDropZones dan atribut data-file-drop', () => {
  const rootDir = fs.existsSync(path.resolve('FE', 'js')) ? path.resolve('FE') : path.resolve('.');
  const expected = [
    ['js/pages/dashboard-pj.js', ['dashboard-pickup-photo', 'dashboard-return-photo']],
    ['js/pages/kelola-inventaris-form.js', ['form-foto-input']],
    ['js/pages/kelola-inventaris.js', ['form-foto-input']],
    ['js/pages/kelola-peminjaman.js', ['pickup-photo']],
    ['js/pages/kelola-pengembalian.js', ['foto-kondisi']],
    ['js/pages/pengajuan-pj.js', ['pj-lampiran-input']],
  ];
  for (const [relPath, inputIds] of expected) {
    const content = fs.readFileSync(path.join(rootDir, relPath), 'utf8');
    assert.ok(content.includes('mountFileDropZones'), `${relPath} harus memanggil mountFileDropZones`);
    assert.ok(content.includes('unmountFileDropZones'), `${relPath} harus memanggil unmountFileDropZones`);
    for (const inputId of inputIds) {
      assert.ok(content.includes(`data-file-drop-input="${inputId}"`), `${relPath} harus memiliki dropzone untuk ${inputId}`);
      assert.ok(content.includes(`id="${inputId}"`), `${relPath} harus memiliki input#${inputId}`);
    }
  }
});
