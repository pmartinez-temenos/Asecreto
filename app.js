const CONFIG_URL = "config-cript.json";
const DECRYPTION_SEED = "amigo-secreto-static-data-obfuscation-v1";

function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

async function deriveKey() {
  const seed = new TextEncoder().encode(DECRYPTION_SEED);
  const seedHash = await crypto.subtle.digest("SHA-256", seed);
  return crypto.subtle.importKey("raw", seedHash, "AES-GCM", false, ["decrypt"]);
}

async function decryptPayload(payload) {
  if (payload.algorithm !== "AES-256-GCM") throw new Error("Formato no compatible");
  const key = await deriveKey();
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ciphertext);
  return JSON.parse(new TextDecoder().decode(plaintext));
}

function normalizeCode(value) {
  return value.trim().toUpperCase();
}

const codeInput = document.querySelector("#code-input");
const message = document.querySelector("#main-message");
const eventBanner = document.querySelector("#event-banner");
const participantCount = document.querySelector("#participant-count");
let entries = [];
let eventMessage = "";

async function loadEntries() {
  try {
    if (!window.crypto?.subtle) {
      throw new Error("Web Crypto no está disponible en este contexto.");
    }
    const response = await fetch(CONFIG_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const encrypted = await response.json();
    const data = await decryptPayload(encrypted);
    entries = Array.isArray(data) ? data : (Array.isArray(data.entries) ? data.entries : []);
    eventMessage = Array.isArray(data) ? "" : String(data.eventMessage || "");
    participantCount.textContent = entries.length;
  } catch (error) {
    console.error("No se pudo cargar la configuración:", error);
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
    eventBanner.textContent = eventMessage;
    eventBanner.hidden = !eventMessage;
  } else {
    message.textContent = "Ese código no existe.";
    message.classList.add("error");
    eventBanner.hidden = true;
  }
  message.classList.add("visible");
});

loadEntries();
