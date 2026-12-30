import { english } from "./en.js";

const preference = "tidenest.language";
export function resolveLanguage(choice, browser) {
  if (choice === "zh" || choice === "en") return choice;
  return /^zh(?:[-_]|$)/i.test(browser ?? "") ? "zh" : "en";
}

export function savedLanguage() {
  try {
    const value = localStorage.getItem(preference);
    if (value === "en" || value === "zh") return value;
  } catch {}
  return "auto";
}

// Node also imports character definitions for speech generation. The source
// strings must stay unchanged there, regardless of the server's locale.
export const language =
  typeof document === "undefined"
    ? "zh"
    : resolveLanguage(savedLanguage(), globalThis.navigator?.language);
export const locale = language === "en" ? "en-US" : "zh-CN";

export function tr(source) {
  if (language === "zh") return source;
  if (Object.hasOwn(english, source)) return english[source];
  const core = source.trim();
  const key = core.replace(/\s+/g, " ");
  if (!Object.hasOwn(english, key)) return source;
  return source.replace(core, () => english[key]);
}

// Translate just the static HTML before any workspace data is attached.
// Dynamic views call tr() on their own labels, never on messages or names.
export function localizeShell() {
  document.documentElement.lang = locale;
  if (language === "zh") return;
  document.title = tr(document.title);
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (
      !node.parentElement.closest("script,style") &&
      /[一-龥]/.test(node.data)
    )
      node.data = tr(node.data);
  }
  for (const attr of ["title", "aria-label", "placeholder", "alt"]) {
    for (const el of document.body.querySelectorAll("[" + attr + "]"))
      el.setAttribute(attr, tr(el.getAttribute(attr)));
  }
}

export function languagePicker(form) {
  const label = document.createElement("label");
  label.className = "languagePicker";
  const title = tr("界面语言");
  label.innerHTML =
    '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 0 0 20 15 15 0 0 0 0-20"/></svg>';
  const select = document.createElement("select");
  select.id = "uiLanguage";
  select.setAttribute("aria-label", title);
  select.title = title;
  select.add(new Option(tr("跟随浏览器"), "auto"));
  select.add(new Option("English", "en"));
  select.add(new Option("简体中文", "zh"));
  select.value = savedLanguage();
  label.append(select);
  form.append(label);
  select.onchange = () => {
    const next = resolveLanguage(select.value, navigator.language);
    if (
      next !== language &&
      [...document.querySelectorAll("textarea")].some((el) =>
        el.value.trim(),
      ) &&
      !confirm(tr("语言切换需要重新加载页面。未保存的内容将会丢失，是否继续？"))
    ) {
      select.value = savedLanguage();
      return;
    }
    try {
      localStorage.setItem(preference, select.value);
    } catch {
      select.value = savedLanguage();
      alert(tr("请允许本机存储以保存语言设置。"));
      return;
    }
    // Rebuild all locale-dependent 3D textures and module-level labels.
    if (next !== language) location.reload();
  };
}
