(() => {
  const { escapeHtml, safeUrl, showToast } = window.PortfolioRender;

  const state = {
    site: null,
    categories: [],
    activeCategory: null,
    activeFolder: null,
    filter: "all",
    lightboxItems: [],
    lightboxIndex: 0,
  };

  const header = document.getElementById("site-header");
  const toastEl = document.getElementById("toast");
  const rollStage = document.getElementById("roll-stage");
  const rollBackStrip = document.getElementById("roll-back-strip");
  const sheetRootLayer = document.getElementById("sheet-root-layer");
  const sheetFolderLayer = document.getElementById("sheet-folder-layer");
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxCaption = document.getElementById("lightbox-caption");
  const lightboxCounter = document.getElementById("lightbox-counter");
  const lightboxPrev = document.getElementById("lightbox-prev");
  const lightboxNext = document.getElementById("lightbox-next");

  let animTimer = null;

  window.addEventListener(
    "scroll",
    () => {
      header.classList.toggle("scrolled", window.scrollY > 12);
    },
    { passive: true }
  );

  function triggerRollSheen() {
    rollStage.classList.add("animating");
    clearTimeout(animTimer);
    animTimer = setTimeout(() => {
      rollStage.classList.remove("animating");
    }, 680);
  }

  function countItems(category) {
    const items = category.items || [];
    const folders = items.filter((i) => i.type === "folder");
    const looseImages = items.filter((i) => i.type !== "folder");
    const totalFolderImages = folders.reduce(
      (sum, f) => sum + (f.images ? f.images.length : 0),
      0
    );
    return { folders, looseImages, totalFolderImages };
  }

  function renderSite(site) {
    document.title = site.name ? `${site.name} — Portfolio` : "Portfolio";
    document.getElementById("brand-mark").textContent = site.monogram || "P";
    document.getElementById("brand-name").textContent = site.name || "Portfolio";
    document.getElementById("hero-role").textContent = site.role || "Visual Archive";

    document.getElementById("about-title").textContent =
      site.aboutTitle || "A bit about my practice";
    const aboutBody = document.getElementById("about-body");
    aboutBody.innerHTML = "";
    const paragraphs = String(site.aboutBody || "")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    for (const para of paragraphs) {
      const p = document.createElement("p");
      p.textContent = para;
      aboutBody.appendChild(p);
    }

    const skillsList = document.getElementById("skills-list");
    skillsList.innerHTML = "";
    for (const skill of site.skills || []) {
      const span = document.createElement("span");
      span.className = "chip";
      span.textContent = skill;
      skillsList.appendChild(span);
    }

    document.getElementById("side-role").textContent = site.role || "—";
    document.getElementById("side-location").textContent = site.location || "—";

    const email = site.email || "hello@example.com";
    document.getElementById("email-link").href = `mailto:${encodeURIComponent(email)}`;
    document.getElementById("copy-email-btn").onclick = async () => {
      try {
        await navigator.clipboard.writeText(email);
        showToast(toastEl, `Copied ${email}`);
      } catch {
        showToast(toastEl, email);
      }
    };

    const socialEl = document.getElementById("social-links");
    socialEl.innerHTML = "";
    for (const [key, label] of [
      ["github", "GitHub"],
      ["linkedin", "LinkedIn"],
      ["instagram", "Instagram"],
      ["x", "X"],
    ]) {
      const url = safeUrl(site.social?.[key]);
      if (!url) continue;
      const a = document.createElement("a");
      a.href = url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = label;
      socialEl.appendChild(a);
    }

    document.getElementById("footer-copy").textContent = `© ${new Date().getFullYear()} ${site.name || ""}`;
    document.getElementById("footer-note").textContent = site.footerNote || "";
  }

  function renderCategoryTrio() {
    const trio = document.getElementById("category-trio");
    trio.innerHTML = "";
    if (!state.categories.length) {
      trio.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>No categories yet. Add your three collections in Admin Studio.</p></div>`;
      return;
    }

    state.categories.slice(0, 3).forEach((cat, idx) => {
      const { folders, looseImages } = countItems(cat);
      const countText = [
        folders.length ? `${folders.length} ${folders.length === 1 ? "folder" : "folders"}` : "",
        looseImages.length ? `${looseImages.length} ${looseImages.length === 1 ? "image" : "images"}` : "",
      ]
        .filter(Boolean)
        .join(" · ") || "Empty";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-panel fade-up";
      btn.style.animationDelay = `${idx * 70}ms`;
      const cover = safeUrl(cat.coverImage);

      btn.innerHTML = `
        <div class="category-panel-media">
          ${
            cover
              ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(cat.coverAlt || cat.title)}" loading="eager" />`
              : `<div class="media-placeholder">${escapeHtml(cat.title)}</div>`
          }
          <span class="category-panel-index">${String(idx + 1).padStart(2, "0")}</span>
          <span class="category-panel-roll-cue">&larr; Unroll</span>
        </div>
        <div class="category-panel-info">
          <h2 class="category-panel-title">${escapeHtml(cat.title)}</h2>
          ${cat.subtitle ? `<p class="category-panel-sub">${escapeHtml(cat.subtitle)}</p>` : ""}
          <div class="category-panel-meta">
            <span>${escapeHtml(countText)}</span>
            <span class="category-panel-arrow">&larr; Open</span>
          </div>
        </div>
      `;

      btn.addEventListener("click", () => openCategory(cat, idx));
      trio.appendChild(btn);
    });
  }

  function openCategory(cat, idx) {
    state.activeCategory = cat;
    state.activeFolder = null;
    state.filter = "all";

    closeFolderLayer(false);
    document.querySelectorAll("#sheet-filters .filter-pill").forEach((b) => {
      b.classList.toggle("active", b.dataset.filter === "all");
    });

    const catIndex = typeof idx === "number" ? idx : state.categories.findIndex((c) => c.id === cat.id);
    document.getElementById("sheet-index").textContent = `${String(catIndex + 1).padStart(2, "0")} — Collection`;
    document.getElementById("crumb-category").textContent = cat.title;
    document.getElementById("sheet-title").textContent = cat.title;
    document.getElementById("sheet-desc").textContent = cat.description || "";
    document.getElementById("sheet-root-scroll").scrollTop = 0;

    renderSheetContents();

    document.body.classList.add("roll-open");
    rollStage.classList.add("open");
    rollStage.setAttribute("aria-hidden", "false");
    triggerRollSheen();
  }

  function closeCategoryRoll() {
    if (!rollStage.classList.contains("open")) return;
    triggerRollSheen();
    closeFolderLayer(false);
    rollStage.classList.remove("open");
    rollStage.setAttribute("aria-hidden", "true");
    document.body.classList.remove("roll-open");
    state.activeCategory = null;
    state.activeFolder = null;
  }

  function buildImageTile(img, list, index) {
    const url = safeUrl(img.url);
    const fig = document.createElement("figure");
    fig.className = "image-tile";
    fig.innerHTML = `
      <div class="image-tile-frame">
        <img src="${escapeHtml(url)}" alt="${escapeHtml(img.title || img.caption || "Image")}" loading="lazy" />
      </div>
      ${
        img.title || img.caption
          ? `<figcaption>
              ${img.title ? `<span class="image-tile-title">${escapeHtml(img.title)}</span>` : ""}
              ${img.caption ? `<span class="image-tile-caption">${escapeHtml(img.caption)}</span>` : ""}
            </figcaption>`
          : ""
      }
    `;
    fig.addEventListener("click", () => openLightbox(list, index));
    return fig;
  }

  function renderSheetContents() {
    const cat = state.activeCategory;
    if (!cat) return;

    const { folders, looseImages, totalFolderImages } = countItems(cat);
    const statsParts = [];
    if (folders.length) statsParts.push(`${folders.length} ${folders.length === 1 ? "folder" : "folders"}`);
    if (looseImages.length) statsParts.push(`${looseImages.length} standalone ${looseImages.length === 1 ? "image" : "images"}`);
    if (totalFolderImages) statsParts.push(`${totalFolderImages} total in folders`);
    document.getElementById("sheet-stats").textContent = statsParts.join(" · ");

    const showFolders = (state.filter === "all" || state.filter === "folder") && folders.length > 0;
    const showImages = (state.filter === "all" || state.filter === "image") && looseImages.length > 0;

    const foldersSection = document.getElementById("folders-section");
    const folderGrid = document.getElementById("folder-grid");
    foldersSection.hidden = !showFolders;
    folderGrid.innerHTML = "";

    if (showFolders) {
      for (const folder of folders) {
        const cover = safeUrl(folder.coverImage || folder.images?.[0]?.url);
        const count = folder.images ? folder.images.length : 0;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "folder-card";
        card.innerHTML = `
          <div class="folder-stack">
            <div class="folder-cover">
              ${
                cover
                  ? `<img src="${escapeHtml(cover)}" alt="${escapeHtml(folder.title)}" loading="lazy" />`
                  : `<div class="media-placeholder">Folder</div>`
              }
              <span class="folder-badge">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                </svg>
                ${count} ${count === 1 ? "image" : "images"}
              </span>
            </div>
          </div>
          <div class="folder-info">
            <h4 class="folder-title">${escapeHtml(folder.title)}</h4>
            ${folder.description ? `<p class="folder-desc">${escapeHtml(folder.description)}</p>` : ""}
            <span class="folder-meta">&larr; Open folder</span>
          </div>
        `;
        card.addEventListener("click", () => openFolder(folder));
        folderGrid.appendChild(card);
      }
    }

    const imagesSection = document.getElementById("images-section");
    const imageGrid = document.getElementById("image-grid");
    imagesSection.hidden = !showImages;
    imageGrid.innerHTML = "";

    if (showImages) {
      document.getElementById("images-section-title").textContent =
        folders.length && state.filter === "all" ? "Loose Images" : "Images";
      looseImages.forEach((img, idx) => {
        imageGrid.appendChild(buildImageTile(img, looseImages, idx));
      });
    }

    document.getElementById("category-empty").hidden = showFolders || showImages;
  }

  function openFolder(folder) {
    state.activeFolder = folder;
    document.getElementById("folder-back-cat-name").textContent =
      state.activeCategory?.title || "Category";
    document.getElementById("crumb-folder").textContent = folder.title;
    document.getElementById("folder-title").textContent = folder.title;
    document.getElementById("folder-desc").textContent = folder.description || "";
    const imgs = folder.images || [];
    document.getElementById("folder-count-label").textContent =
      `${imgs.length} ${imgs.length === 1 ? "image" : "images"}`;

    const grid = document.getElementById("folder-image-grid");
    grid.innerHTML = "";
    imgs.forEach((img, idx) => {
      grid.appendChild(buildImageTile(img, imgs, idx));
    });
    document.getElementById("folder-empty").hidden = imgs.length > 0;
    document.getElementById("sheet-folder-scroll").scrollTop = 0;

    sheetRootLayer.classList.add("pushed");
    sheetFolderLayer.classList.add("open");
    sheetFolderLayer.setAttribute("aria-hidden", "false");
  }

  function closeFolderLayer(animate = true) {
    state.activeFolder = null;
    sheetRootLayer.classList.remove("pushed");
    sheetFolderLayer.classList.remove("open");
    sheetFolderLayer.setAttribute("aria-hidden", "true");
    if (!animate) {
      sheetFolderLayer.style.transition = "none";
      void sheetFolderLayer.offsetHeight;
      sheetFolderLayer.style.transition = "";
    }
  }

  // Lightbox
  function renderLightboxFrame() {
    const item = state.lightboxItems[state.lightboxIndex];
    if (!item) return;
    lightboxImg.src = safeUrl(item.url);
    lightboxImg.alt = item.title || item.caption || "";
    lightboxTitle.textContent = item.title || "";
    lightboxCaption.textContent = item.caption || "";
    const multiple = state.lightboxItems.length > 1;
    lightboxPrev.hidden = !multiple;
    lightboxNext.hidden = !multiple;
    lightboxCounter.textContent = multiple
      ? `${state.lightboxIndex + 1} / ${state.lightboxItems.length}`
      : "";
  }

  function openLightbox(items, index) {
    state.lightboxItems = items;
    state.lightboxIndex = index;
    renderLightboxFrame();
    lightbox.classList.add("open");
  }

  function closeLightbox() {
    lightbox.classList.remove("open");
  }

  function stepLightbox(delta) {
    if (!state.lightboxItems.length) return;
    state.lightboxIndex =
      (state.lightboxIndex + delta + state.lightboxItems.length) %
      state.lightboxItems.length;
    renderLightboxFrame();
  }

  // Controls
  rollBackStrip.addEventListener("click", closeCategoryRoll);
  document.getElementById("crumb-home-btn").addEventListener("click", closeCategoryRoll);
  document.getElementById("folder-back-btn").addEventListener("click", () => closeFolderLayer(true));

  document.querySelectorAll("#sheet-filters .filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.filter = btn.dataset.filter;
      document.querySelectorAll("#sheet-filters .filter-pill").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderSheetContents();
    });
  });

  document.getElementById("lightbox-close").addEventListener("click", closeLightbox);
  lightboxPrev.addEventListener("click", () => stepLightbox(-1));
  lightboxNext.addEventListener("click", () => stepLightbox(1));
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", (e) => {
    if (lightbox.classList.contains("open")) {
      if (e.key === "Escape") closeLightbox();
      if (e.key === "ArrowLeft") stepLightbox(-1);
      if (e.key === "ArrowRight") stepLightbox(1);
      return;
    }
    if (rollStage.classList.contains("open") && e.key === "Escape") {
      if (sheetFolderLayer.classList.contains("open")) closeFolderLayer(true);
      else closeCategoryRoll();
    }
  });

  async function init() {
    try {
      const [siteRes, catRes] = await Promise.all([
        fetch("./data/site.json"),
        fetch("./data/categories.json"),
      ]);
      state.site = await siteRes.json();
      const catData = await catRes.json();
      state.categories = catData.categories || [];
      renderSite(state.site);
      renderCategoryTrio();
    } catch {
      showToast(toastEl, "Could not load portfolio collections.", true);
    }
  }

  init();
})();
