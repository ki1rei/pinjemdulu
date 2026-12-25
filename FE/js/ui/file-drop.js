const mountedRoots = new WeakMap();
const ACTIVE_DROP_CLASSES = ['border-primary', 'ring-2', 'ring-primary'];

function getDropZone(root, event) {
  const zone = event.target?.closest?.('[data-file-drop]');
  return zone && root.contains(zone) ? zone : null;
}

function getInput(root, zone) {
  const inputId = zone.dataset.fileDropInput;
  if (!inputId) return null;
  return Array.from(root.querySelectorAll('input[type="file"]'))
    .find((input) => input.id === inputId) || null;
}

function hasDraggedFiles(event) {
  const dt = event.dataTransfer;
  if (!dt) return true;
  if (dt.files?.length) return true;
  if (!dt.types) return true;
  return Array.from(dt.types).includes('Files');
}

function assignFilesToInput(input, files) {
  try {
    input.files = files;
  } catch {
    if (typeof DataTransfer !== 'undefined') {
      const dt = new DataTransfer();
      for (const file of files) dt.items.add(file);
      input.files = dt.files;
    }
  }
}

function setActive(zone, active) {
  zone?.classList?.[active ? 'add' : 'remove'](...ACTIVE_DROP_CLASSES);
}

export function mountFileDropZones(root) {
  if (!root || mountedRoots.has(root)) return;
  let activeZone = null;

  const updateActiveZone = (nextZone) => {
    if (activeZone && activeZone !== nextZone) {
      setActive(activeZone, false);
    }
    activeZone = nextZone || null;
    if (activeZone) {
      setActive(activeZone, true);
    }
  };

  const onDragEnter = (event) => {
    const zone = getDropZone(root, event);
    if (!zone || !hasDraggedFiles(event)) return;
    event.preventDefault();
    const input = getInput(root, zone);
    if (input && !input.disabled) updateActiveZone(zone);
  };

  const onDragOver = (event) => {
    const zone = getDropZone(root, event);
    if (!zone || !hasDraggedFiles(event)) return;
    event.preventDefault();
    const input = getInput(root, zone);
    const enabled = Boolean(input && !input.disabled);
    if (event.dataTransfer) event.dataTransfer.dropEffect = enabled ? 'copy' : 'none';
    if (enabled) updateActiveZone(zone);
  };

  const onDragLeave = (event) => {
    const zone = getDropZone(root, event);
    if (!zone || (event.relatedTarget && zone.contains(event.relatedTarget))) return;
    setActive(zone, false);
    if (activeZone === zone) activeZone = null;
  };

  const onDrop = (event) => {
    const zone = getDropZone(root, event);
    if (!zone) return;
    event.preventDefault();
    updateActiveZone(null);

    const input = getInput(root, zone);
    const files = event.dataTransfer?.files;
    if (!input || input.disabled || !files?.length) return;

    assignFilesToInput(input, files);
    const EventConstructor = root.ownerDocument?.defaultView?.Event || globalThis.Event;
    input.dispatchEvent(new EventConstructor('change', { bubbles: true }));
  };

  root.addEventListener('dragenter', onDragEnter);
  root.addEventListener('dragover', onDragOver);
  root.addEventListener('dragleave', onDragLeave);
  root.addEventListener('drop', onDrop);
  mountedRoots.set(root, {
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    clearActive: () => updateActiveZone(null),
  });
}

export function unmountFileDropZones(root) {
  const handlers = root && mountedRoots.get(root);
  if (!handlers) return;

  handlers.clearActive?.();
  root.removeEventListener('dragenter', handlers.onDragEnter);
  root.removeEventListener('dragover', handlers.onDragOver);
  root.removeEventListener('dragleave', handlers.onDragLeave);
  root.removeEventListener('drop', handlers.onDrop);
  mountedRoots.delete(root);
}
