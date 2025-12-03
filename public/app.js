const form = document.getElementById("messageForm");
const textarea = document.getElementById("messageInput");
const sendButton = document.getElementById("sendButton");
const replyMessageEl = document.getElementById("replyMessage");
const statusEl = document.getElementById("status");
const localPoolSizeEl = document.getElementById("localPoolSize");
const poolCounterEl = document.getElementById("poolCounter");
const historyList = document.getElementById("historyList");
const responseBox = document.getElementById("responseBox");

const HISTORY_KEY = "holidayMessageHistory";
const LAST_REPLY_KEY = "holidayMessageLastReply";
const HISTORY_LIMIT = 6;
const API_PORT = "3000";
const isSamePort = window.location.port === API_PORT;
const API_BASE = isSamePort ? "" : `http://localhost:${API_PORT}`;
const defaultReplyMessage = (
  replyMessageEl?.textContent ||
  "Ingresa tu mensaje para descubrir uno nuevo ✨"
).trim();

const setReplyMessage = (message) => {
  if (!replyMessageEl) return;
  const text =
    typeof message === "string" && message.trim().length
      ? message.trim()
      : defaultReplyMessage;
  replyMessageEl.textContent = text;

  if (!responseBox) return;
  if (text === defaultReplyMessage) {
    responseBox.classList.remove("response--filled");
  } else {
    responseBox.classList.add("response--filled");
  }
};

const readHistory = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(HISTORY_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    return [];
  }
};

const saveHistory = (history) => {
  localStorage.setItem(
    HISTORY_KEY,
    JSON.stringify(history.slice(0, HISTORY_LIMIT)),
  );
};

const getStoredReply = () => {
  try {
    const stored = localStorage.getItem(LAST_REPLY_KEY);
    return stored && stored.trim().length ? stored : null;
  } catch (error) {
    return null;
  }
};

const rememberReply = (message) => {
  try {
    if (typeof message === "string" && message.trim().length) {
      localStorage.setItem(LAST_REPLY_KEY, message.trim());
    } else {
      localStorage.removeItem(LAST_REPLY_KEY);
    }
  } catch (error) {
    // Ignore storage issues silently.
  }
};

const renderHistory = () => {
  const history = readHistory();
  historyList.innerHTML = "";

  if (!history.length) {
    historyList.innerHTML =
      '<li class="history__item"><p>Todavía no has intercambiado mensajes desde este navegador.</p></li>';
    return;
  }

  history.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "history__item";
    li.innerHTML = `
      <h4>${new Date(entry.date).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</h4>
      <p><strong>Enviaste:</strong> ${entry.sent}</p>
      <p><strong>Recibiste:</strong> ${entry.received}</p>
    `;
    historyList.appendChild(li);
  });
};

const toggleLoading = (isLoading) => {
  sendButton.disabled = isLoading;
  sendButton.textContent = isLoading ? "Enviando..." : "Enviar y recibir magia";
};

const updatePoolCounter = (total) => {
  if (typeof total === "number" && !Number.isNaN(total)) {
    localPoolSizeEl.textContent = total;
    poolCounterEl.textContent = total;
  }
};

const fetchPoolCount = async () => {
  try {
    const response = await fetch(`${API_BASE}/api/messages/count`);
    if (!response.ok) return;
    const data = await response.json();
    updatePoolCounter(data.total);
  } catch (error) {
    // Silent: count is ornamental.
  }
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = textarea.value.trim();
  statusEl.classList.remove("error");

  if (!text) {
    statusEl.textContent = "Escribe algo bonito antes de enviar.";
    statusEl.classList.add("error");
    return;
  }

  toggleLoading(true);
  statusEl.textContent = "Guardando tu mensaje en el buzón...";

  try {
    const response = await fetch(`${API_BASE}/api/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    const raw = await response.text();
    if (!raw) {
      throw new Error("El servidor no devolvió datos.");
    }

    let data = {};
    try {
      data = JSON.parse(raw);
    } catch (error) {
      throw new Error("Respuesta inválida del servidor.");
    }

    if (!response.ok) {
      throw new Error(data.error || "Algo salió mal.");
    }

    setReplyMessage(data.message);
    rememberReply(data.message);
    statusEl.textContent = "¡Listo! Este es el mensaje que te tocó.";
    textarea.value = "";
    updatePoolCounter(data.poolSize);

    const history = [
      { sent: text, received: data.message, date: new Date().toISOString() },
      ...readHistory(),
    ];
    saveHistory(history);
    renderHistory();
  } catch (error) {
    statusEl.textContent = error.message;
    statusEl.classList.add("error");
  } finally {
    toggleLoading(false);
  }
});

const initReplyMessage = () => {
  const stored = getStoredReply();
  if (stored) {
    setReplyMessage(stored);
  } else {
    setReplyMessage(defaultReplyMessage);
  }
};

renderHistory();
initReplyMessage();
fetchPoolCount();
