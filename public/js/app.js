const state = {
  data: null,
  token: null,
  activeDay: null,
  currentAdminTab: 'info'
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const AVATAR_COLORS = ['#e50914', '#f02d36', '#b00710', '#7a0f16', '#ff7a1a', '#ffab00', '#8e24aa', '#5e35b1', '#1e88e5', '#00acc1'];
const DAY_EMOJIS = { Senin: '🌅', Selasa: '🔥', Rabu: '💡', Kamis: '🌿', Jumat: '✨', Sabtu: '🎯' };
const PIKET_EMOJIS = ['🧹', '🧽', '🧺', '💧', '🌟', '🍃'];
const RANDOM_PLACEHOLDERS = ['🐱', '🐶', '🦊', '🐼', '🦄', '🐯', '🐸', '🐨', '🦁', '🐰', '🐵', '🐷', '🦉', '🐧', '🐳'];

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers['Authorization'] = state.token;
  const res = await fetch(path, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Terjadi kesalahan');
  }
  return res.json();
}

function toast(msg, type = 'success') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = `toast show ${type}`;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2600);
}

function updateAdminButtons(isAdmin) {
  $('#btnAdminFooter').textContent = isAdmin ? 'Panel Admin' : 'Login Admin';
  const avatar = $('#profileBtn .profile-avatar');
  if (avatar) {
    avatar.style.background = isAdmin ? '#e50914' : '#6d6d6d';
    avatar.textContent = isAdmin ? 'AD' : 'XII';
  }
}

function initials(name) {
  return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
}

function avatarColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 1000;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

function placeholderEmoji() {
  return RANDOM_PLACEHOLDERS[Math.floor(Math.random() * RANDOM_PLACEHOLDERS.length)];
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

/* ==================== RENDER: HEADER/HERO ==================== */
function renderHero() {
  const info = state.data.classInfo;
  $('#heroNama').textContent = info.namaKelas;
  $('#heroTahun').textContent = info.tahunAjaran;
  $('#heroTahun2').textContent = info.tahunAjaran;
  $('#heroMotto').textContent = `"${info.motto}"`;
  $('#heroDeskripsi').textContent = info.deskripsi;

  const mapel = new Set();
  Object.values(state.data.jadwalPelajaran).forEach(d => d.forEach(m => mapel.add(m.mapel)));
  $('#statAnggota').textContent = state.data.anggota.length;
  $('#statMapel').textContent = mapel.size;
  $('#statFoto').textContent = state.data.photos.length;

  const brand = document.querySelector('.brand');
  if (brand) brand.textContent = info.namaKelas;
}

/* ==================== RENDER: JADWAL PELAJARAN ==================== */
function renderDayTabs() {
  const days = Object.keys(state.data.jadwalPelajaran);
  state.activeDay = state.activeDay || days[0];
  const tabs = $('#dayTabs');
  if (!tabs) return;
  tabs.innerHTML = days.map(d =>
    `<button class="tab ${d === state.activeDay ? 'active' : ''}" data-day="${escapeHtml(d)}">${DAY_EMOJIS[d] || '📘'} ${escapeHtml(d)}</button>`
  ).join('');
  tabs.querySelectorAll('.tab').forEach(btn => {
    btn.addEventListener('click', () => {
      state.activeDay = btn.dataset.day;
      renderDayTabs();
      renderSchedule();
    });
  });
}

function renderSchedule() {
  const days = Object.keys(state.data.jadwalPelajaran);
  $('#scheduleContent').innerHTML = days.map(day => {
    const items = state.data.jadwalPelajaran[day] || [];
    const emoji = DAY_EMOJIS[day] || '📘';
    const active = day === state.activeDay;
    return `
      <div class="schedule-day" style="${active ? 'border-color:rgba(229,9,20,0.55);background:var(--surface-2)' : ''}">
        <h3><span class="day-dot"></span>${emoji} ${escapeHtml(day)}</h3>
        <div class="schedule-list">
          ${items.length ? items.map((m, i) => `
            <div class="schedule-item">
              <span class="sch-jam">${escapeHtml(m.jam)}</span>
              <span class="sch-mapel">${i + 1}. ${escapeHtml(m.mapel)}</span>
              <span class="sch-guru">👩‍🏫 ${escapeHtml(m.guru)}</span>
            </div>`).join('')
          : '<p style="color:var(--text-soft);font-size:0.85rem;padding:8px 0">Tidak ada jadwal.</p>'}
        </div>
      </div>`;
  }).join('');
}

/* ==================== RENDER: PIKET ==================== */
function renderPiket() {
  $('#piketGrid').innerHTML = state.data.jadwalPiket.map((p, i) => `
    <div class="piket-card">
      <div class="pike-emoji">${PIKET_EMOJIS[i % PIKET_EMOJIS.length]}</div>
      <h4>${escapeHtml(p.hari)}</h4>
      <p>${escapeHtml(p.anggota)}</p>
    </div>`).join('');
}
/* ==================== RENDER: ANGGOTA ==================== */
function renderAnggota() {
  $('#memberGrid').innerHTML = state.data.anggota.map(m => `
    <div class="member-card">
      <div class="member-avatar" style="background:${m.foto ? '#242424' : avatarColor(m.nama)}">
        ${m.foto ? `<img src="${escapeHtml(m.foto)}" alt="${escapeHtml(m.nama)}" loading="lazy"/>` : placeholderEmoji()}
      </div>
      <h4>${escapeHtml(m.nama)}</h4>
      <p class="nis">NIS ${escapeHtml(m.nis)}</p>
      <span class="member-tag">${escapeHtml(m.jabatan)}</span>
    </div>`).join('');
}

/* ==================== RENDER: STRUKTUR ==================== */
function renderStruktur() {
  const s = state.data.struktur;
  $('#strukturBoard').innerHTML = `
    <div class="struktur-root">
      <div class="str-card"><p>Wali Kelas</p><h4>${escapeHtml(s.waliKelas)}</h4></div>
      <div class="str-line"></div>
      <div class="str-card"><p>Ketua Kelas</p><h4>${escapeHtml(s.ketuaKelas)}</h4></div>
    </div>
    <div class="str-line" style="height:30px"></div>
    <div class="str-core">
      <div class="str-card-plain"><p>Wakil Ketua</p><h4>${escapeHtml(s.wakilKetua)}</h4></div>
      <div class="str-card-plain"><p>Sekretaris</p><h4>${escapeHtml(s.sekretaris)}</h4></div>
      <div class="str-card-plain"><p>Bendahara</p><h4>${escapeHtml(s.bendahara)}</h4></div>
    </div>
    <div class="str-seksi">
      ${s.seksiSeksi.map(se => `
        <div class="str-seksi-item">
          <strong>${escapeHtml(se.nama)}</strong>
          <span>${escapeHtml(se.anggota)}</span>
        </div>`).join('')}
    </div>`;
}

/* ==================== RENDER: GALERI ==================== */
function renderGaleri() {
  const photos = state.data.photos || [];
  $('#galleryEmpty').classList.toggle('hidden', photos.length > 0);
  $('#galleryGrid').innerHTML = photos.map(p => `
    <div class="gallery-item" data-id="${p.id}">
      <img src="${escapeHtml(p.url)}" alt="${escapeHtml(p.caption || 'Foto kelas')}" loading="lazy"/>
      ${p.caption ? `<div class="g-caption">${escapeHtml(p.caption)}</div>` : ''}
    </div>`).join('');

  $$('.gallery-item').forEach(item => {
    item.addEventListener('click', () => {
      const p = (state.data.photos || []).find(x => x.id === item.dataset.id);
      if (!p) return;
      $('#lbImg').src = p.url;
      $('#lbCaption').textContent = p.caption || '';
      $('#lightbox').classList.remove('hidden');
    });
  });
}

/* ==================== NAVBAR / SCROLL ANIMATIONS ==================== */
function setupNav() {
  const nav = $('#navbar');
  const links = $$('.nav-links a');

  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 30);
    let current = 'beranda';
    $$('section').forEach(sec => {
      if (window.scrollY >= sec.offsetTop - 250) current = sec.id;
    });
    links.forEach(a => {
      const target = a.getAttribute('href')?.replace('#', '');
      a.classList.toggle('active', target === current);
    });
  }, { passive: true });

  $('#hamburger').addEventListener('click', () => {
    $('#navLinks').classList.toggle('open');
    $$('#navLinks a').forEach(el => el.addEventListener('click', () => $('#navLinks').classList.remove('open')));
  });

  $$('.row-arrow').forEach(btn => {
    btn.addEventListener('click', () => {
      const scroller = document.getElementById(btn.dataset.scroll);
      if (!scroller) return;
      const dir = Number(btn.dataset.dir);
      const card = scroller.querySelector('.schedule-day, .piket-card, .member-card, .gallery-item');
      const amount = (card ? card.offsetWidth + 12 : 300) * 2;
      scroller.scrollBy({ left: dir * amount, behavior: 'smooth' });
    });
  });
}

function setupReveal() {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
    });
  }, { threshold: 0.1 });
  $$('.reveal').forEach(el => io.observe(el));
}

/* ==================== ADMIN ==================== */
function openLogin() { $('#loginModal').classList.remove('hidden'); $('#loginPass').value = ''; $('#loginError').classList.add('hidden'); }

function renderAdmin() {
  const body = $('#adminBody');
  const d = state.data;
  const tab = state.currentAdminTab;

  const infoPane = `
    <div class="admin-pane ${tab === 'info' ? 'active' : ''}">
      <div class="admin-grid-2">
        <div class="admin-group"><label>Nama Kelas</label><input type="text" data-path="classInfo.namaKelas" value="${escapeHtml(d.classInfo.namaKelas)}"/></div>
        <div class="admin-group"><label>Nama Sekolah</label><input type="text" data-path="classInfo.namaSekolah" value="${escapeHtml(d.classInfo.namaSekolah)}"/></div>
        <div class="admin-group"><label>Tahun Ajaran</label><input type="text" data-path="classInfo.tahunAjaran" value="${escapeHtml(d.classInfo.tahunAjaran)}"/></div>
        <div class="admin-group"><label>Wali Kelas</label><input type="text" data-path="classInfo.waliKelas" value="${escapeHtml(d.classInfo.waliKelas)}"/></div>
        <div class="admin-group"><label>Ketua Kelas</label><input type="text" data-path="classInfo.ketuaKelas" value="${escapeHtml(d.classInfo.ketuaKelas)}"/></div>
        <div class="admin-group"><label>Motto</label><input type="text" data-path="classInfo.motto" value="${escapeHtml(d.classInfo.motto)}"/></div>
      </div>
      <div class="admin-group"><label>Deskripsi</label><textarea rows="2" data-path="classInfo.deskripsi">${escapeHtml(d.classInfo.deskripsi)}</textarea></div>
    </div>`;

  const jadwalPane = `
    <div class="admin-pane ${tab === 'jadwal' ? 'active' : ''}">
      ${Object.entries(d.jadwalPelajaran).map(([day, items]) => `
        <div class="admin-group">
          <label>${escapeHtml(day)}</label>
          <div class="admin-item-row">
            ${items.map((m, i) => `
              <div class="admin-card-item">
                <div class="admin-item-row">
                  <input type="text" data-path="jadwalPelajaran.${day}.${i}.mapel" value="${escapeHtml(m.mapel)}" placeholder="Mapel"/>
                  <input type="text" data-path="jadwalPelajaran.${day}.${i}.guru" value="${escapeHtml(m.guru)}" placeholder="Guru"/>
                  <input type="text" data-path="jadwalPelajaran.${day}.${i}.jam" value="${escapeHtml(m.jam)}" placeholder="07.00 - 08.30"/>
                </div>
                <button class="btn btn-sm btn-danger admin-del" data-del="jadwalPelajaran.${day}.${i}">✕</button>
              </div>`).join('')}
            <button class="btn btn-sm btn-ghost admin-add" data-add="jadwalPelajaran.${day}">+ Tambah Mapel</button>
          </div>
        </div>`).join('')}
    </div>`;

  const piketPane = `
    <div class="admin-pane ${tab === 'piket' ? 'active' : ''}">
      <div class="admin-item-row">
        ${d.jadwalPiket.map((p, i) => `
          <div class="admin-card-item">
            <div class="admin-item-row">
              <input type="text" data-path="jadwalPiket.${i}.hari" value="${escapeHtml(p.hari)}" placeholder="Hari"/>
              <input type="text" data-path="jadwalPiket.${i}.anggota" value="${escapeHtml(p.anggota)}" placeholder="Anggota (pisah koma)"/>
            </div>
            <button class="btn btn-sm btn-danger admin-del" data-del="jadwalPiket.${i}">✕</button>
          </div>`).join('')}
        <button class="btn btn-sm btn-ghost admin-add" data-add="jadwalPiket">+ Tambah Hari</button>
      </div>
    </div>`;

  const anggotaPane = `
    <div class="admin-pane ${tab === 'anggota' ? 'active' : ''}">
      <div class="admin-item-row">
        ${d.anggota.map((m, i) => `
          <div class="admin-card-item">
            <div class="admin-item-row">
              <div class="admin-grid-2">
                <input type="text" data-path="anggota.${i}.nama" value="${escapeHtml(m.nama)}" placeholder="Nama"/>
                <input type="text" data-path="anggota.${i}.nis" value="${escapeHtml(m.nis)}" placeholder="NIS"/>
              </div>
              <input type="text" data-path="anggota.${i}.jabatan" value="${escapeHtml(m.jabatan)}" placeholder="Jabatan"/>
            </div>
            <button class="btn btn-sm btn-danger admin-del" data-del="anggota.${i}">✕</button>
          </div>`).join('')}
        <button class="btn btn-sm btn-ghost admin-add" data-add="anggota">+ Tambah Anggota</button>
      </div>
    </div>`;

  const strukturPane = `
    <div class="admin-pane ${tab === 'struktur' ? 'active' : ''}">
      <div class="admin-grid-2">
        <div class="admin-group"><label>Wali Kelas</label><input type="text" data-path="struktur.waliKelas" value="${escapeHtml(d.struktur.waliKelas)}"/></div>
        <div class="admin-group"><label>Ketua Kelas</label><input type="text" data-path="struktur.ketuaKelas" value="${escapeHtml(d.struktur.ketuaKelas)}"/></div>
        <div class="admin-group"><label>Wakil Ketua</label><input type="text" data-path="struktur.wakilKetua" value="${escapeHtml(d.struktur.wakilKetua)}"/></div>
        <div class="admin-group"><label>Sekretaris</label><input type="text" data-path="struktur.sekretaris" value="${escapeHtml(d.struktur.sekretaris)}"/></div>
        <div class="admin-group"><label>Bendahara</label><input type="text" data-path="struktur.bendahara" value="${escapeHtml(d.struktur.bendahara)}"/></div>
      </div>
      <div class="admin-group">
        <label>Seksi-seksi</label>
        <div class="admin-item-row">
          ${d.struktur.seksiSeksi.map((se, i) => `
            <div class="admin-card-item">
              <div class="admin-item-row">
                <input type="text" data-path="struktur.seksiSeksi.${i}.nama" value="${escapeHtml(se.nama)}" placeholder="Nama seksi"/>
                <input type="text" data-path="struktur.seksiSeksi.${i}.anggota" value="${escapeHtml(se.anggota)}" placeholder="Anggota"/>
              </div>
              <button class="btn btn-sm btn-danger admin-del" data-del="struktur.seksiSeksi.${i}">✕</button>
            </div>`).join('')}
          <button class="btn btn-sm btn-ghost admin-add" data-add="struktur.seksiSeksi">+ Tambah Seksi</button>
        </div>
      </div>
    </div>`;

  const uploadPane = `
    <div class="admin-pane ${tab === 'upload' ? 'active' : ''}">
      <label class="admin-upload-zone" for="photoInput">
        <div class="au-emoji">📤</div>
        <p><strong>Klik untuk mengunggah foto</strong><br/>JPG/PNG/WebP/GIF · maks 8MB</p>
        <input type="file" id="photoInput" accept="image/*" hidden/>
      </label>
      <input type="text" id="photoCaption" placeholder="Caption foto (opsional)" style="margin-top:12px"/>
      <div class="photo-admin-grid" id="photoAdminGrid"></div>
      <div class="admin-group">
        <label>💾 Backup Data</label>
        <div class="admin-item-row">
          <button class="btn btn-ghost btn-sm" id="btnBackup">⬇ Unduh Backup</button>
          <button class="btn btn-ghost btn-sm" id="btnRestoreFile">⬆ Pulihkan dari File</button>
          <input type="file" id="restoreFile" accept="application/json,.json" hidden/>
        </div>
      </div>
    </div>`;

  body.innerHTML = infoPane + jadwalPane + piketPane + anggotaPane + strukturPane + uploadPane;
  bindAdminEvents();

  if (tab === 'upload') {
    renderPhotoAdminGrid();
    bindBackupEvents();
  }
}

function bindBackupEvents() {
  const btnBackup = $('#btnBackup');
  const btnRestore = $('#btnRestoreFile');
  const restoreFile = $('#restoreFile');
  if (btnBackup) btnBackup.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/backup', { headers: { 'Authorization': state.token } });
      const blob = await res.blob();
      if (!res.ok) { toast('Gagal membuat backup', 'error'); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `xi-saintek-1-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      toast('Backup berhasil diunduh!');
    } catch (e) { toast(e.message, 'error'); }
  });
  if (btnRestore) btnRestore.addEventListener('click', () => restoreFile.click());
  if (restoreFile) restoreFile.addEventListener('change', async () => {
    const file = restoreFile.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await api('/api/restore', { method: 'POST', body: JSON.stringify({ data }) });
      state.data = data;
      renderAll();
      renderAdmin();
      toast('Data berhasil dipulihkan!');
    } catch (e) {
      toast('File backup tidak valid: ' + e.message, 'error');
    } finally {
      restoreFile.value = '';
    }
  });
}

function bindAdminEvents() {
  $$('.admin-del').forEach(btn => btn.addEventListener('click', () => {
    const parts = btn.dataset.del.split('.');
    removeByPath(state.data, parts);
    renderAdmin();
  }));

  $$('.admin-add').forEach(btn => btn.addEventListener('click', () => {
    const parts = btn.dataset.add.split('.');
    addByPath(state.data, parts);
    renderAdmin();
  }));

  const photoInput = $('#photoInput');
  if (photoInput) photoInput.addEventListener('change', uploadPhoto);
}

function getByPath(obj, parts) {
  return parts.reduce((o, p) => o?.[p], obj);
}

function setByPath(obj, parts, val) {
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
  cur[parts[parts.length - 1]] = val;
}

function removeByPath(obj, parts) {
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
  const last = parts[parts.length - 1];
  if (Array.isArray(cur)) cur.splice(Number(last), 1);
  else delete cur[last];
}

function addByPath(obj, parts) {
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
  const last = parts[parts.length - 1];
  const target = cur[last];

  if (Array.isArray(target)) {
    if (last === 'seksiSeksi') target.push({ nama: '', anggota: '' });
    else if (last === 'jadwalPiket') target.push({ hari: '', anggota: '' });
    else if (last === 'anggota') target.push({ nama: '', nis: '', jabatan: 'Anggota' });
    else target.push({ mapel: '', guru: '', jam: '' });
  } else if (target && typeof target === 'object') {
    const day = last;
    cur[day].push({ mapel: '', guru: '', jam: '' });
  }
}

function renderPhotoAdminGrid() {
  const grid = $('#photoAdminGrid');
  if (!grid) return;
  grid.innerHTML = (state.data.photos || []).map(p => `
    <div class="photo-admin-card">
      <img src="${escapeHtml(p.url)}" alt=""/>
      <button class="del" data-id="${p.id}">✕</button>
    </div>`).join('');
  grid.querySelectorAll('.del').forEach(btn => btn.addEventListener('click', async () => {
    try {
      await api(`/api/photos/${btn.dataset.id}`, { method: 'DELETE' });
      state.data.photos = state.data.photos.filter(p => p.id !== btn.dataset.id);
      renderPhotoAdminGrid();
      renderGaleri();
      $('#statFoto').textContent = state.data.photos.length;
      toast('Foto dihapus');
    } catch (e) { toast(e.message, 'error'); }
  }));
}

async function uploadPhoto(e) {
  const file = e.target.files[0];
  if (!file) return;
  const caption = $('#photoCaption').value.trim();
  const fd = new FormData();
  fd.append('photo', file);
  fd.append('caption', caption);
  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Authorization': state.token },
      body: fd
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'Gagal upload');
    state.data.photos.unshift(json.photo);
    renderPhotoAdminGrid();
    renderGaleri();
    $('#statFoto').textContent = state.data.photos.length;
    $('#photoInput').value = '';
    toast('Foto berhasil diunggah!');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function collectFormData() {
  $$('#adminBody [data-path]').forEach(input => {
    setByPath(state.data, input.dataset.path.split('.'), input.value);
  });
}

async function saveAll() {
  collectFormData();
  try {
    const res = await api('/api/data', { method: 'PUT', body: JSON.stringify({
      classInfo: state.data.classInfo,
      jadwalPelajaran: state.data.jadwalPelajaran,
      jadwalPiket: state.data.jadwalPiket,
      anggota: state.data.anggota,
      struktur: state.data.struktur
    }) });
    state.data = res.data;
    renderAll();
    toast('Semua perubahan disimpan!');
  } catch (e) { toast(e.message, 'error'); }
}

/* ==================== RENDER ALL ==================== */
function renderAll() {
  renderHero();
  renderDayTabs();
  renderSchedule();
  renderPiket();
  renderAnggota();
  renderStruktur();
  renderGaleri();
  if ($('#adminModal').classList.contains('hidden') === false) renderAdmin();
}

/* ==================== INIT ==================== */
async function init() {
  setupNav();
  setupReveal();

  state.data = await api('/api/data');
  renderAll();

  const savedToken = localStorage.getItem('kelas_token');
  if (savedToken) {
    state.token = savedToken;
    updateAdminButtons(true);
  }

  $('#btnAdminNav').addEventListener('click', () => state.token ? openAdmin() : openLogin());
  $('#btnAdminFooter').addEventListener('click', () => state.token ? openAdmin() : openLogin());

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/login', { method: 'POST', body: JSON.stringify({ password: $('#loginPass').value }) });
      state.token = res.token;
      localStorage.setItem('kelas_token', res.token);
      $('#loginModal').classList.add('hidden');
      updateAdminButtons(true);
      openAdmin();
      toast('Login berhasil, halo admin!');
    } catch (err) {
      $('#loginError').textContent = err.message;
      $('#loginError').classList.remove('hidden');
    }
  });

  $('#btnLogout').addEventListener('click', async () => {
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    state.token = null;
    localStorage.removeItem('kelas_token');
    $('#adminModal').classList.add('hidden');
    updateAdminButtons(false);
    toast('Anda telah keluar');
  });

  $('#btnSaveAll').addEventListener('click', saveAll);

  $('#adminTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.atab');
    if (!btn) return;
    collectFormData();
    state.currentAdminTab = btn.dataset.tab;
    $$('.atab').forEach(b => b.classList.toggle('active', b === btn));
    renderAdmin();
  });

  $$('[data-close]').forEach(btn => btn.addEventListener('click', () => {
    $('#loginModal').classList.add('hidden');
    $('#adminModal').classList.add('hidden');
  }));

  $('.modal-overlay').addEventListener('click', (e) => { if (e.target.classList.contains('modal-overlay')) e.target.classList.add('hidden'); });

  $('#lbClose').addEventListener('click', () => $('#lightbox').classList.add('hidden'));
  $('#lightbox').addEventListener('click', (e) => { if (e.target.id === 'lightbox') $('#lightbox').classList.add('hidden'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { $('#lightbox').classList.add('hidden'); $('#adminModal').classList.add('hidden'); $('#loginModal').classList.add('hidden'); } });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('#navLinks') && !e.target.closest('#hamburger')) $('#navLinks').classList.remove('open');
  });
}

function openAdmin() {
  $('#adminModal').classList.remove('hidden');
  renderAdmin();
}

init().catch(err => {
  toast(err.message, 'error');
});
