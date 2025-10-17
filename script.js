(() => {
  const STORAGE_KEY = "pidima_chat_history";
  const THEME_KEY = "pidima_chat_theme";
  const STATUS_ORDER = { sent: 0, delivered: 1, read: 2 };
  const STATUS_LABELS = {
    sent: "Sent",
    delivered: "Delivered",
    read: "Read",
  };

  const dom = {
    app: document.querySelector(".chat-app"),
    list: document.getElementById("messageList"),
    form: document.getElementById("messageForm"),
    input: document.getElementById("messageInput"),
    send: document.querySelector('button[type="submit"]'),
    clear: document.getElementById("clearChat"),
    themeToggle: document.getElementById("themeToggle"),
    body: document.body,
  };

  let messageHistory = [];
  const pendingStatusTimers = new Map();
  const botResponseTimers = new Set();

  init();

  function init() {
    loadTheme();
    messageHistory = loadHistory();
    if (!messageHistory.length) {
      seedConversation();
    }
    renderHistory();
    autoSizeInput();
    dom.send.disabled = !dom.input.value.trim();

    dom.form.addEventListener("submit", handleSubmit);
    dom.input.addEventListener("input", handleInput);
    dom.input.addEventListener("keydown", handleKeydown);
    dom.clear.addEventListener("click", clearChat);
    dom.themeToggle.addEventListener("click", toggleTheme);
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage(dom.input.value);
  }

  function handleInput() {
    autoSizeInput();
    dom.send.disabled = !dom.input.value.trim();
  }

  function handleKeydown(event) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (dom.input.value.trim()) {
        dom.form.requestSubmit();
      }
    }
  }

  function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text) return;

    const message = createMessage(text, "me", "sent");
    messageHistory.push(message);
    saveHistory();
    appendMessageToList(message, true);
    dom.input.value = "";
    dom.send.disabled = true;
    autoSizeInput();
    scheduleStatusProgression(message.id);
    mockBotResponse(text);
  }

  function appendMessageToList(message, shouldScroll) {
    const item = buildMessageElement(message);
    dom.list.appendChild(item);
    if (shouldScroll) {
      scrollToBottom();
    }
  }

  function renderHistory() {
    dom.list.innerHTML = "";
    const fragment = document.createDocumentFragment();
    messageHistory
      .slice()
      .sort((a, b) => a.ts - b.ts)
      .forEach((message) => {
        fragment.appendChild(buildMessageElement(message));
      });
    dom.list.appendChild(fragment);
    scrollToBottom();
  }

  function buildMessageElement(message) {
    const wrapper = document.createElement("article");
    wrapper.className = `message ${message.sender}`;
    wrapper.dataset.messageId = message.id;

    const textBlock = document.createElement("div");
    textBlock.className = "message-text";
    textBlock.textContent = message.text;

    const meta = document.createElement("div");
    meta.className = "message-meta";

    const time = document.createElement("time");
    const tsDate = new Date(message.ts);
    time.dateTime = tsDate.toISOString();
    time.textContent = formatTime(tsDate);
    meta.appendChild(time);

    if (message.sender === "me" && message.status) {
      const status = document.createElement("span");
      status.className = "message-status";
      status.textContent = formatStatus(message.status);
      meta.appendChild(status);
    }

    wrapper.appendChild(textBlock);
    wrapper.appendChild(meta);
    return wrapper;
  }

  function scheduleStatusProgression(messageId) {
    queueStatusUpdate(messageId, "delivered", 700);
    queueStatusUpdate(messageId, "read", 1500);
  }

  function queueStatusUpdate(messageId, status, delay) {
    const timers = pendingStatusTimers.get(messageId) || [];
    const timerId = window.setTimeout(() => {
      updateStatus(messageId, status);
      clearTimerReference(messageId, timerId);
    }, delay);
    timers.push(timerId);
    pendingStatusTimers.set(messageId, timers);
  }

  function clearTimerReference(messageId, timerId) {
    const timers = pendingStatusTimers.get(messageId);
    if (!timers) return;
    const remaining = timers.filter((id) => id !== timerId);
    if (remaining.length) {
      pendingStatusTimers.set(messageId, remaining);
    } else {
      pendingStatusTimers.delete(messageId);
    }
  }

  function updateStatus(messageId, nextStatus) {
    const index = messageHistory.findIndex((msg) => msg.id === messageId);
    if (index === -1) return;

    const message = messageHistory[index];
    if (
      !message.status ||
      STATUS_ORDER[nextStatus] <= STATUS_ORDER[message.status]
    ) {
      return;
    }

    message.status = nextStatus;
    messageHistory[index] = message;
    saveHistory();
    applyStatusToDom(message);
  }

  function applyStatusToDom(message) {
    const node = dom.list.querySelector(
      `[data-message-id="${message.id}"] .message-status`
    );
    if (node) {
      node.textContent = formatStatus(message.status);
    } else {
      renderHistory();
    }
  }

  function mockBotResponse(previousText) {
    const reply = createMessage(craftBotReply(previousText), "bot", "read");
    const timerId = window.setTimeout(() => {
      botResponseTimers.delete(timerId);
      messageHistory.push(reply);
      saveHistory();
      appendMessageToList(reply, true);
    }, 900);
    botResponseTimers.add(timerId);
  }

  function craftBotReply(userText) {
    const suggestions = [
      "Appreciate the update — I'll mark that down.",
      "Thanks! Let me know if you need anything else.",
      "Noted. Want to try the theme toggle?",
      "That makes sense. I'll keep listening.",
    ];
    if (!userText) return suggestions[0];
    const lowered = userText.toLowerCase();
    if (lowered.includes("hello") || lowered.includes("hi")) {
      return "Hey there! Ready when you are.";
    }
    if (lowered.includes("thanks")) {
      return "You're welcome! Happy to help.";
    }
    return suggestions[Math.floor(Math.random() * suggestions.length)];
  }

  function clearChat() {
    clearPendingStatusTimers();
    clearBotTimers();
    messageHistory = [];
    saveHistory();
    dom.list.innerHTML = "";
    dom.input.value = "";
    dom.send.disabled = true;
    autoSizeInput();
  }

  function clearPendingStatusTimers() {
    pendingStatusTimers.forEach((timers) => {
      timers.forEach((id) => window.clearTimeout(id));
    });
    pendingStatusTimers.clear();
  }

  function clearBotTimers() {
    botResponseTimers.forEach((id) => window.clearTimeout(id));
    botResponseTimers.clear();
  }

  function autoSizeInput() {
    dom.input.style.height = "auto";
    dom.input.style.height = `${Math.min(dom.input.scrollHeight, 160)}px`;
  }

  function scrollToBottom() {
    dom.list.scrollTop = dom.list.scrollHeight;
  }

  function createMessage(text, sender, status = "read") {
    const timestamp = Date.now();
    return {
      id: `${timestamp}-${Math.random().toString(16).slice(2)}`,
      text,
      sender,
      status,
      ts: timestamp,
    };
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (msg) =>
              msg && typeof msg.id === "string" && typeof msg.text === "string"
          )
          .map((msg) => ({
            id: msg.id,
            text: msg.text,
            sender: msg.sender === "me" ? "me" : "bot",
            status: msg.status || "read",
            ts: typeof msg.ts === "number" ? msg.ts : Date.now(),
          }));
      }
    } catch {
      console.log("error");
    }
    localStorage.removeItem(STORAGE_KEY);
    return [];
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messageHistory));
    } catch {
      console.log("error saving chat history");
    }
  }

  function seedConversation() {
    const welcome = createMessage(
      "Welcome to the PIDIMA chat demo. Send a message to see statuses update.",
      "bot",
      "read"
    );
    messageHistory.push(welcome);
    saveHistory();
  }

  function toggleTheme() {
    const nextTheme =
      dom.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
  }

  function loadTheme() {
    let theme = "light";
    try {
      const stored = localStorage.getItem(THEME_KEY);
      if (stored === "light" || stored === "dark") {
        theme = stored;
      } else if (
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches
      ) {
        theme = "dark";
      }
    } catch {
      theme = "light";
    }
    applyTheme(theme);
  }

  function applyTheme(theme) {
    dom.body.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      console.log("error");
    }
  }

  function formatTime(date) {
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatStatus(status) {
    return STATUS_LABELS[status] || status;
  }
})();
