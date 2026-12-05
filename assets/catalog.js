(() => {
  'use strict';
  const grid = document.getElementById('asset-grid');
  const form = document.getElementById('catalog-filters');
  const search = document.getElementById('asset-search');
  const line = document.getElementById('asset-line');
  const kind = document.getElementById('asset-kind');
  const status = document.getElementById('asset-status');
  const dialog = document.getElementById('asset-dialog');
  let assets = [], lastTrigger = null;
  const q = new URLSearchParams(location.search);

  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function safeURL(value) {
    if (typeof value !== 'string' || !value.trim()) return null;
    try {
      const url = new URL(value, location.href);
      return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
    } catch (_) { return null; }
  }
  function isVideo(asset) { return /\.(mp4|webm)(?:[?#]|$)/i.test(asset.src); }
  function stage(asset) {
    const el = node('p', 'asset-stage', asset.status);
    el.dataset.status = asset.status;
    return el;
  }
  function size(bytes) {
    if (!Number.isFinite(bytes)) return '';
    return bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  }
  function media(asset, expanded = false) {
    if (isVideo(asset)) {
      const video = document.createElement('video');
      video.src = safeURL(asset.src);
      video.preload = expanded ? 'metadata' : 'none';
      video.playsInline = true;
      video.muted = true;
      if (expanded) video.controls = true;
      if (asset.poster) video.poster = safeURL(asset.poster);
      video.setAttribute('aria-label', asset.title);
      return video;
    }
    const img = document.createElement('img');
    img.src = safeURL(asset.src);
    img.alt = asset.title;
    img.loading = expanded ? 'eager' : 'lazy';
    img.decoding = 'async';
    if (asset.width && asset.height) { img.width = asset.width; img.height = asset.height; }
    return img;
  }
  function inspect(asset, trigger) {
    lastTrigger = trigger;
    const visual = document.getElementById('dialog-media');
    visual.replaceChildren(media(asset, true));
    visual.classList.toggle('is-logo', asset.kind === 'Logo');
    document.getElementById('dialog-kind').textContent = `${asset.line} / ${asset.kind}`;
    document.getElementById('dialog-title').textContent = asset.title;
    const badge = document.getElementById('dialog-status');
    badge.textContent = asset.status;
    badge.dataset.status = asset.status;
    document.getElementById('dialog-notes').textContent = asset.notes || '';
    const facts = document.getElementById('dialog-facts');
    facts.replaceChildren();
    const source = typeof asset.source === 'string' ? { label: asset.source, url: asset.source } : asset.source || {};
    const pairs = [['Format', asset.format], ['Flavor', asset.flavor], ['Dimensions', asset.width && asset.height ? `${asset.width} × ${asset.height}` : ''], ['File size', size(asset.bytes)], ['Source', source.label], ['Asset ID', asset.id]];
    pairs.filter(([, value]) => value).forEach(([name, value]) => { facts.append(node('dt', '', name), node('dd', '', value)); });
    const download = document.getElementById('dialog-download');
    download.href = safeURL(asset.src);
    download.download = asset.src.split('/').pop().split('?')[0];
    const sourceLink = document.getElementById('dialog-source');
    const sourceURL = safeURL(source.url || '');
    sourceLink.hidden = !source.url || !sourceURL;
    if (sourceURL) sourceLink.href = sourceURL;
    document.getElementById('dialog-path').textContent = source.path || asset.src;
    document.body.classList.add('has-dialog');
    dialog.showModal();
    document.getElementById('dialog-close').focus();
  }
  function card(asset) {
    const article = node('article', 'asset-card');
    const preview = node('button', 'asset-preview');
    preview.type = 'button';
    preview.setAttribute('aria-label', `Inspect ${asset.title}`);
    if (asset.kind === 'Logo') preview.classList.add('asset-preview--logo');
    if (asset.status === 'legacy reference') preview.classList.add('asset-preview--legacy');
    if (isVideo(asset)) preview.classList.add('asset-preview--motion');
    preview.append(media(asset));
    if (isVideo(asset)) preview.append(node('span', 'asset-preview__label', 'View motion'));
    preview.addEventListener('click', () => inspect(asset, preview));
    const copy = node('div', 'asset-card__copy');
    const meta = node('div', 'asset-card__meta');
    meta.append(node('span', '', asset.line), node('span', '', asset.format));
    const heading = node('h3');
    const title = node('button', '', asset.title);
    title.type = 'button';
    title.addEventListener('click', () => inspect(asset, title));
    heading.append(title);
    const actions = node('div', 'asset-card__actions');
    const details = node('button', '', 'Inspect asset');
    details.type = 'button';
    details.addEventListener('click', () => inspect(asset, details));
    const download = node('a', '', 'Download');
    download.href = safeURL(asset.src);
    download.download = asset.src.split('/').pop().split('?')[0];
    download.setAttribute('aria-label', `Download ${asset.title}`);
    actions.append(details, download);
    copy.append(meta, heading, stage(asset), actions);
    article.append(preview, copy);
    return article;
  }
  function populate(select, key) {
    const values = [...new Set(assets.map(item => item[key]).filter(Boolean))].sort();
    values.forEach(value => { const option = node('option', '', value); option.value = value; select.append(option); });
    const incoming = q.get(key);
    if (incoming && values.includes(incoming)) select.value = incoming;
  }
  function render(updateURL = true) {
    const term = search.value.trim().toLowerCase();
    const matches = assets.filter(asset => (!line.value || asset.line === line.value) && (!kind.value || asset.kind === kind.value) && (!status.value || asset.status === status.value) && (!term || [asset.title, asset.flavor, asset.line, asset.kind, asset.format, asset.notes, asset.id].join(' ').toLowerCase().includes(term)));
    grid.replaceChildren(...matches.map(card));
    document.getElementById('result-count').textContent = `${matches.length} of ${assets.length} assets`;
    document.getElementById('empty-state').hidden = matches.length !== 0;
    if (updateURL) {
      const params = new URLSearchParams();
      if (search.value.trim()) params.set('q', search.value.trim());
      if (line.value) params.set('line', line.value);
      if (kind.value) params.set('kind', kind.value);
      if (status.value) params.set('status', status.value);
      history.replaceState(null, '', location.pathname + (params.size ? `?${params}` : ''));
    }
  }
  function reset() {
    search.value = ''; line.value = ''; kind.value = ''; status.value = '';
    render(); search.focus();
  }
  form.addEventListener('submit', event => event.preventDefault());
  form.addEventListener('reset', event => { event.preventDefault(); reset(); });
  form.addEventListener('input', () => render());
  document.getElementById('clear-filters').addEventListener('click', reset);
  document.getElementById('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    dialog.querySelectorAll('video').forEach(video => video.pause());
    document.body.classList.remove('has-dialog');
    if (lastTrigger?.isConnected) lastTrigger.focus();
  });
  fetch('assets/catalog.json').then(response => {
    if (!response.ok) throw new Error('Catalog unavailable');
    return response.json();
  }).then(data => {
    assets = data.assets.filter(asset => safeURL(asset.src));
    ['line', 'kind', 'status'].forEach(key => populate(document.getElementById(`asset-${key}`), key));
    search.value = q.get('q') || '';
    document.getElementById('asset-total').textContent = `${assets.length} indexed assets`;
    render(false);
  }).catch(() => {
    document.getElementById('load-error').hidden = false;
    document.getElementById('asset-total').textContent = 'Asset index';
    document.getElementById('result-count').textContent = 'Index unavailable';
  });
})();
