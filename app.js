
const SUPABASE_URL = "https://cjduyhokvcyqwduogkbq.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_UfbesYRKPQ4rw65q7oKx-g_yQhweeie";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

let currentUser = null;
let currentProfile = null;
let currentPage = "dashboard";
let appData = {
  students: [],
  classes: [],
  attendance: [],
  grades: [],
  journals: [],
  assignments: []
};

const $ = (selector) => document.querySelector(selector);

function showMessage(message, type = "info") {
  const element = $("#app-message");

  if (element) {
    element.textContent = message;
    element.className = `app-message ${type}`;
    element.hidden = false;
  } else {
    alert(message);
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getRoleName(role) {
  const roles = {
    admin: "Admin",
    guru: "Guru",
    walikelas: "Wali Kelas"
  };

  return roles[role] || "Pengguna";
}

function canAccess(page) {
  const role = currentProfile?.role;

  const permissions = {
    admin: [
      "dashboard", "students", "classes", "attendance",
      "grades", "journals", "reports", "users", "assignments"
    ],
    guru: [
      "dashboard", "attendance", "grades", "journals"
    ],
    walikelas: [
      "dashboard", "students", "attendance", "grades",
      "reports", "journals"
    ]
  };

  return permissions[role]?.includes(page) || false;
}

// ===================================
// AUTHENTICATION
// ===================================

async function login(email, password) {
  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  currentUser = data.user;
  await loadApp();
}

async function registerAccount(name, email, password, role) {
  if (!["guru", "walikelas"].includes(role)) {
    showMessage("Pendaftaran hanya untuk Guru atau Wali Kelas.", "error");
    return;
  }

  const { data, error } = await supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: name,
        role: role
      }
    }
  });

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  showMessage(
    "Pendaftaran berhasil dikirim. Silakan periksa email untuk verifikasi jika diminta.",
    "success"
  );
}

async function logout() {
  const { error } = await supabaseClient.auth.signOut();

  if (error) {
    showMessage(error.message, "error");
    return;
  }

  currentUser = null;
  currentProfile = null;
  location.reload();
}

// ===================================
// LOAD PROFILE
// ===================================

async function loadProfile() {
  const { data, error } = await supabaseClient
    .from("profiles")
    .select("id, full_name, role")
    .eq("id", currentUser.id)
    .single();

  if (error) {
    throw new Error(
      "Profil akun belum tersedia. Hubungi Admin madrasah."
    );
  }

  currentProfile = data;

  const name = $("#user-name");
  const role = $("#user-role");

  if (name) name.textContent = data.full_name;
  if (role) role.textContent = getRoleName(data.role);
}

// ===================================
// LOAD DATA FROM OLD DATABASE
// ===================================

async function loadTable(table, columns = "*") {
  const { data, error } = await supabaseClient
    .from(table)
    .select(columns);

  if (error) {
    console.error(`Gagal membaca ${table}:`, error);
    throw new Error(`Gagal mengambil data ${table}: ${error.message}`);
  }

  return data || [];
}

async function loadAllData() {
  const role = currentProfile.role;

  appData.classes = await loadTable("classes");

  appData.students = await loadTable("students");

  appData.attendance = await loadTable("attendance");

  appData.grades = await loadTable("grades");

  appData.journals = await loadTable("journals");

  if (role === "guru" || role === "admin") {
    appData.assignments = await loadTable("teacher_assignments");
  }

  if (role === "guru") {
    const classIds = new Set(
      appData.assignments.map(item => item.class_id)
    );

    appData.classes = appData.classes.filter(item =>
      classIds.has(item.id)
    );

    appData.students = appData.students.filter(item =>
      classIds.has(item.class_id)
    );
  }

  if (role === "walikelas") {
    const classIds = new Set(
      appData.classes
        .filter(item => item.homeroom_teacher_id === currentUser.id)
        .map(item => item.id)
    );

    appData.classes = appData.classes.filter(item =>
      classIds.has(item.id)
    );

    appData.students = appData.students.filter(item =>
      classIds.has(item.class_id)
    );
  }
}

// ===================================
// DASHBOARD
// ===================================

function renderDashboard() {
  const container = $("#page-content");
  if (!container) return;

  const role = currentProfile.role;

  const stats = [
    ["Jumlah Siswa", appData.students.length],
    ["Jumlah Kelas", appData.classes.length],
    ["Data Absensi", appData.attendance.length],
    ["Data Nilai", appData.grades.length]
  ];

  let extra = "";

  if (role === "guru") {
    const subjects = [
      ...new Set(appData.assignments.map(item => item.subject))
    ];

    extra = `
      <section class="dashboard-section">
        <h3>Mata Pelajaran yang Diampu</h3>
        <p>${subjects.map(escapeHTML).join(", ") || "Belum ada penugasan."}</p>
      </section>
    `;
  }

  if (role === "walikelas") {
    extra = `
      <section class="dashboard-section">
        <h3>Kelas Binaan</h3>
        <p>${appData.classes.map(item => escapeHTML(item.name)).join(", ") || "Belum ada kelas binaan."}</p>
      </section>
    `;
  }

  container.innerHTML = `
    <section class="dashboard-section">
      <h2>Selamat Datang, ${escapeHTML(currentProfile.full_name)}</h2>
      <p>MI Miftahul Huda Ngreco · ${getRoleName(role)}</p>
      <div class="stats-grid">
        ${stats.map(([label, value]) => `
          <article class="stat-card">
            <h3>${label}</h3>
            <strong>${value}</strong>
          </article>
        `).join("")}
      </div>
    </section>
    ${extra}
  `;
}

// ===================================
// ROLE-BASED NAVIGATION
// ===================================

const menuItems = [
  ["dashboard", "Dashboard"],
  ["students", "Data Siswa"],
  ["classes", "Data Kelas"],
  ["attendance", "Absensi"],
  ["grades", "Nilai"],
  ["journals", "Jurnal Mengajar"],
  ["reports", "Laporan"],
  ["assignments", "Penugasan Guru"],
  ["users", "Pengguna"]
];

function renderNavigation() {
  const nav = $("#main-nav");
  if (!nav) return;

  nav.innerHTML = menuItems
    .filter(([page]) => canAccess(page))
    .map(([page, label]) => `
      <button
        type="button"
        class="nav-item"
        data-page="${page}">
        ${label}
      </button>
    `)
    .join("");

  nav.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });
}

// ===================================
// PAGE NAVIGATION
// ===================================

function navigate(page) {
  if (!canAccess(page)) {
    showMessage("Anda tidak memiliki izin membuka menu ini.", "error");
    return;
  }

  currentPage = page;

  if (page === "dashboard") {
    renderDashboard();
    return;
  }

  renderModule(page);
}

function renderModule(page) {
  const container = $("#page-content");
  if (!container) return;

  const titles = {
    students: "Data Siswa",
    classes: "Data Kelas",
    attendance: "Absensi Siswa",
    grades: "Data Nilai",
    journals: "Jurnal Mengajar",
    reports: "Laporan",
    assignments: "Penugasan Guru",
    users: "Manajemen Pengguna"
  };

  let rows = [];

  if (page === "students") rows = appData.students;
  if (page === "classes") rows = appData.classes;
  if (page === "attendance") rows = appData.attendance;
  if (page === "grades") rows = appData.grades;
  if (page === "journals") rows = appData.journals;
  if (page === "assignments") rows = appData.assignments;

  const heading = titles[page] || "Menu";

  container.innerHTML = `
    <section class="dashboard-section">
      <h2>${heading}</h2>
      <p>Data terhubung dengan database madrasah.</p>
      <div class="data-list">
        ${
          rows.length
            ? rows.map(row => `
                <article class="data-card">
                  ${Object.entries(row).slice(0, 5).map(([key, value]) => `
                    <p><strong>${escapeHTML(key)}:</strong> ${escapeHTML(value)}</p>
                  `).join("")}
                </article>
              `).join("")
            : "<p>Belum ada data yang dapat ditampilkan.</p>"
        }
      </div>
    </section>
  `;
}

// ===================================
// APP START
// ===================================

async function loadApp() {
  try {
    const { data } = await supabaseClient.auth.getSession();

    currentUser = data.session?.user;

    if (!currentUser) {
      return;
    }

    await loadProfile();
    await loadAllData();

    const authScreen = $("#auth-screen");
    const appScreen = $("#app-screen");

    if (authScreen) authScreen.hidden = true;
    if (appScreen) appScreen.hidden = false;

    renderNavigation();
    renderDashboard();

  } catch (error) {
    console.error(error);
    showMessage(error.message, "error");
  }
}

// ===================================
// FORM EVENTS
// ===================================

document.addEventListener("DOMContentLoaded", () => {
  const loginForm = $("#login-form");

  if (loginForm) {
    loginForm.addEventListener("submit", async event => {
      event.preventDefault();

      await login(
        $("#login-email").value.trim(),
        $("#login-password").value
      );
    });
  }

  const registerForm = $("#register-form");

  if (registerForm) {
    registerForm.addEventListener("submit", async event => {
      event.preventDefault();

      await registerAccount(
        $("#register-name").value.trim(),
        $("#register-email").value.trim(),
        $("#register-password").value,
        $("#register-role").value
      );
    });
  }

  const logoutButton = $("#logout-button");

  if (logoutButton) {
    logoutButton.addEventListener("click", logout);
  }

  loadApp();
});

// ===================================
// AUTH STATE
// ===================================

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT") {
    currentUser = null;
    currentProfile = null;
  }
});

// ===================================
// PWA
// ===================================

if ("serviceWorker" in navigator &&
    location.protocol.startsWith("http")) {
  navigator.serviceWorker
    .register("/sw.js")
    .catch(console.warn);
}
