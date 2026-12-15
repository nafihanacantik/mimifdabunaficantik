// Konfigurasi Supabase: publishable key aman digunakan di browser jika RLS aktif.
const SUPABASE_URL = "https://cjduyhokvcyqwduogkbq.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UfbesYRKPQ4rw65q7oKx-g_yQhweeie";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const authView=$("authView"), appView=$("appView"), authMessage=$("authMessage");
let currentProfile=null;

function showMessage(message, success=false){authMessage.textContent=message;authMessage.className="message"+(success?" success":"");}
function setAuthTab(tab){
  const login=tab==="login";
  $("loginForm").classList.toggle("hidden",!login); $("signupForm").classList.toggle("hidden",login);
  $("loginTab").classList.toggle("active",login); $("signupTab").classList.toggle("active",!login); showMessage("");
}
$("loginTab").addEventListener("click",()=>setAuthTab("login"));
$("signupTab").addEventListener("click",()=>setAuthTab("signup"));

$("signupForm").addEventListener("submit",async(e)=>{
  e.preventDefault(); const name=$("signupName").value.trim(),email=$("signupEmail").value.trim(),password=$("signupPassword").value;
  showMessage("Sedang membuat akun...");
  const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{full_name:name}}});
  if(error){showMessage(error.message);return;}
  if(data.session){showMessage("Akun berhasil dibuat. Mengalihkan ke dashboard...",true);await loadApp(data.session.user);}
  else showMessage("Pendaftaran berhasil. Periksa email untuk konfirmasi, lalu masuk kembali.",true);
});
$("loginForm").addEventListener("submit",async(e)=>{
  e.preventDefault();showMessage("Memeriksa akun...");
  const {data,error}=await supabaseClient.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
  if(error){showMessage(error.message);return;} await loadApp(data.user);
});
$("logoutBtn").addEventListener("click",async()=>{await supabaseClient.auth.signOut();appView.classList.add("hidden");authView.classList.remove("hidden");setAuthTab("login");closeSidebar();});
async function loadApp(user){
  authView.classList.add("hidden");appView.classList.remove("hidden");
  const fallback=user.user_metadata?.full_name||user.email?.split("@")[0]||"Guru";
  let profile={full_name:fallback};
  const {data}=await supabaseClient.from("profiles").select("full_name,role").eq("id",user.id).maybeSingle();
  if(data)profile=data; currentProfile=profile;
  $("welcomeTitle").textContent="Selamat datang, "+(profile.full_name||fallback)+"!";
  $("topAvatar").textContent=(profile.full_name||fallback).trim().charAt(0).toUpperCase();
  const now=new Date();const opts={weekday:"long",day:"numeric",month:"long",year:"numeric"};
  $("todayLabel").textContent=now.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"});
  $("heroDate").textContent=now.toLocaleDateString("id-ID",opts);$("year").textContent=now.getFullYear();
  await loadStats();
}
async function countRows(table){const {count,error}=await supabaseClient.from(table).select("*",{count:"exact",head:true});return error?null:count;}
async function loadStats(){
  const [students,attendance,grades,journals]=await Promise.all(["students","attendance","grades","journals"].map(countRows));
  $("studentCount").textContent=students??"—";$("attendanceCount").textContent=attendance??"—";$("gradeCount").textContent=grades??"—";$("journalCount").textContent=journals??"—";
  const {data}=await supabaseClient.from("attendance").select("status,attendance_date").order("attendance_date",{ascending:false}).limit(200);
  if(data?.length)renderChart(data);
}
function renderChart(rows){
  const labels=["Sen","Sel","Rab","Kam","Jum","Sab","Min"];
  const totals=labels.map((_,i)=>{const day=(i+1)%7;const group=rows.filter(r=>new Date(r.attendance_date+"T00:00:00").getDay()===day);return {present:group.filter(r=>["hadir","present"].includes((r.status||"").toLowerCase())).length,absent:group.filter(r=>!["hadir","present"].includes((r.status||"").toLowerCase())).length};});
  const max=Math.max(1,...totals.map(x=>x.present+x.absent));
  $("attendanceChart").innerHTML=totals.map((v,i)=>`<div class="bar-group"><div class="bar" style="height:${Math.max(2,v.present/max*100)}%"></div><div class="bar abs" style="height:${Math.max(2,v.absent/max*100)}%"></div><span class="bar-label">${labels[i]}</span></div>`).join("");
}
const pageInfo={
 dashboard:["Dashboard","Ringkasan aktivitas madrasah","Selamat datang di ruang kerja madrasah","Pilih menu di samping untuk mulai mengelola kegiatan."],
 absensi:["Absensi harian","Catat kehadiran kegiatan belajar mengajar","Absensi harian","Formulir pencatatan kehadiran akan dihubungkan pada tahap pengembangan modul."],
 "riwayat-absensi":["Riwayat absensi","Telusuri catatan kehadiran yang sudah tersimpan","Riwayat absensi","Riwayat kehadiran akan ditampilkan berdasarkan tanggal dan pengguna."],
 "rekap-absensi":["Rekapitulasi absensi","Ringkasan kehadiran peserta didik","Rekapitulasi absensi","Rekap per kelas, siswa, dan periode akan disediakan pada modul ini."],
 "entri-nilai":["Entri nilai","Kelola penilaian peserta didik","Entri nilai","Formulir penilaian mata pelajaran dan kompetensi akan dikembangkan di sini."],
 "rekap-nilai":["Rekapitulasi nilai","Pantau hasil belajar peserta didik","Rekapitulasi nilai","Rekap nilai dapat difilter berdasarkan kelas, mapel, dan semester."],
 jurnal:["Jurnal guru","Dokumentasikan kegiatan pembelajaran","Jurnal pembelajaran","Catatan kegiatan mengajar akan tersimpan pada database jurnal."],
 "laporan-kehadiran":["Laporan kehadiran","Laporan kehadiran peserta didik","Laporan kehadiran","Laporan dapat disusun per kelas dan rentang tanggal."],
 "laporan-nilai":["Laporan nilai","Laporan hasil belajar peserta didik","Laporan nilai","Laporan nilai dapat disiapkan untuk dicetak atau diekspor."],
 "profil-siswa":["Profil siswa","Data dan informasi peserta didik","Profil siswa","Informasi siswa akan terhubung dengan data induk madrasah."],
 "absensi-siswa":["Absensi siswa","Pemantauan kehadiran kelas wali","Absensi siswa","Wali kelas dapat memantau catatan kehadiran peserta didik."],
 "manajemen-siswa":["Manajemen siswa","Kelola data induk peserta didik","Manajemen siswa","Tambah, ubah, dan kelola data siswa sesuai kewenangan."],
 "laporan-siswa":["Laporan siswa","Ringkasan perkembangan peserta didik","Laporan siswa","Laporan perkembangan siswa akan disajikan pada halaman ini."],
 profil:["Profil saya","Informasi akun guru","Profil saya","Pengaturan informasi profil akun akan dikembangkan di sini."]
};
function navigate(page){
  const info=pageInfo[page]||pageInfo.dashboard; $("pageCrumb").textContent=info[0];
  $("dashboardPage").classList.toggle("hidden",page!=="dashboard");$("modulePage").classList.toggle("hidden",page==="dashboard");
  if(page!=="dashboard"){$("moduleTitle").textContent=info[0];$("moduleDesc").textContent=info[1];$("modulePanelTitle").textContent=info[2];$("modulePanelDesc").textContent=info[3];}
  document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("selected",n.dataset.page===page));
  closeSidebar();
}
document.querySelectorAll("[data-page]").forEach(el=>el.addEventListener("click",()=>navigate(el.dataset.page)));
document.querySelectorAll(".group-toggle").forEach(el=>el.addEventListener("click",()=>el.parentElement.classList.toggle("open")));
function closeSidebar(){$("sidebar").classList.remove("show");$("sidebarScrim").classList.remove("show");}
$("menuToggle").addEventListener("click",()=>{$("sidebar").classList.toggle("show");$("sidebarScrim").classList.toggle("show");});
$("sidebarScrim").addEventListener("click",closeSidebar);

supabaseClient.auth.getSession().then(({data})=>{if(data.session)loadApp(data.session.user);});
supabaseClient.auth.onAuthStateChange((event,session)=>{if(event==="SIGNED_OUT"){appView.classList.add("hidden");authView.classList.remove("hidden");}});
// PWA service worker
if("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(console.warn);
