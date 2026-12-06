import {completions, snippetEdit} from "./complete.js";

export function attachSuggestions(editor, colors) {
  const menu = document.createElement("div");
  menu.id = "suggestions";
  menu.setAttribute("role", "listbox");
  menu.hidden = true;
  document.body.append(menu);
  let result, selected = 0, end = 0;
  const close = () => { menu.hidden = true; };
  function accept() {
    if (editor.readOnly || editor.selectionEnd !== end) return close();
    const template = result.items[selected][1];
    const edit = snippetEdit(editor.value, result.from, end, template);
    editor.setRangeText(edit.insert, result.from, edit.to, "end");
    editor.setSelectionRange(edit.start, edit.end);
    editor.dispatchEvent(new Event("input", {bubbles:true}));
    close();
  }
  function select(index) {
    selected = index;
    for (const [i, option] of [...menu.children].entries()) option.setAttribute("aria-selected", String(i === index));
    menu.children[index]?.scrollIntoView({block:"nearest"});
  }
  function refresh(manual = false) {
    end = editor.selectionEnd;
    if (editor.readOnly || editor.selectionStart !== end) return close();
    result = completions(editor.value, end, manual);
    if (!result.items.length) return close();
    menu.replaceChildren();
    for (const [i, [label, template]] of result.items.entries()) {
      const option = document.createElement("div");
      option.setAttribute("role", "option");
      option.textContent = label;
      if (template.includes("\n")) {
        const example = document.createElement("code");
        example.textContent = template.split("\n")[0];
        option.append(example);
      }
      option.onmousedown = event => { event.preventDefault(); selected = i; accept(); };
      menu.append(option);
    }
    const nodes = document.createTreeWalker(colors, NodeFilter.SHOW_TEXT);
    let offset = end, node;
    while ((node = nodes.nextNode()) && offset > node.length) offset -= node.length;
    if (!node) return close();
    const range = document.createRange();
    range.setStart(node, offset); range.collapse(true);
    const rect = range.getBoundingClientRect();
    menu.hidden = false; menu.scrollTop = 0;
    menu.style.left = Math.max(0, Math.min(rect.left, innerWidth - menu.offsetWidth)) + "px";
    menu.style.top = (rect.bottom + menu.offsetHeight < innerHeight ? rect.bottom : Math.max(0,rect.top - menu.offsetHeight)) + "px";
    select(0);
  }
  editor.addEventListener("input", event => { if (event.isComposing) close(); else refresh(); });
  editor.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.ctrlKey && event.code === "Space") { event.preventDefault(); refresh(true); return; }
    if (menu.hidden) return;
    if (["ArrowDown","ArrowUp","Enter","Tab","Escape"].includes(event.key)) {
      event.preventDefault();
      if (event.key === "Escape") close();
      else if (event.key === "Enter" || event.key === "Tab") accept();
      else select((selected + (event.key === "ArrowDown" ? 1 : -1) + result.items.length) % result.items.length);
    } else if (event.key.startsWith("Arrow") || event.metaKey || event.ctrlKey || ["Home","End"].includes(event.key)) close();
  });
  for (const event of ["blur","pointerdown","scroll"]) editor.addEventListener(event, close);
}
