/* ==========================================================================
   Student Council · Darulmaaref School Foundation (ด.ร.ม.)
   Interactive Logic: Navigation, Hero Reel, Bento Carousel, Activity E-Ticket,
   Surveys, BE Calendar, Portal, Feedback & Election Signature Pad
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.DRM_DATA;
  const THAI_MONTHS = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];

  // Persistent Local State
  const STORAGE_KEYS = {
    tickets: "drm_council_tickets_v1",
    votes: "drm_council_survey_votes_v1",
    feedback: "drm_council_feedback_v1",
    user: "drm_council_student_user_v1"
  };

  function readStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in private mode
    }
  }

  const state = {
    route: "home",
    heroIndex: 0,
    homeCategory: "ทั้งหมด",
    allCategory: "ทั้งหมด",
    searchQuery: "",
    calYear: 2026,
    calMonth: 11, // December (0-indexed) -> 2569 BE
    selectedDateStr: "2026-12-20",
    tickets: readStorage(STORAGE_KEYS.tickets, []),
    userVotes: readStorage(STORAGE_KEYS.votes, {}),
    feedbackList: readStorage(STORAGE_KEYS.feedback, []),
    user: readStorage(STORAGE_KEYS.user, null)
  };

  // =========================================================================
  // Toast Notifications
  // =========================================================================
  function showToast(message, type = "success") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = `toast-item ${type}`;
    toast.innerHTML = `
      <span>${type === "success" ? "✓" : "!"}</span>
      <span>${escapeHtml(message)}</span>
    `;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(8px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // =========================================================================
  // Navigation & Sticky Header
  // =========================================================================
  function setRoute(routeName, scrollToTop = true) {
    const valid = ["home", "activities", "openhouse", "council"];
    const target = valid.includes(routeName) ? routeName : "home";
    state.route = target;

    document.querySelectorAll(".page-view").forEach((el) => {
      el.classList.toggle("active", el.id === `view-${target}`);
    });

    document.querySelectorAll("[data-route]").forEach((el) => {
      if (el.classList.contains("nav-pill")) {
        el.classList.toggle("active", el.dataset.route === target);
      }
    });

    const drawer = document.getElementById("mobileDrawer");
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");

    updateHeaderAppearance();
    if (scrollToTop) window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateHeaderAppearance() {
    const header = document.getElementById("siteHeader");
    const scrolled = window.scrollY > 36 || state.route !== "home";
    header.classList.toggle("scrolled", scrolled);
  }

  function initNavigation() {
    window.addEventListener("scroll", updateHeaderAppearance, { passive: true });

    document.addEventListener("click", (e) => {
      const link = e.target.closest("[data-route]");
      if (link) {
        e.preventDefault();
        const route = link.dataset.route;
        if (window.location.hash !== `#${route}`) {
          history.replaceState(null, "", `#${route}`);
        }
        setRoute(route);
      }
    });

    const jumpCal = (e) => {
      e.preventDefault();
      setRoute("home", false);
      setTimeout(() => {
        const el = document.getElementById("calendar-anchor");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    };

    document.getElementById("navCalendarJump").addEventListener("click", jumpCal);
    document.getElementById("mobileCalendarJump").addEventListener("click", jumpCal);

    const mobileBtn = document.getElementById("btnMobileMenu");
    const drawer = document.getElementById("mobileDrawer");
    mobileBtn.addEventListener("click", () => {
      const isOpen = drawer.classList.toggle("open");
      drawer.setAttribute("aria-hidden", String(!isOpen));
    });

    // Check initial hash without transition flash
    const header = document.getElementById("siteHeader");
    header.style.transition = "none";
    const hash = window.location.hash.replace("#", "");
    if (["activities", "openhouse", "council"].includes(hash)) {
      setRoute(hash, false);
    } else {
      updateHeaderAppearance();
    }
    requestAnimationFrame(() => {
      header.style.transition = "";
    });
  }

  // =========================================================================
  // Hero Motion Showcase
  // =========================================================================
  function initHeroSlides() {
    const container = document.getElementById("heroSlidesContainer");
    const captionEl = document.getElementById("heroSlideCaption");
    if (!container) return;

    container.innerHTML = DATA.heroSlides
      .map(
        (slide, idx) => `
      <img
        src="${escapeHtml(slide.src)}"
        alt="${escapeHtml(slide.caption)}"
        class="hero-media"
        style="opacity:${idx === 0 ? 1 : 0}; transition: opacity 1.35s ease-in-out;"
        data-slide-idx="${idx}"
      />`
      )
      .join("");

    setInterval(() => {
      state.heroIndex = (state.heroIndex + 1) % DATA.heroSlides.length;
      const imgs = container.querySelectorAll("img[data-slide-idx]");
      imgs.forEach((img, i) => {
        img.style.opacity = i === state.heroIndex ? "1" : "0";
      });
      if (captionEl) {
        captionEl.textContent = DATA.heroSlides[state.heroIndex].caption;
      }
    }, 5500);
  }

  // =========================================================================
  // Announcements Bento Grid & Carousel Modal
  // =========================================================================
  function renderAnnouncements() {
    const grid = document.getElementById("announcementsBento");
    if (!grid) return;

    grid.innerHTML = DATA.announcements
      .map((ann) => {
        const sizeClass =
          ann.gridSize === "2x2"
            ? "bento-2x2"
            : ann.gridSize === "1x2"
            ? "bento-1x2"
            : ann.gridSize === "2x1"
            ? "bento-2x1"
            : "bento-1x1";
        const cover = ann.images[0]?.src || "assets/yt-intro.jpg";
        return `
        <button type="button" class="bento-card ${sizeClass}" data-ann-id="${ann.id}">
          <img src="${escapeHtml(cover)}" alt="${escapeHtml(ann.title)}" class="bento-img" style="${ann.id === "ann-panyim-2569" ? "object-position:center 18%;" : ""}" loading="lazy" />
          <div class="bento-overlay"></div>
          <div class="bento-top-pills">
            <span class="bento-pill ${ann.pinned ? "pinned" : ""}">${escapeHtml(ann.badge)}</span>
            ${
              ann.images.length > 1
                ? `<span class="bento-pill">${ann.images.length} รูปภาพ</span>`
                : ""
            }
          </div>
          <div class="bento-bottom">
            <div class="bento-date">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>
              <span>${escapeHtml(ann.date)}</span>
            </div>
            <h3 class="bento-title">${escapeHtml(ann.title)}</h3>
            <p class="bento-excerpt">${escapeHtml(ann.excerpt)}</p>
          </div>
        </button>`;
      })
      .join("");

    grid.querySelectorAll("[data-ann-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ann = DATA.announcements.find((a) => a.id === btn.dataset.annId);
        if (ann) openAnnouncementModal(ann);
      });
    });
  }

  function openAnnouncementModal(ann) {
    let slideIdx = 0;
    const total = ann.images.length;

    const modalHtml = `
      <div class="modal-header">
        <span class="pill-badge pill-primary">${escapeHtml(ann.badge)}</span>
        <h3 style="font-family:var(--font-display);font-size:1.3rem;font-weight:600;margin-top:0.5rem;">${escapeHtml(ann.title)}</h3>
        <p style="font-size:0.78rem;color:var(--muted-foreground);margin-top:0.25rem;">เผยแพร่เมื่อ ${escapeHtml(ann.date)}</p>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="ปิดหน้าต่าง">✕</button>
      </div>
      <div class="modal-body">
        ${
          total > 0
            ? `<div style="position:relative;border-radius:1rem;overflow:hidden;border:1px solid var(--border);background:var(--muted);margin-bottom:1.25rem;">
                <img id="annCarouselImg" src="${escapeHtml(ann.images[0].src)}" alt="${escapeHtml(ann.images[0].name)}" style="width:100%;aspect-ratio:16/10;object-fit:cover;" />
                ${
                  total > 1
                    ? `<button type="button" id="annPrevSlide" style="position:absolute;left:0.75rem;top:50%;transform:translateY(-50%);width:2.3rem;height:2.3rem;border-radius:9999px;background:rgba(255,255,255,0.9);color:#141b29;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,0.2);">‹</button>
                       <button type="button" id="annNextSlide" style="position:absolute;right:0.75rem;top:50%;transform:translateY(-50%);width:2.3rem;height:2.3rem;border-radius:9999px;background:rgba(255,255,255,0.9);color:#141b29;font-weight:700;box-shadow:0 4px 12px rgba(0,0,0,0.2);">›</button>`
                    : ""
                }
                <div id="annCarouselCaption" style="padding:0.65rem 1rem;background:rgba(15,23,42,0.8);color:#fff;font-size:0.78rem;">
                  ${escapeHtml(ann.images[0].name)} (${1}/${total})
                </div>
              </div>`
            : ""
        }
        <div style="white-space:pre-line;font-size:0.94rem;line-height:1.75;color:var(--secondary-foreground);">
          ${escapeHtml(ann.body)}
        </div>
        ${
          ann.attachments && ann.attachments.length > 0
            ? `<div style="margin-top:1.35rem;padding-top:1rem;border-top:1px solid var(--border);display:flex;flex-wrap:wrap;gap:0.6rem;">
                ${ann.attachments
                  .map(
                    (att) =>
                      `<a href="${escapeHtml(att.url)}" target="_blank" rel="noreferrer noopener" class="btn-pill btn-primary" style="font-size:0.8rem;padding:0.55rem 1.1rem;">${escapeHtml(att.label)} ↗</a>`
                  )
                  .join("")}
               </div>`
            : ""
        }
      </div>
    `;

    openModal(modalHtml);

    if (total > 1) {
      const updateSlide = (delta) => {
        slideIdx = (slideIdx + delta + total) % total;
        const img = document.getElementById("annCarouselImg");
        const cap = document.getElementById("annCarouselCaption");
        if (img) img.src = ann.images[slideIdx].src;
        if (cap) cap.textContent = `${ann.images[slideIdx].name} (${slideIdx + 1}/${total})`;
      };
      document.getElementById("annPrevSlide").addEventListener("click", () => updateSlide(-1));
      document.getElementById("annNextSlide").addEventListener("click", () => updateSlide(1));
    }
  }

  // =========================================================================
  // Activities Grid, Filtering & E-Ticket Registration
  // =========================================================================
  function getCategories() {
    const set = new Set(["ทั้งหมด"]);
    DATA.activities.forEach((a) => set.add(a.category));
    return Array.from(set);
  }

  function renderFilterChips(containerId, activeCat, onSelect) {
    const el = document.getElementById(containerId);
    if (!el) return;
    el.innerHTML = getCategories()
      .map(
        (cat) => `
      <button type="button" class="chip-btn ${cat === activeCat ? "active" : ""}" data-cat="${escapeHtml(cat)}">
        ${escapeHtml(cat)}
      </button>`
      )
      .join("");

    el.querySelectorAll("[data-cat]").forEach((btn) => {
      btn.addEventListener("click", () => onSelect(btn.dataset.cat));
    });
  }

  function renderActivitiesGrid(containerId, list) {
    const el = document.getElementById(containerId);
    if (!el) return;

    if (list.length === 0) {
      el.innerHTML = `<div class="card-soft no-hover" style="grid-column:1/-1;padding:3rem;text-align:center;color:var(--muted-foreground);">ไม่พบกิจกรรมที่ตรงกับเงื่อนไขการค้นหา</div>`;
      return;
    }

    el.innerHTML = list
      .map((act) => {
        const myTicket = state.tickets.find((t) => t.eventId === act.id);
        return `
        <article class="card-soft event-card" tabindex="0" role="button" data-act-id="${act.id}">
          <div class="event-thumb-wrap">
            <img src="${escapeHtml(act.image)}" alt="${escapeHtml(act.title)}" class="event-thumb" loading="lazy" />
          </div>
          <div class="event-body">
            <div class="badge-row">
              <span class="pill-badge pill-primary">${escapeHtml(act.dateLabel)}</span>
              <span class="pill-badge pill-muted">${escapeHtml(act.timeLabel)}</span>
              <span class="pill-badge pill-royal">${escapeHtml(act.category)}</span>
              ${myTicket ? `<span class="pill-badge pill-gold">✓ ลงทะเบียนแล้ว</span>` : ""}
            </div>
            <h3 class="event-title">${escapeHtml(act.title)}</h3>
            <p class="event-desc">${escapeHtml(act.overview)}</p>
            <div class="event-meta">
              <div class="event-meta-line">📍 <span>${escapeHtml(act.location)}</span></div>
              <div class="event-meta-line">👥 <span>${act.capacity ? `รับ ${act.capacity} คน · ลงทะเบียนแล้ว ${act.registeredCount + (myTicket ? 1 : 0)} คน` : `เปิดรับไม่จำกัดจำนวน · เข้าร่วม ${act.registeredCount}+ คน`}</span></div>
            </div>
          </div>
        </article>`;
      })
      .join("");

    el.querySelectorAll("[data-act-id]").forEach((card) => {
      const open = () => {
        const act = DATA.activities.find((a) => a.id === card.dataset.actId);
        if (act) openActivityDetailModal(act);
      };
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });
  }

  function refreshActivitySections() {
    renderFilterChips("homeActivityFilters", state.homeCategory, (cat) => {
      state.homeCategory = cat;
      refreshActivitySections();
    });
    const homeList = DATA.activities
      .filter((a) => state.homeCategory === "ทั้งหมด" || a.category === state.homeCategory)
      .slice(0, 4);
    renderActivitiesGrid("homeEventsGrid", homeList);

    renderFilterChips("allActivityFilters", state.allCategory, (cat) => {
      state.allCategory = cat;
      refreshActivitySections();
    });
    const q = state.searchQuery.trim().toLowerCase();
    const allList = DATA.activities.filter((a) => {
      const catOk = state.allCategory === "ทั้งหมด" || a.category === state.allCategory;
      const textOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.overview.toLowerCase().includes(q);
      return catOk && textOk;
    });
    renderActivitiesGrid("allEventsGrid", allList);
  }

  function openActivityDetailModal(act) {
    const existingTicket = state.tickets.find((t) => t.eventId === act.id);

    openModal(`
      <div class="modal-header">
        <span class="pill-badge pill-royal">${escapeHtml(act.category)}</span>
        <h3 style="font-family:var(--font-display);font-size:1.25rem;font-weight:600;margin-top:0.5rem;">${escapeHtml(act.title)}</h3>
        <div class="badge-row" style="margin-top:0.75rem;">
          <span class="pill-badge pill-primary">📅 ${escapeHtml(act.fullDateLabel)}</span>
          <span class="pill-badge pill-muted">🕒 ${escapeHtml(act.timeLabel)}</span>
          <span class="pill-badge pill-muted">📍 ${escapeHtml(act.location)}</span>
        </div>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="ปิด">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:1.15rem;">
        <img src="${escapeHtml(act.image)}" alt="${escapeHtml(act.title)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:1rem;border:1px solid var(--border);" />
        <div>
          <h4 style="font-size:0.9rem;font-weight:700;">รายละเอียดกิจกรรม · Overview</h4>
          <p style="font-size:0.88rem;color:var(--muted-foreground);margin-top:0.35rem;">${escapeHtml(act.overview)}</p>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:0.9rem;">
          <h4 style="font-size:0.9rem;font-weight:700;">สถานที่ & การเดินทาง · How to Get There</h4>
          <p style="font-size:0.88rem;color:var(--muted-foreground);margin-top:0.35rem;">${escapeHtml(act.gettingThere)}</p>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:0.9rem;">
          <h4 style="font-size:0.9rem;font-weight:700;">เงื่อนไขและคุณสมบัติผู้เข้าร่วม · Requirements</h4>
          <p style="font-size:0.88rem;color:var(--muted-foreground);margin-top:0.35rem;">${escapeHtml(act.requirements)}</p>
        </div>
      </div>
      <div class="modal-footer">
        ${
          existingTicket
            ? `<button type="button" id="btnViewExistingTicket" class="btn-pill btn-primary" style="width:100%;">ดูบัตร E-Ticket ของฉัน (${escapeHtml(existingTicket.ticketId)}) →</button>`
            : `<button type="button" id="btnStartRegister" class="btn-pill btn-primary" style="width:100%;">ลงทะเบียนเข้าร่วมกิจกรรม & รับ E-Ticket</button>`
        }
      </div>
    `);

    const regBtn = document.getElementById("btnStartRegister");
    if (regBtn) regBtn.addEventListener("click", () => openRegistrationModal(act));

    const viewBtn = document.getElementById("btnViewExistingTicket");
    if (viewBtn) viewBtn.addEventListener("click", () => openTicketModal(act, existingTicket));
  }

  function openRegistrationModal(act) {
    const defaultName = state.user?.name || "";
    const defaultEmail = state.user?.email || "";

    openModal(`
      <div class="modal-header">
        <h3 style="font-family:var(--font-display);font-size:1.15rem;font-weight:600;">ลงทะเบียน · ${escapeHtml(act.title)}</h3>
        <p style="font-size:0.82rem;color:var(--muted-foreground);margin-top:0.25rem;">กรอกข้อมูลเพื่อรับ E-Ticket ดิจิทัลสำหรับแสดงหน้างาน</p>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="ปิด">✕</button>
      </div>
      <form id="actRegisterForm" class="modal-body" style="display:flex;flex-direction:column;gap:0.95rem;">
        <div class="field-group">
          <label class="field-label" for="regFullName">ชื่อ–นามสกุล *</label>
          <input id="regFullName" class="field-input" type="text" value="${escapeHtml(defaultName)}" placeholder="เช่น นางสาวฟาตีมะห์ สะมะแอ" required />
        </div>
        <div class="form-row-2">
          <div class="field-group">
            <label class="field-label" for="regRole">สถานะผู้เข้าร่วม *</label>
            <select id="regRole" class="field-select">
              <option value="นักเรียน ด.ร.ม.">นักเรียน ด.ร.ม.</option>
              <option value="ผู้ปกครอง / ศิษย์เก่า">ผู้ปกครอง / ศิษย์เก่า</option>
              <option value="นักเรียนโรงเรียนอื่น / บุคคลทั่วไป">นักเรียนโรงเรียนอื่น / บุคคลทั่วไป</option>
            </select>
          </div>
          <div class="field-group">
            <label class="field-label" for="regPhone">เบอร์โทรศัพท์ *</label>
            <input id="regPhone" class="field-input" type="tel" placeholder="08X-XXX-XXXX" required />
          </div>
        </div>
        <div class="field-group">
          <label class="field-label" for="regEmail">อีเมลสำหรับรับบัตรเข้าร่วมงาน *</label>
          <input id="regEmail" class="field-input" type="email" value="${escapeHtml(defaultEmail)}" placeholder="you@drmsatun.ac.th" required />
        </div>
        <div style="display:flex;gap:0.75rem;margin-top:0.5rem;">
          <button type="button" id="btnBackToDetail" class="btn-pill" style="border:1px solid var(--border);flex:1;">ย้อนกลับ</button>
          <button type="submit" class="btn-pill btn-primary" style="flex:2;">ยืนยันการลงทะเบียน</button>
        </div>
      </form>
    `);

    document.getElementById("btnBackToDetail").addEventListener("click", () => openActivityDetailModal(act));

    document.getElementById("actRegisterForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("regFullName").value.trim();
      const role = document.getElementById("regRole").value;
      const phone = document.getElementById("regPhone").value.trim();
      const email = document.getElementById("regEmail").value.trim();

      if (!name || phone.length < 9 || !/^\S+@\S+\.\S+$/.test(email)) {
        showToast("กรุณากรอกชื่อ เบอร์โทรศัพท์ และอีเมลให้ครบถ้วน", "error");
        return;
      }

      const code = "DRM-" + Math.floor(100000 + Math.random() * 900000);
      const ticket = {
        ticketId: code,
        eventId: act.id,
        eventTitle: act.title,
        dateLabel: act.fullDateLabel,
        timeLabel: act.timeLabel,
        location: act.location,
        name,
        role,
        phone,
        email,
        createdAt: new Date().toLocaleDateString("th-TH")
      };

      state.tickets = state.tickets.filter((t) => t.eventId !== act.id);
      state.tickets.unshift(ticket);
      writeStorage(STORAGE_KEYS.tickets, state.tickets);

      refreshActivitySections();
      updatePortalBadge();
      showToast(`ลงทะเบียนสำเร็จ • บัตร ${ticket.ticketId}`);
      openTicketModal(act, ticket);
    });
  }

  function generateQrSvg(seed) {
    // Deterministic crisp 9x9 visual pass matrix SVG
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
      hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    let cells = "";
    const size = 9;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const corner =
          (r < 3 && c < 3) ||
          (r < 3 && c >= size - 3) ||
          (r >= size - 3 && c < 3);
        const bit = corner || ((hash >> ((r * size + c) % 29)) & 1) === 1;
        if (bit) {
          cells += `<rect x="${c * 10 + 5}" y="${r * 10 + 5}" width="8" height="8" rx="1.5" fill="#141b29" />`;
        }
      }
    }
    return `<svg viewBox="0 0 100 100" width="88" height="88" style="background:#ffffff;border-radius:0.75rem;padding:4px;">${cells}</svg>`;
  }

  function openTicketModal(act, ticket) {
    openModal(`
      <div class="modal-header">
        <span class="pill-badge pill-primary">✓ ลงทะเบียนเรียบร้อยแล้ว</span>
        <h3 style="font-family:var(--font-display);font-size:1.2rem;font-weight:600;margin-top:0.4rem;">บัตร E-Ticket เข้าร่วมกิจกรรม</h3>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="ปิด">✕</button>
      </div>
      <div class="modal-body">
        <div class="eticket-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;">
            <div style="display:flex;align-items:center;gap:0.65rem;">
              <img src="assets/drm-logo.png" alt="ตรา ด.ร.ม." style="width:2.5rem;height:2.5rem;border-radius:9999px;background:#fff;padding:2px;" />
              <div>
                <div style="font-size:0.72rem;opacity:0.85;text-transform:uppercase;letter-spacing:0.15em;">SCDRM PASS</div>
                <div style="font-weight:700;font-size:0.98rem;">${escapeHtml(ticket.ticketId)}</div>
              </div>
            </div>
            ${generateQrSvg(ticket.ticketId + ticket.name)}
          </div>
          <div class="eticket-divider"></div>
          <h4 style="font-family:var(--font-display);font-size:1.1rem;font-weight:600;">${escapeHtml(ticket.eventTitle)}</h4>
          <p style="font-size:0.82rem;opacity:0.9;margin-top:0.4rem;">📅 ${escapeHtml(ticket.dateLabel)} · ${escapeHtml(ticket.timeLabel)}</p>
          <p style="font-size:0.82rem;opacity:0.9;">📍 ${escapeHtml(ticket.location)}</p>
          <div style="margin-top:1rem;padding:0.75rem;border-radius:0.85rem;background:rgba(255,255,255,0.14);display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;font-size:0.82rem;">
            <span><strong>ผู้ถือบัตร:</strong> ${escapeHtml(ticket.name)}</span>
            <span><strong>สถานะ:</strong> ${escapeHtml(ticket.role)}</span>
          </div>
        </div>
        <p style="font-size:0.78rem;color:var(--muted-foreground);text-align:center;margin-top:1rem;">
          บันทึกบัตรนี้ไว้ในพอร์ทัลนักเรียนเรียบร้อยแล้ว คุณสามารถเปิดดูย้อนหลังได้ทุกเมื่อผ่านปุ่ม "พอร์ทัลนักเรียน" มุมขวาบน
        </p>
      </div>
      <div class="modal-footer" style="display:flex;gap:0.75rem;">
        <button type="button" id="btnCancelTicket" class="btn-pill" style="border:1px solid var(--border);color:var(--destructive);flex:1;">ยกเลิกการลงทะเบียน</button>
        <button type="button" id="btnDoneTicket" class="btn-pill btn-primary" style="flex:1.5;">เสร็จสิ้น</button>
      </div>
    `);

    document.getElementById("btnDoneTicket").addEventListener("click", closeModal);
    document.getElementById("btnCancelTicket").addEventListener("click", () => {
      state.tickets = state.tickets.filter((t) => t.eventId !== ticket.eventId);
      writeStorage(STORAGE_KEYS.tickets, state.tickets);
      refreshActivitySections();
      updatePortalBadge();
      closeModal();
      showToast("ยกเลิกการลงทะเบียนแล้ว");
    });
  }

  // =========================================================================
  // Interactive Surveys
  // =========================================================================
  function renderSurveys() {
    const grid = document.getElementById("surveysGrid");
    if (!grid) return;

    grid.innerHTML = DATA.surveys
      .map((srv) => {
        const chosenOpt = state.userVotes[srv.id] || null;
        const addedTotal = chosenOpt ? srv.totalVotes + 1 : srv.totalVotes;

        return `
        <div class="card-soft no-hover survey-card">
          <div>
            <span class="pill-badge pill-primary">โหวตสด · ไม่ต้องเข้าสู่ระบบ</span>
            <h3 style="font-family:var(--font-display);font-size:1.12rem;font-weight:600;margin-top:0.65rem;">${escapeHtml(srv.title)}</h3>
            <p style="font-size:0.84rem;color:var(--muted-foreground);margin-top:0.3rem;">${escapeHtml(srv.subtitle)}</p>
          </div>
          <div style="display:flex;flex-direction:column;gap:0.55rem;">
            ${srv.options
              .map((opt) => {
                const isSelected = chosenOpt === opt.id;
                const count = opt.votes + (isSelected ? 1 : 0);
                const pct = Math.round((count / addedTotal) * 100);
                return `
                <button type="button" class="survey-option-btn ${isSelected ? "selected" : ""}" data-survey-id="${srv.id}" data-opt-id="${opt.id}">
                  <div class="survey-bar-fill" style="width:${chosenOpt ? pct : 0}%;"></div>
                  <div class="survey-option-inner">
                    <span>${isSelected ? "✓ " : ""}${escapeHtml(opt.label)}</span>
                    <span style="font-weight:700;color:var(--primary);">${chosenOpt ? `${pct}%` : "โหวต"}</span>
                  </div>
                </button>`;
              })
              .join("")}
          </div>
          <div style="font-size:0.76rem;color:var(--muted-foreground);display:flex;justify-content:space-between;">
            <span>ผู้ร่วมโหวตทั้งหมด ${addedTotal} คน</span>
            <span>${chosenOpt ? "คุณโหวตแล้ว (กดตัวเลือกอื่นเพื่อเปลี่ยน)" : "คลิกตัวเลือกเพื่อโหวต"}</span>
          </div>
        </div>`;
      })
      .join("");

    grid.querySelectorAll("[data-survey-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const { surveyId, optId } = btn.dataset;
        state.userVotes[surveyId] = optId;
        writeStorage(STORAGE_KEYS.votes, state.userVotes);
        renderSurveys();
        showToast("บันทึกความคิดเห็นของคุณเรียบร้อยแล้ว");
      });
    });
  }

  // =========================================================================
  // Academic Calendar (Thai Buddhist Era 2569-2570)
  // =========================================================================
  function toIsoDate(year, month0, day) {
    const m = String(month0 + 1).padStart(2, "0");
    const d = String(day).padStart(2, "0");
    return `${year}-${m}-${d}`;
  }

  function eventsForDate(iso) {
    return DATA.calendarEvents.filter((ev) => iso >= ev.startDate && iso <= ev.endDate);
  }

  function formatThaiDateShort(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;
  }

  function renderCalendar() {
    const y = state.calYear;
    const m = state.calMonth;
    const titleEl = document.getElementById("calMonthTitle");
    const gridEl = document.getElementById("calDaysGrid");
    const detailEl = document.getElementById("calSelectedDetail");
    const upcomingEl = document.getElementById("calUpcomingList");
    if (!titleEl || !gridEl) return;

    titleEl.textContent = `${THAI_MONTHS[m]} ${y + 543}`;

    const firstDayOfWeek = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const todayIso = "2026-12-20";

    let html = "";
    for (let i = 0; i < firstDayOfWeek; i++) {
      html += `<div class="cal-day-empty"></div>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIsoDate(y, m, d);
      const dayEvents = eventsForDate(iso);
      const isSelected = state.selectedDateStr === iso;
      const isToday = iso === todayIso;
      html += `
        <button type="button" class="cal-day ${isSelected ? "selected" : ""} ${isToday ? "today" : ""}" data-iso="${iso}">
          <span class="cal-day-num">${d}</span>
          <div class="cal-bars">
            ${dayEvents
              .slice(0, 2)
              .map(
                (ev) =>
                  `<div class="cal-bar ${ev.category}" title="${escapeHtml(ev.title)}">${escapeHtml(ev.title)}</div>`
              )
              .join("")}
            ${
              dayEvents.length > 2
                ? `<span style="font-size:0.62rem;color:var(--muted-foreground);">+${dayEvents.length - 2} เพิ่มเติม</span>`
                : ""
            }
          </div>
        </button>`;
    }

    gridEl.innerHTML = html;
    gridEl.querySelectorAll("[data-iso]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedDateStr = btn.dataset.iso;
        renderCalendar();
      });
    });

    // Selected Day Detail
    const selectedEvents = eventsForDate(state.selectedDateStr);
    if (selectedEvents.length === 0) {
      detailEl.innerHTML = `
        <div style="border:1px dashed var(--border);border-radius:1rem;padding:1rem;text-align:center;font-size:0.8rem;color:var(--muted-foreground);">
          วันที่ ${formatThaiDateShort(state.selectedDateStr)} — ไม่มีกำหนดการในวันที่เลือก
        </div>`;
    } else {
      detailEl.innerHTML = selectedEvents
        .map((ev) => {
          const dotColor =
            ev.category === "holiday"
              ? "var(--cat-holiday)"
              : ev.category === "academic"
              ? "var(--cat-academic)"
              : "var(--cat-activities)";
          return `
          <div class="cal-event-pill-item">
            <span class="legend-dot" style="background:${dotColor};margin-top:0.4rem;flex-shrink:0;"></span>
            <div>
              <div style="font-weight:600;font-size:0.88rem;">${escapeHtml(ev.title)}</div>
              <div style="font-size:0.78rem;color:var(--muted-foreground);">${formatThaiDateShort(ev.startDate)}${ev.endDate !== ev.startDate ? ` – ${formatThaiDateShort(ev.endDate)}` : ""} · ${escapeHtml(ev.description)}</div>
            </div>
          </div>`;
        })
        .join("");
    }

    // Upcoming Sidebar
    const upcoming = DATA.calendarEvents.filter((ev) => ev.endDate >= todayIso).slice(0, 6);
    upcomingEl.innerHTML = upcoming
      .map((ev) => {
        const badgeClass =
          ev.category === "holiday"
            ? "pill-gold"
            : ev.category === "academic"
            ? "pill-royal"
            : "pill-primary";
        const catLabel =
          ev.category === "holiday"
            ? "วันสำคัญ"
            : ev.category === "academic"
            ? "วิชาการ"
            : "กิจกรรม";
        return `
        <button type="button" class="cal-upcoming-item" data-jump-date="${ev.startDate}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
            <span class="pill-badge ${badgeClass}">${catLabel}</span>
            <span style="font-size:0.72rem;color:var(--muted-foreground);">${formatThaiDateShort(ev.startDate)}</span>
          </div>
          <div style="font-weight:600;font-size:0.86rem;margin-top:0.4rem;line-height:1.35;">${escapeHtml(ev.title)}</div>
        </button>`;
      })
      .join("");

    upcomingEl.querySelectorAll("[data-jump-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [yy, mm] = btn.dataset.jumpDate.split("-").map(Number);
        state.calYear = yy;
        state.calMonth = mm - 1;
        state.selectedDateStr = btn.dataset.jumpDate;
        renderCalendar();
      });
    });
  }

  function initCalendarControls() {
    document.getElementById("calPrevBtn").addEventListener("click", () => {
      state.calMonth -= 1;
      if (state.calMonth < 0) {
        state.calMonth = 11;
        state.calYear -= 1;
      }
      renderCalendar();
    });

    document.getElementById("calNextBtn").addEventListener("click", () => {
      state.calMonth += 1;
      if (state.calMonth > 11) {
        state.calMonth = 0;
        state.calYear += 1;
      }
      renderCalendar();
    });

    document.getElementById("calTodayBtn").addEventListener("click", () => {
      state.calYear = 2026;
      state.calMonth = 11;
      state.selectedDateStr = "2026-12-20";
      renderCalendar();
    });
  }

  // =========================================================================
  // Heritage, Council Departments & Open House Static Renders
  // =========================================================================
  function renderCouncilAndOpenHouse() {
    const previewEl = document.getElementById("heritageDeptPreview");
    if (previewEl) {
      previewEl.innerHTML = DATA.councilDepartments
        .slice(0, 4)
        .map(
          (d) => `
        <div class="dept-mini-card">
          <div class="dept-mini-title">${escapeHtml(d.name)}</div>
          <div class="dept-mini-desc">${escapeHtml(d.lead)}</div>
        </div>`
        )
        .join("");
    }

    const timelineEl = document.getElementById("heritageTimelineList");
    if (timelineEl) {
      timelineEl.innerHTML = DATA.heritageTimeline
        .map(
          (item) => `
        <div class="card-soft no-hover timeline-item">
          <div class="timeline-year">${escapeHtml(item.year)}</div>
          <div>
            <h3 style="font-family:var(--font-display);font-size:1.1rem;font-weight:600;">${escapeHtml(item.title)}</h3>
            <p style="font-size:0.9rem;color:var(--muted-foreground);margin-top:0.25rem;">${escapeHtml(item.desc)}</p>
          </div>
        </div>`
        )
        .join("");
    }

    const deptsEl = document.getElementById("councilDeptsGrid");
    if (deptsEl) {
      deptsEl.innerHTML = DATA.councilDepartments
        .map(
          (d) => `
        <div class="card-soft no-hover" style="padding:1.5rem;">
          <span class="pill-badge pill-primary">${escapeHtml(d.lead)}</span>
          <h3 style="font-family:var(--font-display);font-size:1.12rem;font-weight:600;margin-top:0.75rem;">${escapeHtml(d.name)}</h3>
          <p style="font-size:0.88rem;color:var(--muted-foreground);margin-top:0.4rem;">${escapeHtml(d.desc)}</p>
        </div>`
        )
        .join("");
    }

    const zonesEl = document.getElementById("openHouseZonesGrid");
    if (zonesEl) {
      zonesEl.innerHTML = DATA.openHouseZones
        .map(
          (z) => `
        <div class="card-soft no-hover" style="padding:1.5rem;">
          <div style="font-size:1.8rem;">${z.icon}</div>
          <p class="eyebrow" style="margin-top:0.75rem;font-size:0.68rem;">${escapeHtml(z.tag)}</p>
          <h3 style="font-family:var(--font-display);font-size:1.05rem;font-weight:600;margin-top:0.35rem;">${escapeHtml(z.title)}</h3>
          <p style="font-size:0.86rem;color:var(--muted-foreground);margin-top:0.45rem;">${escapeHtml(z.desc)}</p>
        </div>`
        )
        .join("");
    }

    const schedEl = document.getElementById("openHouseScheduleList");
    if (schedEl) {
      schedEl.innerHTML = DATA.openHouseSchedule
        .map(
          (s) => `
        <div class="card-soft no-hover timeline-item">
          <div class="timeline-year" style="font-size:1rem;">${escapeHtml(s.time)}</div>
          <div>
            <h3 style="font-family:var(--font-display);font-size:1.02rem;font-weight:600;">${escapeHtml(s.title)}</h3>
            <p style="font-size:0.85rem;color:var(--muted-foreground);margin-top:0.2rem;">📍 ${escapeHtml(s.place)}</p>
          </div>
        </div>`
        )
        .join("");
    }

    const regOhBtn = document.getElementById("btnRegisterOpenHouse");
    if (regOhBtn) {
      regOhBtn.addEventListener("click", () => {
        const ohAct = DATA.activities.find((a) => a.id === "act-openhouse-2570");
        if (ohAct) openRegistrationModal(ohAct);
      });
    }
  }

  // =========================================================================
  // Feedback Form & Canvas Signature Pad
  // =========================================================================
  function initFeedbackForm() {
    const details = document.getElementById("fbDetails");
    const countEl = document.getElementById("fbCharCount");
    const savedEl = document.getElementById("fbSavedCount");
    const form = document.getElementById("feedbackForm");

    const updateSavedLabel = () => {
      if (state.feedbackList.length > 0) {
        savedEl.textContent = `ส่งเรื่องแล้ว ${state.feedbackList.length} รายการ (บันทึกล่าสุด ${state.feedbackList[0].ref})`;
      }
    };
    updateSavedLabel();

    details.addEventListener("input", () => {
      countEl.textContent = String(details.value.length);
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const ref = "FB-" + Math.floor(1000 + Math.random() * 9000);
      state.feedbackList.unshift({
        ref,
        name: document.getElementById("fbName").value.trim(),
        email: document.getElementById("fbEmail").value.trim(),
        category: document.getElementById("fbCategory").value,
        subject: document.getElementById("fbSubject").value.trim(),
        details: details.value.trim(),
        createdAt: new Date().toLocaleDateString("th-TH")
      });
      writeStorage(STORAGE_KEYS.feedback, state.feedbackList);
      form.reset();
      countEl.textContent = "0";
      updateSavedLabel();
      showToast(`ส่งเรื่องถึงสภานักเรียน ด.ร.ม. แล้ว (รหัสอ้างอิง ${ref})`);
    });
  }

  function initSignaturePad() {
    const canvas = document.getElementById("signatureCanvas");
    const clearBtn = document.getElementById("btnClearSig");
    const form = document.getElementById("electionPreviewForm");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    let drawing = false;
    let hasInk = false;

    const setupStyle = () => {
      ctx.strokeStyle = "#0b6e4f";
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    };
    setupStyle();

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * canvas.width,
        y: ((clientY - rect.top) / rect.height) * canvas.height
      };
    };

    const start = (e) => {
      drawing = true;
      const p = getPos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      if (e.cancelable) e.preventDefault();
    };

    const move = (e) => {
      if (!drawing) return;
      const p = getPos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      hasInk = true;
      if (e.cancelable) e.preventDefault();
    };

    const end = () => {
      drawing = false;
    };

    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", end);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", end);

    clearBtn.addEventListener("click", () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      hasInk = false;
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!hasInk) {
        showToast("กรุณาลงลายมือชื่อในกรอบก่อนบันทึก", "error");
        return;
      }
      const name = document.getElementById("elName").value.trim();
      const cls = document.getElementById("elClass").value;
      showToast(`บันทึกคำขอลงสมัครตัวอย่างของ ${name} (${cls}) เรียบร้อยแล้ว`);
    });
  }

  // =========================================================================
  // Student Portal Modal
  // =========================================================================
  function updatePortalBadge() {
    const label = document.getElementById("portalBtnLabel");
    if (!label) return;
    if (state.user) {
      label.textContent = `${state.user.name.split(" ")[0]} (${state.tickets.length} บัตร)`;
    } else if (state.tickets.length > 0) {
      label.textContent = `พอร์ทัล (${state.tickets.length} บัตร)`;
    } else {
      label.textContent = "พอร์ทัลนักเรียน";
    }
  }

  function openPortalModal() {
    const userBlock = state.user
      ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1.25rem;border-radius:1rem;background:var(--accent);border:1px solid rgba(11,110,79,0.2);">
        <div>
          <div style="font-weight:700;color:var(--primary);">${escapeHtml(state.user.name)}</div>
          <div style="font-size:0.8rem;color:var(--muted-foreground);">${escapeHtml(state.user.email)} · ${escapeHtml(state.user.room)}</div>
        </div>
        <button type="button" id="btnPortalLogout" class="chip-btn">ออกจากระบบ</button>
      </div>`
      : `
      <form id="portalLoginForm" style="padding:1.1rem 1.25rem;border-radius:1rem;border:1px solid var(--border);background:var(--secondary);display:flex;flex-direction:column;gap:0.75rem;">
        <div style="font-weight:600;font-size:0.95rem;">เข้าสู่ระบบด้วยบัญชีนักเรียน ด.ร.ม.</div>
        <div class="form-row-2">
          <input id="loginName" class="field-input" type="text" placeholder="ชื่อ-นามสกุลนักเรียน" required />
          <input id="loginEmail" class="field-input" type="email" placeholder="student@drmsatun.ac.th" required />
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
          <button type="submit" class="btn-pill btn-primary" style="font-size:0.82rem;padding:0.55rem 1.1rem;">เข้าสู่ระบบ</button>
          <button type="button" id="btnDemoLogin" class="chip-btn">เข้าใช้งานด่วน (บัญชีตัวอย่าง ด.ร.ม.)</button>
        </div>
      </form>`;

    const ticketsBlock =
      state.tickets.length === 0
        ? `<div style="border:1px dashed var(--border);border-radius:1rem;padding:1.5rem;text-align:center;font-size:0.85rem;color:var(--muted-foreground);">ยังไม่มีบัตร E-Ticket ที่ลงทะเบียน — ลองกดลงทะเบียนในส่วนกิจกรรมหรือ Open House</div>`
        : state.tickets
            .map(
              (t) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:0.95rem 1.1rem;border-radius:1rem;border:1px solid var(--border);background:#fff;">
            <div style="min-width:0;">
              <span class="pill-badge pill-primary">${escapeHtml(t.ticketId)}</span>
              <div style="font-weight:600;font-size:0.9rem;margin-top:0.35rem;">${escapeHtml(t.eventTitle)}</div>
              <div style="font-size:0.76rem;color:var(--muted-foreground);">${escapeHtml(t.dateLabel)} · ${escapeHtml(t.name)}</div>
            </div>
            <button type="button" class="chip-btn active" data-open-ticket="${escapeHtml(t.eventId)}">เปิดบัตร</button>
          </div>`
            )
            .join("");

    openModal(`
      <div class="modal-header">
        <div style="display:flex;align-items:center;gap:0.65rem;">
          <img src="assets/drm-logo.png" alt="ด.ร.ม." style="width:2rem;height:2rem;border-radius:9999px;" />
          <h3 style="font-family:var(--font-display);font-size:1.2rem;font-weight:600;">พอร์ทัลนักเรียน ด.ร.ม. (Student Portal)</h3>
        </div>
        <button type="button" class="modal-close" id="modalCloseBtn" aria-label="ปิด">✕</button>
      </div>
      <div class="modal-body" style="display:flex;flex-direction:column;gap:1.25rem;">
        ${userBlock}
        <div>
          <h4 style="font-size:0.92rem;font-weight:700;margin-bottom:0.6rem;">บัตร E-Ticket กิจกรรมของฉัน (${state.tickets.length})</h4>
          <div style="display:flex;flex-direction:column;gap:0.6rem;">${ticketsBlock}</div>
        </div>
        <div style="border-top:1px solid var(--border);padding-top:1rem;">
          <h4 style="font-size:0.92rem;font-weight:700;margin-bottom:0.6rem;">ทางลัดระบบสารสนเทศโรงเรียนดารุลมาอาเรฟมูลนิธิ</h4>
          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;">
            <a href="https://std.drmsatun.ac.th/" target="_blank" rel="noreferrer noopener" class="btn-pill btn-primary" style="font-size:0.8rem;padding:0.55rem 1.05rem;">ระบบสารสนเทศผู้เรียน (STD) ↗</a>
            <a href="https://mis.drmsatun.ac.th/" target="_blank" rel="noreferrer noopener" class="btn-pill" style="border:1px solid var(--border);font-size:0.8rem;padding:0.55rem 1.05rem;">ระบบสารสนเทศ & รับสมัคร (MIS) ↗</a>
          </div>
        </div>
      </div>
    `);

    const loginForm = document.getElementById("portalLoginForm");
    if (loginForm) {
      loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        state.user = {
          name: document.getElementById("loginName").value.trim(),
          email: document.getElementById("loginEmail").value.trim(),
          room: "มัธยมศึกษา · ด.ร.ม."
        };
        writeStorage(STORAGE_KEYS.user, state.user);
        updatePortalBadge();
        showToast("เข้าสู่ระบบพอร์ทัลนักเรียน ด.ร.ม. สำเร็จ");
        openPortalModal();
      });

      document.getElementById("btnDemoLogin").addEventListener("click", () => {
        state.user = {
          name: "นายฮาฟิส นาปาเลน",
          email: "hafis.6901@drmsatun.ac.th",
          room: "ม.5/1 · โรงเรียนดารุลมาอาเรฟมูลนิธิ"
        };
        writeStorage(STORAGE_KEYS.user, state.user);
        updatePortalBadge();
        showToast("เข้าสู่ระบบด้วยบัญชีนักเรียนตัวอย่าง ด.ร.ม.");
        openPortalModal();
      });
    }

    const logoutBtn = document.getElementById("btnPortalLogout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        state.user = null;
        writeStorage(STORAGE_KEYS.user, null);
        updatePortalBadge();
        openPortalModal();
      });
    }

    document.querySelectorAll("[data-open-ticket]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ticket = state.tickets.find((t) => t.eventId === btn.dataset.openTicket);
        const act = DATA.activities.find((a) => a.id === btn.dataset.openTicket) || {};
        if (ticket) openTicketModal(act, ticket);
      });
    });
  }

  // =========================================================================
  // Modal Engine
  // =========================================================================
  function openModal(html) {
    const backdrop = document.getElementById("globalModalBackdrop");
    const content = document.getElementById("globalModalContent");
    content.innerHTML = html;
    backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
    const closeBtn = document.getElementById("modalCloseBtn");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
  }

  function closeModal() {
    const backdrop = document.getElementById("globalModalBackdrop");
    backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  function initModalsAndSearch() {
    const backdrop = document.getElementById("globalModalBackdrop");
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    document.getElementById("btnOpenPortal").addEventListener("click", openPortalModal);
    document.getElementById("footerOpenPortal").addEventListener("click", openPortalModal);

    const searchInput = document.getElementById("activitiesSearchInput");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.searchQuery = searchInput.value;
        refreshActivitySections();
      });
    }
  }

  // =========================================================================
  // Boot Application
  // =========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    initNavigation();
    initHeroSlides();
    renderAnnouncements();
    refreshActivitySections();
    renderSurveys();
    initCalendarControls();
    renderCalendar();
    renderCouncilAndOpenHouse();
    initFeedbackForm();
    initSignaturePad();
    initModalsAndSearch();
    updatePortalBadge();
  });
})();
