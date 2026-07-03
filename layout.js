/* =========================================================
   DIGITALPRESS — Layout partagé (sidebar + topbar + toasts)
   Le contenu de la sidebar s'adapte automatiquement au rôle
   de l'utilisateur connecté (gérant / employé / client).
   ========================================================= */

const NAV_ITEMS_BY_ROLE = {
  gerant: [
    { group: "Pilotage", items: [
      { href: "dashboard.html", icon: "fa-gauge-high", label: "Tableau de bord", key: "dashboard" },
      { href: "admin.html", icon: "fa-chart-pie", label: "Admin & finances", key: "admin" },
      { href: "rapports.html", icon: "fa-chart-line", label: "Rapports", key: "rapports" },
    ]},
    { group: "Accès rapide — Exploitation", items: [
      { href: "commandes.html", icon: "fa-hanger", label: "Commandes", key: "commandes" },
      { href: "clients.html", icon: "fa-users", label: "Clients", key: "clients" },
      { href: "paiements.html", icon: "fa-money-bill-wave", label: "Paiements", key: "paiements" },
    ]},
    { group: "Accès rapide — Modules", items: [
      { href: "localisation.html", icon: "fa-map-location-dot", label: "Localiser un vêtement", key: "localisation" },
      { href: "controle-qualite.html", icon: "fa-clipboard-check", label: "Contrôle qualité", key: "controle-qualite" },
      { href: "notifications.html", icon: "fa-comment-dots", label: "Notifications WhatsApp", key: "notifications" },
      { href: "fiche-reception.html", icon: "fa-receipt", label: "Fiche de réception", key: "fiche-reception" },
    ]},
    { group: "Système", items: [
      { href: "parametres.html", icon: "fa-gear", label: "Paramètres", key: "parametres" },
    ]},
  ],
  employe: [
    { group: "Exploitation", items: [
      { href: "commandes.html", icon: "fa-hanger", label: "Commandes", key: "commandes" },
      { href: "clients.html", icon: "fa-users", label: "Clients", key: "clients" },
      { href: "fiche-reception.html", icon: "fa-receipt", label: "Fiche de réception", key: "fiche-reception" },
    ]},
    { group: "Modules", items: [
      { href: "localisation.html", icon: "fa-map-location-dot", label: "Localiser un vêtement", key: "localisation" },
      { href: "controle-qualite.html", icon: "fa-clipboard-check", label: "Contrôle qualité", key: "controle-qualite" },
    ]},
  ],
};

function renderSidebar(activeKey) {
  const root = document.getElementById("sidebar-root");
  if (!root) return;
  const session = typeof getSession === "function" ? getSession() : null;
  const role = session ? session.role : "gerant";
  const navGroups = NAV_ITEMS_BY_ROLE[role] || NAV_ITEMS_BY_ROLE.gerant;

  let groupsHtml = navGroups.map(g => `
    <div class="nav-group-title">${g.group}</div>
    ${g.items.map(it => `
      <a href="${it.href}" class="${it.key === activeKey ? 'active' : ''}">
        <i class="fa-solid ${it.icon}"></i><span>${it.label}</span>
      </a>`).join("")}
  `).join("");

  const roleLabel = role === "gerant" ? "Gérant principal" : role === "employe" ? "Espace employé" : "Espace client";

  root.innerHTML = `
    <button class="sidebar-toggle" id="sidebar-toggle-btn" aria-label="Ouvrir le menu">
      <i class="fa-solid fa-bars"></i>
    </button>
    <aside class="sidebar" id="main-sidebar">
      <div class="sidebar-brand">
        <div class="logo-icon"><i class="fa-solid fa-shirt"></i></div>
        <div class="brand-text">
          <strong>DigitalPress</strong>
          <span>${roleLabel}</span>
        </div>
      </div>
      <nav class="sidebar-nav">${groupsHtml}</nav>
      <div class="sidebar-footer">© 2026 DigitalPress<br>Gestion & traçabilité des pressings</div>
    </aside>`;

  const toggleBtn = document.getElementById("sidebar-toggle-btn");
  const sidebar = document.getElementById("main-sidebar");
  toggleBtn?.addEventListener("click", () => sidebar.classList.toggle("open"));
}

function renderTopbar({ title, subtitle, activeKey }) {
  const root = document.getElementById("topbar-root");
  if (!root) return;
  const session = typeof getSession === "function" ? getSession() : null;
  const userNom = session ? session.nom : "Utilisateur";
  const initialsStr = (userNom || "?").slice(0, 2).toUpperCase();
  const isGerant = session && session.role === "gerant";
  const isEmploye = session && session.role === "employe";

  root.innerHTML = `
    <div class="topbar-title">
      <h1>${title}</h1>
      <p>${subtitle || ""}</p>
    </div>
    <div class="topbar-actions">
      ${isGerant ? `
      <button class="topbar-icon-btn" title="Notifications" onclick="window.location.href='notifications.html'">
        <i class="fa-solid fa-bell"></i><span class="badge-dot"></span>
      </button>` : ""}
      <div class="topbar-user" style="position:relative;cursor:pointer;" id="topbar-user-menu">
        <div class="avatar">${initialsStr}</div>
        <span>${userNom}</span>
        <i class="fa-solid fa-chevron-down" style="font-size:11px;color:var(--gray-500);"></i>
        <div id="user-dropdown" style="display:none;position:absolute;top:52px;right:0;background:#fff;border:1px solid var(--gray-200);border-radius:10px;box-shadow:var(--shadow-md);min-width:190px;z-index:100;overflow:hidden;">
          ${isGerant ? `<a href="parametres.html" style="display:flex;align-items:center;gap:10px;padding:12px 16px;font-size:13.5px;color:var(--navy-800);"><i class="fa-solid fa-gear"></i> Paramètres du compte</a>` : ""}
          ${isEmploye ? `<div style="padding:12px 16px;font-size:11.5px;color:var(--gray-500);border-bottom:1px solid var(--gray-100);">Matricule : ${session.id}</div>` : ""}
          <button onclick="logout()" style="display:flex;align-items:center;gap:10px;padding:12px 16px;font-size:13.5px;color:var(--red-500);background:none;border:none;width:100%;text-align:left;border-top:1px solid var(--gray-100);"><i class="fa-solid fa-right-from-bracket"></i> Se déconnecter</button>
        </div>
      </div>
    </div>`;

  const menu = document.getElementById("topbar-user-menu");
  const dropdown = document.getElementById("user-dropdown");
  menu?.addEventListener("click", (e) => {
    e.stopPropagation();
    dropdown.style.display = dropdown.style.display === "none" ? "block" : "none";
  });
  document.addEventListener("click", () => { if (dropdown) dropdown.style.display = "none"; });
}

function initLayout(opts) {
  document.addEventListener("DOMContentLoaded", () => {
    renderSidebar(opts.activeKey);
    renderTopbar(opts);
  });
}

/* ---------- Toasts ---------- */
function showToast(message, type = "info") {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  const icon = type === "success" ? "fa-circle-check" : type === "error" ? "fa-circle-exclamation" : "fa-circle-info";
  toast.innerHTML = `<i class="fa-solid ${icon}"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}
