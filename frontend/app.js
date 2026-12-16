const pageNames = {
  dashboard: "Overview",
  chat: "AI assistant",
  students: "Student records",
};

const toast = document.querySelector("#toast");
const chatMessages = document.querySelector("#chat-messages");
const chatForm = document.querySelector("#chat-form");
const chatInput = document.querySelector("#chat-input");
const sendButton = document.querySelector("#send-button");
const suggestionArea = document.querySelector("#suggestion-area");
let toastTimer;
let searchTimer;

async function requestJSON(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }
  return payload;
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("visible"), 4500);
}

function navigate(page) {
  if (!pageNames[page]) return;
  document.querySelectorAll(".page").forEach((section) => section.classList.remove("active"));
  document.querySelector(`#page-${page}`).classList.add("active");
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.pageLink === page);
  });
  document.querySelector("#breadcrumb-current").textContent = pageNames[page];
  document.querySelector("#sidebar").classList.remove("mobile-open");
  if (page === "students") loadStudents();
}

document.querySelectorAll("[data-page-link]").forEach((link) => {
  link.addEventListener("click", () => navigate(link.dataset.pageLink));
});

document.querySelector("#mobile-menu").addEventListener("click", () => {
  document.querySelector("#sidebar").classList.toggle("mobile-open");
});

async function loadDashboard() {
  try {
    const data = await requestJSON("/api/dashboard");
    document.querySelector("#total-students").textContent = data.total_students;
    document.querySelector("#average-marks").textContent = Number(data.average_marks).toFixed(1);
    document.querySelector("#highest-marks").textContent = Number(data.highest_marks).toFixed(0);
    document.querySelector("#lowest-marks").textContent = Number(data.lowest_marks).toFixed(0);
    renderChart(data.subject_averages);
  } catch (error) {
    document.querySelector("#performance-chart").innerHTML =
      '<div class="chart-error">Could not load dashboard data.</div>';
    showToast(error.message);
  }
}

function renderChart(subjects) {
  const chart = document.querySelector("#performance-chart");
  chart.replaceChildren();
  if (!subjects.length) {
    chart.textContent = "No subject marks found in the CSV.";
    chart.classList.add("chart-error");
    return;
  }
  subjects.forEach(({ subject, average }) => {
    const column = document.createElement("div");
    column.className = "chart-column";
    const value = document.createElement("span");
    value.className = "chart-value";
    value.textContent = Number(average).toFixed(1);
    const track = document.createElement("div");
    track.className = "chart-track";
    track.setAttribute("aria-label", `${subject}: average ${Number(average).toFixed(1)} marks`);
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(3, Math.min(100, Number(average)))}%`;
    track.append(bar);
    const label = document.createElement("span");
    label.className = "chart-label";
    label.textContent = subject;
    column.append(value, track, label);
    chart.append(column);
  });
}

async function loadStudents() {
  const params = new URLSearchParams();
  const search = document.querySelector("#student-search").value.trim();
  const subject = document.querySelector("#subject-filter").value;
  const sort = document.querySelector("#marks-sort").value;
  if (search) params.set("search", search);
  if (subject) params.set("subject", subject);
  if (sort) params.set("sort", sort);

  const rows = document.querySelector("#student-rows");
  rows.innerHTML = '<tr><td class="table-message" colspan="6">Loading student records…</td></tr>';
  try {
    const data = await requestJSON(`/api/students?${params.toString()}`);
    populateSubjects(data.subjects);
    renderStudents(data.students);
    document.querySelector("#record-count").textContent =
      `${data.students.length} ${data.students.length === 1 ? "record" : "records"}`;
    document.querySelector("#table-summary").textContent =
      `Showing ${data.students.length} subject ${data.students.length === 1 ? "record" : "records"}`;
  } catch (error) {
    rows.replaceChildren();
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "table-message";
    cell.colSpan = 6;
    cell.textContent = "Could not load student records.";
    row.append(cell);
    rows.append(row);
    document.querySelector("#record-count").textContent = "Records unavailable";
    showToast(error.message);
  }
}

function populateSubjects(subjects) {
  const select = document.querySelector("#subject-filter");
  if (select.dataset.ready) return;
  subjects.forEach((subject) => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    select.append(option);
  });
  select.dataset.ready = "true";
}

function renderStudents(students) {
  const rows = document.querySelector("#student-rows");
  rows.replaceChildren();
  if (!students.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");
    cell.className = "table-message";
    cell.colSpan = 6;
    cell.textContent = "No student records match these filters.";
    row.append(cell);
    rows.append(row);
    return;
  }
  students.forEach((student) => {
    const row = document.createElement("tr");
    const nameCell = document.createElement("td");
    const identity = document.createElement("div");
    identity.className = "student-cell";
    const initial = document.createElement("span");
    initial.className = "student-initial";
    initial.textContent = student.student_name.charAt(0).toUpperCase();
    const name = document.createElement("span");
    name.className = "student-name";
    name.textContent = student.student_name;
    identity.append(initial, name);
    nameCell.append(identity);

    const idCell = document.createElement("td");
    idCell.className = "student-id";
    idCell.textContent = student.student_id;
    const subjectCell = document.createElement("td");
    const subject = document.createElement("span");
    subject.className = "subject-cell";
    subject.textContent = student.subject;
    subjectCell.append(subject);
    const marksCell = document.createElement("td");
    marksCell.className = "mark-cell";
    marksCell.textContent = Number(student.marks).toFixed(0);
    const gradeCell = document.createElement("td");
    const grade = document.createElement("span");
    grade.className = "grade-cell";
    grade.textContent = student.grade;
    gradeCell.append(grade);
    const statusCell = document.createElement("td");
    const status = document.createElement("span");
    status.className = `status status-${student.status.toLowerCase().replaceAll(" ", "-")}`;
    status.textContent = student.status;
    statusCell.append(status);
    row.append(nameCell, idCell, subjectCell, marksCell, gradeCell, statusCell);
    rows.append(row);
  });
}

document.querySelector("#student-search").addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(loadStudents, 200);
});
document.querySelector("#subject-filter").addEventListener("change", loadStudents);
document.querySelector("#marks-sort").addEventListener("change", loadStudents);

function addMessage(role, text) {
  const row = document.createElement("div");
  row.className = `message-row ${role === "user" ? "user-row" : "assistant-row"}`;
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  if (role === "user") {
    avatar.textContent = "FA";
  } else {
    avatar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8m0-12.8L5.6 18.4"/></svg>';
  }
  const content = document.createElement("div");
  content.className = "message-content";
  const author = document.createElement("div");
  author.className = "message-author";
  const authorName = document.createElement("span");
  authorName.textContent = role === "user" ? "You" : "Classwise AI";
  const time = document.createElement("span");
  time.textContent = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  author.append(authorName, time);
  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${role === "user" ? "user-bubble" : "assistant-bubble"}`;
  bubble.textContent = text;
  content.append(author, bubble);
  row.append(avatar, content);
  chatMessages.append(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return row;
}

function addTypingIndicator() {
  const row = document.createElement("div");
  row.className = "message-row assistant-row";
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.textContent = "✦";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble assistant-bubble";
  bubble.setAttribute("aria-label", "Assistant is thinking");
  const dots = document.createElement("span");
  dots.className = "typing-dots";
  for (let index = 0; index < 3; index += 1) dots.append(document.createElement("i"));
  bubble.append(dots);
  row.append(avatar, bubble);
  chatMessages.append(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return row;
}

chatForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = chatInput.value.trim();
  if (!question || sendButton.disabled) return;
  addMessage("user", question);
  chatInput.value = "";
  chatInput.style.height = "auto";
  suggestionArea.hidden = true;
  sendButton.disabled = true;
  const typing = addTypingIndicator();
  try {
    const data = await requestJSON("/api/chat", {
      method: "POST",
      body: JSON.stringify({ question }),
    });
    addMessage("assistant", data.answer);
  } catch (error) {
    addMessage("assistant", error.message);
  } finally {
    typing.remove();
    sendButton.disabled = false;
    chatInput.focus();
  }
});

document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    chatInput.value = button.textContent;
    chatForm.requestSubmit();
  });
});

chatInput.addEventListener("input", () => {
  chatInput.style.height = "auto";
  chatInput.style.height = `${Math.min(chatInput.scrollHeight, 100)}px`;
});
chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

document.querySelector("#clear-chat").addEventListener("click", () => {
  chatMessages.replaceChildren();
  const welcome = document.createElement("div");
  welcome.className = "message-row assistant-row welcome-row";
  const avatar = document.createElement("span");
  avatar.className = "message-avatar";
  avatar.textContent = "✦";
  const content = document.createElement("div");
  content.className = "message-content";
  const author = document.createElement("div");
  author.className = "message-author";
  author.textContent = "Classwise AI";
  const bubble = document.createElement("div");
  bubble.className = "message-bubble assistant-bubble";
  const greeting = document.createElement("p");
  greeting.textContent = "Hello! I'm your AI Student Performance Assistant.";
  const details = document.createElement("p");
  details.textContent = "I can help you understand marks and find insights across the student records. What would you like to know?";
  bubble.append(greeting, details);
  content.append(author, bubble);
  welcome.append(avatar, content);
  chatMessages.append(welcome);
  suggestionArea.hidden = false;
  chatInput.value = "";
  showToast("Chat cleared.");
});

loadDashboard();
