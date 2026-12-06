import {tokenize} from "./highlight.js";

const editor = document.querySelector("#editor");
const colors = document.querySelector("#colors");
const status = document.querySelector("output");
const bridge = window.openidea;
let version = -1, base = "", sending = null, pending = false, conflict = false;
let lineEnding = "\n";

function show(message) {
  status.textContent = message;
  status.hidden = !message;
}
function paint() {
  const fragment = document.createDocumentFragment();
  for (const [kind, value] of tokenize(editor.value)) {
    if (!kind) { fragment.append(value); continue; }
    const span = document.createElement("span");
    span.className = kind;
    span.textContent = value;
    fragment.append(span);
  }
  fragment.append("\n");
  colors.replaceChildren(fragment);
  syncScroll();
}
function syncScroll() {
  colors.scrollTop = editor.scrollTop;
  colors.scrollLeft = editor.scrollLeft;
}
function buffer() {
  return lineEnding === "\r\n" ? editor.value.replace(/\n/g, "\r\n") : editor.value;
}
function receive(doc) {
  if (doc.version < version) return;
  editor.readOnly = doc.readOnly || conflict;
  if (doc.text === base || doc.text === sending) {
    version = doc.version; base = doc.text; return;
  }
  if (version >= 0 && (pending || sending !== null)) {
    conflict = true;
    editor.readOnly = true;
    show("Document changed in another editor. Copy your draft before reopening this tab.");
    return;
  }
  version = doc.version;
  base = doc.text;
  lineEnding = doc.text.includes("\r\n") ? "\r\n" : "\n";
  editor.value = doc.text;
  paint();
}
async function flush() {
  if (sending !== null || conflict || editor.readOnly) return;
  while (pending && !conflict) {
    pending = false;
    const value = buffer();
    if (value === base) continue;
    sending = value;
    try {
      const result = await bridge.document.replace(version, value);
      if (result.version >= version) { version = result.version; base = value; }
    } catch {
      conflict = true;
      editor.readOnly = true;
      show("Could not update the document. Copy your draft before reopening this tab.");
    } finally { sending = null; }
  }
}
editor.addEventListener("input", () => { paint(); pending = true; void flush(); });
editor.addEventListener("scroll", syncScroll);
function theme(dark) { document.documentElement.dataset.dark = String(dark); }
async function start() {
  theme(bridge.theme?.dark ?? matchMedia("(prefers-color-scheme: dark)").matches);
  bridge.onThemeChange?.(value => theme(value.dark));
  bridge.document.onChange(receive);
  receive(await bridge.document.get());
}
start().catch(() => show("Open this editor inside OpenIDEA to load the document."));

import {attachSuggestions} from "./suggestions.js";
attachSuggestions(editor, colors);
