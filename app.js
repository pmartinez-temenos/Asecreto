const DB_NAME = "amigo-secreto";
const STORE_NAME = "entries";

let db;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "code" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function databaseRequest(mode, operation) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    const request = operation(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function getEntries() {
  return databaseRequest("readonly", (store) => store.getAll());
}

function putEntry(entry) {
  return databaseRequest("readwrite", (store) => store.put(entry));
}

function deleteEntry(code) {
  return databaseRequest("readwrite", (store) => store.delete(code));
}

function clearEntries() {
  return databaseRequest("readwrite", (store) => store.clear());
}

function normalizeCode(value) {
  return value.trim().toUpperCase();
}

const mainView = document.querySelector("#main-view");
const adminView = document.querySelector("#admin-view");
const codeInput = document.querySelector("#code-input");
const message = document.querySelector("#main-message");
const participantCount = document.querySelector("#participant-count");

function showMain() {
  adminView.hidden = true;
  mainView.hidden = false;
  document.querySelector("#back-button").hidden = true;
  document.querySelector("#admin-button").hidden = false;
  refreshCount();
}

async function showAdmin() {
  mainView.hidden = true;
  adminView.hidden = false;
  document.querySelector("#back-button").hidden = false;
  document.querySelector("#admin-button").hidden = true;
  await renderEntries();
}

async function refreshCount() {
  participantCount.textContent = (await getEntries()).length;
}

document.querySelector("#code-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = normalizeCode(codeInput.value);
  message.className = "message";

  const entries = await getEntries();
  const entry = entries.find((item) => normalizeCode(item.code) === code);
  if (entry && entry.admin) {
    codeInput.value = "";
    await showAdmin();
    return;
  }
  if (entry) {
    message.textContent = `Hola ${entry.name} te ha tocado regalar a ${entry.recipient}.`;
  } else {
    message.textContent = "Ese código no existe.";
    message.classList.add("error");
  }
  message.classList.add("visible");
});

document.querySelector("#admin-button").addEventListener("click", async () => {
  const entries = await getEntries();
  if (!entries.length) {
    await showAdmin();
    return;
  }
  const code = window.prompt("Introduce tu código de administrador:");
  if (code === null) return;
  const entry = entries.find((item) =>
    normalizeCode(item.code) === normalizeCode(code) && item.admin
  );
  if (entry) await showAdmin();
  else window.alert("Ese código no tiene acceso de administración.");
});

document.querySelector("#back-button").addEventListener("click", showMain);
document.querySelector("#close-admin").addEventListener("click", showMain);

document.querySelector("#entry-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const code = normalizeCode(document.querySelector("#entry-code").value);
  const name = document.querySelector("#entry-name").value.trim();
  const recipient = document.querySelector("#entry-recipient").value.trim();
  const admin = document.querySelector("#entry-admin").checked;
  if (!code || !name || !recipient) return;

  await putEntry({ code, name, recipient, admin });
  event.currentTarget.reset();
  await renderEntries();
  await refreshCount();
});

async function renderEntries() {
  const entriesElement = document.querySelector("#entries");
  entriesElement.replaceChildren();
  const entries = await getEntries();
  entries.sort((a, b) => a.code.localeCompare(b.code));

  entries.forEach((entry) => {
    const row = document.createElement("div");
    row.className = "entry";

    const details = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = `${entry.code} — ${entry.name}${entry.admin ? " (administrador)" : ""}`;
    const subtitle = document.createElement("small");
    subtitle.textContent = `Regala a ${entry.recipient}`;
    details.append(title, subtitle);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "delete-entry";
    remove.textContent = "Eliminar";
    remove.addEventListener("click", async () => {
      await deleteEntry(entry.code);
      await renderEntries();
      await refreshCount();
    });

    row.append(details, remove);
    entriesElement.append(row);
  });
}

document.querySelector("#export-button").addEventListener("click", async () => {
  const entries = await getEntries();
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "amigo-secreto.json";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#import-button").addEventListener("click", () => {
  document.querySelector("#import-file").click();
});

document.querySelector("#import-file").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const entries = JSON.parse(await file.text());
    if (!Array.isArray(entries)) throw new Error("Formato inválido");
    await clearEntries();
    for (const entry of entries) {
      if (!entry.code || !entry.name || !entry.recipient) continue;
      await putEntry({
        code: normalizeCode(String(entry.code)),
        name: String(entry.name),
        recipient: String(entry.recipient),
        admin: Boolean(entry.admin)
      });
    }
    await renderEntries();
    await refreshCount();
  } catch {
    window.alert("El archivo no contiene datos válidos.");
  }
  event.target.value = "";
});

document.querySelector("#clear-button").addEventListener("click", async () => {
  if (!window.confirm("¿Borrar todos los datos de este navegador?")) return;
  await clearEntries();
  await renderEntries();
  await refreshCount();
});

async function initialize() {
  db = await openDatabase();
  const entries = await getEntries();
  if (!entries.length) await showAdmin();
  else showMain();
}

initialize();
