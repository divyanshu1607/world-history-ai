const $ = (s) => document.querySelector(s);
const state = { user: null, conversations: [], currentId: null, messages: [], busy: false, authMode: "login", pendingTool: null };
const api = async (url, options = {}) => {
  const res = await fetch(url, { credentials: "same-origin", headers: { "Content-Type": "application/json", ...(options.headers || {}) }, ...options });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Request failed.");
  return data;
};
function toast(message) { const el = $("#toast"); el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 2600); }
function escapeHTML(s) { return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }
function renderMarkdown(text) {
  const html = window.marked ? marked.parse(text, { breaks: true, gfm: true }) : `<p>${escapeHTML(text)}</p>`;
  return window.DOMPurify ? DOMPurify.sanitize(html) : html;
}
function setAuthMode(mode) {
  state.authMode = mode;
  const register = mode === "register";
  $("#authEyebrow").textContent = register ? "START YOUR JOURNEY" : "WELCOME BACK";
  $("#authTitle").textContent = register ? "Create your account" : "Sign in to explore";
  $("#authDesc").textContent = register ? "Save your discoveries and continue anytime." : "Continue your journey through history.";
  $("#nameField").classList.toggle("hidden", !register);
  $("#authName").required = register;
  $("#authPassword").autocomplete = register ? "new-password" : "current-password";
  $("#authSubmit").innerHTML = register ? 'Create account <i class="bi bi-arrow-right"></i>' : 'Sign in <i class="bi bi-arrow-right"></i>';
  $("#switchText").textContent = register ? "Already have an account?" : "New to World History AI?";
  $("#switchAuth").textContent = register ? "Sign in" : "Create an account";
  $("#authError").textContent = "";
}
$("#switchAuth").addEventListener("click", () => setAuthMode(state.authMode === "login" ? "register" : "login"));
$("#authForm").addEventListener("submit", async e => {
  e.preventDefault(); $("#authError").textContent = "";
  const body = { email: $("#authEmail").value, password: $("#authPassword").value };
  if (state.authMode === "register") body.name = $("#authName").value;
  try {
    const data = await api(`/api/auth/${state.authMode}`, { method: "POST", body: JSON.stringify(body) });
    state.user = data.user; showApp(); await loadConversations();
  } catch (err) { $("#authError").textContent = err.message; }
});
function showApp() {
  $("#authScreen").classList.add("hidden"); $("#app").classList.remove("hidden");
  $("#profileName").textContent = state.user.name; $("#profileEmail").textContent = state.user.email;
  $("#avatar").textContent = state.user.name.slice(0,1).toUpperCase();
}
async function boot() {
  try { const data = await api("/api/auth/me"); state.user = data.user; showApp(); await loadConversations(); }
  catch { $("#authScreen").classList.remove("hidden"); $("#app").classList.add("hidden"); }
}
async function loadConversations() {
  const data = await api("/api/chat/conversations"); state.conversations = data.conversations; renderConversations();
}
function renderConversations() {
  const term = ($("#searchChats").value || "").toLowerCase();
  const list = $("#conversationList"); list.innerHTML = "";
  const filtered = state.conversations.filter(c => c.title.toLowerCase().includes(term));
  if (!filtered.length) { list.innerHTML = `<div style="padding:12px 8px;color:#747d8d;font-size:11px">${term ? "No matching conversations" : "Your conversations will appear here."}</div>`; return; }
  filtered.forEach(c => {
    const row = document.createElement("div"); row.className = `conversation-item ${state.currentId === c._id ? "active" : ""}`;
    row.innerHTML = `<i class="bi bi-chat-left-text"></i><span class="conv-title">${escapeHTML(c.title)}</span><button class="conv-delete" title="Conversation options"><i class="bi bi-three-dots"></i></button>`;
    row.addEventListener("click", e => { if (e.target.closest(".conv-delete")) { e.stopPropagation(); conversationMenu(c); } else openConversation(c._id); });
    list.appendChild(row);
  });
}
async function openConversation(id) {
  try {
    const data = await api(`/api/chat/conversations/${id}`);
    state.currentId = id; state.messages = data.messages; $("#topTitle").textContent = data.conversation.title.toUpperCase();
    $("#welcome").classList.add("hidden"); $("#chatArea").classList.remove("hidden"); renderMessages(); renderConversations();
    $("#sidebar").classList.remove("open");
  } catch (e) { toast(e.message); }
}
function renderMessages() {
  const box = $("#messages"); box.innerHTML = "";
  state.messages.forEach(m => appendMessage(m, false));
  box.scrollTop = box.scrollHeight;
}
function appendMessage(m, scroll = true) {
  const box = $("#messages"), div = document.createElement("div");
  div.className = `message ${m.role}`;
  const content = m.role === "assistant" ? renderMarkdown(m.content) : escapeHTML(m.content);
  div.innerHTML = `<div class="msg-avatar"><i class="bi ${m.role === "assistant" ? "bi-hourglass-split" : "bi-person-fill"}"></i></div><div class="message-content">${content}</div>`;
  if (m.role === "assistant") {
    const actions = document.createElement("div"); actions.className = "message-actions";
    const copy = document.createElement("button"); copy.innerHTML = '<i class="bi bi-copy"></i> Copy'; copy.onclick = () => navigator.clipboard?.writeText(m.content).then(() => toast("Copied to clipboard")).catch(() => toast("Could not copy."));
    actions.appendChild(copy); div.querySelector(".message-content").appendChild(actions);
  }
  box.appendChild(div); if (scroll) box.scrollTop = box.scrollHeight;
}
function showTyping() {
  const div = document.createElement("div"); div.className = "message assistant"; div.id = "typing";
  div.innerHTML = '<div class="msg-avatar"><i class="bi bi-hourglass-split"></i></div><div class="message-content"><div class="typing"><span></span><span></span><span></span></div></div>';
  $("#messages").appendChild(div); $("#messages").scrollTop = $("#messages").scrollHeight;
}
async function sendMessage(text) {
  const message = (text ?? $("#messageInput").value).trim();
  if (!message || state.busy) return;
  state.busy = true; $("#sendBtn").disabled = true; $("#messageInput").value = ""; autoResize();
  $("#welcome").classList.add("hidden"); $("#chatArea").classList.remove("hidden");
  if (state.currentId) appendMessage({ role: "user", content: message });
  else appendMessage({ role: "user", content: message });
  showTyping();
  try {
    const data = await api("/api/chat/send", { method: "POST", body: JSON.stringify({ message, conversationId: state.currentId, mode: $("#answerMode").value }) });
    state.currentId = data.conversationId;
    const typing = $("#typing"); if (typing) typing.remove();
    // The optimistic user message is replaced by canonical stored messages.
    state.messages.push(data.userMessage, data.assistantMessage);
    appendMessage(data.assistantMessage);
    $("#topTitle").textContent = data.conversation.title.toUpperCase();
    await loadConversations();
  } catch (err) {
    $("#typing")?.remove();
    appendMessage({ role: "assistant", content: `**I couldn't complete that request.** ${err.message}` });
    if (!state.currentId) { $("#welcome").classList.remove("hidden"); $("#chatArea").classList.add("hidden"); }
    toast(err.message);
  } finally { state.busy = false; $("#sendBtn").disabled = false; $("#messageInput").focus(); }
}
function autoResize() { const el = $("#messageInput"); el.style.height = "auto"; el.style.height = Math.min(el.scrollHeight, 160) + "px"; }
$("#messageInput").addEventListener("input", autoResize);
$("#messageInput").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); } });
$("#sendBtn").addEventListener("click", () => sendMessage());
$("#newChat").addEventListener("click", () => {
  state.currentId = null; state.messages = []; $("#messages").innerHTML = "";
  $("#welcome").classList.remove("hidden"); $("#chatArea").classList.add("hidden"); $("#topTitle").textContent = "NEW EXPLORATION";
  $("#sidebar").classList.remove("open"); renderConversations(); $("#messageInput").focus();
});
$("#searchChats").addEventListener("input", renderConversations);
function conversationMenu(c) {
  const choice = prompt("Enter R to rename or D to delete this conversation.");
  if (!choice) return;
  if (choice.toLowerCase() === "r") {
    const title = prompt("New conversation title:", c.title);
    if (title?.trim()) api(`/api/chat/conversations/${c._id}`, { method: "PUT", body: JSON.stringify({ title }) }).then(loadConversations).catch(e => toast(e.message));
  } else if (choice.toLowerCase() === "d" && confirm("Delete this conversation and all its messages?")) {
    api(`/api/chat/conversations/${c._id}`, { method: "DELETE" }).then(async () => {
      if (state.currentId === c._id) $("#newChat").click();
      await loadConversations(); toast("Conversation deleted.");
    }).catch(e => toast(e.message));
  }
}
$("#profileButton").addEventListener("click", () => $("#profileMenu").classList.toggle("hidden"));
$("#logoutBtn").addEventListener("click", async () => { await api("/api/auth/logout", { method: "POST" }); location.reload(); });
function toggleTheme() { document.body.classList.toggle("light"); localStorage.setItem("wh-theme", document.body.classList.contains("light") ? "light" : "dark"); }
$("#themeBtn").addEventListener("click", toggleTheme); $("#themeTopBtn").addEventListener("click", toggleTheme);
if (localStorage.getItem("wh-theme") === "light") document.body.classList.add("light");
$("#settingsBtn").addEventListener("click", () => openModal("Profile settings", `<form id="profileForm"><label>Your display name</label><input id="profileEditName" value="${escapeHTML(state.user.name)}" required><button class="primary-btn full">Save profile</button></form><form id="passwordForm"><label>Current password</label><input id="currentPassword" type="password" required><label>New password (8+ characters)</label><input id="newPassword" type="password" minlength="8" required><button class="primary-btn full">Change password</button></form>`));
function openModal(title, html) { $("#modalTitle").textContent = title; $("#modalBody").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modalClose").addEventListener("click", closeModal); $("#modal").addEventListener("click", e => { if (e.target.id === "modal") closeModal(); });
$("#modalBody").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    if (e.target.id === "profileForm") {
      const data = await api("/api/users/profile", { method: "PUT", body: JSON.stringify({ name: $("#profileEditName").value }) });
      state.user = data.user; showApp(); toast("Profile updated."); closeModal();
    } else if (e.target.id === "passwordForm") {
      await api("/api/users/change-password", { method: "PUT", body: JSON.stringify({ currentPassword: $("#currentPassword").value, newPassword: $("#newPassword").value }) });
      toast("Password updated."); e.target.reset();
    }
  } catch (err) { toast(err.message); }
});
$("#openSidebar").addEventListener("click", () => $("#sidebar").classList.add("open")); $("#closeSidebar").addEventListener("click", () => $("#sidebar").classList.remove("open"));
document.querySelectorAll(".suggestion").forEach(b => b.addEventListener("click", () => sendMessage(b.dataset.prompt)));
function toolForm(tool) {
  if (tool === "timeline") openModal("Build a historical timeline", `<form id="toolForm"><label>Historical topic or event</label><input id="toolTopic" placeholder="e.g. The rise and fall of the Roman Empire" required><button class="primary-btn full">Generate timeline</button></form>`);
  if (tool === "quiz") openModal("Create a history quiz", `<form id="toolForm"><label>Quiz topic</label><input id="toolTopic" placeholder="e.g. Ancient Egypt" required><button class="primary-btn full">Generate quiz</button></form>`);
  if (tool === "compare") openModal("Compare historical subjects", `<form id="toolForm"><label>First subject</label><input id="toolFirst" placeholder="e.g. Roman Empire" required><label>Second subject</label><input id="toolSecond" placeholder="e.g. Han Dynasty" required><button class="primary-btn full">Compare subjects</button></form>`);
  state.pendingTool = tool;
}
document.querySelectorAll("[data-tool]").forEach(b => b.addEventListener("click", () => toolForm(b.dataset.tool)));
$("#modalBody").addEventListener("submit", async e => {
  if (e.target.id !== "toolForm") return;
  e.preventDefault(); const tool = state.pendingTool; const btn = e.target.querySelector("button"); btn.disabled = true; btn.textContent = "Generating…";
  try {
    let endpoint, body;
    if (tool === "compare") { endpoint = "/api/ai/compare"; body = { first: $("#toolFirst").value, second: $("#toolSecond").value }; }
    else { endpoint = `/api/ai/${tool}`; body = { topic: $("#toolTopic").value }; }
    const data = await api(endpoint, { method: "POST", body: JSON.stringify(body) });
    closeModal(); state.currentId = null; state.messages = []; $("#messages").innerHTML = "";
    $("#welcome").classList.add("hidden"); $("#chatArea").classList.remove("hidden");
    appendMessage({ role: "user", content: tool === "compare" ? `Compare ${body.first} and ${body.second}` : `${tool}: ${body.topic}` });
    appendMessage({ role: "assistant", content: data.answer });
    toast("Generated successfully. Use New conversation to start a saved chat.");
  } catch (err) { toast(err.message); btn.disabled = false; btn.textContent = "Try again"; }
});
$("#exportBtn").addEventListener("click", () => {
  if (!state.messages.length) return toast("There are no saved messages to export.");
  const text = state.messages.map(m => `${m.role.toUpperCase()}\n${m.content}`).join("\n\n--------------------\n\n");
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" }); const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "world-history-conversation.txt"; a.click(); URL.revokeObjectURL(url);
});
boot();
