/**
 * UT ART — Interactive Exhibition Catalogue Engine (MP4 Video Showcase)
 */
(function initUtArt() {
  const state = {
    catalog: null,
    works: [],
    filteredWorks: [],
    category: 'all',
    theme: 'all',
    search: '',
    view: 'grid', // 'grid' | 'index'
    focusedIndexId: null,
    modalOpen: false,
    modalWorkIndex: 0,
    sidebarCollapsed: false,
  };

  let toastTimer = null;
  let lastFocusedEl = null;

  const $ = (id) => document.getElementById(id);

  function showToast(message) {
    const el = $('toastBanner');
    if (!el) return;
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-visible');
    }, 2400);
  }

  async function copyText(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(successMsg);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(successMsg);
        return true;
      } finally {
        document.body.removeChild(ta);
      }
    }
  }

  function downloadMarkdown(work) {
    const blob = new Blob([work.promptMarkdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = work.mdFileName || `${work.id}-DESIGN.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`已下载 ${a.download}`);
  }

  /**
   * Smart viewport observer so 20 MP4 videos play smoothly only while visible on screen
   */
  const videoPlayObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const video = entry.target;
        if (entry.isIntersecting) {
          if (video.dataset.src && !video.src) {
            video.src = video.dataset.src;
          }
          const p = video.play();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        } else {
          if (!video.paused) video.pause();
        }
      }
    },
    { rootMargin: '140px 0px', threshold: 0.08 }
  );

  function createVideoMedia(work, { eager = false, controls = false, observe = true } = {}) {
    if (work.videoUrl) {
      const video = document.createElement('video');
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.controls = controls;
      video.preload = eager ? 'auto' : 'metadata';
      if (work.posterImage) {
        video.poster = work.posterImage;
      }
      if (eager || !observe) {
        video.src = work.videoUrl;
      } else {
        video.dataset.src = work.videoUrl;
        videoPlayObserver.observe(video);
      }
      return video;
    }

    if (work.posterImage) {
      const img = document.createElement('img');
      img.src = work.posterImage;
      img.alt = `${work.name} — ${work.zhSubtitle}`;
      img.loading = eager ? 'eager' : 'lazy';
      return img;
    }

    const fallback = document.createElement('div');
    fallback.style.cssText = `width:100%;height:100%;background:${work.colors?.[0]?.hex || '#202220'}`;
    return fallback;
  }

  /* ========================================================================
     HERO MARQUEE (MP4 Video Cards)
     ======================================================================== */
  function renderHeroMarquee() {
    const row1 = $('marqueeRow1');
    const row2 = $('marqueeRow2');
    if (!row1 || !row2 || !state.works.length) return;

    const items = state.works;
    const row1Order = [items[0], items[1], items[3], items[2], items[6], items[4]].filter(Boolean);
    const row2Order = [items[10], items[5], items[14], items[11], items[13], items[18]].filter(Boolean);

    function populateRow(container, list) {
      container.innerHTML = '';
      for (let pass = 0; pass < 2; pass++) {
        const track = document.createElement('div');
        track.className = 'marquee-track';
        if (pass === 1) track.setAttribute('aria-hidden', 'true');

        for (const work of list) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'marquee-card';
          btn.style.backgroundColor = work.colors?.[0]?.hex || '#1c1e1c';
          btn.setAttribute('aria-label', `检视 ${work.number} ${work.name}`);

          btn.appendChild(createVideoMedia(work, { eager: false, controls: false, observe: true }));

          const badge = document.createElement('span');
          badge.className = 'marquee-card-badge';
          badge.innerHTML = `<span class="m-num">${work.number}</span><span>${work.name}</span>`;
          btn.appendChild(badge);

          btn.addEventListener('click', () => openModalByWorkId(work.id));
          track.appendChild(btn);
        }
        container.appendChild(track);
      }
    }

    populateRow(row1, row1Order);
    populateRow(row2, row2Order);
  }

  /* ========================================================================
     COLLECTION ATLAS — FILTERING, GRID VIEW & BOOK INDEX VIEW (ALL MP4)
     ======================================================================== */
  function computeFilteredWorks() {
    const q = state.search.trim().toLowerCase();
    return state.works.filter((w) => {
      if (state.category !== 'all' && w.category !== state.category) return false;
      if (state.theme !== 'all' && w.theme !== state.theme) return false;
      if (q) {
        const hay = `${w.number} ${w.name} ${w.tagline} ${w.zhSubtitle} ${w.zhSummary} ${w.categoryLabel} ${w.colors
          .map((c) => `${c.name} ${c.hex}`)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderCategoryPills() {
    const container = $('categoryPills');
    if (!container || !state.catalog) return;
    container.innerHTML = '';

    for (const cat of state.catalog.categories) {
      const count =
        cat.id === 'all'
          ? state.works.length
          : state.works.filter((w) => w.category === cat.id).length;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cat-pill${state.category === cat.id ? ' is-active' : ''}`;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(state.category === cat.id));
      btn.innerHTML = `<span>${cat.label}</span><span class="pill-count">${count}</span>`;
      btn.addEventListener('click', () => {
        state.category = cat.id;
        renderCategoryPills();
        renderAtlas();
      });
      container.appendChild(btn);
    }
  }

  function renderGridView(list) {
    const grid = $('atlasGrid');
    grid.innerHTML = '';

    for (const work of list) {
      const card = document.createElement('article');
      card.className = 'work-card';

      const thumb = document.createElement('div');
      thumb.className = 'work-thumb';
      thumb.style.backgroundColor = work.colors?.[0]?.hex || '#1c1e1c';
      thumb.appendChild(createVideoMedia(work, { eager: false, controls: false, observe: true }));

      const hoverActions = document.createElement('div');
      hoverActions.className = 'thumb-hover-actions';

      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'card-action-pill card-action-pill--inspect';
      inspectBtn.innerHTML = '<span>观看演示</span><span>↗</span>';
      inspectBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openModalByWorkId(work.id);
      });

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'card-action-pill card-action-pill--copy';
      copyBtn.textContent = '复制 Prompt';
      copyBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const ok = await copyText(work.promptMarkdown, `已复制 ${work.name} 完整 DESIGN.md`);
        if (ok) {
          copyBtn.textContent = '✓ 已复制';
          setTimeout(() => {
            copyBtn.textContent = '复制 Prompt';
          }, 1600);
        }
      });

      hoverActions.appendChild(inspectBtn);
      hoverActions.appendChild(copyBtn);
      thumb.appendChild(hoverActions);

      thumb.addEventListener('click', () => openModalByWorkId(work.id));
      card.appendChild(thumb);

      const meta = document.createElement('div');
      meta.className = 'work-meta';

      const topRow = document.createElement('div');
      topRow.className = 'work-meta-top';

      const titleWrap = document.createElement('div');
      titleWrap.className = 'work-title-wrap';
      titleWrap.innerHTML = `<span class="work-num">${work.number}</span><h3 class="work-name">${work.name}</h3>`;
      titleWrap.addEventListener('click', () => openModalByWorkId(work.id));

      const swatches = document.createElement('div');
      swatches.className = 'swatch-row';
      for (const c of work.colors.slice(0, 4)) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'swatch-dot';
        dot.style.backgroundColor = c.hex;
        dot.title = `${c.name} (${c.hex.toUpperCase()}) · 点击复制色值`;
        dot.setAttribute('aria-label', `复制色值 ${c.hex}`);
        dot.addEventListener('click', (e) => {
          e.stopPropagation();
          copyText(c.hex.toUpperCase(), `已复制色值 ${c.name} ${c.hex.toUpperCase()}`);
        });
        swatches.appendChild(dot);
      }

      topRow.appendChild(titleWrap);
      topRow.appendChild(swatches);
      meta.appendChild(topRow);

      const subRow = document.createElement('div');
      subRow.className = 'work-sub-row';
      subRow.innerHTML = `<span class="work-subtitle">${work.zhSubtitle}</span><span class="work-cat-tag">${work.categoryLabel}</span>`;
      meta.appendChild(subRow);

      card.appendChild(meta);
      grid.appendChild(card);
    }
  }

  function updateIndexPreview(work) {
    if (!work) return;
    state.focusedIndexId = work.id;
    const stage = $('indexPreviewStage');
    const caption = $('indexPreviewCaption');
    if (!stage || !caption) return;

    stage.innerHTML = '';
    stage.style.backgroundColor = work.colors?.[0]?.hex || '#1c1e1c';
    const media = createVideoMedia(work, { eager: true, controls: false, observe: false });
    stage.appendChild(media);
    if (media.tagName === 'VIDEO') {
      const p = media.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
    stage.onclick = () => openModalByWorkId(work.id);

    caption.innerHTML = `
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;">
        <h3>${work.name}</h3>
        <span style="font-family:var(--font-mono);font-size:11.5px;color:var(--ink-muted);">${work.number} · ${work.categoryLabel}</span>
      </div>
      <p>${work.zhSummary}</p>
    `;

    document.querySelectorAll('.index-row').forEach((row) => {
      row.classList.toggle('is-focused', row.dataset.id === work.id);
    });
  }

  function renderIndexView(list) {
    const listEl = $('indexList');
    listEl.innerHTML = '';

    for (const work of list) {
      const row = document.createElement('div');
      row.className = 'index-row';
      row.dataset.id = work.id;

      const num = document.createElement('span');
      num.className = 'index-num';
      num.textContent = work.number;

      const nameWrap = document.createElement('div');
      nameWrap.className = 'index-name-wrap';
      nameWrap.innerHTML = `<span class="index-name">${work.name}</span>`;

      const sub = document.createElement('span');
      sub.className = 'index-sub';
      sub.textContent = work.zhSubtitle;

      const swatches = document.createElement('div');
      swatches.className = 'swatch-row';
      for (const c of work.colors.slice(0, 3)) {
        const dot = document.createElement('span');
        dot.className = 'swatch-dot';
        dot.style.backgroundColor = c.hex;
        dot.title = `${c.name} ${c.hex}`;
        swatches.appendChild(dot);
      }

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'index-copy-btn';
      copyBtn.textContent = '复制 Prompt';
      copyBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyText(work.promptMarkdown, `已复制 ${work.name} 完整 DESIGN.md`);
      });

      row.append(num, nameWrap, sub, swatches, copyBtn);

      row.addEventListener('mouseenter', () => updateIndexPreview(work));
      row.addEventListener('click', () => openModalByWorkId(work.id));

      listEl.appendChild(row);
    }

    const active = list.find((w) => w.id === state.focusedIndexId) || list[0];
    if (active) updateIndexPreview(active);
  }

  function renderAtlas() {
    state.filteredWorks = computeFilteredWorks();
    const gridEl = $('atlasGrid');
    const indexEl = $('atlasIndex');
    const emptyEl = $('atlasEmpty');

    if (state.filteredWorks.length === 0) {
      gridEl.classList.add('is-hidden');
      indexEl.classList.add('is-hidden');
      emptyEl.classList.remove('is-hidden');
      return;
    }

    emptyEl.classList.add('is-hidden');
    if (state.view === 'grid') {
      gridEl.classList.remove('is-hidden');
      indexEl.classList.add('is-hidden');
      renderGridView(state.filteredWorks);
    } else {
      gridEl.classList.add('is-hidden');
      indexEl.classList.remove('is-hidden');
      renderIndexView(state.filteredWorks);
    }
  }

  function setViewMode(mode, scrollToAtlas = false) {
    state.view = mode;
    document.querySelectorAll('.view-btn').forEach((btn) => {
      const active = btn.dataset.view === mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    renderAtlas();
    if (scrollToAtlas) {
      $('atlas')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ========================================================================
     FULL-SCREEN EXHIBITION MODAL (Pure MP4 Video Showcase)
     ======================================================================== */
  function getCurrentModalPool() {
    return state.filteredWorks.length ? state.filteredWorks : state.works;
  }

  function renderModalContent() {
    const pool = getCurrentModalPool();
    const work = pool[state.modalWorkIndex];
    if (!work) return;

    $('modalNumber').textContent = work.number;
    $('modalCategory').textContent = work.categoryLabel;
    $('modalWorkTitle').textContent = work.name;
    $('modalTagline').textContent = work.tagline;
    $('modalSummary').textContent = work.zhSummary;
    $('modalLineCount').textContent = `${work.lineCount} 行`;
    $('modalPromptBox').textContent = work.promptMarkdown;
    $('modalPromptBox').scrollTop = 0;

    const swatchBox = $('modalSwatches');
    swatchBox.innerHTML = '';
    for (const c of work.colors.slice(0, 4)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'token-swatch';
      btn.title = `点击复制 ${c.name} (${c.hex.toUpperCase()})`;
      btn.innerHTML = `
        <span class="token-swatch-circle" style="background:${c.hex}"></span>
        <span class="token-swatch-hex">${c.hex}</span>
      `;
      btn.addEventListener('click', () => {
        copyText(c.hex.toUpperCase(), `已复制色值 ${c.name} ${c.hex.toUpperCase()}`);
      });
      swatchBox.appendChild(btn);
    }

    const copyBtn = $('modalCopyBtn');
    copyBtn.classList.remove('is-copied');
    $('modalCopyLabel').textContent = '一键复制完整 Prompt';

    // Mount MP4 video player cleanly in left stage
    const frame = $('stageFrame');
    frame.innerHTML = '';
    const media = createVideoMedia(work, { eager: true, controls: true, observe: false });
    frame.appendChild(media);
    if (media.tagName === 'VIDEO') {
      const p = media.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  function openModalByWorkId(workId) {
    const pool = getCurrentModalPool();
    let idx = pool.findIndex((w) => w.id === workId);
    if (idx === -1) {
      state.category = 'all';
      state.theme = 'all';
      state.search = '';
      syncFilterControlsUI();
      renderCategoryPills();
      renderAtlas();
      idx = state.works.findIndex((w) => w.id === workId);
    }
    if (idx === -1) return;

    state.modalWorkIndex = idx;
    state.modalOpen = true;
    lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const modal = $('inspectionModal');
    modal.hidden = false;
    document.body.classList.add('modal-open');
    renderModalContent();

    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      $('modalCloseBtn')?.focus();
    });
  }

  function closeModal() {
    const modal = $('inspectionModal');
    if (!state.modalOpen) return;
    state.modalOpen = false;
    modal.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    setTimeout(() => {
      if (!state.modalOpen) {
        modal.hidden = true;
        $('stageFrame').innerHTML = '';
        lastFocusedEl?.focus();
        lastFocusedEl = null;
      }
    }, 240);
  }

  function stepModal(delta) {
    const pool = getCurrentModalPool();
    if (!pool.length) return;
    state.modalWorkIndex = (state.modalWorkIndex + delta + pool.length) % pool.length;
    renderModalContent();
  }

  function syncFilterControlsUI() {
    document.querySelectorAll('[data-theme-filter]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.themeFilter === state.theme);
    });
    const searchInput = $('searchInput');
    if (searchInput) searchInput.value = state.search;
  }

  /* ========================================================================
     EVENT WIRING
     ======================================================================== */
  function bindEvents() {
    const header = $('siteHeader');
    window.addEventListener(
      'scroll',
      () => {
        if (!header) return;
        header.classList.toggle('is-scrolled', window.scrollY > 24);
      },
      { passive: true }
    );

    $('heroIndexBtn')?.addEventListener('click', () => setViewMode('index', true));

    document.querySelectorAll('[data-theme-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.theme = btn.dataset.themeFilter;
        syncFilterControlsUI();
        renderAtlas();
      });
    });

    $('searchInput')?.addEventListener('input', (e) => {
      state.search = e.target.value;
      renderAtlas();
    });

    document.querySelectorAll('.view-btn').forEach((btn) => {
      btn.addEventListener('click', () => setViewMode(btn.dataset.view, false));
    });

    $('resetFiltersBtn')?.addEventListener('click', () => {
      state.category = 'all';
      state.theme = 'all';
      state.search = '';
      syncFilterControlsUI();
      renderCategoryPills();
      renderAtlas();
    });

    $('modalCloseBtn')?.addEventListener('click', closeModal);
    $('modalPrevBtn')?.addEventListener('click', () => stepModal(-1));
    $('modalNextBtn')?.addEventListener('click', () => stepModal(1));
    $('modalMobilePrevBtn')?.addEventListener('click', () => stepModal(-1));
    $('modalMobileNextBtn')?.addEventListener('click', () => stepModal(1));

    $('toggleSidebarBtn')?.addEventListener('click', () => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
      $('modalLayout').classList.toggle('is-sidebar-collapsed', state.sidebarCollapsed);
      $('toggleSidebarLabel').textContent = state.sidebarCollapsed ? '展开侧栏' : '收起侧栏';
    });

    $('modalCopyBtn')?.addEventListener('click', async () => {
      const work = getCurrentModalPool()[state.modalWorkIndex];
      if (!work) return;
      const ok = await copyText(work.promptMarkdown, `已复制 ${work.name} 完整 DESIGN.md（${work.lineCount} 行）`);
      if (ok) {
        const btn = $('modalCopyBtn');
        btn.classList.add('is-copied');
        $('modalCopyLabel').textContent = '✓ 已复制完整 Prompt';
        setTimeout(() => {
          btn.classList.remove('is-copied');
          $('modalCopyLabel').textContent = '一键复制完整 Prompt';
        }, 2000);
      }
    });

    $('modalDownloadBtn')?.addEventListener('click', () => {
      const work = getCurrentModalPool()[state.modalWorkIndex];
      if (work) downloadMarkdown(work);
    });

    window.addEventListener('keydown', (e) => {
      if (!state.modalOpen) return;
      if (e.key === 'Escape') closeModal();
      else if (e.key === 'ArrowLeft') stepModal(-1);
      else if (e.key === 'ArrowRight') stepModal(1);
    });
  }

  /* ========================================================================
     BOOTSTRAP
     ======================================================================== */
  async function bootstrap() {
    bindEvents();
    try {
      const res = await fetch('./data/catalog.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.catalog = data;
      state.works = data.works || [];

      renderHeroMarquee();
      renderCategoryPills();
      renderAtlas();
    } catch (err) {
      console.error('Failed to load UT ART catalog:', err);
      showToast('加载馆藏数据失败，请确认本地静态服务已启动');
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
