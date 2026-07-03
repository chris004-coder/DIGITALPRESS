/* =========================================================
   DIGITALPRESS — Authentification unifiée multi-rôles
   Gérant principal · Employé · Client
   ========================================================= */

const SESSION_KEY = "digitalpress_session";
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000; // 12 heures
const CODE_VALIDITY_MS = 5 * 60 * 1000; // 5 minutes

/* ---------- Pages accessibles par rôle ---------- */
const ROLE_HOME = {
  gerant: "dashboard.html",
  employe: "commandes.html",
  client: "espace-client.html",
};

/* ---------- Session ---------- */
function saveSession(role, record) {
  const session = {
    role,
    id: record.id,
    nom: record.nom,
    code: record.code || record.id,
    loginAt: Date.now(),
    expiresAt: Date.now() + SESSION_DURATION_MS,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session.expiresAt || Date.now() > session.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return session;
  } catch (e) {
    return null;
  }
}

function isAuthenticated() {
  return !!getSession();
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  window.location.href = "login.html";
}

/* Empêche l'accès à une page si l'utilisateur n'est pas connecté
   OU si son rôle n'est pas autorisé pour cette page. */
function requireRole(allowedRoles) {
  const session = getSession();
  if (!session) {
    const current = window.location.pathname.split("/").pop() + window.location.search;
    window.location.replace("login.html?redirect=" + encodeURIComponent(current || "dashboard.html"));
    return;
  }
  if (!allowedRoles.includes(session.role)) {
    window.location.replace(ROLE_HOME[session.role] || "login.html");
  }
}

/* Rétro-compatibilité (ancien nom utilisé sur certaines pages) */
function requireAuth() {
  requireRole(["gerant"]);
}

/* ---------- Récupération des comptes ---------- */
async function getGerantAccount() {
  const res = await fetch(`tables/compte_gerant?limit=10`);
  const json = await res.json();
  return (json.data || [])[0] || null;
}

async function findEmployeByLogin(nom) {
  const res = await fetch(`tables/employes?limit=1000`);
  const json = await res.json();
  const list = json.data || [];
  return list.find(e => (e.nom || "").trim().toLowerCase() === (nom || "").trim().toLowerCase() && e.actif !== false) || null;
}

async function findClientByLogin(identifier) {
  const res = await fetch(`tables/clients?limit=1000`);
  const json = await res.json();
  const list = json.data || [];
  const clean = (identifier || "").trim().toLowerCase();
  return list.find(c =>
    (c.email || "").trim().toLowerCase() === clean ||
    (c.telephone || "").replace(/\s+/g, "") === clean.replace(/\s+/g, "") ||
    (c.nom || "").trim().toLowerCase() === clean
  ) || null;
}

/* ---------- Authentification unifiée (façon "un seul formulaire") ---------- */
/* Essaie successivement : compte gérant > employés > clients.
   Retourne { success, role, record, message } */
async function authenticateUser(identifier, password) {
  if (!identifier || !password) {
    return { success: false, message: "Veuillez renseigner tous les champs." };
  }

  // 1. Gérant principal
  const gerant = await getGerantAccount();
  if (gerant && gerant.nom.trim().toLowerCase() === identifier.trim().toLowerCase()) {
    if (gerant.mot_de_passe === password) {
      saveSession("gerant", gerant);
      return { success: true, role: "gerant" };
    }
    return { success: false, message: "Mot de passe incorrect pour ce compte gérant." };
  }

  // 2. Employé (identifiant = nom, mot de passe = matricule ou mdp personnalisé)
  const employe = await findEmployeByLogin(identifier);
  if (employe) {
    if (employe.mot_de_passe === password) {
      saveSession("employe", employe);
      return { success: true, role: "employe" };
    }
    return { success: false, message: "Mot de passe incorrect pour ce compte employé." };
  }

  // 3. Client (identifiant = nom, e-mail ou téléphone)
  const client = await findClientByLogin(identifier);
  if (client) {
    if (client.mot_de_passe === password) {
      saveSession("client", client);
      return { success: true, role: "client" };
    }
    return { success: false, message: "Mot de passe incorrect pour ce compte client." };
  }

  return { success: false, message: "Aucun compte ne correspond à ces informations." };
}

/* ---------- Génération de matricule employé ---------- */
async function generateEmployeeMatricule() {
  const res = await fetch(`tables/employes?limit=1000`);
  const json = await res.json();
  const count = (json.data || []).length;
  const num = String(count + 1).padStart(6, "0");
  return `DP-emp-${num}`;
}

async function createEmployee({ nom, poste, agence }) {
  const matricule = await generateEmployeeMatricule();
  const res = await fetch(`tables/employes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: matricule, nom, poste, agence,
      mot_de_passe: matricule, vetements_traites: 0, photo_url: "", actif: true,
    }),
  });
  return res.json();
}

/* ---------- Inscription client ---------- */
async function generateClientCode() {
  const res = await fetch(`tables/clients?limit=1000`);
  const json = await res.json();
  const count = (json.data || []).length;
  return `CLI-${String(count + 1).padStart(3, "0")}`;
}

async function registerClient({ nom, email, telephone, motDePasse }) {
  if (!nom || !motDePasse || (!email && !telephone)) {
    return { success: false, message: "Merci de renseigner votre nom, un e-mail ou téléphone, et un mot de passe." };
  }
  const existing = await findClientByLogin(email || telephone);
  if (existing) {
    return { success: false, message: "Un compte existe déjà avec cet e-mail ou ce numéro." };
  }
  const code = await generateClientCode();
  const res = await fetch(`tables/clients`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      id: code, code, nom, email: email || "", telephone: telephone || "",
      mot_de_passe: motDePasse, points_fidelite: 0, total_depense: 0, visites: 0,
      preferences: "", qr_id: code, photo_url: "",
    }),
  });
  const client = await res.json();
  saveSession("client", client);
  return { success: true, client };
}

/* ---------- Récupération de compte GÉRANT (par e-mail ou téléphone) ---------- */
function generateRecoveryCode() {
  return String(Math.floor(100000 + Math.random() * 900000));
}
function maskEmail(email) {
  if (!email || !email.includes("@")) return email || "";
  const [user, domain] = email.split("@");
  const visible = user.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(1, user.length - 2))}@${domain}`;
}
function maskPhone(phone) {
  if (!phone) return "";
  const clean = phone.trim();
  if (clean.length <= 4) return clean;
  return clean.slice(0, 3) + " XX XX " + clean.slice(-2);
}

async function requestRecoveryCode(identifier) {
  const account = await getGerantAccount();
  if (!account) return { success: false, message: "Compte introuvable." };

  const cleanId = (identifier || "").trim();
  const isEmail = cleanId.includes("@");
  const normalizedPhone = (p) => (p || "").replace(/\s+/g, "").toLowerCase();

  const match = isEmail
    ? (account.email || "").trim().toLowerCase() === cleanId.toLowerCase()
    : normalizedPhone(account.telephone) === normalizedPhone(cleanId);

  if (!match) {
    return { success: false, message: "Aucun compte gérant n'est associé à cette information." };
  }

  const code = generateRecoveryCode();
  const expiration = new Date(Date.now() + CODE_VALIDITY_MS).toISOString();

  await fetch(`tables/compte_gerant/${account.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code_recuperation: code, code_expiration: expiration }),
  });

  return {
    success: true,
    method: isEmail ? "e-mail" : "téléphone",
    destination: isEmail ? maskEmail(account.email) : maskPhone(account.telephone),
    demoCode: code, // à des fins de démonstration uniquement (pas de service d'envoi réel sur un site statique)
  };
}

async function verifyRecoveryCode(code) {
  const account = await getGerantAccount();
  if (!account) return { success: false, message: "Compte introuvable." };
  if (!account.code_recuperation) return { success: false, message: "Aucun code n'a été demandé." };
  if (!account.code_expiration || new Date(account.code_expiration).getTime() < Date.now()) {
    return { success: false, message: "Le code a expiré. Veuillez en redemander un." };
  }
  if (account.code_recuperation !== (code || "").trim()) {
    return { success: false, message: "Le code saisi est incorrect." };
  }
  return { success: true, accountId: account.id };
}

async function resetGerantPassword(accountId, newPassword) {
  await fetch(`tables/compte_gerant/${accountId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mot_de_passe: newPassword,
      code_recuperation: "",
      code_expiration: new Date(0).toISOString(),
    }),
  });
  return { success: true };
}
