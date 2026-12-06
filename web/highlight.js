// Split template regions first so HTML attributes can resume after an interpolation.
const boundary = /<%%|%%>|<%[=#_\-]?/g;
const close = /[-_]?%>/g;
const keywords = new Set("as async await break case catch class const continue debugger default delete do else export extends false finally for from function get if import in instanceof let new null of return set static super switch this throw true try typeof undefined var void while with yield".split(" "));
const js = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?|`(?:\\[\s\S]|[^`\\])*`?|\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b|[A-Za-z_$][\w$]*/g;

export function tokenize(source) {
  const tokens = [];
  const add = (kind, value) => { if (value) tokens.push([kind, value]); };
  let inTag = false, quote = "", htmlComment = false;
  function html(text) {
    let i = 0;
    while (i < text.length) {
      if (htmlComment || text.startsWith("<!--", i)) {
        const end = text.indexOf("-->", htmlComment ? i : i + 4);
        htmlComment = end < 0;
        const next = htmlComment ? text.length : end + 3;
        add("comment", text.slice(i, next)); i = next; continue;
      }
      if (quote) {
        const end = text.indexOf(quote, i);
        const next = end < 0 ? text.length : end + 1;
        add("string", text.slice(i, next)); i = next;
        if (end >= 0) quote = "";
        continue;
      }
      if (!inTag) {
        const tag = /^<\/?[A-Za-z][\w:.-]*|^<!doctype\b/i.exec(text.slice(i));
        if (tag) { add("tag", tag[0]); i += tag[0].length; inTag = true; continue; }
        let next = text.indexOf("<", i + 1);
        if (next < 0) next = text.length;
        add("", text.slice(i, next)); i = next; continue;
      }
      const ch = text[i];
      if (ch === "'" || ch === '"') { quote = ch; add("string", ch); i++; continue; }
      if (ch === ">") { inTag = false; add("tag", ch); i++; continue; }
      const word = /^[\w:.@-]+/.exec(text.slice(i));
      if (word) { add("attr", word[0]); i += word[0].length; continue; }
      add("", ch); i++;
    }
  }
  function javascript(text) {
    let pos = 0;
    for (const match of text.matchAll(js)) {
      const value = match[0];
      add("", text.slice(pos, match.index));
      const first = value[0];
      let kind = "";
      if (first === "/") kind = "comment";
      else if (["'", '"', "`"].includes(first)) kind = "string";
      else if (/\d/.test(first)) kind = "number";
      else if (keywords.has(value)) kind = "keyword";
      add(kind, value); pos = match.index + value.length;
    }
    add("", text.slice(pos));
  }
  let pos = 0;
  while (pos < source.length) {
    boundary.lastIndex = pos;
    const open = boundary.exec(source);
    if (!open) { html(source.slice(pos)); break; }
    html(source.slice(pos, open.index));
    const marker = open[0];
    pos = boundary.lastIndex;
    add("delimiter", marker);
    if (marker === "<%%" || marker === "%%>") continue;
    close.lastIndex = pos;
    const end = close.exec(source);
    const content = source.slice(pos, end?.index ?? source.length);
    if (marker === "<%#") add("comment", content);
    else javascript(content);
    if (!end) break;
    add("delimiter", end[0]); pos = close.lastIndex;
  }
  return tokens;
}
