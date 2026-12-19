// Trang dòng thời gian: đọc data/timeline.json và hiển thị theo năm / tháng.
(function () {
  const C = window.SITE_CONFIG;
  const F = window.Family;
  const $ = (id) => document.getElementById(id);
  const esc = F.escapeHTML;

  const state = { events: [], year: 'all', type: 'all', q: '' };
  let flatMedia = []; // danh sách media đang hiển thị, dùng cho lightbox
  let lbIndex = 0;

  // ---------- Khởi tạo ----------
  document.title = C.familyName;
  $('familyName').textContent = C.familyName;
  $('tagline').textContent = C.tagline;
  const parts = C.familyName.match(/^(Gia đình)\s+(.*)$/i);
  $('brand').innerHTML = parts ? `${esc(parts[1])} <span>${esc(parts[2])}</span>` : esc(C.familyName);

  fetch(`${C.timelinePath}?t=${Date.now()}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : { events: [] }))
    .catch(() => ({ events: [] }))
    .then((data) => setEvents(data, true));

  function setEvents(data, first) {
    state.events = F.sortEvents((data.events || []).filter((e) => e.media && e.media.length));
    const years = new Set(state.events.map((e) => e.date.slice(0, 4)));
    if (state.year !== 'all' && !years.has(state.year)) state.year = 'all';
    renderStats();
    if (first) renderHero();
    renderYearChips();
    render();
  }

  // ---------- Thống kê & ảnh bìa ----------
  function renderStats() {
    const all = state.events.flatMap((e) => e.media);
    const images = all.filter((m) => m.type === 'image').length;
    const videos = all.length - images;
    const years = new Set(state.events.map((e) => e.date.slice(0, 4)));
    if (!all.length) { $('stats').innerHTML = ''; return; }
    $('stats').innerHTML = [
      [state.events.length, 'khoảnh khắc'],
      [images, 'tấm ảnh'],
      [videos, 'video'],
      [years.size, years.size > 1 ? 'năm bên nhau' : 'năm'],
    ].filter(([n], i) => n || i < 2).map(([n, l]) => `<div><b>${n}</b>${l}</div>`).join('');
  }

  function renderHero() {
    const imgs = state.events.flatMap((e) => e.media).filter((m) => m.type === 'image');
    if (!imgs.length) return;
    const pick = imgs[Math.floor(Math.random() * Math.min(imgs.length, 30))];
    const bg = $('heroBg');
    bg.style.opacity = 0;
    const im = new Image();
    im.onload = () => { bg.style.backgroundImage = `url("${pick.src}")`; bg.style.opacity = 1; };
    im.src = pick.src;
  }

  // ---------- Bộ lọc ----------
  function renderYearChips() {
    $('toolbar').hidden = !state.events.length;
    if (!state.events.length) return;
    const years = [...new Set(state.events.map((e) => e.date.slice(0, 4)))];
    $('yearChips').innerHTML = ['all', ...years].map((y) =>
      `<button class="chip" data-year="${y}" aria-pressed="${y === state.year}">${y === 'all' ? 'Mọi năm' : y}</button>`).join('');
  }

  $('yearChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-year]'); if (!b) return;
    state.year = b.dataset.year;
    $('yearChips').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === b));
    render();
  });
  $('typeChips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-type]'); if (!b) return;
    state.type = b.dataset.type;
    $('typeChips').querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', c === b));
    render();
  });
  let searchTimer;
  $('search').addEventListener('input', (e) => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { state.q = e.target.value.trim().toLowerCase(); render(); }, 150);
  });

  function normalize(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }

  function filtered() {
    const q = normalize(state.q);
    return state.events
      .filter((e) => state.year === 'all' || e.date.startsWith(state.year))
      .filter((e) => !q || normalize(`${e.title} ${e.description} ${F.formatDate(e.date)}`).includes(q))
      .map((e) => ({ ...e, media: e.media.filter((m) => state.type === 'all' || m.type === state.type) }))
      .filter((e) => e.media.length);
  }

  // ---------- Hiển thị dòng thời gian ----------
  function render() {
    const tl = $('timeline');
    if (!state.events.length) {
      tl.innerHTML = `
        <div class="empty">
          <h2>Chưa có kỷ niệm nào</h2>
          <p>Hãy bắt đầu lưu giữ những khoảnh khắc đầu tiên của gia đình mình.</p>
          <a class="btn primary" href="upload.html">＋ Tải ảnh / video lên</a>
        </div>`;
      return;
    }
    const events = filtered();
    flatMedia = [];
    if (!events.length) {
      tl.innerHTML = '<div class="empty"><p>Không tìm thấy khoảnh khắc nào phù hợp.</p></div>';
      return;
    }

    let html = '';
    let curYear = null;
    let curMonth = null;
    for (const ev of events) {
      const y = ev.date.slice(0, 4);
      const m = ev.date.slice(0, 7);
      if (y !== curYear) {
        if (curYear) html += '</div></section>';
        html += `<section class="year" id="y${y}"><h2 class="year-label">${y}</h2>`;
        curYear = y; curMonth = null;
      }
      if (m !== curMonth) {
        if (curMonth) html += '</div>';
        html += `<div class="month-label">${F.monthLabel(ev.date)}</div><div class="events">`;
        curMonth = m;
      }
      html += renderEvent(ev);
    }
    html += '</div></section>';
    tl.innerHTML = html;
    observe();
  }

  function renderEvent(ev) {
    const shown = ev.media.slice(0, 5);
    const extra = ev.media.length - shown.length;
    const startIndex = flatMedia.length;
    ev.media.forEach((m) => flatMedia.push({ ...m, caption: `${ev.title ? ev.title + ' · ' : ''}${F.formatDate(m.takenAt || ev.date)}` }));

    const tiles = shown.map((m, i) => {
      // ảnh duy nhất hiển thị khổ lớn -> dùng ảnh đầy đủ cho nét; nhiều ảnh -> ảnh thu nhỏ
      const thumb = shown.length === 1 && m.type === 'image' ? m.src : (m.thumb || m.src);
      const last = i === shown.length - 1 && extra > 0;
      return `<button class="tile" data-i="${startIndex + i}" aria-label="Xem ${m.type === 'video' ? 'video' : 'ảnh'}">
        ${m.type === 'video' && !m.thumb
    ? `<video src="${esc(m.src)}#t=0.5" preload="metadata" muted playsinline></video>`
    : `<img src="${esc(thumb)}" alt="${esc(ev.title)}" loading="lazy" decoding="async"
          ${m.w && shown.length === 1 ? `width="${m.w}" height="${m.h}"` : ''}>`}
        ${m.type === 'video' ? '<span class="play"></span>' : ''}
        ${last ? `<span class="more">+${extra}</span>` : ''}
      </button>`;
    }).join('');

    return `<article class="event">
      <div class="grid n${shown.length}">${tiles}</div>
      <div class="event-body">
        <div class="event-date">${F.formatDate(ev.date, true)}</div>
        ${ev.title ? `<h3 class="event-title">${esc(ev.title)}</h3>` : ''}
        ${ev.description ? `<p class="event-desc">${esc(ev.description)}</p>` : ''}
      </div>
    </article>`;
  }

  // Hiệu ứng xuất hiện khi cuộn tới
  let io;
  function observe() {
    const els = document.querySelectorAll('.event');
    if (!('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('visible')); return; }
    io && io.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    els.forEach((e) => io.observe(e));
  }

  // ---------- Lightbox ----------
  $('timeline').addEventListener('click', (e) => {
    const t = e.target.closest('.tile'); if (!t) return;
    openLightbox(Number(t.dataset.i));
  });

  function openLightbox(i) {
    lbIndex = i;
    $('lightbox').classList.add('open');
    document.body.style.overflow = 'hidden';
    showLb();
  }
  function closeLightbox() {
    $('lightbox').classList.remove('open');
    $('lbStage').innerHTML = '';
    document.body.style.overflow = '';
  }
  function showLb() {
    const m = flatMedia[lbIndex]; if (!m) return;
    const stage = $('lbStage');
    stage.innerHTML = m.type === 'video'
      ? `<video src="${esc(m.src)}" poster="${esc(m.thumb || '')}" controls autoplay playsinline></video>`
      : `<img src="${esc(m.src)}" alt="">`;
    $('lbCaption').textContent = `${m.caption}  ·  ${lbIndex + 1}/${flatMedia.length}`;
    $('lbDownload').href = m.src;
    $('lbPrev').style.visibility = lbIndex > 0 ? 'visible' : 'hidden';
    $('lbNext').style.visibility = lbIndex < flatMedia.length - 1 ? 'visible' : 'hidden';
    // tải trước ảnh kế tiếp
    const n = flatMedia[lbIndex + 1];
    if (n && n.type === 'image') new Image().src = n.src;
  }
  function step(d) {
    const n = lbIndex + d;
    if (n < 0 || n >= flatMedia.length) return;
    lbIndex = n; showLb();
  }
  $('lbClose').onclick = closeLightbox;
  $('lbPrev').onclick = () => step(-1);
  $('lbNext').onclick = () => step(1);
  $('lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox' || e.target.id === 'lbStage') closeLightbox(); });
  document.addEventListener('keydown', (e) => {
    if (!$('lightbox').classList.contains('open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  // vuốt trên điện thoại
  let tx = null;
  $('lightbox').addEventListener('touchstart', (e) => { tx = e.touches[0].clientX; }, { passive: true });
  $('lightbox').addEventListener('touchend', (e) => {
    if (tx === null) return;
    const dx = e.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    tx = null;
  });
  // ---------- Tải lên ngay trên trang chủ ----------
  let uploading = false;
  function openUpload() {
    const fr = $('uploadFrame');
    if (!fr.getAttribute('src')) fr.src = 'upload.html?embed=1';
    $('uploadSheet').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeUpload() {
    if (uploading && !confirm('Đang tải lên, đóng lại sẽ huỷ. Bạn chắc chứ?')) return;
    if (uploading) { $('uploadFrame').src = 'upload.html?embed=1'; uploading = false; }
    $('uploadSheet').hidden = true;
    document.body.style.overflow = '';
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-open-upload]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openUpload();
  });
  $('sheetClose').onclick = closeUpload;
  $('uploadSheet').addEventListener('click', (e) => { if (e.target.id === 'uploadSheet') closeUpload(); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('uploadSheet').hidden) closeUpload();
  });

  window.addEventListener('message', (e) => {
    if (e.origin !== location.origin || !e.data || e.data.source !== 'family-upload') return;
    if (e.data.type === 'busy') uploading = e.data.busy;
    if (e.data.type === 'timeline') {
      setEvents(e.data.timeline);
      if (e.data.added) {
        toast(`🎉 Đã thêm ${e.data.added} ảnh/video vào dòng thời gian`);
        setTimeout(() => { if (!uploading) closeUpload(); }, 1200);
      }
    }
  });

  function toast(text) {
    const t = $('toast');
    t.textContent = text; t.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { t.hidden = true; }, 4000);
  }

  // Ảnh vừa tải lên chưa có trên GitHub Pages (cần 1–2 phút) -> lấy tạm trực tiếp từ GitHub
  document.addEventListener('error', (e) => {
    const el = e.target;
    if (!(el instanceof HTMLImageElement || el instanceof HTMLVideoElement)) return;
    const src = el.getAttribute('src') || '';
    if (el.dataset.fb || /^(https?:|data:|blob:)/.test(src) || !src.startsWith(C.mediaDir + '/')) return;
    el.dataset.fb = '1';
    el.src = `https://raw.githubusercontent.com/${C.owner}/${C.repo}/${C.branch}/${src}`;
  }, true);
})();
