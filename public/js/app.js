const $ = (s) => document.querySelector(s);

const state = {
  user: null,
  conversations: [],
  currentId: null,
  messages: [],
  busy: false,
  authMode: "login",
  pendingTool: null,
};

const api = async (url, options = {}) => {
  const res = await fetch(url, {
    ...options,
    credentials: options.credentials || "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => ({}))
    : {};

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status}).`);
  }

  return data;
};

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");

  setTimeout(() => el.classList.remove("show"), 2600);
}

function escapeHTML(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
}

function renderMarkdown(text) {
  const html = window.marked
    ? marked.parse(text, { breaks: true, gfm: true })
    : `<p>${escapeHTML(text)}</p>`;

  return window.DOMPurify ? DOMPurify.sanitize(html) : html;
}

/* =========================
   AUTHENTICATION
========================= */

function setAuthMode(mode) {
  state.authMode = mode;

  const register = mode === "register";

  $("#authEyebrow").textContent = register
    ? "START YOUR JOURNEY"
    : "WELCOME BACK";

  $("#authTitle").textContent = register
    ? "Create your account"
    : "Sign in to explore";

  $("#authDesc").textContent = register
    ? "Save your discoveries and continue anytime."
    : "Continue your journey through history.";

  $("#nameField").classList.toggle("hidden", !register);
  $("#authName").required = register;

  if ($("#confirmPasswordField")) {
    $("#confirmPasswordField").classList.toggle("hidden", !register);
    $("#confirmPassword").required = register;

    if (!register) {
      $("#confirmPassword").value = "";
    }
  }

  if ($("#forgotPasswordContainer")) {
    $("#forgotPasswordContainer").classList.toggle("hidden", register);
  }

  $("#authPassword").autocomplete = register
    ? "new-password"
    : "current-password";

  $("#authSubmit").innerHTML = register
    ? 'Create account <i class="bi bi-arrow-right"></i>'
    : 'Sign in <i class="bi bi-arrow-right"></i>';

  $("#switchText").textContent = register
    ? "Already have an account?"
    : "New to Historical Archives?";

  $("#switchAuth").textContent = register ? "Sign in" : "Create an account";

  $("#authError").textContent = "";
}

function validEmail(email) {
  const value = String(email || "").trim();

  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

/* SHOW / HIDE PASSWORD */

function togglePassword(input, button) {
  if (!input || !button) return;

  const show = input.type === "password";

  input.type = show ? "text" : "password";

  button.setAttribute("aria-pressed", String(show));

  button.setAttribute("aria-label", show ? "Hide password" : "Show password");

  const icon = button.querySelector("i");

  if (icon) {
    icon.className = show ? "bi bi-eye-slash" : "bi bi-eye";
  }
}

$("#togglePassword")?.addEventListener("click", () => {
  togglePassword($("#authPassword"), $("#togglePassword"));
});

document.querySelectorAll("[data-toggle-password]").forEach((button) => {
  button.addEventListener("click", () => {
    togglePassword(
      document.getElementById(button.dataset.togglePassword),
      button,
    );
  });
});

/* SWITCH LOGIN / REGISTER */

$("#switchAuth").addEventListener("click", () => {
  setAuthMode(state.authMode === "login" ? "register" : "login");
});

/* LOGIN / REGISTER SUBMISSION */

$("#authForm").addEventListener("submit", async (e) => {
  e.preventDefault();

  $("#authError").textContent = "";

  const email = $("#authEmail").value.trim().toLowerCase();
  const password = $("#authPassword").value;

  const body = {
    email,
    password,
  };

  if (!validEmail(email)) {
    $("#authError").textContent = "Please enter a valid email address.";

    $("#authEmail").focus();
    return;
  }

  if (password.length < 8) {
    $("#authError").textContent = "Password must be at least 8 characters.";

    $("#authPassword").focus();
    return;
  }

  if (state.authMode === "register") {
    const name = $("#authName").value.trim();
    const confirmPassword = $("#confirmPassword").value;

    if (!name) {
      $("#authError").textContent = "Please enter your name.";

      $("#authName").focus();
      return;
    }

    if (password !== confirmPassword) {
      $("#authError").textContent = "Passwords do not match.";

      $("#confirmPassword").focus();
      return;
    }

    body.name = name;
  }

  $("#authSubmit").disabled = true;

  try {
    const data = await api(`/api/auth/${state.authMode}`, {
      method: "POST",
      body: JSON.stringify(body),
    });

    state.user = data.user;

    $("#authForm").reset();

    showApp();

    await loadConversations();
  } catch (err) {
    $("#authError").textContent = err.message;
  } finally {
    $("#authSubmit").disabled = false;
  }
});

/* =========================
   FORGOT PASSWORD
========================= */

$("#forgotPasswordBtn")?.addEventListener("click", () => {
  openModal(
    "Reset your password",

    `
      <form id="forgotPasswordForm">

        <p>
          Enter your account email.
          If an account exists, reset instructions will be sent.
        </p>

        <label for="forgotEmail">
          Email address
        </label>

        <input
          id="forgotEmail"
          type="email"
          maxlength="254"
          autocomplete="email"
          required
          placeholder="you@example.com"
        >

        <button class="primary-btn full" type="submit">
          Send reset link
        </button>

        <p
          id="forgotError"
          class="error-text"
          role="alert"
        ></p>

      </form>
    `,
  );

  $("#forgotEmail").value = $("#authEmail").value.trim();
});

/* =========================
   RESET PASSWORD
========================= */

async function handleResetToken() {
  // New reset emails use the URL fragment so the secret token is not sent
  // to the web server or included in HTTP Referer headers. Query tokens remain
  // supported to avoid breaking reset links already sent before this update.
  const hashParams = new URLSearchParams(location.hash.replace(/^#/, ""));
  const queryParams = new URLSearchParams(location.search);
  const token =
    hashParams.get("resetToken") ||
    hashParams.get("token") ||
    queryParams.get("resetToken") ||
    queryParams.get("token");

  if (!token) return;

  openModal(
    "Choose a new password",

    `
      <form id="resetPasswordForm">

        <label for="resetNewPassword">
          New password
        </label>

        <input
          id="resetNewPassword"
          type="password"
          minlength="8"
          autocomplete="new-password"
          required
        >

        <label for="resetConfirmPassword">
          Confirm new password
        </label>

        <input
          id="resetConfirmPassword"
          type="password"
          minlength="8"
          autocomplete="new-password"
          required
        >

        <button class="primary-btn full" type="submit">
          Update password
        </button>

        <p
          id="resetError"
          class="error-text"
          role="alert"
        ></p>

      </form>
    `,
  );

  $("#resetPasswordForm").dataset.token = token;
}

/* =========================
   APPLICATION
========================= */

function showApp() {
  $("#authScreen").classList.add("hidden");

  $("#app").classList.remove("hidden");

  $("#profileName").textContent = state.user.name;

  $("#profileEmail").textContent = state.user.email;

  $("#avatar").textContent = state.user.name.slice(0, 1).toUpperCase();
}

async function boot() {
  await handleResetToken();

  try {
    const data = await api("/api/auth/me");

    if (!data.user) {
      $("#authScreen").classList.remove("hidden");
      $("#app").classList.add("hidden");
      return;
    }

    state.user = data.user;
    showApp();

    try {
      await loadConversations();
    } catch (error) {
      toast(`Your account is signed in, but conversations could not load: ${error.message}`);
    }
  } catch (error) {
    $("#authScreen").classList.remove("hidden");
    $("#app").classList.add("hidden");
  }
}

/* =========================
   CONVERSATIONS
========================= */

async function loadConversations() {
  const data = await api("/api/chat/conversations");

  state.conversations = data.conversations;

  renderConversations();
}

function renderConversations() {
  const term = ($("#searchChats").value || "").toLowerCase();

  const list = $("#conversationList");

  list.innerHTML = "";

  const filtered = state.conversations.filter((c) =>
    c.title.toLowerCase().includes(term),
  );

  if (!filtered.length) {
    list.innerHTML = `
      <div style="padding:12px 8px;color:#747d8d;font-size:11px">
        ${
          term
            ? "No matching conversations"
            : "Your conversations will appear here."
        }
      </div>
    `;

    return;
  }

  filtered.forEach((c) => {
    const row = document.createElement("div");

    row.className = `conversation-item ${
      state.currentId === c._id ? "active" : ""
    }`;

    row.innerHTML = `
      <i class="bi bi-chat-left-text"></i>

      <span class="conv-title">
        ${escapeHTML(c.title)}
      </span>

      <button
        class="conv-delete"
        title="Conversation options"
      >
        <i class="bi bi-three-dots"></i>
      </button>
    `;

    row.addEventListener("click", (e) => {
      if (e.target.closest(".conv-delete")) {
        e.stopPropagation();

        conversationMenu(c);
      } else {
        openConversation(c._id);
      }
    });

    list.appendChild(row);
  });
}

async function openConversation(id) {
  try {
    const data = await api(`/api/chat/conversations/${id}`);

    state.currentId = id;

    state.messages = data.messages;

    $("#topTitle").textContent = data.conversation.title.toUpperCase();

    $("#welcome").classList.add("hidden");

    $("#chatArea").classList.remove("hidden");

    renderMessages();

    renderConversations();

    $("#sidebar").classList.remove("open");
  } catch (e) {
    toast(e.message);
  }
}

/* =========================
   MESSAGES
========================= */

function renderMessages() {
  const box = $("#messages");

  box.innerHTML = "";

  state.messages.forEach((m) => {
    appendMessage(m, false);
  });

  box.scrollTop = box.scrollHeight;
}

function appendMessage(m, scroll = true) {
  const box = $("#messages");

  const div = document.createElement("div");

  div.className = `message ${m.role}`;

  const content =
    m.role === "assistant" ? renderMarkdown(m.content) : escapeHTML(m.content);

  div.innerHTML = `
    <div class="msg-avatar">
      <i class="bi ${
        m.role === "assistant" ? "bi-hourglass-split" : "bi-person-fill"
      }"></i>
    </div>

    <div class="message-content">
      ${content}
    </div>
  `;

  if (m.role === "assistant") {
    const actions = document.createElement("div");

    actions.className = "message-actions";

    const copy = document.createElement("button");

    copy.innerHTML = '<i class="bi bi-copy"></i> Copy';

    copy.onclick = () =>
      navigator.clipboard
        ?.writeText(m.content)
        .then(() => toast("Copied to clipboard"))
        .catch(() => toast("Could not copy."));

    actions.appendChild(copy);

    div.querySelector(".message-content").appendChild(actions);
  }

  box.appendChild(div);

  if (scroll) {
    box.scrollTop = box.scrollHeight;
  }
}

function showTyping() {
  const div = document.createElement("div");

  div.className = "message assistant";

  div.id = "typing";

  div.innerHTML = `
    <div class="msg-avatar">
      <i class="bi bi-hourglass-split"></i>
    </div>

    <div class="message-content">
      <div class="typing">
        <span></span>
        <span></span>
        <span></span>
      </div>
    </div>
  `;

  $("#messages").appendChild(div);

  $("#messages").scrollTop = $("#messages").scrollHeight;
}

async function sendMessage(text) {
  const message = (text ?? $("#messageInput").value).trim();

  if (!message || state.busy) return;

  state.busy = true;

  $("#sendBtn").disabled = true;

  $("#messageInput").value = "";

  autoResize();

  $("#welcome").classList.add("hidden");

  $("#chatArea").classList.remove("hidden");

  appendMessage({
    role: "user",
    content: message,
  });

  showTyping();

  try {
    const data = await api("/api/chat/send", {
      method: "POST",

      body: JSON.stringify({
        message,
        conversationId: state.currentId,
        mode: $("#answerMode").value,
      }),
    });

    state.currentId = data.conversationId;

    const typing = $("#typing");

    if (typing) {
      typing.remove();
    }

    state.messages.push(data.userMessage, data.assistantMessage);

    appendMessage(data.assistantMessage);

    $("#topTitle").textContent = data.conversation.title.toUpperCase();

    await loadConversations();
  } catch (err) {
    $("#typing")?.remove();

    appendMessage({
      role: "assistant",
      content: `**I couldn't complete that request.** ${err.message}`,
    });

    if (!state.currentId) {
      $("#welcome").classList.remove("hidden");

      $("#chatArea").classList.add("hidden");
    }

    toast(err.message);
  } finally {
    state.busy = false;

    $("#sendBtn").disabled = false;

    $("#messageInput").focus();
  }
}

/* =========================
   CHAT INPUT
========================= */

function autoResize() {
  const el = $("#messageInput");

  el.style.height = "auto";

  el.style.height = Math.min(el.scrollHeight, 160) + "px";
}

$("#messageInput").addEventListener("input", autoResize);

$("#messageInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();

    sendMessage();
  }
});

$("#sendBtn").addEventListener("click", () => {
  sendMessage();
});

$("#newChat").addEventListener("click", () => {
  state.currentId = null;

  state.messages = [];

  $("#messages").innerHTML = "";

  $("#welcome").classList.remove("hidden");

  $("#chatArea").classList.add("hidden");

  $("#topTitle").textContent = "NEW EXPLORATION";

  $("#sidebar").classList.remove("open");

  renderConversations();

  $("#messageInput").focus();
});

$("#searchChats").addEventListener("input", renderConversations);

/* =========================
   CONVERSATION MENU
========================= */

function conversationMenu(c) {
  const choice = prompt("Enter R to rename or D to delete this conversation.");

  if (!choice) return;

  if (choice.toLowerCase() === "r") {
    const title = prompt("New conversation title:", c.title);

    if (title?.trim()) {
      api(`/api/chat/conversations/${c._id}`, {
        method: "PUT",
        body: JSON.stringify({ title }),
      })
        .then(loadConversations)
        .catch((e) => toast(e.message));
    }
  } else if (
    choice.toLowerCase() === "d" &&
    confirm("Delete this conversation and all its messages?")
  ) {
    api(`/api/chat/conversations/${c._id}`, {
      method: "DELETE",
    })
      .then(async () => {
        if (state.currentId === c._id) {
          $("#newChat").click();
        }

        await loadConversations();

        toast("Conversation deleted.");
      })
      .catch((e) => toast(e.message));
  }
}

/* =========================
   PROFILE AND SETTINGS
========================= */

$("#profileButton").addEventListener("click", () => {
  $("#profileMenu").classList.toggle("hidden");
});

$("#logoutBtn").addEventListener("click", async () => {
  await api("/api/auth/logout", {
    method: "POST",
  });

  location.reload();
});

function toggleTheme() {
  document.body.classList.toggle("light");

  localStorage.setItem(
    "wh-theme",
    document.body.classList.contains("light") ? "light" : "dark",
  );
}

$("#themeBtn").addEventListener("click", toggleTheme);

$("#themeTopBtn").addEventListener("click", toggleTheme);

if (localStorage.getItem("wh-theme") === "light") {
  document.body.classList.add("light");
}

$("#settingsBtn").addEventListener("click", () => {
  openModal(
    "Profile settings",

    `
      <form id="profileForm">

        <label>Your display name</label>

        <input
          id="profileEditName"
          value="${escapeHTML(state.user.name)}"
          required
        >

        <button class="primary-btn full">
          Save profile
        </button>

      </form>

      <form id="passwordForm">

        <label>Current password</label>

        <input
          id="currentPassword"
          type="password"
          required
        >

        <label>New password (8+ characters)</label>

        <input
          id="newPassword"
          type="password"
          minlength="8"
          required
        >

        <button class="primary-btn full">
          Change password
        </button>

      </form>
    `,
  );
});

/* =========================
   MODAL
========================= */

function openModal(title, html) {
  $("#modalTitle").textContent = title;

  $("#modalBody").innerHTML = html;

  $("#modal").classList.remove("hidden");
}

function closeModal() {
  $("#modal").classList.add("hidden");
}

$("#modalClose").addEventListener("click", closeModal);

$("#modal").addEventListener("click", (e) => {
  if (e.target.id === "modal") {
    closeModal();
  }
});

/* =========================
   MODAL FORM SUBMISSION
========================= */

$("#modalBody").addEventListener("submit", async (e) => {
  e.preventDefault();

  try {
    /* PROFILE UPDATE */

    if (e.target.id === "profileForm") {
      const data = await api("/api/users/profile", {
        method: "PUT",

        body: JSON.stringify({
          name: $("#profileEditName").value,
        }),
      });

      state.user = data.user;

      showApp();

      toast("Profile updated.");

      closeModal();
    } else if (e.target.id === "passwordForm") {

    /* CHANGE PASSWORD */
      await api("/api/users/change-password", {
        method: "PUT",

        body: JSON.stringify({
          currentPassword: $("#currentPassword").value,
          newPassword: $("#newPassword").value,
        }),
      });

      toast("Password updated.");

      e.target.reset();
    } else if (e.target.id === "forgotPasswordForm") {

    /* FORGOT PASSWORD */
      const email = $("#forgotEmail").value.trim().toLowerCase();

      if (!validEmail(email)) {
        $("#forgotError").textContent = "Please enter a valid email address.";

        return;
      }

      const button = e.target.querySelector("button[type='submit']");

      button.disabled = true;

      await api("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });

      e.target.innerHTML = `
        <p>
          If an account matches that email,
          password-reset instructions will be sent.
          Check your inbox and spam folder.
        </p>

        <button
          type="button"
          class="primary-btn full"
          id="forgotDone"
        >
          Done
        </button>
      `;

      $("#forgotDone").addEventListener("click", closeModal);
    } else if (e.target.id === "resetPasswordForm") {

    /* RESET PASSWORD */
      const password = $("#resetNewPassword").value;

      const confirmPassword = $("#resetConfirmPassword").value;

      if (password.length < 8) {
        throw new Error("Password must be at least 8 characters.");
      }

      if (password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      await api("/api/auth/reset-password", {
        method: "POST",

        body: JSON.stringify({
          token: e.target.dataset.token,
          password,
        }),
      });

      closeModal();

      history.replaceState({}, document.title, location.pathname);

      setAuthMode("login");

      toast("Password reset successfully. Please sign in.");
    }
  } catch (err) {
    const target =
      e.target.id === "forgotPasswordForm"
        ? $("#forgotError")
        : e.target.id === "resetPasswordForm"
          ? $("#resetError")
          : null;

    if (target) {
      target.textContent = err.message;
    } else {
      toast(err.message);
    }

    const button = e.target.querySelector("button[type='submit']");

    if (button) {
      button.disabled = false;
    }
  }
});

/* =========================
   SIDEBAR
========================= */

$("#openSidebar").addEventListener("click", () => {
  $("#sidebar").classList.add("open");
});

$("#closeSidebar").addEventListener("click", () => {
  $("#sidebar").classList.remove("open");
});

/* =========================
   SUGGESTIONS
========================= */

document.querySelectorAll(".suggestion").forEach((b) => {
  b.addEventListener("click", () => {
    sendMessage(b.dataset.prompt);
  });
});

/* =========================
   AI TOOLS
========================= */

function toolForm(tool) {
  if (tool === "timeline") {
    openModal(
      "Build a historical timeline",

      `
        <form id="toolForm">

          <label>Historical topic or event</label>

          <input
            id="toolTopic"
            placeholder="e.g. The rise and fall of the Roman Empire"
            required
          >

          <button class="primary-btn full">
            Generate timeline
          </button>

        </form>
      `,
    );
  }

  if (tool === "quiz") {
    openModal(
      "Create a history quiz",

      `
        <form id="toolForm">

          <label>Quiz topic</label>

          <input
            id="toolTopic"
            placeholder="e.g. Ancient Egypt"
            required
          >

          <button class="primary-btn full">
            Generate quiz
          </button>

        </form>
      `,
    );
  }

  if (tool === "compare") {
    openModal(
      "Compare historical subjects",

      `
        <form id="toolForm">

          <label>First subject</label>

          <input
            id="toolFirst"
            placeholder="e.g. Roman Empire"
            required
          >

          <label>Second subject</label>

          <input
            id="toolSecond"
            placeholder="e.g. Han Dynasty"
            required
          >

          <button class="primary-btn full">
            Compare subjects
          </button>

        </form>
      `,
    );
  }

  state.pendingTool = tool;
}

document.querySelectorAll("[data-tool]").forEach((b) => {
  b.addEventListener("click", () => {
    toolForm(b.dataset.tool);
  });
});

/* =========================
   AI TOOL SUBMISSION
========================= */

$("#modalBody").addEventListener("submit", async (e) => {
  if (e.target.id !== "toolForm") return;

  e.preventDefault();

  const tool = state.pendingTool;

  const btn = e.target.querySelector("button");

  btn.disabled = true;

  btn.textContent = "Generating…";

  try {
    let endpoint;
    let body;

    if (tool === "compare") {
      endpoint = "/api/ai/compare";

      body = {
        first: $("#toolFirst").value,
        second: $("#toolSecond").value,
      };
    } else {
      endpoint = `/api/ai/${tool}`;

      body = {
        topic: $("#toolTopic").value,
      };
    }

    const data = await api(endpoint, {
      method: "POST",

      body: JSON.stringify(body),
    });

    closeModal();

    state.currentId = null;

    state.messages = [];

    $("#messages").innerHTML = "";

    $("#welcome").classList.add("hidden");

    $("#chatArea").classList.remove("hidden");

    appendMessage({
      role: "user",

      content:
        tool === "compare"
          ? `Compare ${body.first} and ${body.second}`
          : `${tool}: ${body.topic}`,
    });

    appendMessage({
      role: "assistant",

      content: data.answer,
    });

    toast(
      "Generated successfully. Use New conversation to start a saved chat.",
    );
  } catch (err) {
    toast(err.message);

    btn.disabled = false;

    btn.textContent = "Try again";
  }
});

/* =========================
   EXPORT CONVERSATION
========================= */

$("#exportBtn").addEventListener("click", () => {
  if (!state.messages.length) {
    return toast("There are no saved messages to export.");
  }

  const text = state.messages
    .map((m) => `${m.role.toUpperCase()}\n${m.content}`)
    .join("\n\n--------------------\n\n");

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");

  a.href = url;

  a.download = "historical-archives-conversation.txt";

  a.click();

  URL.revokeObjectURL(url);
});

/* =========================
   START APPLICATION
========================= */

boot();
