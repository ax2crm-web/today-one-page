// Supabase 연결 (주소와 공개 키는 config.js 에서 가져옴)
const { SUPABASE_URL, SUPABASE_ANON_KEY } = window.APP_CONFIG;
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const $ = (id) => document.getElementById(id);

// 오늘 날짜를 내 컴퓨터 시간 기준 YYYY-MM-DD 로 (서버 기준 UTC 로 하면 한국 오전 9시 전에 날짜가 어긋남)
function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function showMsg(el, text, isError = false) {
  el.textContent = text;
  el.classList.toggle("error", isError);
}

let todayEntryId = null; // 오늘 일기가 이미 있으면 그 id

// ---------------- 화면 전환 ----------------
function render(session) {
  const loggedIn = !!session;
  $("auth-view").hidden = loggedIn;
  $("diary-view").hidden = !loggedIn;
  $("user-bar").hidden = !loggedIn;
  if (loggedIn) {
    $("user-email").textContent = session.user.email;
    $("today-label").textContent = `오늘의 일기 · ${todayString()}`;
    renderProfile(session.user);
    loadFortunes();
    loadDiary();
    loadTodos();
  } else {
    renderProfile(null);
    $("fortune-today").innerHTML = "";
    $("fortune-list").innerHTML = "";
    todayEntryId = null;
    $("diary-content").value = "";
    $("past-list").innerHTML = "";
    $("todo-list").innerHTML = "";
  }
}

// ---------------- 가입 · 로그인 · 로그아웃 ----------------
$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const action = e.submitter?.dataset.action || "login";
  const email = $("email").value.trim();
  const password = $("password").value;
  const msg = $("auth-msg");
  showMsg(msg, "처리 중…");

  if (action === "signup") {
    const { data, error } = await sb.auth.signUp({ email, password });
    if (error) return showMsg(msg, `가입 실패: ${error.message}`, true);
    if (!data.session) {
      showMsg(msg, "가입 완료! 받은 메일함에서 인증 링크를 누른 뒤 로그인하세요.");
    }
  } else {
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return showMsg(msg, `로그인 실패: ${error.message}`, true);
    showMsg(msg, "");
  }
});

$("logout-btn").addEventListener("click", () => sb.auth.signOut());

// ---------------- 일기 불러오기 ----------------
async function loadDiary() {
  const today = todayString();
  const { data, error } = await sb
    .from("diary_entries")
    .select("id, entry_date, content")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) return showMsg($("diary-msg"), `불러오기 실패: ${error.message}`, true);

  const todayEntry = data.find((r) => r.entry_date === today);
  todayEntryId = todayEntry ? todayEntry.id : null;
  $("diary-content").value = todayEntry ? todayEntry.content ?? "" : "";
  $("save-btn").textContent = todayEntry ? "수정 저장" : "저장";

  renderPast(data.filter((r) => r.entry_date !== today));
}

function renderPast(rows) {
  const list = $("past-list");
  list.innerHTML = "";
  if (rows.length === 0) {
    list.innerHTML = '<li class="empty">아직 지난 일기가 없어요.</li>';
    return;
  }
  for (const r of rows) {
    const li = document.createElement("li");
    const date = document.createElement("div");
    date.className = "past-date";
    date.textContent = r.entry_date ?? "(날짜 없음)";
    const body = document.createElement("p");
    body.className = "past-content";
    body.textContent = r.content ?? "";
    li.append(date, body);
    list.append(li);
  }
}

// ---------------- 오늘 일기 저장 (있으면 수정, 없으면 새로 생성) ----------------
$("diary-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const content = $("diary-content").value.trim();
  const msg = $("diary-msg");
  if (!content) return showMsg(msg, "내용을 입력하세요.", true);

  $("save-btn").disabled = true;
  showMsg(msg, "저장 중…");

  const query = todayEntryId
    ? sb.from("diary_entries").update({ content }).eq("id", todayEntryId)
    : sb.from("diary_entries").insert({ entry_date: todayString(), content });
  const { error } = await query;

  $("save-btn").disabled = false;
  if (error) return showMsg(msg, `저장 실패: ${error.message}`, true);
  showMsg(msg, "저장했어요.");
  loadDiary();
});

// ---------------- 운세 (보기 전용: 기록은 Claude Code 쪽에서 fortune_logs 에 저장) ----------------
function fortuneItem(r, withDate) {
  const wrap = document.createElement(withDate ? "li" : "div");
  if (withDate) {
    const date = document.createElement("div");
    date.className = "past-date";
    date.textContent = r.fortune_date;
    wrap.append(date);
  }
  if (r.iljin) {
    const tag = document.createElement("span");
    tag.className = "fortune-iljin";
    tag.textContent = `${r.iljin}일`;
    wrap.append(tag);
  }
  const body = document.createElement("p");
  body.className = "fortune-content";
  body.textContent = r.content;
  wrap.append(body);
  return wrap;
}

async function loadFortunes() {
  const today = todayString();
  $("fortune-label").textContent = `오늘의 운세 · ${today}`;
  const { data, error } = await sb
    .from("fortune_logs")
    .select("fortune_date, iljin, content")
    .order("fortune_date", { ascending: false });
  if (error) return showMsg($("fortune-msg"), `불러오기 실패: ${error.message}`, true);

  const todayBox = $("fortune-today");
  todayBox.innerHTML = "";
  const todayRow = data.find((r) => r.fortune_date === today);
  if (todayRow) {
    todayBox.append(fortuneItem(todayRow, false));
  } else {
    todayBox.innerHTML = '<p class="empty">아직 오늘 운세가 없어요.</p>';
  }

  const list = $("fortune-list");
  list.innerHTML = "";
  const past = data.filter((r) => r.fortune_date !== today);
  if (past.length === 0) {
    list.innerHTML = '<li class="empty">지난 운세 기록이 없어요.</li>';
  } else {
    for (const r of past) list.append(fortuneItem(r, true));
  }
}

// ---------------- 할 일 (추가 · 완료 체크 · 완료 취소, 삭제 없음) ----------------
async function loadTodos() {
  const { data, error } = await sb
    .from("todos")
    .select("id, title, done")
    .order("created_at", { ascending: true });
  if (error) return showMsg($("todo-msg"), `불러오기 실패: ${error.message}`, true);
  renderTodos(data);
}

function renderTodos(rows) {
  const list = $("todo-list");
  list.innerHTML = "";
  if (rows.length === 0) {
    list.innerHTML = '<li class="empty">할 일이 없어요.</li>';
    return;
  }
  for (const t of rows) {
    const li = document.createElement("li");
    li.classList.toggle("done", t.done);
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = t.done;
    box.addEventListener("change", () => toggleTodo(t.id, box, li));
    const text = document.createElement("span");
    text.textContent = t.title;
    label.append(box, text);
    li.append(label);
    list.append(li);
  }
}

async function toggleTodo(id, box, li) {
  const done = box.checked;
  box.disabled = true;
  const { error } = await sb.from("todos").update({ done }).eq("id", id);
  box.disabled = false;
  if (error) {
    box.checked = !done; // 실패하면 원래대로
    return showMsg($("todo-msg"), `변경 실패: ${error.message}`, true);
  }
  li.classList.toggle("done", done);
  showMsg($("todo-msg"), "");
}

$("todo-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = $("todo-title").value.trim();
  const msg = $("todo-msg");
  if (!title) return showMsg(msg, "할 일을 입력하세요.", true);

  $("todo-add-btn").disabled = true;
  const { error } = await sb.from("todos").insert({ title });
  $("todo-add-btn").disabled = false;
  if (error) return showMsg(msg, `추가 실패: ${error.message}`, true);

  $("todo-title").value = "";
  showMsg(msg, "");
  loadTodos();
});

// ---------------- 내 정보 (생년월일 · 일주, user_metadata 에 저장) ----------------
const GAPJA = [
  "갑자", "을축", "병인", "정묘", "무진", "기사", "경오", "신미", "임신", "계유",
  "갑술", "을해", "병자", "정축", "무인", "기묘", "경진", "신사", "임오", "계미",
  "갑신", "을유", "병술", "정해", "무자", "기축", "경인", "신묘", "임진", "계사",
  "갑오", "을미", "병신", "정유", "무술", "기해", "경자", "신축", "임인", "계묘",
  "갑진", "을사", "병오", "정미", "무신", "기유", "경술", "신해", "임자", "계축",
  "갑인", "을묘", "병진", "정사", "무오", "기미", "경신", "신유", "임술", "계해",
];
const BASE_DAY = Date.UTC(2021, 5, 20); // 2021-06-20
const BASE_INDEX = GAPJA.indexOf("기해"); // 35

// "YYYY-MM-DD" → UTC 기준 자정 시각(ms). 없는 날짜면 null
function parseDate(str) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) return null;
  return t;
}

function calcIlju(dateStr) {
  const t = parseDate(dateStr);
  if (t === null) return null;
  const diffDays = Math.round((t - BASE_DAY) / 86400000);
  return GAPJA[(((BASE_INDEX + diffDays) % 60) + 60) % 60];
}

function renderProfile(user) {
  const meta = user?.user_metadata ?? {};
  $("birthdate").value = meta.birthdate ?? "";
  $("ilju-value").textContent = meta.ilju ? `${meta.ilju}일` : "아직 없음";
  showMsg($("profile-msg"), "");
  renderDayFortune(meta.ilju);
}

// ---------------- 오늘 일진 · 오행 관계 (화면을 연 날짜, 한국 시간 기준) ----------------
const STEM_ELEMENT = { 갑: 0, 을: 0, 병: 1, 정: 1, 무: 2, 기: 2, 경: 3, 신: 3, 임: 4, 계: 4 };
const ELEMENT_NAME = ["목", "화", "토", "금", "수"]; // 상생 순서 목→화→토→금→수→목

function koreaTodayString() {
  // en-CA 형식은 YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul" }).format(new Date());
}

function elementRelation(myIlju, dayIljin) {
  const me = STEM_ELEMENT[myIlju[0]];
  const day = STEM_ELEMENT[dayIljin[0]];
  const pair = `${myIlju[0]}(${ELEMENT_NAME[me]}) · ${dayIljin[0]}(${ELEMENT_NAME[day]})`;
  let text;
  if (me === day) text = "같은 기운의 날";
  else if ((me + 1) % 5 === day) text = "기운을 나눠 주는 날"; // 내가 생함
  else if ((day + 1) % 5 === me) text = "기운을 받는 날";      // 나를 생함
  else if ((me + 2) % 5 === day) text = "내가 이끄는 날";      // 내가 극함 (목→토→수→화→금→목)
  else text = "조심해서 움직이는 날";                           // 나를 극함
  return `${pair} → ${text}`;
}

function renderDayFortune(myIlju) {
  const dayIljin = calcIlju(koreaTodayString());
  $("day-iljin").textContent = `${dayIljin}일`;
  const line = $("day-relation");
  if (myIlju) {
    line.textContent = elementRelation(myIlju, dayIljin);
    line.classList.remove("empty");
  } else {
    line.textContent = "내 정보에 생년월일을 저장하면 오늘의 기운을 볼 수 있어요.";
    line.classList.add("empty");
  }
}

$("profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const birthdate = $("birthdate").value.trim();
  const msg = $("profile-msg");
  const ilju = calcIlju(birthdate);
  if (!ilju) return showMsg(msg, "YYYY-MM-DD 형식의 올바른 날짜를 입력하세요.", true);

  $("profile-save-btn").disabled = true;
  const { data, error } = await sb.auth.updateUser({ data: { birthdate, ilju } });
  $("profile-save-btn").disabled = false;
  if (error) return showMsg(msg, `저장 실패: ${error.message}`, true);

  renderProfile(data.user);
  showMsg(msg, "저장했어요.");
});

// ---------------- 시작 ----------------
// 처음 열 때(INITIAL_SESSION)와 로그인·로그아웃 때마다 화면을 다시 그림.
// 내 정보 저장(USER_UPDATED)·토큰 갱신 때는 쓰던 일기가 지워지지 않도록 다시 그리지 않음
sb.auth.onAuthStateChange((event, session) => {
  if (event === "USER_UPDATED" || event === "TOKEN_REFRESHED") return;
  render(session);
});
