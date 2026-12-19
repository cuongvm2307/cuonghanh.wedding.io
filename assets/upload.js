// Trang tải lên: chọn ảnh/video, đọc ngày chụp, nén ảnh, lưu vào GitHub.
(function () {
  const C = window.SITE_CONFIG;
  const F = window.Family;
  const $ = (id) => document.getElementById(id);
  const esc = F.escapeHTML;
  const TOKEN_KEY = 'familyAlbum.token';

  let store = null;
  const embedded = window.parent !== window && document.body.classList.contains('embed');
  // Báo cho trang chủ (khi mở trong khung tải lên) biết dữ liệu đã thay đổi
  function notifyParent(msg) {
    if (embedded) window.parent.postMessage({ source: 'family-upload', ...msg }, location.origin);
  }
  let items = []; // { id, file, kind, date, takenAt, preview, error }
  let busy = false;

  $('repoName').textContent = `${C.owner}/${C.repo}`;
  $('maxMB').textContent = C.maxFileMB;
  $('maxPx').textContent = C.maxImageSize;
  $('eventDate').value = F.todayISO();

  // ---------- Thông báo ----------
  function status(id, text, kind = 'info') {
    const el = $(id);
    el.className = `status show ${kind}`;
    el.innerHTML = text;
  }
  function clearStatus(id) { $(id).className = 'status'; }

  // ---------- Bước 1: kết nối ----------
  async function connect(token, silent) {
    const s = new GitHubStore({ ...C, token });
    try {
      if (!silent) status('connectStatus', 'Đang kiểm tra…');
      const info = await s.checkAccess();
      store = s;
      localStorage.setItem(TOKEN_KEY, token);
      $('connectForm').hidden = true;
      $('connectedBox').hidden = false;
      $('connectHint').hidden = true;
      $('connectedText').innerHTML = `✅ Đã kết nối <b>${esc(info.full_name)}</b> · nhánh <code>${esc(C.branch)}</code>`;
      clearStatus('connectStatus');
      updateButtons();
      loadManage();
    } catch (e) {
      store = null;
      status('connectStatus', esc(e.message), 'err');
      updateButtons();
    }
  }
  $('connectBtn').onclick = () => {
    const t = $('token').value.trim();
    if (!t) return status('connectStatus', 'Vui lòng dán mã truy cập.', 'err');
    connect(t);
  };
  $('disconnectBtn').onclick = () => {
    localStorage.removeItem(TOKEN_KEY);
    store = null;
    $('connectForm').hidden = false;
    $('connectedBox').hidden = true;
    $('connectHint').hidden = false;
    $('token').value = '';
    $('manageList').innerHTML = '';
    updateButtons();
  };
  const saved = localStorage.getItem(TOKEN_KEY);
  if (saved) connect(saved, true);

  // ---------- Bước 2: chọn file ----------
  const dz = $('dropzone');
  $('fileInput').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('drag'); }));
  dz.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));

  async function addFiles(fileList) {
    const files = [...fileList];
    for (const file of files) {
      const kind = detectKind(file);
      const item = { id: Math.random().toString(36).slice(2), file, kind, date: null, takenAt: null };
      if (!kind) item.error = 'Không phải ảnh hoặc video';
      else if (file.size > C.maxFileMB * 1024 * 1024) item.error = `Quá lớn (${F.formatBytes(file.size)}), tối đa ${C.maxFileMB}MB`;
      items.push(item);
    }
    renderFiles();
    // đọc ngày chụp + tạo ảnh xem trước
    await Promise.all(items.filter((i) => !i.date).map(async (item) => {
      const taken = await detectDate(item.file);
      item.takenAt = taken;
      item.date = taken ? taken.slice(0, 10) : F.toISO(new Date(item.file.lastModified || Date.now()));
      if (!item.error) item.preview = await makePreview(item);
    }));
    // ngày của khoảnh khắc = ngày sớm nhất
    const dates = items.filter((i) => !i.error && i.date).map((i) => i.date).sort();
    if (dates.length) $('eventDate').value = dates[0];
    renderFiles();
  }

  function detectKind(file) {
    if (file.type.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif|avif|bmp)$/i.test(file.name)) return 'image';
    if (file.type.startsWith('video/') || /\.(mp4|mov|m4v|webm|3gp|mkv)$/i.test(file.name)) return 'video';
    return null;
  }

  function renderFiles() {
    const valid = items.filter((i) => !i.error);
    $('detailsBox').hidden = items.length === 0;
    $('files').innerHTML = items.map((i) => `
      <div class="file ${i.error ? 'error' : ''}" data-id="${i.id}">
        <div class="thumb" style="${i.preview ? `background-image:url('${i.preview}')` : ''}">
          <span class="badge">${i.kind === 'video' ? '▶ Video' : 'Ảnh'} · ${F.formatBytes(i.file.size)}</span>
        </div>
        <button class="remove" title="Bỏ file này" data-remove="${i.id}">✕</button>
        <div class="meta">
          <div class="name" title="${esc(i.file.name)}">${esc(i.error || i.file.name)}</div>
          ${i.error ? '' : `<input type="date" value="${i.date || ''}" data-date="${i.id}" aria-label="Ngày chụp">`}
        </div>
      </div>`).join('');
    const imgs = valid.filter((i) => i.kind === 'image').length;
    $('uploadBtn').textContent = valid.length
      ? `⤴ Lưu ${imgs ? imgs + ' ảnh' : ''}${imgs && valid.length - imgs ? ', ' : ''}${valid.length - imgs ? (valid.length - imgs) + ' video' : ''}`
      : '⤴ Lưu vào dòng thời gian';
    updateButtons();
  }

  $('files').addEventListener('click', (e) => {
    const id = e.target.dataset.remove; if (!id || busy) return;
    const it = items.find((i) => i.id === id);
    if (it && it.preview) URL.revokeObjectURL(it.preview);
    items = items.filter((i) => i.id !== id);
    renderFiles();
  });
  $('files').addEventListener('change', (e) => {
    const id = e.target.dataset.date; if (!id) return;
    const it = items.find((i) => i.id === id);
    if (it && e.target.value) { it.date = e.target.value; it.takenAt = null; }
  });
  $('clearBtn').onclick = () => {
    if (busy) return;
    items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    items = []; renderFiles(); clearStatus('uploadStatus');
  };

  function updateButtons() {
    const valid = items.filter((i) => !i.error && i.date).length;
    $('uploadBtn').disabled = busy || !valid || !store;
    if (!store && items.length) status('uploadStatus', 'Hãy kết nối kho lưu trữ ở bước 1 trước khi lưu.', 'info');
  }

  // ---------- Ngày chụp ----------
  async function detectDate(file) {
    try {
      const exif = await readExifDate(file);
      if (exif) return exif;
    } catch (_) { /* bỏ qua */ }
    // tên file kiểu IMG_20240512_103000.jpg, VID-20240512-WA0001.mp4, 2024-05-12 10.30.00.jpg
    const m = file.name.match(/(20\d{2}|19\d{2})[-_.]?(0[1-9]|1[0-2])[-_.]?(0[1-9]|[12]\d|3[01])(?:[-_ T.]?([01]\d|2[0-3])[-_.:]?([0-5]\d)[-_.:]?([0-5]\d))?/);
    if (m) return `${m[1]}-${m[2]}-${m[3]}` + (m[4] ? `T${m[4]}:${m[5]}:${m[6]}` : '');
    return null;
  }

  async function readExifDate(file) {
    if (!(file.type === 'image/jpeg' || /\.jpe?g$/i.test(file.name))) return null;
    const v = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (v.getUint16(0) !== 0xFFD8) return null;
    let off = 2;
    while (off + 10 < v.byteLength) {
      const marker = v.getUint16(off);
      if ((marker & 0xFF00) !== 0xFF00) break;
      const len = v.getUint16(off + 2);
      if (marker === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) return parseTiffDate(v, off + 10);
      off += 2 + len;
    }
    return null;
  }

  function parseTiffDate(v, start) {
    const le = v.getUint16(start) === 0x4949;
    const g16 = (o) => v.getUint16(start + o, le);
    const g32 = (o) => v.getUint32(start + o, le);
    const str = (o, n) => {
      let s = '';
      for (let i = 0; i < n; i++) { const c = v.getUint8(start + o + i); if (!c) break; s += String.fromCharCode(c); }
      return s;
    };
    const ifd = (o) => {
      const tags = {};
      const n = g16(o);
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        const tag = g16(e); const type = g16(e + 2); const cnt = g32(e + 4);
        if (type === 2) tags[tag] = str(cnt > 4 ? g32(e + 8) : e + 8, cnt);
        else if (type === 4) tags[tag] = g32(e + 8);
      }
      return tags;
    };
    const ifd0 = ifd(g32(4));
    let dt = null;
    if (ifd0[0x8769]) { const ex = ifd(ifd0[0x8769]); dt = ex[0x9003] || ex[0x9004]; }
    dt = dt || ifd0[0x0132];
    const m = dt && dt.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
    if (!m || m[1] === '0000') return null;
    return `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}`;
  }

  // ---------- Xử lý ảnh / video ----------
  function loadImage(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Trình duyệt không đọc được ảnh này')); };
      img.src = url;
    });
  }

  // Vẽ lại ảnh với cạnh dài tối đa `max`, xuất WebP (nếu trình duyệt hỗ trợ) hoặc JPG
  function drawScaled(source, w, h, max, quality, preferWebP = C.useWebP) {
    const scale = Math.min(1, max / Math.max(w, h));
    const cw = Math.round(w * scale); const ch = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, cw, ch);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, cw, ch);
    const encode = (type, q) => new Promise((resolve) => canvas.toBlob(resolve, type, q));
    return (async () => {
      if (preferWebP) {
        const b = await encode('image/webp', quality);
        if (b && b.type === 'image/webp') return { blob: b, w: cw, h: ch, ext: 'webp' };
      }
      // Safari cũ không xuất được WebP -> JPG (chất lượng JPG cần cao hơn một chút để tương đương)
      const b = await encode('image/jpeg', preferWebP ? C.jpegQuality : quality);
      return { blob: b, w: cw, h: ch, ext: 'jpg' };
    })();
  }

  // Lấy khung hình làm ảnh bìa cho video
  function videoFrame(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const v = document.createElement('video');
      let done = false;
      const finish = (val) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(val); };
      v.muted = true; v.playsInline = true; v.preload = 'auto';
      v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) / 3); };
      v.onseeked = async () => {
        if (!v.videoWidth) return finish(null);
        const r = await drawScaled(v, v.videoWidth, v.videoHeight, C.thumbSize, C.thumbQuality);
        finish({ ...r, vw: v.videoWidth, vh: v.videoHeight, duration: v.duration });
      };
      v.onerror = () => finish(null);
      setTimeout(() => finish(null), 15000);
      v.src = url;
    });
  }

  async function makePreview(item) {
    try {
      if (item.kind === 'image') {
        const { img, url } = await loadImage(item.file);
        const r = await drawScaled(img, img.naturalWidth, img.naturalHeight, 320, 0.7, false);
        URL.revokeObjectURL(url);
        return URL.createObjectURL(r.blob);
      }
      const f = await videoFrame(item.file);
      return f ? URL.createObjectURL(f.blob) : null;
    } catch (_) {
      if (item.kind === 'image') item.error = 'Trình duyệt không đọc được ảnh này (HEIC?). Hãy dùng Safari hoặc ảnh JPG.';
      return null;
    }
  }

  // Chuẩn bị các file sẽ tải lên cho 1 mục
  async function prepare(item, compress) {
    const ext = (item.file.name.match(/\.([a-z0-9]+)$/i) || [, item.kind === 'video' ? 'mp4' : 'jpg'])[1].toLowerCase();
    const [y, mo, d] = item.date.split('-');
    const base = `${y}${mo}${d}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const dir = `${C.mediaDir}/${y}/${mo}`;
    const out = { media: { type: item.kind }, files: [] };
    if (item.takenAt) out.media.takenAt = item.takenAt;

    if (item.kind === 'image') {
      const { img, url } = await loadImage(item.file);
      const w = img.naturalWidth; const h = img.naturalHeight;
      let full = { blob: item.file, w, h, ext };
      const needsConvert = !/^(jpe?g|png|gif|webp)$/.test(ext); // HEIC, AVIF, BMP… -> WebP/JPG
      // GIF giữ nguyên để không mất ảnh động
      if (needsConvert || (compress && ext !== 'gif')) {
        const r = await drawScaled(img, w, h, C.maxImageSize, C.imageQuality);
        const resized = r.w < w;
        if (needsConvert || resized || r.blob.size < item.file.size) full = r;
      }
      const thumb = await drawScaled(img, w, h, C.thumbSize, C.thumbQuality);
      URL.revokeObjectURL(url);
      out.media.src = `${dir}/${base}.${full.ext}`;
      out.media.thumb = `${dir}/thumbs/${base}.${thumb.ext}`;
      out.media.bytes = full.blob.size + thumb.blob.size;
      out.media.w = full.w; out.media.h = full.h;
      out.files.push({ path: out.media.src, blob: full.blob }, { path: out.media.thumb, blob: thumb.blob });
    } else {
      out.media.src = `${dir}/${base}.${ext}`;
      out.files.push({ path: out.media.src, blob: item.file });
      const f = await videoFrame(item.file);
      if (f) {
        out.media.thumb = `${dir}/thumbs/${base}.${f.ext}`;
        out.media.w = f.vw; out.media.h = f.vh;
        if (f.duration && isFinite(f.duration)) out.media.duration = Math.round(f.duration);
        out.files.push({ path: out.media.thumb, blob: f.blob });
      }
    }
    return out;
  }

  // ---------- Lưu ----------
  $('uploadBtn').onclick = async () => {
    if (!store || busy) return;
    const valid = items.filter((i) => !i.error && i.date);
    if (!valid.length) return;
    busy = true; updateButtons(); notifyParent({ type: 'busy', busy: true });
    const bar = $('progress'); const fill = bar.firstElementChild;
    bar.classList.add('show'); fill.style.width = '0%';
    const title = $('title').value.trim();
    const description = $('desc').value.trim();
    const split = $('splitByDate').checked;
    const compress = $('compress').checked;
    const eventDate = $('eventDate').value || valid[0].date;

    try {
      // 1) xử lý & tải từng file lên
      const total = valid.reduce((s, i) => s + i.file.size, 0) || 1;
      let doneBytes = 0;
      const files = {};
      const prepared = [];
      for (const [n, item] of valid.entries()) {
        status('uploadStatus', `Đang xử lý và tải lên ${n + 1}/${valid.length}: <b>${esc(item.file.name)}</b>…`);
        const p = await prepare(item, compress);
        for (const f of p.files) files[f.path] = await store.createBlob(f.blob);
        prepared.push({ item, media: p.media });
        doneBytes += item.file.size;
        fill.style.width = `${Math.round((doneBytes / total) * 92)}%`;
      }

      // 2) gom thành khoảnh khắc
      const groups = new Map();
      for (const p of prepared) {
        const key = split ? p.item.date : eventDate;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(p.media);
      }
      const now = new Date().toISOString();
      const newEvents = [...groups.entries()].map(([date, media]) => ({
        id: 'ev_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        date, title, description, createdAt: now,
        media: media.sort((a, b) => (a.takenAt || '').localeCompare(b.takenAt || '')),
      }));

      // 3) commit
      status('uploadStatus', 'Đang lưu vào dòng thời gian…');
      const nImg = prepared.filter((p) => p.media.type === 'image').length;
      const nVid = prepared.length - nImg;
      const msg = `Thêm kỷ niệm${title ? ': ' + title : ''} (${[nImg && nImg + ' ảnh', nVid && nVid + ' video'].filter(Boolean).join(', ')})`;
      const res = await store.commit({
        message: msg,
        files,
        mutate: (tl) => { tl.events.push(...newEvents); tl.events = F.sortEvents(tl.events); return tl; },
      });
      fill.style.width = '100%';
      notifyParent({ type: 'timeline', timeline: res.timeline, added: prepared.length });
      status('uploadStatus',
        `🎉 Đã lưu ${prepared.length} file vào ${newEvents.length} khoảnh khắc. ` +
        'Trang web sẽ cập nhật sau khoảng 1–2 phút. <a href="./">Xem dòng thời gian →</a>', 'ok');
      items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
      items = []; $('title').value = ''; $('desc').value = '';
      renderFiles();
      loadManage();
    } catch (e) {
      console.error(e);
      status('uploadStatus', '❌ ' + esc(e.message || String(e)) + '<br>Chưa có gì được lưu, bạn có thể thử lại.', 'err');
    } finally {
      busy = false; updateButtons(); notifyParent({ type: 'busy', busy: false });
      setTimeout(() => bar.classList.remove('show'), 1500);
    }
  };

  window.addEventListener('beforeunload', (e) => { if (busy) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- Bước 3: quản lý ----------
  let timeline = null;

  async function loadManage() {
    if (!store) { $('manageList').innerHTML = '<p class="hint">Kết nối ở bước 1 để xem danh sách.</p>'; return; }
    $('manageList').innerHTML = '<p class="hint">Đang tải…</p>';
    try {
      timeline = await store.readTimeline();
      renderManage();
    } catch (e) {
      $('manageList').innerHTML = '';
      status('manageStatus', esc(e.message), 'err');
    }
  }
  $('reloadBtn').onclick = loadManage;

  function imgSrc(path) { return path ? esc(path) : ''; }

  function renderManage() {
    const evs = F.sortEvents(timeline.events);
    if (!evs.length) { $('manageList').innerHTML = '<p class="hint">Chưa có kỷ niệm nào.</p>'; return; }
    $('manageList').innerHTML = evs.map((ev) => {
      const cover = ev.media.find((m) => m.thumb) || {};
      return `<div class="manage-item" data-ev="${esc(ev.id)}">
        <img src="${imgSrc(cover.thumb)}" data-path="${esc(cover.thumb || '')}" alt="" loading="lazy">
        <div>
          <div class="t">${esc(ev.title || 'Không có tiêu đề')}</div>
          <div class="d">${F.formatDate(ev.date)} · ${ev.media.length} file</div>
        </div>
        <div class="actions">
          <button class="btn small" data-act="edit">Sửa</button>
          <button class="btn small danger" data-act="delete">Xoá</button>
        </div>
        <div class="manage-edit">
          <div class="media-strip">${ev.media.map((m, i) => `
            <div class="m" data-mi="${i}">
              <img src="${imgSrc(m.thumb || (m.type === 'image' ? m.src : ''))}" data-path="${esc(m.thumb || '')}" alt="" loading="lazy">
              <button data-act="toggle" title="Xoá / giữ lại file này">✕</button>
            </div>`).join('')}</div>
          <div class="row">
            <div class="field"><label>Tiêu đề</label><input data-f="title" value="${esc(ev.title)}"></div>
            <div class="field"><label>Ngày</label><input type="date" data-f="date" value="${esc(ev.date)}"></div>
          </div>
          <div class="field"><label>Ghi chú</label><textarea rows="3" data-f="description">${esc(ev.description)}</textarea></div>
          <div class="actions">
            <button class="btn small primary" data-act="save">Lưu thay đổi</button>
            <button class="btn small" data-act="cancel">Huỷ</button>
          </div>
        </div>
      </div>`;
    }).join('');
    // Ảnh vừa tải lên có thể chưa có trên trang (đợi GitHub Pages cập nhật) -> lấy trực tiếp từ GitHub
    $('manageList').querySelectorAll('img[data-path]').forEach((img) => {
      img.onerror = () => { if (img.dataset.path && !img.dataset.fb) { img.dataset.fb = 1; img.src = store.rawURL(img.dataset.path); } };
    });
  }

  $('manageList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]'); if (!btn || busy) return;
    const row = btn.closest('.manage-item');
    const id = row.dataset.ev;
    const ev = timeline.events.find((x) => x.id === id);
    const act = btn.dataset.act;

    if (act === 'edit') { row.classList.add('editing'); return; }
    if (act === 'cancel') { renderManage(); return; }
    if (act === 'toggle') { btn.closest('.m').classList.toggle('removed'); return; }

    if (act === 'delete') {
      if (!confirm(`Xoá khoảnh khắc "${ev.title || F.formatDate(ev.date)}" cùng ${ev.media.length} file? Không thể hoàn tác trên trang này.`)) return;
      await save(`Xoá kỷ niệm: ${ev.title || ev.date}`, pathsOf(ev.media), (tl) => {
        tl.events = tl.events.filter((x) => x.id !== id); return tl;
      });
      return;
    }

    if (act === 'save') {
      const val = (f) => row.querySelector(`[data-f="${f}"]`).value.trim();
      const removedIdx = [...row.querySelectorAll('.m.removed')].map((m) => Number(m.dataset.mi));
      const removed = ev.media.filter((_, i) => removedIdx.includes(i));
      const removedSrc = new Set(removed.map((m) => m.src));
      const patch = { title: val('title'), date: val('date') || ev.date, description: val('description') };
      await save(`Sửa kỷ niệm: ${patch.title || patch.date}`, pathsOf(removed), (tl) => {
        const target = tl.events.find((x) => x.id === id);
        if (!target) return tl;
        Object.assign(target, patch);
        target.media = target.media.filter((m) => !removedSrc.has(m.src));
        if (!target.media.length) tl.events = tl.events.filter((x) => x.id !== id);
        tl.events = F.sortEvents(tl.events);
        return tl;
      });
    }
  });

  function pathsOf(media) {
    const files = {};
    media.forEach((m) => { if (m.src) files[m.src] = null; if (m.thumb) files[m.thumb] = null; });
    return files;
  }

  async function save(message, files, mutate) {
    busy = true; updateButtons();
    status('manageStatus', 'Đang lưu…');
    try {
      const res = await store.commit({ message, files, mutate });
      timeline = res.timeline;
      notifyParent({ type: 'timeline', timeline: res.timeline });
      renderManage();
      status('manageStatus', '✅ Đã lưu. Trang web sẽ cập nhật sau khoảng 1–2 phút.', 'ok');
    } catch (e) {
      status('manageStatus', '❌ ' + esc(e.message), 'err');
    } finally {
      busy = false; updateButtons();
    }
  }
})();
