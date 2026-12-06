const blocks = [
  ["if", "<% if (change_me) { %>\n  <!-- Content -->\n<% } %>"],
  ["if / else", "<% if (change_me) { %>\n  <!-- Content when true -->\n<% } else { %>\n  <!-- Content when false -->\n<% } %>"],
  ["for", "<% for (let i = 0; i < change_me; i++) { %>\n  <%= i %>\n<% } %>"],
  ["for…of", "<% for (const item of change_me) { %>\n  <%= item %>\n<% } %>"]
];
const tags = [
  ["<%=", "<%= | %>"], ["<%-", "<%- | %>"], ["<%", "<% | %>"], ["<%#", "<%# | %>"],
  ["include", "<%- include('|') %>"], ...blocks
];

export function snippetEdit(text, from, to, template) {
  if (!blocks.some(([, body]) => body === template)) {
    const marker = template.indexOf("|");
    const insert = template.replace("|", "");
    const caret = from + (marker < 0 ? insert.length : marker);
    return {insert, to, start:caret, end:caret};
  }
  // Reuse an empty tag's closing delimiter when expanding inside it.
  const closing = /^[ \t]*%>/.exec(text.slice(to));
  if (text.startsWith("<%", from) && closing) to += closing[0].length;
  const lineStart = text.lastIndexOf("\n", from - 1) + 1;
  const indent = /^[ \t]*/.exec(text.slice(lineStart, from))[0];
  const insert = template.replaceAll("\n", "\n" + indent);
  const start = from + insert.indexOf("change_me");
  return {insert, to, start, end:start + "change_me".length};
}
const words = "include if else for const let return function async await true false null undefined Object Array Math JSON".split(" ");
const identifiers = /[A-Za-z_$][\w$]*/g;
export function completions(text, at, manual = false) {
  let open = "", active = false;
  const names = new Set();
  const head = text.slice(0, at);
  const markers = /<%%|%%>|<%[=#_-]?|[-_]?%>/g;
  let start = 0;
  for (const match of head.matchAll(markers)) {
    const marker = match[0];
    if (!active && marker.startsWith("<%") && marker !== "<%%") {
      active = true; open = marker; start = match.index + marker.length;
    } else if (active && /^(?:[-_]?%>)$/.test(marker)) {
      if (open !== "<%#") for (const id of head.slice(start, match.index).match(identifiers) || []) names.add(id);
      active = false;
    }
  }
  if (active && at === start) {
    const choices = open === "<%" ? tags : tags.filter(([label]) => label === open);
    return {from: start - open.length, items: choices};
  }
  if (active && open === "<%#") return {from:at,items:[]};
  const prefix = /[A-Za-z_$][\w$]*$/.exec(head)?.[0] || "";
  const from = at - prefix.length;
  if (!prefix && !manual) return {from, items:[]};
  if (!active) return {from, items:tags.filter(([label]) => label.startsWith(prefix))};
  if (open === "<%" && !head.slice(start, from).trim()) {
    const items = blocks.filter(([label]) => label.startsWith(prefix));
    if (prefix && items.length) return {from:start - open.length, items};
  }
  for (const id of head.slice(start, from).match(identifiers) || []) names.add(id);
  const values = new Set([...names, ...words]);
  return {from, items:[...values].filter(x => x.startsWith(prefix) && x !== prefix)
    .map(x => [x, x === "include" ? "include('|')" : x])};
}
