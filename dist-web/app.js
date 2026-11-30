/* LahmacunTube Full Interactive Web, Desktop (.exe) & Mobile (.apk) Application */
(function () {
  "use strict";

  const STORAGE_KEY = "lahmacuntube_state_v1";
  const RELEASE_BASE = "https://github.com/ormanabi/LahmacunTube/releases/latest/download";

  const PERMISSIONS = [
    { key: "manage_roles", title: "Rol & Yetki Verme", desc: "Üyeleri Moderatör, Admin veya VIP yapabilir; özel yetkileri düzenleyebilir." },
    { key: "verify_channels", title: "Kanal Doğrulama (✓)", desc: "Kanallara resmi LahmacunTube onay rozeti verebilir veya kaldırabilir." },
    { key: "moderate_videos", title: "Video Moderasyonu", desc: "Kuralları ihlal eden videoları kaldırabilir veya geri yükleyebilir." },
    { key: "feature_videos", title: "Vitrine Video Sabitleme", desc: "Videoları Ana Sayfada 'Editörün Seçimi' olarak en üste sabitleyebilir." },
    { key: "moderate_comments", title: "Yorum Moderasyonu", desc: "Herhangi bir videodaki uygunsuz yorumları silebilir veya sabitleyebilir." },
    { key: "ban_users", title: "Ban & Uyarı (Strike)", desc: "Kullanıcıları banlayabilir, kanalları askıya alabilir ve uyarı verebilir." },
    { key: "mute_users", title: "Kullanıcı Susturma (Mute)", desc: "Kullanıcıların süreli veya süresiz yorum yazmasını engelleyebilir." },
    { key: "manage_words", title: "Yasaklı Kelime Filtresi", desc: "Otomatik moderasyon yasaklı kelimelerini ekleyip çıkarabilir." },
    { key: "send_announcements", title: "Site Geneli Duyuru", desc: "Tüm sitede görünen canlı üst duyuru bandı yayınlayabilir." },
    { key: "manage_flags", title: "Özellik Bayrakları & Sistem", desc: "Site modüllerini (Ctrl+Shift+S) ve bakım modunu yönetebilir." },
  ];

  const ALL_PERM_KEYS = PERMISSIONS.map((p) => p.key);

  const ROLE_DEFAULTS = {
    owner: ALL_PERM_KEYS,
    admin: ALL_PERM_KEYS,
    moderator: ["moderate_videos", "moderate_comments", "mute_users", "manage_words"],
    vip: [],
    user: [],
  };

  const ROLE_META = {
    owner: { label: "Kurucu (Süper Admin)", short: "👑 KURUCU", rank: 100, cls: "role-owner" },
    admin: { label: "Yönetici (Admin)", short: "🛡️ ADMİN", rank: 80, cls: "role-admin" },
    moderator: { label: "Moderatör", short: "⚔️ MOD", rank: 50, cls: "role-moderator" },
    vip: { label: "VIP Üye", short: "⭐ VIP", rank: 20, cls: "role-vip" },
    user: { label: "Üye", short: "ÜYE", rank: 10, cls: "role-user" },
  };

  // IndexedDB for uploaded video blobs so real MP4 uploads survive refreshes
  const idb = {
    open() {
      return new Promise((resolve, reject) => {
        const req = indexedDB.open("lahmacuntube_media", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("blobs");
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async put(id, blob) {
      const db = await this.open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction("blobs", "readwrite");
        tx.objectStore("blobs").put(blob, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async getUrl(id) {
      try {
        const db = await this.open();
        return await new Promise((resolve) => {
          const req = db.transaction("blobs", "readonly").objectStore("blobs").get(id);
          req.onsuccess = () => resolve(req.result ? URL.createObjectURL(req.result) : null);
          req.onerror = () => resolve(null);
        });
      } catch {
        return null;
      }
    },
  };
  const blobUrlCache = new Map();

  function initialData() {
    const now = Date.now();
    const hr = 3600 * 1000;
    return {
      currentUserId: "u_gekdake",
      oauthConfig: {
        googleClientId: "",
        supabaseUrl: "",
        supabasePublishableKey: "",
      },
      flags: {
        accounts: true,
        channels: true,
        upload: true,
        watch: true,
        feed: true,
        subscriptions: true,
        search: true,
        engagement: true,
        comments: true,
        shorts: true,
        studio: true,
        moderation: true,
        maintenance: false,
      },
      users: [
        {
          id: "u_gekdake",
          username: "gekdake",
          displayName: "Gekdake",
          email: "gekdake@example.com",
          avatarUrl: "./lahmacun-logo.png",
          avatarColor: "#d9480f",
          bio: "LahmacunTube Kurucusu & Baş Yönetici. Çıtır içerikler ve topluluk merkezi!",
          role: "owner",
          permissions: [...ALL_PERM_KEYS],
          verified: true,
          customTitle: "Kurucu",
          subs: 148500,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "google",
        },
        {
          id: "u_usta",
          username: "usta_asci",
          displayName: "Taş Fırın Ustası",
          email: "usta@example.com",
          avatarUrl: "",
          avatarColor: "#0b7285",
          bio: "Gaziantep ve Urfa mutfağından taş fırın sırları, çıtır lahmacun tarifleri.",
          role: "moderator",
          permissions: ["moderate_videos", "moderate_comments", "mute_users", "verify_channels"],
          verified: true,
          customTitle: "Baş Moderatör",
          subs: 42300,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "email",
        },
        {
          id: "u_kod",
          username: "kod_atolyesi",
          displayName: "Kod Atölyesi",
          email: "kod@example.com",
          avatarUrl: "",
          avatarColor: "#2563eb",
          bio: "Açık kaynak projeler, sistem mimarisi ve masaüstü/mobil geliştirme.",
          role: "vip",
          permissions: ["feature_videos"],
          verified: true,
          customTitle: "Geliştirici",
          subs: 19800,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "google",
        },
        {
          id: "u_oyun",
          username: "gece_oyuncusu",
          displayName: "Gece Oyuncusu",
          email: "oyun@example.com",
          avatarUrl: "",
          avatarColor: "#7c3aed",
          bio: "Her akşam canlı oyun kesitleri, ekipman incelemeleri ve turnuvalar.",
          role: "user",
          permissions: [],
          verified: false,
          customTitle: "",
          subs: 6420,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "email",
        },
        {
          id: "u_izleyici",
          username: "citir_izleyici",
          displayName: "Çıtır İzleyici",
          email: "izleyici@example.com",
          avatarUrl: "",
          avatarColor: "#16a34a",
          bio: "LahmacunTube müdavimi.",
          role: "user",
          permissions: [],
          verified: false,
          customTitle: "",
          subs: 120,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "email",
        },
      ],
      videos: [
        {
          id: "v1",
          ownerId: "u_gekdake",
          title: "Taş Fırında Çıtır Lahmacun Nasıl Yapılır? (Gekdake Özel Tarif 4K)",
          description: "LahmacunTube'un ilk özel videosuna hoş geldiniz! İncecik açılan hamur, zırhta çekilmiş kıymalı harç, bol maydanoz ve limonla gerçek taş fırın lahmacun sırrını adım adım gösteriyoruz.",
          category: "Yemek & Lahmacun",
          src: "./media/clip1.mp4",
          thumb: "./media/t1.jpg",
          duration: 614,
          views: 284900,
          likes: 31200,
          dislikes: 140,
          publishedAt: now - 3 * hr,
          isShort: false,
          featured: true,
          removed: false,
          visibility: "public",
          tags: ["lahmacun", "gekdake", "tarif"],
        },
        {
          id: "v2",
          ownerId: "u_kod",
          title: "Sıfırdan LahmacunTube Kurduk! Web + APK + EXE Mimarisi",
          description: "Açık kaynak video platformunu nasıl LahmacunTube'a dönüştürdük? Rol tabanlı moderasyon, Gekdake Kurucu Admin yetkileri, Android APK ve Windows EXE paketleme detayları bu videoda.",
          category: "Yazılım",
          src: "./media/clip2.mp4",
          thumb: "./media/t2.jpg",
          duration: 942,
          views: 92400,
          likes: 11400,
          dislikes: 52,
          publishedAt: now - 9 * hr,
          isShort: false,
          featured: true,
          removed: false,
          visibility: "public",
          tags: ["yazilim", "lahmacuntube", "nextjs"],
        },
        {
          id: "v3",
          ownerId: "u_gekdake",
          title: "Topluluk Gecesi: Yeni Moderatörleri Seçiyoruz & Canlı Soru-Cevap!",
          description: "LahmacunTube topluluğu büyüyor! Yorumlarda kendinizi tanıtın, aktif üyelere canlı yayında Moderatör ve VIP rozetleri dağıtıyoruz.",
          category: "Eğlence",
          src: "./media/clip3.mp4",
          thumb: "./media/t3.jpg",
          duration: 1520,
          views: 67300,
          likes: 8920,
          dislikes: 31,
          publishedAt: now - 18 * hr,
          isShort: false,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["topluluk", "mod", "etkinlik"],
        },
        {
          id: "v4",
          ownerId: "u_oyun",
          title: "2026 Yeni Yayın Odası & Çift Monitör Masa Kurulumu Turu",
          description: "Kablo düzenleme, mikrofon ayarları, özel aydınlatma ve düşük gecikmeli yayın bilgisayarım.",
          category: "Teknoloji",
          src: "./media/clip2.mp4",
          thumb: "./media/t4.jpg",
          duration: 738,
          views: 34100,
          likes: 2890,
          dislikes: 19,
          publishedAt: now - 29 * hr,
          isShort: false,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["setup", "teknoloji"],
        },
        {
          id: "v5",
          ownerId: "u_usta",
          title: "Antep Usulü Sarımsaklı Lahmacun vs Urfa Soğanlı Lahmacun!",
          description: "İki efsane lezzet yan yana! Kıvam, baharat dengesi ve çıtırlık testi yaptık.",
          category: "Yemek & Lahmacun",
          src: "./media/clip1.mp4",
          thumb: "./media/t5.jpg",
          duration: 845,
          views: 158200,
          likes: 18700,
          dislikes: 210,
          publishedAt: now - 46 * hr,
          isShort: false,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["antep", "urfa", "lezzet"],
        },
        {
          id: "v6",
          ownerId: "u_oyun",
          title: "Gece Maratonu: Son Saniye Turnuva Zaferi (60 FPS)",
          description: "Takımca imkansızı başardığımız final maçının en heyecanlı anları!",
          category: "Oyun",
          src: "./media/clip3.mp4",
          thumb: "./media/t6.jpg",
          duration: 512,
          views: 21900,
          likes: 1950,
          dislikes: 14,
          publishedAt: now - 64 * hr,
          isShort: false,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["oyun", "turnuva"],
        },
        {
          id: "s1",
          ownerId: "u_gekdake",
          title: "60 Saniyede Taş Fırından Çıkan Çıtır Lahmacun Sesi! 🔥",
          description: "Sesi açın, bu çıtırlık başka yerde yok!",
          category: "Yemek & Lahmacun",
          src: "./media/snip1.mp4",
          thumb: "./media/s1.jpg",
          duration: 42,
          views: 412000,
          likes: 54200,
          dislikes: 90,
          publishedAt: now - 5 * hr,
          isShort: true,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["snips", "lahmacun"],
        },
        {
          id: "s2",
          ownerId: "u_kod",
          title: "Mekanik Klavye Ses Testi: 3 Farklı Switch Yan Yana ⌨️",
          description: "Sizce hangisi daha tok duyuluyor?",
          category: "Teknoloji",
          src: "./media/snip1.mp4",
          thumb: "./media/s2.jpg",
          duration: 35,
          views: 88500,
          likes: 9100,
          dislikes: 25,
          publishedAt: now - 14 * hr,
          isShort: true,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["klavye", "asmr"],
        },
        {
          id: "s3",
          ownerId: "u_usta",
          title: "LahmacunTube'da Moderatör Yetkisi Nasıl Verilir? 🛡️",
          description: "Gekdake Yönetim Paneli ile 5 saniyede mod atama!",
          category: "Yazılım",
          src: "./media/snip1.mp4",
          thumb: "./media/s3.jpg",
          duration: 48,
          views: 63400,
          likes: 7300,
          dislikes: 12,
          publishedAt: now - 22 * hr,
          isShort: true,
          featured: false,
          removed: false,
          visibility: "public",
          tags: ["mod", "admin"],
        },
      ],
      comments: [
        {
          id: "c1",
          videoId: "v1",
          authorId: "u_gekdake",
          body: "LahmacunTube'a hoş geldiniz arkadaşlar! Yorumlarda önerilerinizi yazın, aktif topluluk üyelerine Moderatör ve VIP yetkileri veriyorum! 🔥",
          likes: 428,
          pinned: true,
          hearted: true,
          createdAt: now - 2.8 * hr,
          removed: false,
        },
        {
          id: "c2",
          videoId: "v1",
          authorId: "u_usta",
          body: "Zırh kıyması detayı harika olmuş, taş fırın sıcaklığı tam kıvamında!",
          likes: 94,
          pinned: false,
          hearted: true,
          createdAt: now - 2.1 * hr,
          removed: false,
        },
        {
          id: "c3",
          videoId: "v1",
          authorId: "u_izleyici",
          body: "Hem web sitesi hem APK hem EXE olması efsane olmuş elinize sağlık!",
          likes: 51,
          pinned: false,
          hearted: false,
          createdAt: now - 1.2 * hr,
          removed: false,
        },
        {
          id: "c4",
          videoId: "v2",
          authorId: "u_gekdake",
          body: "Kaynak kodları ve masaüstü/mobil sürümler İndir menüsünde hazır!",
          likes: 112,
          pinned: true,
          hearted: true,
          createdAt: now - 6 * hr,
          removed: false,
        },
      ],
      subscriptions: {
        u_gekdake: ["u_usta", "u_kod"],
      },
      reactions: {},
      watchProgress: {
        v2: 0.35,
        v5: 0.7,
      },
      history: ["v1", "v2", "v5"],
      announcements: [
        {
          id: "ann_1",
          title: "🔥 LahmacunTube Yayında! Kurucu @Gekdake yönetiminde Web, Android (.APK) ve Windows (.EXE) sürümleri aktif!",
          level: "celebration",
          linkLabel: "Uygulamaları İndir",
          linkRoute: "downloads",
          active: true,
          dismissedBy: [],
        },
      ],
      reports: [
        {
          id: "rep_1",
          targetKind: "comment",
          targetId: "c3",
          targetLabel: "@citir_izleyici yorumu (Örnek denetim kaydı)",
          reason: "Spam kontrolü",
          reporterId: "u_oyun",
          status: "open",
          createdAt: now - 45 * 60 * 1000,
        },
      ],
      blockedWords: ["spamlink", "bedavacoin", "kufurornek"],
      modLog: [
        {
          id: "log_1",
          actor: "gekdake",
          action: "Kurucu Hesap Aktif",
          target: "@gekdake",
          reason: "Süper Admin & 10/10 tam yetki tanımlandı",
          createdAt: now - 5 * hr,
        },
        {
          id: "log_2",
          actor: "gekdake",
          action: "Moderatör Atama",
          target: "@usta_asci",
          reason: "Topluluk Baş Moderatörü yetkisi verildi",
          createdAt: now - 4 * hr,
        },
      ],
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.videos)) {
          enforceGekdakeFounder(parsed);
          return parsed;
        }
      }
    } catch {}
    const fresh = initialData();
    enforceGekdakeFounder(fresh);
    return fresh;
  }

  function enforceGekdakeFounder(st) {
    let founder = st.users.find((u) => u.username.toLowerCase() === "gekdake");
    if (!founder) {
      founder = initialData().users[0];
      st.users.unshift(founder);
    }
    founder.role = "owner";
    founder.permissions = [...ALL_PERM_KEYS];
    founder.verified = true;
    founder.banned = false;
    founder.mutedUntil = null;
    if (!founder.customTitle) founder.customTitle = "Kurucu";
  }

  let db = loadState();
  function saveState() {
    enforceGekdakeFounder(db);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    } catch {}
  }

  // UI Ephemeral State
  let ui = {
    route: "home", // home | trending | snips | subscriptions | library | watch | channel | upload | studio | admin | downloads
    watchId: "v1",
    snipIndex: 0,
    channelHandle: "gekdake",
    category: "Tümü",
    searchQuery: "",
    sidebarCollapsed: window.innerWidth <= 960,
    theater: false,
    adminTab: "users", // users | announcements | reports | words | log | flags | oauth
    selectedAdminUserId: "u_usta",
    modal: null, // null | "auth" | "newUser" | "flagPanel" | "googlePicker"
    authTab: "login",
    toast: null,
  };

  function showToast(msg) {
    ui.toast = msg;
    render();
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => {
      ui.toast = null;
      render();
    }, 3200);
  }

  // Helpers
  function currentUser() {
    const u = db.users.find((x) => x.id === db.currentUserId) ?? null;
    if (u && u.banned && u.username.toLowerCase() !== "gekdake") return null;
    return u;
  }

  function userById(id) {
    return db.users.find((x) => x.id === id) || db.users[0];
  }

  function effectiveRole(u) {
    if (!u) return "user";
    if (u.username.toLowerCase() === "gekdake") return "owner";
    return ROLE_META[u.role] ? u.role : "user";
  }

  function effectivePerms(u) {
    if (!u) return [];
    const r = effectiveRole(u);
    if (r === "owner" || r === "admin") return [...ALL_PERM_KEYS];
    const set = new Set(ROLE_DEFAULTS[r] || []);
    for (const p of u.permissions || []) set.add(p);
    return [...set];
  }

  function hasPerm(u, perm) {
    return effectivePerms(u).includes(perm);
  }

  function isStaff(u) {
    if (!u) return false;
    const r = effectiveRole(u);
    return r === "owner" || r === "admin" || r === "moderator" || effectivePerms(u).length > 0;
  }

  function addLog(action, target, reason) {
    const me = currentUser();
    db.modLog.unshift({
      id: "log_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      actor: me ? me.username : "sistem",
      action,
      target,
      reason: reason || "",
      createdAt: Date.now(),
    });
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtViews(n) {
    const v = Number(n || 0);
    if (v >= 1_000_000) return (v / 1_000_000).toFixed(1).replace(".0", "") + " Mn";
    if (v >= 1_000) return (v / 1_000).toFixed(1).replace(".0", "") + " B";
    return String(v);
  }

  function fmtDuration(sec) {
    const s = Math.max(0, Math.floor(Number(sec || 0)));
    const m = Math.floor(s / 60);
    const r = s % 60;
    const h = Math.floor(m / 60);
    if (h > 0) return `${h}:${String(m % 60).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function fmtAgo(ts) {
    const diff = Math.max(1, Math.floor((Date.now() - Number(ts || Date.now())) / 1000));
    if (diff < 60) return "az önce";
    if (diff < 3600) return `${Math.floor(diff / 60)} dk önce`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} saat önce`;
    return `${Math.floor(diff / 86400)} gün önce`;
  }

  function renderAvatar(u, size = 36) {
    const initials = (u.displayName || u.username || "?").slice(0, 1).toUpperCase();
    const style = `width:${size}px;height:${size}px;background:${esc(u.avatarColor || "#d9480f")};font-size:${Math.round(size * 0.4)}px`;
    if (u.avatarUrl) {
      return `<span class="avatar" style="${style}"><img src="${esc(u.avatarUrl)}" alt="${esc(u.displayName)}" /></span>`;
    }
    return `<span class="avatar" style="${style}">${esc(initials)}</span>`;
  }

  function renderBadges(u) {
    if (!u) return "";
    const r = effectiveRole(u);
    const meta = ROLE_META[r];
    let out = "";
    if (u.verified || r === "owner") {
      out += ` <span class="badge-verified" title="Doğrulanmış Kanal">✓</span>`;
    }
    if (r !== "user") {
      out += ` <span class="role-tag ${meta.cls}">${meta.short}</span>`;
    }
    if (u.customTitle) {
      out += ` <span class="title-tag">${esc(u.customTitle)}</span>`;
    }
    return out;
  }

  function containsBlockedWord(text) {
    const lower = String(text || "").toLowerCase();
    return db.blockedWords.find((w) => w && lower.includes(w.toLowerCase())) || null;
  }

  // Keyboard shortcuts (Ctrl+Shift+S for Flag Panel, k/f/t on watch page)
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
      const me = currentUser();
      if (me && hasPerm(me, "manage_flags")) {
        e.preventDefault();
        ui.modal = ui.modal === "flagPanel" ? null : "flagPanel";
        render();
      }
      return;
    }
    const tag = (e.target && e.target.tagName) || "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (ui.route === "watch") {
      const vid = document.getElementById("main-video");
      if (!vid) return;
      if (e.key === "k" || e.key === " ") {
        e.preventDefault();
        if (vid.paused) vid.play();
        else vid.pause();
      } else if (e.key === "t") {
        ui.theater = !ui.theater;
        render();
      } else if (e.key === "f") {
        if (vid.requestFullscreen) vid.requestFullscreen();
      } else if (e.key === "m") {
        vid.muted = !vid.muted;
      }
    }
  });

  // Google Sign-In handler (Real GIS OAuth2 when Client ID is set, or Interactive Google Account Picker)
  function startGoogleSignIn() {
    const cid = (db.oauthConfig.googleClientId || "").trim();
    if (cid && window.google && window.google.accounts && window.google.accounts.oauth2) {
      try {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: cid,
          scope: "openid email profile",
          callback: async (resp) => {
            if (resp && resp.access_token) {
              const info = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                headers: { Authorization: `Bearer ${resp.access_token}` },
              }).then((r) => r.json());
              finishGoogleLogin({
                email: info.email || "user@example.com",
                name: info.name || "Google Kullanıcısı",
                picture: info.picture || "",
              });
            }
          },
        });
        tokenClient.requestAccessToken();
        return;
      } catch (err) {
        console.warn("GIS fallback:", err);
      }
    }
    ui.modal = "googlePicker";
    render();
  }

  function finishGoogleLogin({ email, name, usernameHint, picture }) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    let user = db.users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!user) {
      let base = String(usernameHint || cleanEmail.split("@")[0] || name || "uye")
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "");
      if (base.length < 3) base = "uye_" + Math.floor(100 + Math.random() * 900);
      if (db.users.some((u) => u.username.toLowerCase() === base) && base !== "gekdake") {
        base = base + "_" + Math.floor(10 + Math.random() * 89);
      }
      if (base === "gekdake") {
        user = db.users.find((u) => u.username.toLowerCase() === "gekdake");
      } else {
        user = {
          id: "u_" + Date.now(),
          username: base,
          displayName: name || base,
          email: cleanEmail || `${base}@example.com`,
          avatarUrl: picture || "",
          avatarColor: "#ea580c",
          bio: "Google hesabı ile katıldı.",
          role: "user",
          permissions: [],
          verified: false,
          customTitle: "",
          subs: 0,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "google",
        };
        db.users.push(user);
      }
    }
    if (user.banned && user.username.toLowerCase() !== "gekdake") {
      showToast("Bu hesap topluluk kurallarını ihlal ettiği için yasaklanmış.");
      return;
    }
    db.currentUserId = user.id;
    ui.modal = null;
    saveState();
    showToast(`Hoş geldin, ${user.displayName}! (${ROLE_META[effectiveRole(user)].label})`);
  }

  // Navigation
  function go(route, extra = {}) {
    Object.assign(ui, extra, { route });
    if (window.innerWidth <= 960) ui.sidebarCollapsed = true;
    window.scrollTo({ top: 0, behavior: "smooth" });
    render();
  }

  function openWatch(videoId) {
    const v = db.videos.find((x) => x.id === videoId);
    if (!v) return;
    v.views += 1;
    db.history = [videoId, ...db.history.filter((id) => id !== videoId)].slice(0, 50);
    if (!db.watchProgress[videoId]) db.watchProgress[videoId] = 0.15;
    saveState();
    if (v.src && v.src.startsWith("idb:") && !blobUrlCache.has(v.src)) {
      idb.getUrl(v.src.slice(4)).then((url) => {
        if (url) blobUrlCache.set(v.src, url);
        go("watch", { watchId: videoId });
      });
      return;
    }
    go("watch", { watchId: videoId });
  }

  function resolveMediaSrc(src) {
    if (!src) return "./media/clip1.mp4";
    if (src.startsWith("idb:")) return blobUrlCache.get(src) || "./media/clip1.mp4";
    return src;
  }

  // Views Rendering
  function renderAnnouncementBar() {
    const me = currentUser();
    const uid = me ? me.id : "guest";
    const active = db.announcements.find((a) => a.active && !(a.dismissedBy || []).includes(uid));
    if (!active) return "";
    return `
      <div class="ann-banner ann-${esc(active.level || "info")}">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span>${esc(active.title)}</span>
          ${
            active.linkLabel
              ? `<button class="btn btn-sm" style="background:#fff;color:#111;border:none" data-act="ann-link" data-route="${esc(active.linkRoute || "downloads")}">${esc(active.linkLabel)}</button>`
              : ""
          }
        </div>
        <button class="btn btn-sm" style="background:rgba(0,0,0,0.22);color:#fff;border:none" data-act="dismiss-ann" data-id="${esc(active.id)}">✕</button>
      </div>
    `;
  }

  function renderTopbar() {
    const me = currentUser();
    const dark = document.documentElement.classList.contains("dark");
    return `
      <header class="topbar">
        <div class="topbar-left">
          <button class="icon-btn" data-act="toggle-sidebar" title="Menü">☰</button>
          <a href="#home" class="brand-link" data-act="nav" data-route="home">
            <img src="./lahmacun-logo.png" alt="LahmacunTube Logo" />
            <span class="brand-word"><span class="accent">Lahmacun</span>Tube</span>
          </a>
        </div>

        ${
          db.flags.search
            ? `
          <form class="search-wrap" id="search-form">
            <input class="search-input" id="search-input" value="${esc(ui.searchQuery)}" placeholder="LahmacunTube'da video veya @kanal ara..." />
            <button type="submit" class="search-btn" title="Ara">🔍</button>
          </form>
        `
            : `<div></div>`
        }

        <div class="topbar-right">
          <button class="btn btn-sm hide-sm" data-act="nav" data-route="downloads" title="APK ve EXE İndir">
            📲 APK / EXE
          </button>
          <button class="icon-btn" data-act="toggle-theme" title="Tema Değiştir">${dark ? "☀️" : "🌙"}</button>
          ${
            db.flags.upload
              ? `<button class="btn btn-sm btn-primary" data-act="nav" data-route="upload">➕ <span class="hide-sm">Yükle</span></button>`
              : ""
          }
          ${
            me && isStaff(me)
              ? `<button class="btn btn-sm" style="border-color:var(--mark);color:var(--mark)" data-act="nav" data-route="admin" title="Gekdake Yönetim & Yetki Merkezi">🛡️ <span class="hide-sm">Yetki Paneli</span></button>`
              : ""
          }
          ${
            me
              ? `
                <button class="btn btn-sm" style="padding:2px 10px 2px 4px;border-radius:20px" data-act="open-auth" title="Hesap Değiştir / Çıkış">
                  ${renderAvatar(me, 26)}
                  <span class="hide-sm">${esc(me.displayName)}</span>
                </button>
              `
              : `<button class="btn btn-primary btn-sm" data-act="open-auth">Giriş Yap</button>`
          }
        </div>
      </header>
    `;
  }

  function renderSidebar() {
    const me = currentUser();
    const items = [
      { route: "home", icon: "🏠", label: "Ana Sayfa", show: true },
      { route: "trending", icon: "🔥", label: "Trendler", show: db.flags.feed },
      { route: "snips", icon: "⚡", label: "Snips (Shorts)", show: db.flags.shorts },
      { route: "subscriptions", icon: "📺", label: "Abonelikler", show: db.flags.subscriptions },
      { route: "library", icon: "🕒", label: "Kitaplık & Geçmiş", show: db.flags.engagement },
      { route: "studio", icon: "🎬", label: "İçerik Stüdyosu", show: db.flags.studio },
      { route: "admin", icon: "👑", label: "Yönetim & Yetki", show: me && isStaff(me) },
      { route: "downloads", icon: "📲", label: "APK & EXE İndir", show: true },
    ];
    const subs = me ? db.subscriptions[me.id] || [] : [];
    return `
      <aside class="sidebar ${ui.sidebarCollapsed ? "collapsed" : ""}">
        ${items
          .filter((i) => i.show)
          .map(
            (i) => `
          <button class="nav-item ${ui.route === i.route ? "active" : ""}" data-act="nav" data-route="${i.route}">
            <span>${i.icon}</span>
            <span>${esc(i.label)}</span>
          </button>
        `,
          )
          .join("")}
        <div class="nav-divider"></div>
        <div class="nav-section-title">Öne Çıkan Kanallar</div>
        ${db.users
          .filter((u) => !u.banned)
          .slice(0, 5)
          .map(
            (u) => `
          <button class="nav-item ${ui.route === "channel" && ui.channelHandle === u.username ? "active" : ""}" data-act="open-channel" data-handle="${esc(u.username)}">
            ${renderAvatar(u, 24)}
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">
              ${esc(u.displayName)} ${u.verified || u.username === "gekdake" ? "✓" : ""}
            </span>
          </button>
        `,
          )
          .join("")}
        ${
          subs.length
            ? `<div class="nav-divider"></div><div class="nav-section-title">Abone Olunan (${subs.length})</div>`
            : ""
        }
      </aside>
    `;
  }

  function renderVideoCard(v) {
    const owner = userById(v.ownerId);
    const prog = db.watchProgress[v.id] || 0;
    return `
      <article class="video-card" data-act="watch" data-id="${esc(v.id)}">
        <div class="thumb-wrap">
          <img src="${esc(v.thumb || "./media/t1.jpg")}" alt="${esc(v.title)}" loading="lazy" />
          ${v.featured ? `<span class="featured-pill">📌 Editörün Seçimi</span>` : ""}
          <span class="duration-pill">${v.isShort ? "SNIP · " : ""}${fmtDuration(v.duration)}</span>
          ${prog > 0 ? `<div class="progress-bar-bottom"><span style="width:${Math.min(100, Math.round(prog * 100))}%"></span></div>` : ""}
        </div>
        <div class="video-meta">
          <div data-act="open-channel" data-handle="${esc(owner.username)}">${renderAvatar(owner, 36)}</div>
          <div style="min-width:0;flex:1">
            <h3 class="video-title">${esc(v.title)}</h3>
            <div class="video-sub" data-act="open-channel" data-handle="${esc(owner.username)}">
              <span>${esc(owner.displayName)}</span>
              ${renderBadges(owner)}
            </div>
            <div class="video-sub">
              <span>${fmtViews(v.views)} görüntüleme</span> · <span>${fmtAgo(v.publishedAt)}</span>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function renderHome(trendingOnly = false) {
    if (!db.flags.feed) {
      return `<div class="panel-card">Ana sayfa akışı şu anda özellik bayraklarından kapatılmış. (Ctrl+Shift+S ile açabilirsiniz)</div>`;
    }
    const categories = ["Tümü", "📌 Editörün Seçimi", "Yemek & Lahmacun", "Yazılım", "Eğlence", "Teknoloji", "Oyun"];
    let list = db.videos.filter((v) => !v.removed && v.visibility === "public" && !v.isShort);
    if (ui.searchQuery.trim()) {
      const q = ui.searchQuery.trim().toLowerCase();
      list = db.videos.filter(
        (v) =>
          !v.removed &&
          (v.title.toLowerCase().includes(q) ||
            v.description.toLowerCase().includes(q) ||
            userById(v.ownerId).displayName.toLowerCase().includes(q) ||
            userById(v.ownerId).username.toLowerCase().includes(q)),
      );
    } else if (ui.category === "📌 Editörün Seçimi") {
      list = list.filter((v) => v.featured);
    } else if (ui.category !== "Tümü") {
      list = list.filter((v) => v.category === ui.category);
    }

    if (trendingOnly) {
      list = [...list].sort((a, b) => b.views - a.views);
    } else {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured) || b.publishedAt - a.publishedAt);
    }

    const snips = db.videos.filter((v) => !v.removed && v.isShort);

    return `
      ${
        !trendingOnly
          ? `
        <div class="chips-row">
          ${categories
            .map(
              (c) => `
            <button class="chip ${ui.category === c ? "active" : ""}" data-act="set-cat" data-cat="${esc(c)}">${esc(c)}</button>
          `,
            )
            .join("")}
        </div>
      `
          : `<h2 style="margin:0 0 16px">🔥 Trend Videolar</h2>`
      }

      ${
        ui.searchQuery.trim()
          ? `<div style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between">
               <span><strong>"${esc(ui.searchQuery)}"</strong> için ${list.length} sonuç bulundu</span>
               <button class="btn btn-sm" data-act="clear-search">Aramayı Temizle</button>
             </div>`
          : ""
      }

      ${
        list.length === 0
          ? `<div class="panel-card">Bu filtreye uygun video bulunamadı.</div>`
          : `<div class="video-grid">${list.map(renderVideoCard).join("")}</div>`
      }

      ${
        !trendingOnly && !ui.searchQuery.trim() && db.flags.shorts && snips.length
          ? `
        <section style="margin-top:32px">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
            <h2 style="margin:0;font-size:18px">⚡ Snips (Kısa Dikey Videolar)</h2>
            <button class="btn btn-sm" data-act="nav" data-route="snips">Tümünü İzle →</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:14px">
            ${snips
              .map(
                (s, idx) => `
              <div class="video-card" data-act="open-snip" data-idx="${idx}">
                <div class="thumb-wrap" style="aspect-ratio:9/16">
                  <img src="${esc(s.thumb)}" alt="${esc(s.title)}" />
                  <span class="duration-pill">${fmtViews(s.views)} izlenme</span>
                </div>
                <div style="font-size:13.5px;font-weight:600;line-height:1.3">${esc(s.title)}</div>
              </div>
            `,
              )
              .join("")}
          </div>
        </section>
      `
          : ""
      }
    `;
  }

  function renderWatch() {
    const v = db.videos.find((x) => x.id === ui.watchId) || db.videos[0];
    if (!v || v.removed) {
      return `<div class="panel-card"><h2>🚫 Bu video moderasyon tarafından kaldırılmış.</h2><button class="btn btn-primary" data-act="nav" data-route="home">Ana Sayfaya Dön</button></div>`;
    }
    const owner = userById(v.ownerId);
    const me = currentUser();
    const myReaction = me ? (db.reactions[me.id + ":" + v.id] || null) : null;
    const isSub = me ? (db.subscriptions[me.id] || []).includes(owner.id) : false;
    const vComments = db.comments
      .filter((c) => c.videoId === v.id && !c.removed)
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);
    const upNext = db.videos.filter((x) => x.id !== v.id && !x.removed && !x.isShort).slice(0, 8);

    return `
      <div class="watch-grid ${ui.theater ? "theater" : ""}">
        <div>
          <div class="player-shell">
            <video id="main-video" src="${esc(resolveMediaSrc(v.src))}" poster="${esc(v.thumb)}" controls autoplay playsinline></video>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:center;justify-content:space-between">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button class="btn btn-sm" data-act="toggle-theater">${ui.theater ? "🗗 Normal Görünüm" : "▭ Sinema Modu (T)"}</button>
              <select class="select" style="width:auto;height:28px;padding:0 8px;font-size:12px" id="speed-select">
                <option value="0.5">Hız: 0.5x</option>
                <option value="1" selected>Hız: 1x</option>
                <option value="1.25">Hız: 1.25x</option>
                <option value="1.5">Hız: 1.5x</option>
                <option value="2">Hız: 2x</option>
              </select>
            </div>
            ${
              me && isStaff(me)
                ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                ${
                  hasPerm(me, "feature_videos")
                    ? `<button class="btn btn-sm" style="border-color:var(--mark);color:var(--mark)" data-act="toggle-feature" data-id="${esc(v.id)}">${v.featured ? "📌 Vitrinden Kaldır" : "📌 Vitrine Sabitle"}</button>`
                    : ""
                }
                ${
                  hasPerm(me, "verify_channels") && owner.username !== "gekdake"
                    ? `<button class="btn btn-sm" data-act="quick-verify" data-uid="${esc(owner.id)}">${owner.verified ? "✓ Onayı Kaldır" : "✓ Kanalı Doğrula"}</button>`
                    : ""
                }
                ${
                  hasPerm(me, "manage_roles") && owner.username !== "gekdake"
                    ? `<button class="btn btn-sm" data-act="quick-mod" data-uid="${esc(owner.id)}">${owner.role === "moderator" ? "⚔️ Modluktan Al" : "⚔️ Sahibini Mod Yap"}</button>`
                    : ""
                }
                ${
                  hasPerm(me, "moderate_videos")
                    ? `<button class="btn btn-sm btn-danger" data-act="remove-video" data-id="${esc(v.id)}">🚫 Videoyu Kaldır</button>`
                    : ""
                }
              </div>
            `
                : ""
            }
          </div>

          <h1 style="font-size:20px;margin:12px 0 8px;line-height:1.35">
            ${v.featured ? `<span class="role-tag role-owner" style="font-size:11px;margin-right:6px">📌 VİTRİN</span>` : ""}
            ${esc(v.title)}
          </h1>

          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid var(--divider)">
            <div style="display:flex;align-items:center;gap:12px">
              <div style="cursor:pointer" data-act="open-channel" data-handle="${esc(owner.username)}">${renderAvatar(owner, 42)}</div>
              <div>
                <div style="font-weight:700;font-size:15px;cursor:pointer" data-act="open-channel" data-handle="${esc(owner.username)}">
                  ${esc(owner.displayName)} ${renderBadges(owner)}
                </div>
                <div style="font-size:12px;color:var(--text-2)">${fmtViews(owner.subs)} abone</div>
              </div>
              ${
                !me || me.id !== owner.id
                  ? `<button class="btn ${isSub ? "" : "btn-primary"}" data-act="toggle-sub" data-uid="${esc(owner.id)}">${isSub ? "🔔 Abone Olundu" : "Abone Ol"}</button>`
                  : `<button class="btn" data-act="nav" data-route="studio">Stüdyoda Düzenle</button>`
              }
            </div>

            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <button class="btn ${myReaction === "like" ? "btn-primary" : ""}" data-act="react" data-kind="like" data-id="${esc(v.id)}">👍 ${fmtViews(v.likes)}</button>
              <button class="btn ${myReaction === "dislike" ? "btn-danger" : ""}" data-act="react" data-kind="dislike" data-id="${esc(v.id)}">👎 ${fmtViews(v.dislikes)}</button>
              <button class="btn" data-act="share-video" data-id="${esc(v.id)}">🔗 Paylaş</button>
              <button class="btn" data-act="report-target" data-kind="video" data-id="${esc(v.id)}" data-label="${esc(v.title)}">🚩 Bildir</button>
            </div>
          </div>

          <div class="panel-card" style="margin-top:14px;background:var(--surface-2)">
            <div style="font-size:13px;font-weight:600;margin-bottom:6px">
              ${fmtViews(v.views)} görüntüleme · ${fmtAgo(v.publishedAt)} · Kategori: ${esc(v.category)}
            </div>
            <p style="margin:0;font-size:14px;line-height:1.5;white-space:pre-wrap">${esc(v.description)}</p>
          </div>

          ${
            db.flags.comments
              ? `
            <section style="margin-top:22px">
              <h3 style="margin:0 0 14px;font-size:16px">${vComments.length} Yorum</h3>
              <form id="comment-form" style="display:flex;gap:10px;margin-bottom:20px">
                ${me ? renderAvatar(me, 36) : ""}
                <input class="input" id="comment-input" placeholder="${me ? "Yorum ekleyin..." : "Yorum yazmak için giriş yapın..."}" />
                <button type="submit" class="btn btn-primary">Gönder</button>
              </form>

              <div style="display:flex;flex-direction:column;gap:14px">
                ${vComments
                  .map((c) => {
                    const au = userById(c.authorId);
                    const canModComment = me && (hasPerm(me, "moderate_comments") || me.id === v.ownerId || me.id === c.authorId);
                    return `
                      <div class="panel-card" style="padding:12px 14px">
                        <div style="display:flex;gap:10px;align-items:flex-start">
                          <div style="cursor:pointer" data-act="open-channel" data-handle="${esc(au.username)}">${renderAvatar(au, 34)}</div>
                          <div style="flex:1;min-width:0">
                            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13px">
                              ${c.pinned ? `<span class="role-tag role-owner">📌 SABİTLENDİ</span>` : ""}
                              <strong style="cursor:pointer" data-act="open-channel" data-handle="${esc(au.username)}">@${esc(au.username)}</strong>
                              ${renderBadges(au)}
                              <span style="color:var(--text-2);font-size:12px">${fmtAgo(c.createdAt)}</span>
                            </div>
                            <p style="margin:6px 0 8px;font-size:14px;line-height:1.45">${esc(c.body)}</p>
                            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
                              <button class="btn btn-sm" data-act="like-comment" data-id="${esc(c.id)}">👍 ${c.likes}</button>
                              ${c.hearted ? `<span style="font-size:12px;color:var(--mark);font-weight:700">❤️ İçerik Üreticisi Beğendi</span>` : ""}
                              ${
                                me && (me.id === v.ownerId || hasPerm(me, "moderate_comments"))
                                  ? `<button class="btn btn-sm" data-act="pin-comment" data-id="${esc(c.id)}">${c.pinned ? "Sabitlemeyi Kaldır" : "📌 Sabitle"}</button>
                                     <button class="btn btn-sm" data-act="heart-comment" data-id="${esc(c.id)}">❤️</button>`
                                  : ""
                              }
                              ${
                                me && hasPerm(me, "manage_roles") && au.username !== "gekdake"
                                  ? `<button class="btn btn-sm" style="color:#06b6d4" data-act="quick-mod" data-uid="${esc(au.id)}">${au.role === "moderator" ? "Mod Al" : "⚔️ Mod Yap"}</button>`
                                  : ""
                              }
                              ${
                                me && hasPerm(me, "mute_users") && au.username !== "gekdake"
                                  ? `<button class="btn btn-sm" data-act="quick-mute" data-uid="${esc(au.id)}">🔇 1s Sustur</button>`
                                  : ""
                              }
                              ${
                                canModComment
                                  ? `<button class="btn btn-sm btn-danger" data-act="delete-comment" data-id="${esc(c.id)}">🗑️ Sil</button>`
                                  : `<button class="btn btn-sm" data-act="report-target" data-kind="comment" data-id="${esc(c.id)}" data-label="@${esc(au.username)}: ${esc(c.body.slice(0, 40))}">🚩 Bildir</button>`
                              }
                            </div>
                          </div>
                        </div>
                      </div>
                    `;
                  })
                  .join("")}
              </div>
            </section>
          `
              : ""
          }
        </div>

        <div>
          <h3 style="margin:0 0 12px;font-size:15px">Sıradaki Videolar</h3>
          <div style="display:flex;flex-direction:column;gap:12px">
            ${upNext
              .map((u) => {
                const uo = userById(u.ownerId);
                return `
                  <div style="display:flex;gap:10px;cursor:pointer" data-act="watch" data-id="${esc(u.id)}">
                    <div class="thumb-wrap" style="width:160px;flex-shrink:0;border-radius:8px">
                      <img src="${esc(u.thumb)}" alt="${esc(u.title)}" />
                      <span class="duration-pill">${fmtDuration(u.duration)}</span>
                    </div>
                    <div style="min-width:0">
                      <div style="font-size:13.5px;font-weight:600;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(u.title)}</div>
                      <div style="font-size:12px;color:var(--text-2);margin-top:4px">${esc(uo.displayName)} ${uo.verified || uo.username === "gekdake" ? "✓" : ""}</div>
                      <div style="font-size:11.5px;color:var(--text-2)">${fmtViews(u.views)} izlenme</div>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>
      </div>
    `;
  }

  function renderSnips() {
    const snips = db.videos.filter((v) => !v.removed && v.isShort);
    if (!snips.length) return `<div class="panel-card">Henüz Snip yüklenmemiş.</div>`;
    const idx = ((ui.snipIndex % snips.length) + snips.length) % snips.length;
    const s = snips[idx];
    const owner = userById(s.ownerId);
    return `
      <div style="display:flex;flex-direction:column;align-items:center;gap:14px">
        <div class="snip-stage">
          <video src="${esc(resolveMediaSrc(s.src))}" poster="${esc(s.thumb)}" autoplay loop controls playsinline></video>
          <div style="position:absolute;left:12px;right:70px;bottom:52px;color:#fff;text-shadow:0 2px 6px rgba(0,0,0,0.9);pointer-events:none">
            <div style="font-weight:700;font-size:14px">@${esc(owner.username)} ${owner.verified || owner.username === "gekdake" ? "✓" : ""}</div>
            <div style="font-size:13px;margin-top:4px">${esc(s.title)}</div>
          </div>
          <div style="position:absolute;right:10px;bottom:64px;display:flex;flex-direction:column;gap:10px">
            <button class="btn btn-sm" style="background:rgba(0,0,0,0.65);color:#fff;border:none" data-act="react" data-kind="like" data-id="${esc(s.id)}">👍 ${fmtViews(s.likes)}</button>
            <button class="btn btn-sm" style="background:rgba(0,0,0,0.65);color:#fff;border:none" data-act="watch" data-id="${esc(s.id)}">💬 Yorum</button>
          </div>
        </div>
        <div style="display:flex;gap:10px">
          <button class="btn" data-act="step-snip" data-dir="-1">⬆ Önceki Snip</button>
          <span style="align-self:center;font-size:13px;color:var(--text-2)">${idx + 1} / ${snips.length}</span>
          <button class="btn btn-primary" data-act="step-snip" data-dir="1">⬇ Sonraki Snip</button>
        </div>
      </div>
    `;
  }

  function renderChannel() {
    const ch = db.users.find((u) => u.username.toLowerCase() === ui.channelHandle.toLowerCase()) || db.users[0];
    const me = currentUser();
    const isSub = me ? (db.subscriptions[me.id] || []).includes(ch.id) : false;
    const chVideos = db.videos.filter((v) => !v.removed && v.ownerId === ch.id);
    return `
      <div>
        <div style="height:150px;border-radius:12px;background:linear-gradient(120deg,#7c2d12,#d9480f,#f59e0b);display:flex;align-items:flex-end;padding:18px;color:#fff">
          <div style="font-size:22px;font-weight:800;text-shadow:0 2px 8px rgba(0,0,0,0.45)">@${esc(ch.username)} · LahmacunTube Kanalı</div>
        </div>
        <div class="panel-card" style="margin-top:14px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:16px">
          <div style="display:flex;align-items:center;gap:16px">
            ${renderAvatar(ch, 68)}
            <div>
              <h1 style="margin:0;font-size:22px">${esc(ch.displayName)} ${renderBadges(ch)}</h1>
              <div style="font-size:13px;color:var(--text-2);margin-top:4px">@${esc(ch.username)} · ${fmtViews(ch.subs)} abone · ${chVideos.length} video</div>
              <p style="margin:6px 0 0;font-size:13.5px;color:var(--text-2)">${esc(ch.bio)}</p>
            </div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${
              !me || me.id !== ch.id
                ? `<button class="btn ${isSub ? "" : "btn-primary"}" data-act="toggle-sub" data-uid="${esc(ch.id)}">${isSub ? "🔔 Abone Olundu" : "Abone Ol"}</button>`
                : `<button class="btn" data-act="nav" data-route="studio">Kanalı Düzenle</button>`
            }
            ${
              me && isStaff(me) && hasPerm(me, "manage_roles") && ch.username !== "gekdake"
                ? `<button class="btn" style="border-color:var(--mark);color:var(--mark)" data-act="edit-user-in-admin" data-uid="${esc(ch.id)}">🛡️ Yetki & Rol Düzenle</button>`
                : ""
            }
          </div>
        </div>
        <h3 style="margin:20px 0 12px">Yüklenen Videolar (${chVideos.length})</h3>
        ${
          chVideos.length
            ? `<div class="video-grid">${chVideos.map(renderVideoCard).join("")}</div>`
            : `<div class="panel-card">Bu kanalda henüz video yok.</div>`
        }
      </div>
    `;
  }

  function renderUpload() {
    const me = currentUser();
    if (!me) {
      return `<div class="panel-card"><h2>Video Yüklemek İçin Giriş Yapın</h2><p style="color:var(--text-2)">Bilgisayarınızdan veya telefonunuzdan MP4/WebM video yüklemek için Google veya LahmacunTube hesabınızla giriş yapın.</p><button class="btn btn-primary" data-act="open-auth">Giriş Yap</button></div>`;
    }
    return `
      <div class="panel-card" style="max-width:720px;margin:0 auto">
        <h2 style="margin-top:0">➕ Yeni Video veya Snip Yükle</h2>
        <p style="font-size:13px;color:var(--text-2)">Cihazınızdan bir <code>.mp4</code> / <code>.webm</code> dosyası seçebilir veya hazır örnek akışla anında yayınlayabilirsiniz. Yüklediğiniz videolar tarayıcı veritabanına (IndexedDB) kalıcı olarak kaydedilir.</p>
        <form id="upload-form" style="display:flex;flex-direction:column;gap:14px;margin-top:16px">
          <div>
            <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Video Dosyası (İsteğe Bağlı - MP4 / WebM / MOV)</label>
            <input type="file" id="up-file" accept="video/*" class="input" />
          </div>
          <div>
            <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Özel Kapak Görseli / Thumbnail (İsteğe Bağlı)</label>
            <input type="file" id="up-thumb" accept="image/*" class="input" />
          </div>
          <div>
            <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Video Başlığı *</label>
            <input type="text" id="up-title" required maxlength="100" placeholder="Örn: Evde Taş Fırın Tadında Lahmacun Denedim!" class="input" />
          </div>
          <div>
            <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Açıklama</label>
            <textarea id="up-desc" rows="3" placeholder="Videonuz hakkında detaylar..." class="textarea"></textarea>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
            <div>
              <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Kategori</label>
              <select id="up-cat" class="select">
                <option>Yemek & Lahmacun</option>
                <option>Eğlence</option>
                <option>Yazılım</option>
                <option>Oyun</option>
                <option>Teknoloji</option>
              </select>
            </div>
            <div>
              <label style="font-size:13px;font-weight:600;display:block;margin-bottom:4px">Format</label>
              <select id="up-short" class="select">
                <option value="no">Standart Yatay Video (16:9)</option>
                <option value="yes">Snips Dikey Kısa Video (9:16)</option>
              </select>
            </div>
          </div>
          <button type="submit" class="btn btn-primary" style="height:42px;font-size:14px">🚀 Şimdi Yayınla</button>
        </form>
      </div>
    `;
  }

  function renderStudio() {
    const me = currentUser();
    if (!me) {
      return `<div class="panel-card"><h2>İçerik Stüdyosu</h2><p>Kanal istatistiklerinizi ve videolarınızı yönetmek için giriş yapın.</p><button class="btn btn-primary" data-act="open-auth">Giriş Yap</button></div>`;
    }
    const myVids = db.videos.filter((v) => v.ownerId === me.id && !v.removed);
    const totalViews = myVids.reduce((s, v) => s + v.views, 0);
    const totalLikes = myVids.reduce((s, v) => s + v.likes, 0);
    return `
      <div style="display:flex;flex-direction:column;gap:18px">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px">
          <h2 style="margin:0">🎬 LahmacunTube İçerik Stüdyosu (@${esc(me.username)})</h2>
          <button class="btn btn-primary" data-act="nav" data-route="upload">➕ Yeni Video Yükle</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px">
          <div class="panel-card"><div style="color:var(--text-2);font-size:12px">Toplam Görüntüleme</div><div style="font-size:26px;font-weight:800;margin-top:4px">${fmtViews(totalViews)}</div></div>
          <div class="panel-card"><div style="color:var(--text-2);font-size:12px">Abone Sayısı</div><div style="font-size:26px;font-weight:800;margin-top:4px">${fmtViews(me.subs)}</div></div>
          <div class="panel-card"><div style="color:var(--text-2);font-size:12px">Toplam Beğeni</div><div style="font-size:26px;font-weight:800;margin-top:4px">${fmtViews(totalLikes)}</div></div>
          <div class="panel-card"><div style="color:var(--text-2);font-size:12px">Yayınlanan Video</div><div style="font-size:26px;font-weight:800;margin-top:4px">${myVids.length}</div></div>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0">Kanal Bilgilerini Düzenle</h3>
          <form id="studio-profile-form" style="display:grid;gap:12px;grid-template-columns:1fr 1fr">
            <div>
              <label style="font-size:12px;color:var(--text-2)">Görünen Kanal Adı</label>
              <input class="input" id="st-name" value="${esc(me.displayName)}" required />
            </div>
            <div>
              <label style="font-size:12px;color:var(--text-2)">Kanal Açıklaması / Bio</label>
              <input class="input" id="st-bio" value="${esc(me.bio)}" />
            </div>
            <div style="grid-column:1/-1">
              <button type="submit" class="btn btn-primary btn-sm">Kanal Bilgilerini Kaydet</button>
            </div>
          </form>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0">Videolarım (${myVids.length})</h3>
          ${
            myVids.length === 0
              ? `<p style="color:var(--text-2)">Henüz yüklediğiniz video yok.</p>`
              : myVids
                  .map(
                    (v) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--divider)">
                  <div style="display:flex;align-items:center;gap:12px;min-width:0;cursor:pointer" data-act="watch" data-id="${esc(v.id)}">
                    <img src="${esc(v.thumb)}" alt="" style="width:96px;height:54px;object-fit:cover;border-radius:6px" />
                    <div style="min-width:0">
                      <div style="font-weight:600;font-size:14px">${esc(v.title)}</div>
                      <div style="font-size:12px;color:var(--text-2)">${fmtViews(v.views)} izlenme · 👍 ${v.likes}</div>
                    </div>
                  </div>
                  <button class="btn btn-sm btn-danger" data-act="remove-video" data-id="${esc(v.id)}">Sil</button>
                </div>
              `,
                  )
                  .join("")
          }
        </div>
      </div>
    `;
  }

  function renderAdmin() {
    const me = currentUser();
    if (!me || !isStaff(me)) {
      return `<div class="panel-card"><h2>🔒 Yetkisiz Erişim</h2><p>Yönetim ve Yetki Merkezini görüntülemek için Kurucu (<strong>@gekdake</strong>), Admin veya Moderatör hesabıyla giriş yapmalısınız.</p><button class="btn btn-primary" data-act="open-auth">Gekdake Olarak Giriş Yap</button></div>`;
    }

    const tabs = [
      { id: "users", label: "👥 Kullanıcılar, Mod & Yetki Verme" },
      { id: "announcements", label: "📢 Duyurular & Vitrin" },
      { id: "reports", label: `🚩 Raporlar (${db.reports.filter((r) => r.status === "open").length})` },
      { id: "words", label: "🚫 Yasaklı Kelimeler" },
      { id: "log", label: "📜 Mod Kayıtları" },
      { id: "flags", label: "🎛️ Özellik Bayrakları" },
      { id: "oauth", label: "🔑 Google OAuth & API" },
    ];

    let bodyHtml = "";

    if (ui.adminTab === "users") {
      const target = db.users.find((u) => u.id === ui.selectedAdminUserId) || db.users[0];
      const targetRole = effectiveRole(target);
      const targetPerms = effectivePerms(target);
      const isTargetFounder = target.username.toLowerCase() === "gekdake";

      bodyHtml = `
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:16px">
          <div style="font-size:13.5px;color:var(--text-2)">
            Giriş yapan yetkili: <strong>@${esc(me.username)}</strong> ${renderBadges(me)} — Üyeleri tek tıkla <strong>Moderatör / Admin / VIP</strong> yapabilir ve 10 özel yetkiyi tek tek açıp kapatabilirsiniz.
          </div>
          ${
            hasPerm(me, "manage_roles")
              ? `<button class="btn btn-primary btn-sm" data-act="open-new-user">➕ Yeni Üye / Moderatör Ekle</button>`
              : ""
          }
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(310px,1fr));gap:18px">
          <div class="panel-card">
            <h3 style="margin:0 0 12px;font-size:15px">Tüm Kullanıcılar (${db.users.length})</h3>
            <div style="display:flex;flex-direction:column;gap:6px;max-height:520px;overflow-y:auto">
              ${db.users
                .map((u) => {
                  const active = u.id === target.id;
                  return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px;border-radius:8px;cursor:pointer;background:${active ? "var(--hover)" : "transparent"};border:1px solid ${active ? "var(--mark)" : "var(--divider)"}" data-act="select-admin-user" data-uid="${esc(u.id)}">
                      <div style="display:flex;align-items:center;gap:10px;min-width:0">
                        ${renderAvatar(u, 34)}
                        <div style="min-width:0">
                          <div style="font-weight:600;font-size:13.5px">${esc(u.displayName)} ${renderBadges(u)}</div>
                          <div style="font-size:12px;color:var(--text-2)">
                            @${esc(u.username)}
                            ${u.banned ? `<span style="color:var(--danger);font-weight:700"> · BANLI</span>` : ""}
                            ${u.mutedUntil && u.mutedUntil > Date.now() ? `<span style="color:var(--warn);font-weight:700"> · SUSTURULDU</span>` : ""}
                          </div>
                        </div>
                      </div>
                      <span style="font-size:12px;color:var(--link)">Seç →</span>
                    </div>
                  `;
                })
                .join("")}
            </div>
          </div>

          <div class="panel-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:12px;border-bottom:1px solid var(--divider)">
              <div style="display:flex;align-items:center;gap:12px">
                ${renderAvatar(target, 46)}
                <div>
                  <h3 style="margin:0;font-size:17px">${esc(target.displayName)} ${renderBadges(target)}</h3>
                  <div style="font-size:12.5px;color:var(--text-2)">@${esc(target.username)} · Uyarı (Strike): ${target.strikes || 0}/3</div>
                </div>
              </div>
              ${isTargetFounder ? `<span class="role-tag role-owner">🔒 KORUMALI KURUCU</span>` : ""}
            </div>

            ${
              isTargetFounder
                ? `
              <div style="margin-top:16px;padding:14px;border-radius:8px;background:var(--surface-2);font-size:13.5px;line-height:1.5">
                👑 <strong>@Gekdake</strong> LahmacunTube'un Kurucu Süper Admin hesabıdır. Tüm 10 yönetim ve moderasyon yetkisi kalıcı olarak açıktır; hiçbir yönetici Gekdake'nin yetkisini alamaz, susturamaz veya banlayamaz.
              </div>
            `
                : !hasPerm(me, "manage_roles")
                  ? `<p style="margin-top:14px;color:var(--text-2)">Rol değiştirme yetkiniz (<code>manage_roles</code>) bulunmuyor.</p>`
                  : `
              <div style="margin-top:14px">
                <div style="font-size:12.5px;font-weight:700;margin-bottom:8px">Hızlı Rol Ata</div>
                <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
                  ${["admin", "moderator", "vip", "user"]
                    .map(
                      (r) => `
                    <button class="btn btn-sm ${targetRole === r ? "btn-primary" : ""}" data-act="set-user-role" data-uid="${esc(target.id)}" data-role="${r}">
                      ${ROLE_META[r].short}
                    </button>
                  `,
                    )
                    .join("")}
                </div>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px">
                <label style="display:flex;align-items:center;gap:8px;padding:9px 12px;border:1px solid var(--divider);border-radius:6px;font-size:13px;cursor:pointer">
                  <input type="checkbox" ${target.verified ? "checked" : ""} data-act="toggle-user-verified" data-uid="${esc(target.id)}" />
                  <span>Doğrulanmış Rozet (✓)</span>
                </label>
                <div style="display:flex;gap:6px">
                  <input class="input" id="custom-title-input" value="${esc(target.customTitle || "")}" maxlength="32" placeholder="Özel Ünvan (Örn: Baş Mod)" />
                  <button class="btn btn-sm btn-primary" data-act="save-custom-title" data-uid="${esc(target.id)}">Kaydet</button>
                </div>
              </div>

              <div style="margin-top:16px">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                  <span style="font-size:12.5px;font-weight:700">Kişiye Özel Yetki Kutucukları (${targetPerms.length}/10)</span>
                  <div style="display:flex;gap:8px">
                    <button class="btn btn-sm" data-act="grant-all-perms" data-uid="${esc(target.id)}">Tümünü Ver</button>
                    <button class="btn btn-sm" data-act="clear-all-perms" data-uid="${esc(target.id)}">Sıfırla</button>
                  </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:8px">
                  ${PERMISSIONS.map((p) => {
                    const checked = targetPerms.includes(p.key);
                    return `
                      <label style="display:flex;align-items:flex-start;gap:8px;padding:8px 10px;border:1px solid var(--divider);border-radius:6px;cursor:pointer;background:${checked ? "rgba(217,72,15,0.06)" : "transparent"}">
                        <input type="checkbox" ${checked ? "checked" : ""} ${targetRole === "admin" ? "disabled" : ""} data-act="toggle-user-perm" data-uid="${esc(target.id)}" data-perm="${p.key}" style="margin-top:3px" />
                        <span>
                          <strong style="display:block;font-size:12.5px">${esc(p.title)}</strong>
                          <span style="font-size:11px;color:var(--text-2)">${esc(p.desc)}</span>
                        </span>
                      </label>
                    `;
                  }).join("")}
                </div>
              </div>

              <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--divider);display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between">
                <div style="display:flex;flex-wrap:wrap;gap:6px">
                  <button class="btn btn-sm" data-act="mute-user" data-uid="${esc(target.id)}" data-mins="60">🔇 1 Saat Sustur</button>
                  <button class="btn btn-sm" data-act="mute-user" data-uid="${esc(target.id)}" data-mins="0">🔊 Susturma Aç</button>
                  <button class="btn btn-sm" data-act="strike-user" data-uid="${esc(target.id)}">⚠️ Uyarı (+1)</button>
                  <button class="btn btn-sm" data-act="clear-strikes" data-uid="${esc(target.id)}">Uyarı Sıfırla</button>
                </div>
                <button class="btn btn-sm btn-danger" data-act="toggle-ban" data-uid="${esc(target.id)}">
                  ${target.banned ? "✅ Banı Kaldır" : "🚫 Kullanıcıyı Banla"}
                </button>
              </div>
            `
            }
          </div>
        </div>
      `;
    } else if (ui.adminTab === "announcements") {
      bodyHtml = `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:18px">
          <div class="panel-card">
            <h3 style="margin-top:0">📢 Site Geneli Canlı Duyuru Yayınla</h3>
            <form id="ann-form" style="display:flex;flex-direction:column;gap:10px">
              <input class="input" id="ann-title" required maxlength="140" placeholder="Duyuru metni (Örn: Bu akşam 21:00'de canlı yayın var!)" />
              <select class="select" id="ann-level">
                <option value="celebration">🔥 Turuncu Kutlama Bandı</option>
                <option value="info">📢 Mavi Bilgi Bandı</option>
                <option value="warning">⚠️ Sarı Uyarı Bandı</option>
                <option value="urgent">🚨 Kırmızı Acil Duyuru</option>
              </select>
              <button type="submit" class="btn btn-primary">Duyuruyu Yayınla</button>
            </form>
            <div style="margin-top:16px;display:flex;flex-direction:column;gap:8px">
              ${db.announcements
                .map(
                  (a) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px;border:1px solid var(--divider);border-radius:8px">
                  <span style="font-size:13px">${a.active ? "🟢" : "⚪"} ${esc(a.title)}</span>
                  <button class="btn btn-sm btn-danger" data-act="del-ann" data-id="${esc(a.id)}">Sil</button>
                </div>
              `,
                )
                .join("")}
            </div>
          </div>

          <div class="panel-card">
            <h3 style="margin-top:0">📌 Ana Sayfa Vitrin (Editörün Seçimi) Videoları</h3>
            <div style="display:flex;flex-direction:column;gap:8px">
              ${db.videos
                .filter((v) => !v.removed && !v.isShort)
                .map(
                  (v) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px;border:1px solid var(--divider);border-radius:8px">
                  <span style="font-size:13px;font-weight:500">${v.featured ? "📌 " : ""}${esc(v.title)}</span>
                  <button class="btn btn-sm ${v.featured ? "btn-primary" : ""}" data-act="toggle-feature" data-id="${esc(v.id)}">
                    ${v.featured ? "Vitrinde" : "Sabitle"}
                  </button>
                </div>
              `,
                )
                .join("")}
            </div>
          </div>
        </div>
      `;
    } else if (ui.adminTab === "reports") {
      const open = db.reports.filter((r) => r.status === "open");
      bodyHtml = `
        <div class="panel-card">
          <h3 style="margin-top:0">🚩 Açık Rapor Kuyruğu (${open.length})</h3>
          ${
            open.length === 0
              ? `<p style="color:var(--text-2)">Harika! İncelenecek açık rapor bulunmuyor.</p>`
              : open
                  .map(
                    (r) => `
                <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid var(--divider)">
                  <div>
                    <div style="font-weight:600;font-size:14px">[${esc(r.targetKind.toUpperCase())}] ${esc(r.targetLabel)}</div>
                    <div style="font-size:12.5px;color:var(--text-2)">Sebep: ${esc(r.reason)} · ${fmtAgo(r.createdAt)}</div>
                  </div>
                  <div style="display:flex;gap:8px">
                    <button class="btn btn-sm" data-act="resolve-report" data-id="${esc(r.id)}" data-mode="dismiss">Reddet (Temiz)</button>
                    <button class="btn btn-sm btn-danger" data-act="resolve-report" data-id="${esc(r.id)}" data-mode="remove">İçeriği Kaldır</button>
                  </div>
                </div>
              `,
                  )
                  .join("")
          }
        </div>
      `;
    } else if (ui.adminTab === "words") {
      bodyHtml = `
        <div class="panel-card" style="max-width:640px">
          <h3 style="margin-top:0">🚫 Otomatik Moderasyon Yasaklı Kelimeler</h3>
          <p style="font-size:13px;color:var(--text-2)">Bu kelimeleri içeren yeni yorumlar ve video başlıkları otomatik olarak engellenir.</p>
          <form id="word-form" style="display:flex;gap:8px;margin-bottom:14px">
            <input class="input" id="word-input" required placeholder="Yasaklı kelime ekle..." />
            <button type="submit" class="btn btn-primary">Ekle</button>
          </form>
          <div style="display:flex;flex-wrap:wrap;gap:8px">
            ${db.blockedWords
              .map(
                (w) => `
              <span class="chip">${esc(w)} <button style="border:none;background:none;color:var(--danger);font-weight:700" data-act="del-word" data-word="${esc(w)}">✕</button></span>
            `,
              )
              .join("")}
          </div>
        </div>
      `;
    } else if (ui.adminTab === "log") {
      bodyHtml = `
        <div class="panel-card">
          <h3 style="margin-top:0">📜 Moderasyon & Yetki Denetim Kayıtları (${db.modLog.length})</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${db.modLog
              .map(
                (l) => `
              <div style="padding:10px;border-bottom:1px solid var(--divider);font-size:13px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap">
                <span><strong>@${esc(l.actor)}</strong> → <span style="color:var(--mark);font-weight:600">${esc(l.action)}</span> (${esc(l.target)}) ${l.reason ? `— <em>${esc(l.reason)}</em>` : ""}</span>
                <span style="color:var(--text-2);font-size:12px">${fmtAgo(l.createdAt)}</span>
              </div>
            `,
              )
              .join("")}
          </div>
        </div>
      `;
    } else if (ui.adminTab === "flags") {
      bodyHtml = `
        <div class="panel-card" style="max-width:680px">
          <h3 style="margin-top:0">🎛️ Özellik Bayrakları (Feature Flags) & Bakım Modu</h3>
          <p style="font-size:13px;color:var(--text-2)">İstediğiniz modülü anında açıp kapatabilirsiniz. Kısayol: <code>Ctrl + Shift + S</code></p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;margin-top:12px">
            ${Object.keys(db.flags)
              .map(
                (k) => `
              <label style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--divider);border-radius:8px;cursor:pointer">
                <span style="font-weight:600;font-size:13px">${esc(k.toUpperCase())}</span>
                <input type="checkbox" ${db.flags[k] ? "checked" : ""} data-act="toggle-flag" data-flag="${esc(k)}" />
              </label>
            `,
              )
              .join("")}
          </div>
        </div>
      `;
    } else if (ui.adminTab === "oauth") {
      bodyHtml = `
        <div class="panel-card" style="max-width:680px">
          <h3 style="margin-top:0">🔑 Google OAuth 2.0 & Supabase Bulut Bağlantısı</h3>
          <p style="font-size:13px;color:var(--text-2);line-height:1.5">
            LahmacunTube kutudan çıktığı anda yerel kalıcı depolama ve hızlı Google hesap seçici ile tam çalışır. Gerçek Google Cloud OAuth penceresini (<code>accounts.google.com</code>) veya kendi Supabase veritabanınızı bağlamak için anahtarlarınızı aşağıya yapıştırıp kaydedebilirsiniz:
          </p>
          <form id="oauth-form" style="display:flex;flex-direction:column;gap:12px;margin-top:14px">
            <div>
              <label style="font-size:12.5px;font-weight:600;display:block;margin-bottom:4px">Google OAuth Web Client ID (<code>xxx.apps.googleusercontent.com</code>)</label>
              <input class="input" id="cfg-google" value="${esc(db.oauthConfig.googleClientId)}" placeholder="1234567890-abcdefg.apps.googleusercontent.com" />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:600;display:block;margin-bottom:4px">Supabase Project URL (İsteğe Bağlı)</label>
              <input class="input" id="cfg-sb-url" value="${esc(db.oauthConfig.supabaseUrl)}" placeholder="https://projeniz.supabase.co" />
            </div>
            <div>
              <label style="font-size:12.5px;font-weight:600;display:block;margin-bottom:4px">Supabase Publishable Key (İsteğe Bağlı)</label>
              <input class="input" id="cfg-sb-key" value="${esc(db.oauthConfig.supabasePublishableKey)}" placeholder="sb_publishable_..." />
            </div>
            <div style="display:flex;gap:10px">
              <button type="submit" class="btn btn-primary">Anahtarları Kaydet & Aktifleştir</button>
              <button type="button" class="btn" data-act="reset-demo-data">Varsayılan Verileri Sıfırla</button>
            </div>
          </form>
        </div>
      `;
    }

    return `
      <div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
          <img src="./lahmacun-logo.png" alt="" style="width:36px;height:36px" />
          <h1 style="margin:0;font-size:22px">LahmacunTube Yönetim & Yetki Merkezi</h1>
        </div>
        <div class="tabs-bar">
          ${tabs
            .map(
              (t) => `
            <button class="tab-btn ${ui.adminTab === t.id ? "active" : ""}" data-act="set-admin-tab" data-tab="${t.id}">${t.label}</button>
          `,
            )
            .join("")}
        </div>
        ${bodyHtml}
      </div>
    `;
  }

  function renderDownloads() {
    return `
      <div style="max-width:860px;margin:0 auto;display:flex;flex-direction:column;gap:18px">
        <div class="panel-card" style="display:flex;flex-wrap:wrap;align-items:center;gap:18px">
          <img src="./lahmacun-512.png" alt="LahmacunTube" style="width:92px;height:92px;object-fit:contain" />
          <div style="flex:1;min-width:240px">
            <h1 style="margin:0;font-size:24px">📲 LahmacunTube Masaüstü (.EXE) & Mobil (.APK)</h1>
            <p style="margin:6px 0 0;color:var(--text-2);font-size:14px;line-height:1.5">
              LahmacunTube'u Windows bilgisayarınızda yerel uygulama (<strong>.EXE</strong>) veya Android telefonunuzda mobil uygulama (<strong>.APK</strong>) olarak hemen indirip kullanabilirsiniz!
            </p>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px">
          <div class="panel-card">
            <h2 style="margin-top:0">💻 Windows Masaüstü Sürümü (.EXE)</h2>
            <p style="font-size:13.5px;color:var(--text-2);line-height:1.5">
              Özel Lahmacun ikonlu, yerel Windows masaüstü uygulaması (Windows 10 / 11 64-bit). Kurulum gerektirmez, çift tıklayıp anında açılır.
            </p>
            <a class="btn btn-primary" style="width:100%;margin-top:10px" href="${RELEASE_BASE}/LahmacunTube.exe" target="_blank" rel="noopener">
              ⬇️ LahmacunTube.exe İndir (Windows)
            </a>
          </div>

          <div class="panel-card">
            <h2 style="margin-top:0">🤖 Android Mobil Sürümü (.APK)</h2>
            <p style="font-size:13.5px;color:var(--text-2);line-height:1.5">
              Özel Lahmacun uygulama ikonlu, imzalı Android paketi (Android 8.0+). Snips dikey akış, tam ekran video ve video yükleme destekli.
            </p>
            <a class="btn btn-primary" style="width:100%;margin-top:10px" href="${RELEASE_BASE}/LahmacunTube.apk" target="_blank" rel="noopener">
              ⬇️ LahmacunTube.apk İndir (Android)
            </a>
          </div>
        </div>

        <div class="panel-card">
          <h3 style="margin-top:0">🔗 GitHub Kaynak Kodları & Sürümler</h3>
          <p style="font-size:13.5px;color:var(--text-2)">
            Projenin tam kaynak kodu (Next.js 16 + Supabase SQL + Android Studio + Windows .NET masaüstü projeleri):
            <a href="https://github.com/ormanabi/LahmacunTube" target="_blank" rel="noopener" style="color:var(--link);font-weight:600">github.com/ormanabi/LahmacunTube</a>
          </p>
        </div>
      </div>
    `;
  }

  function renderSimpleList(title, videos) {
    return `
      <div>
        <h2 style="margin:0 0 16px">${esc(title)}</h2>
        ${
          videos.length
            ? `<div class="video-grid">${videos.map(renderVideoCard).join("")}</div>`
            : `<div class="panel-card">Henüz burada gösterilecek video yok.</div>`
        }
      </div>
    `;
  }

  function renderModals() {
    if (!ui.modal) return "";
    const me = currentUser();

    if (ui.modal === "auth") {
      return `
        <div class="modal-backdrop" data-act="close-modal-bg">
          <div class="modal-card">
            <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:8px">
              <img src="./lahmacun-logo.png" alt="" style="width:40px;height:40px" />
              <span class="brand-word" style="font-size:24px"><span class="accent">Lahmacun</span>Tube</span>
            </div>
            <p style="text-align:center;color:var(--text-2);font-size:13.5px;margin:0 0 16px">Google hesabınızla veya kullanıcı adınızla bağlanın</p>

            <button class="btn" style="width:100%;height:42px;justify-content:center;gap:10px;margin-bottom:14px;font-size:14px" data-act="google-login">
              <span style="font-weight:900;color:#4285F4">G</span> Google ile Giriş Yap
            </button>

            <div style="font-size:12px;font-weight:700;color:var(--text-2);margin:10px 0 8px">HIZLI HESAP GEÇİŞİ</div>
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:14px">
              ${db.users
                .filter((u) => !u.banned)
                .slice(0, 4)
                .map(
                  (u) => `
                <button class="btn" style="justify-content:space-between;height:40px;border-radius:8px" data-act="switch-user" data-uid="${esc(u.id)}">
                  <span style="display:flex;align-items:center;gap:8px">${renderAvatar(u, 24)} <strong>${esc(u.displayName)}</strong> (@${esc(u.username)})</span>
                  ${renderBadges(u)}
                </button>
              `,
                )
                .join("")}
            </div>

            <form id="custom-login-form" style="border-top:1px solid var(--divider);padding-top:12px;display:flex;flex-direction:column;gap:8px">
              <div style="font-size:12px;font-weight:700;color:var(--text-2)">YENİ HESAP OLUŞTUR / KULLANICI ADI İLE GİR</div>
              <input class="input" id="login-username" required placeholder="Kullanıcı adı (örn: gekdake veya yeni_isim)" />
              <input class="input" id="login-display" placeholder="Görünen İsim (İsteğe bağlı)" />
              <button type="submit" class="btn btn-primary">Devam Et</button>
            </form>

            <div style="display:flex;justify-content:space-between;margin-top:12px">
              ${me ? `<button class="btn btn-sm btn-danger" data-act="logout">Çıkış Yap</button>` : `<span></span>`}
              <button class="btn btn-sm" data-act="close-modal">Kapat</button>
            </div>
          </div>
        </div>
      `;
    }

    if (ui.modal === "googlePicker") {
      return `
        <div class="modal-backdrop" data-act="close-modal-bg">
          <div class="modal-card">
            <h3 style="margin-top:0">Google Hesabı ile LahmacunTube'a Giriş</h3>
            <p style="font-size:13px;color:var(--text-2)">Devam etmek istediğiniz Google hesabını seçin veya e-posta adresinizi yazın:</p>
            <div style="display:flex;flex-direction:column;gap:8px;margin:14px 0">
              <button class="btn" style="justify-content:flex-start;height:46px;border-radius:8px" data-act="pick-google" data-email="gekdake@example.com" data-name="Gekdake" data-user="gekdake">
                👑 <strong>Gekdake</strong> &nbsp;<span style="color:var(--text-2);font-size:12px">(Kurucu Admin Hesabı)</span>
              </button>
              <button class="btn" style="justify-content:flex-start;height:46px;border-radius:8px" data-act="pick-google" data-email="kod@example.com" data-name="Kod Atölyesi" data-user="kod_atolyesi">
                ⭐ <strong>Kod Atölyesi</strong> &nbsp;<span style="color:var(--text-2);font-size:12px">(Google Hesabı)</span>
              </button>
            </div>
            <form id="google-custom-form" style="display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--divider);padding-top:12px">
              <input class="input" id="g-name" required placeholder="Ad Soyad veya Kanal Adı" />
              <input class="input" id="g-email" type="email" required placeholder="ornek@example.com" />
              <button type="submit" class="btn btn-primary">Google Hesabı ile Bağlan</button>
            </form>
            <div style="margin-top:10px;text-align:right">
              <button class="btn btn-sm" data-act="close-modal">İptal</button>
            </div>
          </div>
        </div>
      `;
    }

    if (ui.modal === "newUser") {
      return `
        <div class="modal-backdrop" data-act="close-modal-bg">
          <div class="modal-card">
            <h3 style="margin-top:0">➕ Yeni Üye / Moderatör Oluştur</h3>
            <form id="new-user-form" style="display:flex;flex-direction:column;gap:10px">
              <input class="input" id="nu-username" required placeholder="Kullanıcı adı (örn: mod_ahmet)" />
              <input class="input" id="nu-display" required placeholder="Görünen Ad (örn: Ahmet)" />
              <select class="select" id="nu-role">
                <option value="moderator">⚔️ Moderatör</option>
                <option value="admin">🛡️ Admin</option>
                <option value="vip">⭐ VIP Üye</option>
                <option value="user">👤 Standart Üye</option>
              </select>
              <input class="input" id="nu-title" placeholder="Özel Ünvan (örn: Gece Moderatörü)" />
              <label style="display:flex;align-items:center;gap:8px;font-size:13px">
                <input type="checkbox" id="nu-verified" checked /> Doğrulanmış Kanal Rozeti (✓) ver
              </label>
              <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px">
                <button type="button" class="btn" data-act="close-modal">İptal</button>
                <button type="submit" class="btn btn-primary">Oluştur & Yetkilendir</button>
              </div>
            </form>
          </div>
        </div>
      `;
    }

    if (ui.modal === "flagPanel") {
      return `
        <div class="modal-backdrop" data-act="close-modal-bg">
          <div class="modal-card">
            <h3 style="margin-top:0">🎛️ Hızlı Özellik Paneli (Ctrl+Shift+S)</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
              ${Object.keys(db.flags)
                .map(
                  (k) => `
                <label style="display:flex;align-items:center;justify-content:space-between;padding:8px;border:1px solid var(--divider);border-radius:6px">
                  <span style="font-size:12.5px;font-weight:600">${esc(k)}</span>
                  <input type="checkbox" ${db.flags[k] ? "checked" : ""} data-act="toggle-flag" data-flag="${esc(k)}" />
                </label>
              `,
                )
                .join("")}
            </div>
            <div style="margin-top:12px;text-align:right">
              <button class="btn btn-sm btn-primary" data-act="close-modal">Tamam</button>
            </div>
          </div>
        </div>
      `;
    }
    return "";
  }

  function renderMobileNav() {
    const me = currentUser();
    return `
      <nav class="mobile-nav">
        <button class="${ui.route === "home" ? "active" : ""}" data-act="nav" data-route="home"><span>🏠</span><span>Ana Sayfa</span></button>
        <button class="${ui.route === "snips" ? "active" : ""}" data-act="nav" data-route="snips"><span>⚡</span><span>Snips</span></button>
        <button class="${ui.route === "upload" ? "active" : ""}" data-act="nav" data-route="upload"><span>➕</span><span>Yükle</span></button>
        <button class="${ui.route === "subscriptions" ? "active" : ""}" data-act="nav" data-route="subscriptions"><span>📺</span><span>Abonelik</span></button>
        <button class="${ui.route === "admin" || ui.route === "studio" ? "active" : ""}" data-act="nav" data-route="${me && isStaff(me) ? "admin" : "studio"}"><span>${me && isStaff(me) ? "👑" : "🎬"}</span><span>${me && isStaff(me) ? "Yetki" : "Stüdyo"}</span></button>
      </nav>
    `;
  }

  function render() {
    const root = document.getElementById("app");
    if (!root) return;
    const me = currentUser();

    if (db.flags.maintenance && (!me || !isStaff(me))) {
      root.innerHTML = `
        <div style="min-height:100dvh;display:grid;place-items:center;padding:24px;text-align:center">
          <div class="panel-card" style="max-width:440px">
            <img src="./lahmacun-logo.png" alt="" style="width:64px;height:64px" />
            <h2>🔧 LahmacunTube Bakım Modunda</h2>
            <p style="color:var(--text-2)">Kısa bir fırın bakımı yapıyoruz, birazdan döneceğiz!</p>
            <button class="btn btn-primary" data-act="open-auth">Yönetici Girişi (@Gekdake)</button>
          </div>
        </div>
        ${renderModals()}
      `;
      return;
    }

    let mainHtml = "";
    if (ui.route === "home") mainHtml = renderHome(false);
    else if (ui.route === "trending") mainHtml = renderHome(true);
    else if (ui.route === "watch") mainHtml = renderWatch();
    else if (ui.route === "snips") mainHtml = renderSnips();
    else if (ui.route === "channel") mainHtml = renderChannel();
    else if (ui.route === "upload") mainHtml = renderUpload();
    else if (ui.route === "studio") mainHtml = renderStudio();
    else if (ui.route === "admin") mainHtml = renderAdmin();
    else if (ui.route === "downloads") mainHtml = renderDownloads();
    else if (ui.route === "subscriptions") {
      const subs = me ? db.subscriptions[me.id] || [] : [];
      const vids = db.videos.filter((v) => !v.removed && subs.includes(v.ownerId));
      mainHtml = renderSimpleList("📺 Aboneliklerimden Son Videolar", vids);
    } else if (ui.route === "library") {
      const vids = db.history.map((id) => db.videos.find((v) => v.id === id)).filter((v) => v && !v.removed);
      mainHtml = renderSimpleList("🕒 İzleme Geçmişim", vids);
    }

    root.innerHTML = `
      ${renderAnnouncementBar()}
      ${renderTopbar()}
      <div class="app-shell">
        ${renderSidebar()}
        <main class="main-area">${mainHtml}</main>
      </div>
      ${renderMobileNav()}
      ${renderModals()}
      ${ui.toast ? `<div class="toast-box">${esc(ui.toast)}</div>` : ""}
    `;

    // Bind speed selector on watch page
    const speedSel = document.getElementById("speed-select");
    const vidEl = document.getElementById("main-video");
    if (speedSel && vidEl) {
      speedSel.onchange = () => {
        vidEl.playbackRate = Number(speedSel.value || 1);
      };
    }
  }

  // Global Event Delegation
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    const act = el.getAttribute("data-act");

    if (act === "close-modal-bg" && e.target !== el) return;
    if (act === "open-channel") e.stopPropagation();

    const me = currentUser();

    switch (act) {
      case "toggle-sidebar":
        ui.sidebarCollapsed = !ui.sidebarCollapsed;
        render();
        break;
      case "toggle-theme": {
        const isDark = document.documentElement.classList.toggle("dark");
        try { localStorage.setItem("lahmacuntube_theme", isDark ? "dark" : "light"); } catch {}
        render();
        break;
      }
      case "nav":
        e.preventDefault();
        go(el.getAttribute("data-route") || "home");
        break;
      case "ann-link":
        go(el.getAttribute("data-route") || "downloads");
        break;
      case "dismiss-ann": {
        const id = el.getAttribute("data-id");
        const ann = db.announcements.find((a) => a.id === id);
        if (ann) {
          ann.dismissedBy = [...(ann.dismissedBy || []), me ? me.id : "guest"];
          saveState();
          render();
        }
        break;
      }
      case "set-cat":
        ui.category = el.getAttribute("data-cat") || "Tümü";
        render();
        break;
      case "clear-search":
        ui.searchQuery = "";
        render();
        break;
      case "watch":
        openWatch(el.getAttribute("data-id"));
        break;
      case "open-snip":
        ui.snipIndex = Number(el.getAttribute("data-idx") || 0);
        go("snips");
        break;
      case "step-snip":
        ui.snipIndex += Number(el.getAttribute("data-dir") || 1);
        render();
        break;
      case "open-channel":
        go("channel", { channelHandle: el.getAttribute("data-handle") || "gekdake" });
        break;
      case "toggle-theater":
        ui.theater = !ui.theater;
        render();
        break;
      case "open-auth":
        ui.modal = "auth";
        render();
        break;
      case "close-modal":
      case "close-modal-bg":
        ui.modal = null;
        render();
        break;
      case "google-login":
        startGoogleSignIn();
        break;
      case "pick-google":
        finishGoogleLogin({
          email: el.getAttribute("data-email"),
          name: el.getAttribute("data-name"),
          usernameHint: el.getAttribute("data-user"),
        });
        break;
      case "switch-user": {
        const uid = el.getAttribute("data-uid");
        db.currentUserId = uid;
        ui.modal = null;
        saveState();
        const u = currentUser();
        showToast(`Aktif hesap: ${u ? u.displayName : ""}`);
        break;
      }
      case "logout":
        db.currentUserId = null;
        ui.modal = null;
        saveState();
        showToast("Çıkış yapıldı.");
        break;
      case "toggle-sub": {
        if (!me) { ui.modal = "auth"; render(); return; }
        const uid = el.getAttribute("data-uid");
        const list = db.subscriptions[me.id] || [];
        const ch = userById(uid);
        if (list.includes(uid)) {
          db.subscriptions[me.id] = list.filter((x) => x !== uid);
          ch.subs = Math.max(0, (ch.subs || 1) - 1);
          showToast(`@${ch.username} abonelikten çıkarıldı.`);
        } else {
          db.subscriptions[me.id] = [...list, uid];
          ch.subs = (ch.subs || 0) + 1;
          showToast(`🔔 @${ch.username} kanalına abone olundu!`);
        }
        saveState();
        render();
        break;
      }
      case "react": {
        if (!me) { ui.modal = "auth"; render(); return; }
        const vidId = el.getAttribute("data-id");
        const kind = el.getAttribute("data-kind");
        const v = db.videos.find((x) => x.id === vidId);
        if (!v) return;
        const key = me.id + ":" + vidId;
        const prev = db.reactions[key];
        if (prev === "like") v.likes = Math.max(0, v.likes - 1);
        if (prev === "dislike") v.dislikes = Math.max(0, v.dislikes - 1);
        if (prev === kind) {
          delete db.reactions[key];
        } else {
          db.reactions[key] = kind;
          if (kind === "like") v.likes += 1;
          if (kind === "dislike") v.dislikes += 1;
        }
        saveState();
        render();
        break;
      }
      case "share-video": {
        const url = window.location.href.split("#")[0];
        if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
        showToast("🔗 Video bağlantısı panoya kopyalandı!");
        break;
      }
      case "like-comment": {
        const c = db.comments.find((x) => x.id === el.getAttribute("data-id"));
        if (c) { c.likes += 1; saveState(); render(); }
        break;
      }
      case "pin-comment": {
        const c = db.comments.find((x) => x.id === el.getAttribute("data-id"));
        if (c) {
          const next = !c.pinned;
          db.comments.forEach((x) => { if (x.videoId === c.videoId) x.pinned = false; });
          c.pinned = next;
          saveState();
          render();
        }
        break;
      }
      case "heart-comment": {
        const c = db.comments.find((x) => x.id === el.getAttribute("data-id"));
        if (c) { c.hearted = !c.hearted; saveState(); render(); }
        break;
      }
      case "delete-comment": {
        const c = db.comments.find((x) => x.id === el.getAttribute("data-id"));
        if (c) {
          c.removed = true;
          addLog("Yorum Silme", `@${userById(c.authorId).username}`, c.body.slice(0, 40));
          saveState();
          showToast("🗑️ Yorum kaldırıldı.");
        }
        break;
      }
      case "report-target": {
        if (!me) { ui.modal = "auth"; render(); return; }
        db.reports.unshift({
          id: "rep_" + Date.now(),
          targetKind: el.getAttribute("data-kind") || "video",
          targetId: el.getAttribute("data-id"),
          targetLabel: el.getAttribute("data-label") || "İçerik",
          reason: "Kullanıcı bildirimi",
          reporterId: me.id,
          status: "open",
          createdAt: Date.now(),
        });
        saveState();
        showToast("🚩 Bildiriminiz moderasyon ekibine iletildi.");
        break;
      }
      case "toggle-feature": {
        if (!me || !hasPerm(me, "feature_videos")) return;
        const v = db.videos.find((x) => x.id === el.getAttribute("data-id"));
        if (v) {
          v.featured = !v.featured;
          addLog(v.featured ? "Vitrine Sabitleme" : "Vitrinden Çıkarma", v.title, "");
          saveState();
          showToast(v.featured ? "📌 Video Ana Sayfa Vitrinine sabitlendi!" : "Video vitrinden çıkarıldı.");
        }
        break;
      }
      case "remove-video": {
        const v = db.videos.find((x) => x.id === el.getAttribute("data-id"));
        if (v && me && (me.id === v.ownerId || hasPerm(me, "moderate_videos"))) {
          v.removed = true;
          addLog("Video Kaldırma", v.title, "");
          saveState();
          if (ui.route === "watch") ui.route = "home";
          showToast("🚫 Video kaldırıldı.");
        }
        break;
      }
      case "quick-verify": {
        if (!me || !hasPerm(me, "verify_channels")) return;
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.verified = !u.verified;
          addLog(u.verified ? "Kanal Doğrulama ✓" : "Doğrulama Kaldırma", `@${u.username}`, "");
          saveState();
          showToast(u.verified ? `✓ @${u.username} kanalı doğrulandı!` : `@${u.username} doğrulaması kaldırıldı.`);
        }
        break;
      }
      case "quick-mod": {
        if (!me || !hasPerm(me, "manage_roles")) return;
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.role = u.role === "moderator" ? "user" : "moderator";
          u.permissions = [...ROLE_DEFAULTS[u.role]];
          addLog(u.role === "moderator" ? "Moderatör Yapma" : "Modluktan Çıkarma", `@${u.username}`, "Hızlı atama");
          saveState();
          showToast(u.role === "moderator" ? `⚔️ @${u.username} artık Moderatör!` : `@${u.username} normal üye yapıldı.`);
        }
        break;
      }
      case "quick-mute": {
        if (!me || !hasPerm(me, "mute_users")) return;
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.mutedUntil = Date.now() + 3600 * 1000;
          addLog("Susturma (60 dk)", `@${u.username}`, "Hızlı susturma");
          saveState();
          showToast(`🔇 @${u.username} 1 saat yorumlardan susturuldu.`);
        }
        break;
      }
      case "edit-user-in-admin":
        ui.selectedAdminUserId = el.getAttribute("data-uid");
        ui.adminTab = "users";
        go("admin");
        break;
      case "set-admin-tab":
        ui.adminTab = el.getAttribute("data-tab") || "users";
        render();
        break;
      case "select-admin-user":
        ui.selectedAdminUserId = el.getAttribute("data-uid");
        render();
        break;
      case "set-user-role": {
        if (!me || !hasPerm(me, "manage_roles")) return;
        const u = userById(el.getAttribute("data-uid"));
        const role = el.getAttribute("data-role");
        if (u && u.username !== "gekdake" && ROLE_META[role]) {
          u.role = role;
          u.permissions = [...ROLE_DEFAULTS[role]];
          addLog(`Rol Atama (${ROLE_META[role].label})`, `@${u.username}`, "");
          saveState();
          showToast(`🛡️ @${u.username} rolü "${ROLE_META[role].label}" olarak güncellendi!`);
        }
        break;
      }
      case "toggle-user-verified": {
        if (!me || !hasPerm(me, "verify_channels")) return;
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.verified = !u.verified;
          addLog(u.verified ? "Onay Rozeti Verildi" : "Onay Rozeti Alındı", `@${u.username}`, "");
          saveState();
          render();
        }
        break;
      }
      case "save-custom-title": {
        if (!me || !hasPerm(me, "manage_roles")) return;
        const u = userById(el.getAttribute("data-uid"));
        const inp = document.getElementById("custom-title-input");
        if (u && inp && u.username !== "gekdake") {
          u.customTitle = inp.value.trim();
          addLog("Özel Ünvan", `@${u.username}`, u.customTitle || "Temizlendi");
          saveState();
          showToast(`@${u.username} özel ünvanı kaydedildi.`);
        }
        break;
      }
      case "toggle-user-perm": {
        if (!me || !hasPerm(me, "manage_roles")) return;
        const u = userById(el.getAttribute("data-uid"));
        const perm = el.getAttribute("data-perm");
        if (u && u.username !== "gekdake") {
          const cur = new Set(effectivePerms(u));
          if (cur.has(perm)) cur.delete(perm);
          else cur.add(perm);
          u.permissions = [...cur];
          addLog("Özel Yetki Güncelleme", `@${u.username}`, perm);
          saveState();
          render();
        }
        break;
      }
      case "grant-all-perms": {
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.permissions = [...ALL_PERM_KEYS];
          addLog("Tüm Yetkiler Verildi", `@${u.username}`, "10/10 yetki");
          saveState();
          showToast(`@${u.username} için tüm 10 yetki açıldı!`);
        }
        break;
      }
      case "clear-all-perms": {
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.role = "user";
          u.permissions = [];
          addLog("Yetkiler Sıfırlandı", `@${u.username}`, "");
          saveState();
          showToast(`@${u.username} yetkileri sıfırlandı.`);
        }
        break;
      }
      case "mute-user": {
        const u = userById(el.getAttribute("data-uid"));
        const mins = Number(el.getAttribute("data-mins") || 0);
        if (u && u.username !== "gekdake") {
          u.mutedUntil = mins > 0 ? Date.now() + mins * 60 * 1000 : null;
          addLog(mins > 0 ? `Susturma (${mins} dk)` : "Susturma Kaldırıldı", `@${u.username}`, "");
          saveState();
          showToast(mins > 0 ? `🔇 @${u.username} susturuldu.` : `🔊 @${u.username} susturması kaldırıldı.`);
        }
        break;
      }
      case "strike-user": {
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.strikes = (u.strikes || 0) + 1;
          if (u.strikes >= 3) u.banned = true;
          addLog(`Uyarı Verildi (${u.strikes}/3)`, `@${u.username}`, "");
          saveState();
          showToast(`⚠️ @${u.username} uyarı aldı (${u.strikes}/3).`);
        }
        break;
      }
      case "clear-strikes": {
        const u = userById(el.getAttribute("data-uid"));
        if (u) {
          u.strikes = 0;
          addLog("Uyarılar Sıfırlandı", `@${u.username}`, "");
          saveState();
          showToast(`@${u.username} uyarıları sıfırlandı.`);
        }
        break;
      }
      case "toggle-ban": {
        const u = userById(el.getAttribute("data-uid"));
        if (u && u.username !== "gekdake") {
          u.banned = !u.banned;
          addLog(u.banned ? "Kullanıcı Banlandı" : "Ban Kaldırıldı", `@${u.username}`, "");
          saveState();
          showToast(u.banned ? `🚫 @${u.username} banlandı.` : `✅ @${u.username} banı kaldırıldı.`);
        }
        break;
      }
      case "open-new-user":
        ui.modal = "newUser";
        render();
        break;
      case "del-ann":
        db.announcements = db.announcements.filter((a) => a.id !== el.getAttribute("data-id"));
        saveState();
        render();
        break;
      case "resolve-report": {
        const rep = db.reports.find((r) => r.id === el.getAttribute("data-id"));
        const mode = el.getAttribute("data-mode");
        if (rep) {
          rep.status = mode === "remove" ? "actioned" : "dismissed";
          if (mode === "remove") {
            if (rep.targetKind === "video") {
              const v = db.videos.find((x) => x.id === rep.targetId);
              if (v) v.removed = true;
            } else if (rep.targetKind === "comment") {
              const c = db.comments.find((x) => x.id === rep.targetId);
              if (c) c.removed = true;
            }
          }
          addLog(mode === "remove" ? "Rapor Onaylandı (İçerik Silindi)" : "Rapor Reddedildi", rep.targetLabel, "");
          saveState();
          showToast("Rapor işlendi.");
        }
        break;
      }
      case "del-word": {
        const w = el.getAttribute("data-word");
        db.blockedWords = db.blockedWords.filter((x) => x !== w);
        saveState();
        render();
        break;
      }
      case "toggle-flag": {
        const f = el.getAttribute("data-flag");
        db.flags[f] = !db.flags[f];
        saveState();
        render();
        break;
      }
      case "reset-demo-data":
        localStorage.removeItem(STORAGE_KEY);
        db = initialData();
        saveState();
        showToast("Varsayılan LahmacunTube verileri geri yüklendi.");
        break;
    }
  });

  // Form Submissions
  document.addEventListener("submit", async (e) => {
    const form = e.target;
    if (!form || !form.id) return;
    e.preventDefault();
    const me = currentUser();

    if (form.id === "search-form") {
      const inp = document.getElementById("search-input");
      ui.searchQuery = inp ? inp.value : "";
      ui.route = "home";
      render();
    } else if (form.id === "comment-form") {
      if (!me) { ui.modal = "auth"; render(); return; }
      if (me.mutedUntil && me.mutedUntil > Date.now()) {
        showToast("🔇 Hesabınız geçici olarak yorumlardan susturulmuş.");
        return;
      }
      const inp = document.getElementById("comment-input");
      const text = inp ? inp.value.trim() : "";
      if (!text) return;
      const blocked = containsBlockedWord(text);
      if (blocked) {
        showToast(`🚫 Otomatik Moderasyon: "${blocked}" kelimesine izin verilmiyor.`);
        return;
      }
      db.comments.unshift({
        id: "c_" + Date.now(),
        videoId: ui.watchId,
        authorId: me.id,
        body: text,
        likes: 0,
        pinned: false,
        hearted: false,
        createdAt: Date.now(),
        removed: false,
      });
      saveState();
      render();
    } else if (form.id === "custom-login-form") {
      const uRaw = document.getElementById("login-username").value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const disp = document.getElementById("login-display").value.trim();
      if (uRaw.length < 3) {
        showToast("Kullanıcı adı en az 3 karakter olmalı.");
        return;
      }
      let existing = db.users.find((u) => u.username.toLowerCase() === uRaw);
      if (!existing) {
        existing = {
          id: "u_" + Date.now(),
          username: uRaw,
          displayName: disp || uRaw,
          email: `${uRaw}@example.com`,
          avatarUrl: uRaw === "gekdake" ? "./lahmacun-logo.png" : "",
          avatarColor: "#d9480f",
          bio: "LahmacunTube üyesi.",
          role: uRaw === "gekdake" ? "owner" : "user",
          permissions: uRaw === "gekdake" ? [...ALL_PERM_KEYS] : [],
          verified: uRaw === "gekdake",
          customTitle: uRaw === "gekdake" ? "Kurucu" : "",
          subs: 0,
          strikes: 0,
          banned: false,
          mutedUntil: null,
          provider: "local",
        };
        db.users.push(existing);
      }
      if (existing.banned && existing.username !== "gekdake") {
        showToast("🚫 Bu hesap banlanmış.");
        return;
      }
      db.currentUserId = existing.id;
      ui.modal = null;
      saveState();
      showToast(`Hoş geldin, @${existing.username}!`);
    } else if (form.id === "google-custom-form") {
      finishGoogleLogin({
        name: document.getElementById("g-name").value.trim(),
        email: document.getElementById("g-email").value.trim(),
      });
    } else if (form.id === "new-user-form") {
      const uname = document.getElementById("nu-username").value.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      const disp = document.getElementById("nu-display").value.trim();
      const role = document.getElementById("nu-role").value;
      const title = document.getElementById("nu-title").value.trim();
      const ver = document.getElementById("nu-verified").checked;
      if (uname.length < 3 || db.users.some((u) => u.username.toLowerCase() === uname)) {
        showToast("Geçersiz veya kullanımda olan kullanıcı adı.");
        return;
      }
      const nu = {
        id: "u_" + Date.now(),
        username: uname,
        displayName: disp,
        email: `${uname}@example.com`,
        avatarUrl: "",
        avatarColor: "#0b7285",
        bio: `${ROLE_META[role].label} hesabı.`,
        role,
        permissions: [...ROLE_DEFAULTS[role]],
        verified: ver,
        customTitle: title,
        subs: 0,
        strikes: 0,
        banned: false,
        mutedUntil: null,
        provider: "admin",
      };
      db.users.push(nu);
      ui.selectedAdminUserId = nu.id;
      ui.modal = null;
      addLog(`Yeni Hesap (${ROLE_META[role].label})`, `@${uname}`, title);
      saveState();
      showToast(`✅ @${uname} oluşturuldu ve yetkilendirildi!`);
    } else if (form.id === "upload-form") {
      if (!me) return;
      const title = document.getElementById("up-title").value.trim();
      const desc = document.getElementById("up-desc").value.trim();
      const cat = document.getElementById("up-cat").value;
      const isShort = document.getElementById("up-short").value === "yes";
      const fileInput = document.getElementById("up-file");
      const thumbInput = document.getElementById("up-thumb");

      const blocked = containsBlockedWord(title + " " + desc);
      if (blocked) {
        showToast(`🚫 Yasaklı kelime engeli: "${blocked}"`);
        return;
      }

      const newId = "v_" + Date.now();
      let src = isShort ? "./media/snip1.mp4" : "./media/clip1.mp4";
      let thumb = isShort ? "./media/s1.jpg" : "./media/t1.jpg";

      if (fileInput && fileInput.files && fileInput.files[0]) {
        const file = fileInput.files[0];
        await idb.put(newId, file);
        blobUrlCache.set("idb:" + newId, URL.createObjectURL(file));
        src = "idb:" + newId;
      }
      if (thumbInput && thumbInput.files && thumbInput.files[0]) {
        thumb = await new Promise((res) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.readAsDataURL(thumbInput.files[0]);
        });
      }

      db.videos.unshift({
        id: newId,
        ownerId: me.id,
        title,
        description: desc || `${me.displayName} tarafından LahmacunTube'a yüklendi.`,
        category: cat,
        src,
        thumb,
        duration: isShort ? 45 : 240,
        views: 1,
        likes: 1,
        dislikes: 0,
        publishedAt: Date.now(),
        isShort,
        featured: false,
        removed: false,
        visibility: "public",
        tags: [],
      });
      saveState();
      showToast("🚀 Videonuz başarıyla yayınlandı!");
      if (isShort) go("snips", { snipIndex: 0 });
      else openWatch(newId);
    } else if (form.id === "studio-profile-form") {
      if (!me) return;
      me.displayName = document.getElementById("st-name").value.trim() || me.displayName;
      me.bio = document.getElementById("st-bio").value.trim();
      saveState();
      showToast("Kanal bilgileriniz güncellendi!");
    } else if (form.id === "ann-form") {
      const title = document.getElementById("ann-title").value.trim();
      const level = document.getElementById("ann-level").value;
      if (!title) return;
      db.announcements.unshift({
        id: "ann_" + Date.now(),
        title,
        level,
        linkLabel: "",
        linkRoute: "home",
        active: true,
        dismissedBy: [],
      });
      addLog("Duyuru Yayınlandı", title.slice(0, 40), level);
      saveState();
      showToast("📢 Canlı duyuru yayınlandı!");
    } else if (form.id === "word-form") {
      const w = document.getElementById("word-input").value.trim().toLowerCase();
      if (w && !db.blockedWords.includes(w)) {
        db.blockedWords.push(w);
        addLog("Yasaklı Kelime Eklendi", w, "");
        saveState();
        render();
      }
    } else if (form.id === "oauth-form") {
      db.oauthConfig.googleClientId = document.getElementById("cfg-google").value.trim();
      db.oauthConfig.supabaseUrl = document.getElementById("cfg-sb-url").value.trim();
      db.oauthConfig.supabasePublishableKey = document.getElementById("cfg-sb-key").value.trim();
      saveState();
      showToast("🔑 Google OAuth & API ayarları kaydedildi!");
    }
  });

  render();
})();
