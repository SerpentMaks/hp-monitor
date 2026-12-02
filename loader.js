const startup = document.getElementById("startup");
const message = document.getElementById("startup-message");
const retry = document.getElementById("startup-retry");
const gateway = document.querySelector('meta[name="hp-api-origin"]').content;
const versionPattern = /^[a-f0-9]{64}$/;
let activeVersion;
let checking = false;

async function fetchResource(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6500);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal, credentials: "omit", redirect: "error" });
    if (!response.ok) throw new Error("Gateway unavailable");
    return url.pathname === "/ui/latest" ? await response.json() : await response.text();
  } finally { clearTimeout(timeout); }
}

async function latest() {
  const { version } = await fetchResource(new URL("/ui/latest", gateway), { cache: "no-store" });
  return typeof version === "string" && versionPattern.test(version) ? version : null;
}

function stylesheet(url) {
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = url.href;
  document.head.append(style);
  return style;
}

function mount(html, root) {
  const page = new DOMParser().parseFromString(html, "text/html");
  const app = page.querySelector(".app-shell");
  if (!app) throw new Error("Invalid interface");
  for (const element of app.querySelectorAll("script, iframe, object, embed")) element.remove();
  // Resolve server-side images against the release while page links keep the GitHub location.
  for (const image of app.querySelectorAll("img[src]")) {
    const src = image.getAttribute("src").replace(/^\//, "");
    const url = new URL(src, root);
    if (url.href.startsWith(root.href)) image.src = url.href;
    else image.removeAttribute("src");
  }
  document.body.replaceChildren(app);
}

async function open() {
  retry.hidden = true;
  message.textContent = "Загружаем интерфейс…";
  let style;
  try {
    const version = await latest();
    if (!version) {
      message.textContent = "HP ещё не опубликовал интерфейс.";
      retry.hidden = false;
      return;
    }
    const root = new URL(`/ui/${version}/`, gateway);
    const html = await fetchResource(new URL("index.html", root));
    style = stylesheet(new URL("style.css", root));
    mount(html, root);
    await import(new URL("app.mjs", root).href);
    activeVersion = version;
  } catch {
    style?.remove();
    document.body.replaceChildren(startup);
    message.textContent = "Внешний шлюз не открыл интерфейс. Попробуй ещё раз.";
    retry.hidden = false;
  }
}

async function checkUpdate() {
  if (!activeVersion || checking || document.hidden) return;
  checking = true;
  try {
    const version = await latest();
    if (version && version !== activeVersion) location.reload();
  } catch { /* The current interface remains usable during a temporary gateway error. */ }
  finally { checking = false; }
}

retry.addEventListener("click", open);
document.addEventListener("visibilitychange", checkUpdate);
addEventListener("pageshow", (event) => { if (event.persisted) checkUpdate(); });
await open();
