const CONFIG_URL = "config-cript.json";
const WISHLISTS_URL = "wishlists.json";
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
  return String(value).trim().toUpperCase();
}

function normalizeName(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase();
}

const codeInput = document.querySelector("#code-input");
const message = document.querySelector("#main-message");
const eventBanner = document.querySelector("#event-banner");
const participantCount = document.querySelector("#participant-count");
let entries = [];
let eventMessage = "";
let wishlists = {};

async function loadEntries() {
  try {
    if (!window.crypto?.subtle) throw new Error("Web Crypto no está disponible en este contexto.");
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

async function loadWishlists() {
  try {
    const response = await fetch(WISHLISTS_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    wishlists = await response.json();
  } catch (error) {
    console.warn("No se pudo cargar wishlists.json:", error);
    wishlists = {};
  }
}

function getWishlistForName(name) {
  const normalizedName = normalizeName(name);
  if (Array.isArray(wishlists)) {
    const match = wishlists.find((item) => normalizeName(item.name) === normalizedName);
    return Array.isArray(match?.items) ? match.items.map(String).filter(Boolean) : [];
  }
  const key = Object.keys(wishlists).find((item) => normalizeName(item) === normalizedName);
  return key && Array.isArray(wishlists[key]) ? wishlists[key].map(String).filter(Boolean) : [];
}

function wishlistStorageKey(name) {
  return `asecreto-wishlist-local:${normalizeName(name)}`;
}

function getLocalWishlist(name) {
  try {
    const stored = JSON.parse(localStorage.getItem(wishlistStorageKey(name)) || "[]");
    return Array.isArray(stored) ? stored.map(String).filter(Boolean) : [];
  } catch (error) {
    console.warn("No se pudo leer la lista local:", error);
    return [];
  }
}

function saveLocalWishlist(name, items) {
  localStorage.setItem(wishlistStorageKey(name), JSON.stringify(items));
}

function renderWishlist(container, items, emptyMessage) {
  container.replaceChildren();
  if (!items.length) {
    const empty = document.createElement("p");
    empty.className = "wishlist-empty";
    empty.textContent = emptyMessage;
    container.append(empty);
    return;
  }
  const list = document.createElement("ul");
  list.className = "wishlist-items";
  items.forEach((item) => {
    const listItem = document.createElement("li");
    listItem.textContent = item;
    list.append(listItem);
  });
  container.append(list);
}

function showWishlists(entry) {
  const section = document.querySelector("#wishlists-section");
  const recipientSummary = document.querySelector("#recipient-wishlist-summary");
  const recipientContent = document.querySelector("#recipient-wishlist-content");
  const recipientDisclosure = document.querySelector("#recipient-wishlist");
  const myButton = document.querySelector("#my-wishlist-button");
  const myPanel = document.querySelector("#my-wishlist-panel");
  const myContent = document.querySelector("#my-wishlist-content");
  const myCount = document.querySelector("#my-wishlist-count");
  const addForm = document.querySelector("#add-wishlist-form");
  const itemInput = document.querySelector("#wishlist-item-input");

  section.hidden = false;
  recipientSummary.textContent = `Lista de deseos de ${entry.recipient}`;
  recipientDisclosure.open = false;
  renderWishlist(
    recipientContent,
    getWishlistForName(entry.recipient),
    "La persona no ha indicado ninguna preferencia."
  );

  const registeredItems = getWishlistForName(entry.name);
  let localItems = getLocalWishlist(entry.name);
  const refreshMyWishlist = () => {
    const items = [...registeredItems, ...localItems];
    myCount.textContent = items.length;
    renderWishlist(myContent, items, "Todavía no has indicado ninguna preferencia.");
  };

  refreshMyWishlist();
  myPanel.hidden = true;
  addForm.hidden = true;

  myButton.onclick = () => {
    myPanel.hidden = !myPanel.hidden;
  };
  document.querySelector("#show-add-wishlist-item").onclick = () => {
    addForm.hidden = !addForm.hidden;
    if (!addForm.hidden) itemInput.focus();
  };
  addForm.onsubmit = (event) => {
    event.preventDefault();
    const item = itemInput.value.trim();
    if (!item) return;
    localItems.push(item);
    saveLocalWishlist(entry.name, localItems);
    itemInput.value = "";
    addForm.hidden = true;
    refreshMyWishlist();
  };
}

document.querySelector("#code-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const code = normalizeCode(codeInput.value);
  message.className = "message";

  const entry = entries.find((item) => normalizeCode(item.code || "") === code);

  if (entry) {
    message.textContent = `Hola ${entry.name} te ha tocado regalar a ${entry.recipient}.`;
    eventBanner.textContent = eventMessage;
    eventBanner.hidden = !eventMessage;
    showWishlists(entry);
  } else {
    message.textContent = "Ese código no existe.";
    message.classList.add("error");
    eventBanner.hidden = true;
    document.querySelector("#wishlists-section").hidden = true;
  }
  message.classList.add("visible");
});

Promise.all([loadEntries(), loadWishlists()]);
