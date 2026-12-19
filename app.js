const CONFIG_URL = "config.json";

function normalizeCode(value) {
  return value.trim().toUpperCase();
}

const codeInput = document.querySelector("#code-input");
const message = document.querySelector("#main-message");
const participantCount = document.querySelector("#participant-count");
let entries = [];

async function loadEntries() {
  try {
    const response = await fetch(CONFIG_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    entries = Array.isArray(data) ? data : [];
    participantCount.textContent = entries.length;
  } catch {
    participantCount.textContent = "—";
    message.textContent = "No se pudo cargar la configuración.";
    message.className = "message visible error";
  }
}

document.querySelector("#code-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = normalizeCode(codeInput.value);
  message.className = "message";

  const entry = entries.find((item) =>
    normalizeCode(String(item.code || "")) === code
  );

  if (entry) {
    message.textContent = `Hola ${entry.name} te ha tocado regalar a ${entry.recipient}.`;
  } else {
    message.textContent = "Ese código no existe.";
    message.classList.add("error");
  }
  message.classList.add("visible");
});

loadEntries();
