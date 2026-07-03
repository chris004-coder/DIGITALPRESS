/* =========================================================
   DIGITALPRESS — Helpers API (Table REST) & utilitaires
   ========================================================= */

const API_BASE = "tables";

async function apiList(table, params = {}) {
  const query = new URLSearchParams({ limit: 1000, ...params }).toString();
  const res = await fetch(`${API_BASE}/${table}?${query}`);
  if (!res.ok) throw new Error(`Erreur chargement ${table}`);
  const json = await res.json();
  return json.data || [];
}

async function apiGet(table, id) {
  const res = await fetch(`${API_BASE}/${table}/${id}`);
  if (!res.ok) throw new Error(`Erreur chargement ${table}/${id}`);
  return res.json();
}

async function apiCreate(table, data) {
  const res = await fetch(`${API_BASE}/${table}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Erreur création ${table}`);
  return res.json();
}

async function apiUpdate(table, id, data) {
  const res = await fetch(`${API_BASE}/${table}/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Erreur mise à jour ${table}/${id}`);
  return res.json();
}

async function apiDelete(table, id) {
  await fetch(`${API_BASE}/${table}/${id}`, { method: "DELETE" });
}

/* ---------- Formatting ---------- */
function fmtMoney(n) {
  return (Number(n) || 0).toLocaleString("fr-FR") + " FCFA";
}
function fmtDate(d) {
  if (!d) return "-";
  const date = new Date(d);
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
function fmtDateTime(d) {
  if (!d) return "-";
  const date = new Date(d);
  return date.toLocaleDateString("fr-FR") + " à " + date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function timeAgo(d) {
  const diff = Date.now() - new Date(d).getTime();
  const days = Math.floor(diff / 86400000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return "hier";
  return `il y a ${days} jours`;
}
function initials(name) {
  return (name || "?").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();
}

/* ---------- Statuts simplifiés (En attente → Prêt → Retiré) ---------- */
const STATUT_LABELS = {
  en_attente: "En attente",
  pret: "Prêt",
  retire: "Retiré",
};
const STATUT_BADGE_CLASS = {
  en_attente: "badge-attente",
  pret: "badge-pret",
  retire: "badge-retire",
};
function statutBadge(statut, extra = "") {
  const label = STATUT_LABELS[statut] || statut;
  const cls = STATUT_BADGE_CLASS[statut] || "badge-attente";
  return `<span class="badge ${cls}">${label}${extra}</span>`;
}

/* ---------- QR Code helper (nécessite la lib qrcodejs chargée) ---------- */
function renderQRCode(elementId, text, size = 150) {
  const el = document.getElementById(elementId);
  if (!el || typeof QRCode === "undefined") return;
  el.innerHTML = "";
  new QRCode(el, { text, width: size, height: size, colorDark: "#0d1a4d", colorLight: "#ffffff" });
}

/* ---------- QR Code UNIQUE par commande / client ----------
   Un seul QR Code est généré par dépôt de commande. Il encode un objet
   JSON contenant : identifiant de commande, client, nombre de vêtements
   et le détail (type, couleur, état...) de chaque vêtement — ce qui évite
   d'imprimer un QR Code par vêtement et allège le travail de l'employé. */
function buildOrderQRPayload(order, garments) {
  return JSON.stringify({
    commande: order.numero,
    client: order.client_nom,
    telephone: order.client_telephone,
    nb_vetements: order.nb_vetements,
    date_depot: order.date_depot,
    date_retrait_prevue: order.date_retrait_prevue,
    vetements: (garments || []).map(g => ({
      type: g.type_vetement, couleur: g.couleur, taille: g.taille,
      etat: g.etat, defauts: g.defauts, preferences: g.preferences,
    })),
  });
}

/* ---------- Génération de numéro de commande ---------- */
function generateOrderNumber(existingCount) {
  const year = new Date().getFullYear();
  const num = String(1 + (existingCount || 0) + 125).padStart(6, "0");
  return `DP-${year}-${num}`;
}

/* =========================================================
   Programme de fidélité DigitalPress
   - Dès 5 visites ET 40 000 FCFA dépensés cumulés : +10 points
   - 60 points  → réduction de 15%
   - 90 points  → réduction de 50%
   - 120 points → un lavage gratuit
   ========================================================= */
const FIDELITE_SEUIL_VISITES = 5;
const FIDELITE_SEUIL_DEPENSE = 40000;
const FIDELITE_POINTS_GAGNES = 10;

const FIDELITE_PALIERS = [
  { seuil: 120, label: "Lavage gratuit", type: "gratuit" },
  { seuil: 90, label: "Réduction de 50%", type: "reduction", valeur: 50 },
  { seuil: 60, label: "Réduction de 15%", type: "reduction", valeur: 15 },
];

/* Calcule si le client vient de franchir le seuil d'éligibilité aux points
   (à appeler après avoir incrémenté visites/total_depense). */
function computeFideliteGain(visites, totalDepense, pointsActuels) {
  if (visites >= FIDELITE_SEUIL_VISITES && totalDepense >= FIDELITE_SEUIL_DEPENSE) {
    return pointsActuels + FIDELITE_POINTS_GAGNES;
  }
  return pointsActuels;
}

/* Retourne l'avantage fidélité actif le plus élevé pour un nombre de points donné. */
function getFideliteAvantage(points) {
  return FIDELITE_PALIERS.find(p => points >= p.seuil) || null;
}

function fideliteProgressPercent(points) {
  const max = 120;
  return Math.min(100, Math.round((points / max) * 100));
}
