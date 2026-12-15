#!/usr/bin/env node
/**
 * tools/build-blog.mjs — static blog generator (zero dependencies).
 *
 * Reads  content/blog/*.md  (Markdown + front matter)
 * Writes blog/              (index + one page per post, per language)
 *        blog/posts.json, blog/feed.xml, blog/es/feed.xml
 *        sitemap.xml
 *        and refreshes the latest-posts block inside index.html
 *
 * Usage:  node tools/build-blog.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const SITE_URL = 'https://oscarcidcoder.github.io/know-me';
const CONTENT_DIR = path.join(ROOT, 'content', 'blog');
const OUT_DIR = path.join(ROOT, 'blog');
const HOME_FILE = path.join(ROOT, 'index.html');
const LANGS = ['en', 'es'];
const DEFAULT_LANG = 'en';

const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%230e7c86'/%3E%3Ctext x='32' y='43' font-family='Segoe UI,Arial' font-size='28' font-weight='700' fill='%23fff' text-anchor='middle'%3EOC%3C/text%3E%3C/svg%3E";

/* ------------------------------------------------------------------ */
/* UI strings per language                                             */
/* ------------------------------------------------------------------ */
const UI = {
  en: {
    siteName: 'Oscar Cid — Senior Mobile Engineer',
    nav: { profile: 'Profile', experience: 'Experience', stack: 'Stack', education: 'Education', blog: 'Blog', contact: 'Contact' },
    navLabel: 'Main navigation',
    skip: 'Skip to content',
    blogEyebrow: 'Blog',
    blogTitle: 'Notes from a mobile engineer',
    blogSubtitle: 'Articles on mobile architecture, hardware, AI in the SDLC and what I learn building product.',
    feedTitle: 'Oscar Cid — Blog',
    readArticle: 'Read article',
    minRead: 'min read',
    empty: 'No posts published yet.',
    back: '← Back to the blog',
    toc: 'On this page',
    alsoIn: 'Also available in',
    langName: 'English',
    switchLabel: 'Cambiar a español',
    home: 'Home',
    rss: 'RSS',
    footer: 'Handcrafted with HTML, CSS and zero frameworks.',
    article: 'Article',
  },
  es: {
    siteName: 'Oscar Cid — Senior Mobile Engineer',
    nav: { profile: 'Perfil', experience: 'Experiencia', stack: 'Stack', education: 'Formación', blog: 'Blog', contact: 'Contacto' },
    navLabel: 'Navegación principal',
    skip: 'Saltar al contenido',
    blogEyebrow: 'Blog',
    blogTitle: 'Notas de un ingeniero móvil',
    blogSubtitle: 'Artículos sobre arquitectura móvil, hardware, IA en el SDLC y lo que aprendo construyendo producto.',
    feedTitle: 'Oscar Cid — Blog (ES)',
    readArticle: 'Leer artículo',
    minRead: 'min de lectura',
    empty: 'Todavía no hay entradas publicadas.',
    back: '← Volver al blog',
    toc: 'En esta página',
    alsoIn: 'También disponible en',
    langName: 'Español',
    switchLabel: 'Switch to English',
    home: 'Inicio',
    rss: 'RSS',
    footer: 'Hecho a mano con HTML, CSS y cero frameworks.',
    article: 'Artículo',
  },
};

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function xml(s) { return esc(s).replace(/'/g, '&apos;'); }

function slugify(str) {
  return String(str)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section';
}

function sanitizeUrl(url) {
  const u = String(url).trim();
  if (/^(javascript|vbscript|data:text)/i.test(u)) return '#';
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^(https?:|mailto:|tel:|data:image\/)/i.test(u)) return '#';
  return u;
}

function relHref(fromPage, toPage) {
  return path.posix.relative(path.posix.dirname(fromPage), toPage) || path.posix.basename(toPage);
}

function formatDate(dateStr, lang) {
  const d = new Date(dateStr + 'T00:00:00Z');
  const months = lang === 'es'
    ? ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function postPath(slug, lang) {
  return lang === 'es' ? `blog/es/${slug}/index.html` : `blog/${slug}/index.html`;
}
function postUrl(slug, lang) {
  return lang === 'es' ? `${SITE_URL}/blog/es/${slug}/` : `${SITE_URL}/blog/${slug}/`;
}
function indexPath(lang) {
  return lang === 'es' ? 'blog/es/index.html' : 'blog/index.html';
}
function indexUrl(lang) {
  return lang === 'es' ? `${SITE_URL}/blog/es/` : `${SITE_URL}/blog/`;
}
function otherLang(lang) { return lang === 'es' ? 'en' : 'es'; }

/* ------------------------------------------------------------------ */
/* Front matter (YAML subset)                                          */
/* ------------------------------------------------------------------ */
function unquote(s) {
  return String(s).trim().replace(/^(["'])([\s\S]*)\1$/, '$2');
}

function parseFrontMatter(src) {
  const normalized = src.replace(/\r\n?/g, '\n');
  if (!normalized.startsWith('---\n')) return { data: {}, body: normalized };
  const end = normalized.indexOf('\n---', 4);
  if (end === -1) return { data: {}, body: normalized };
  const header = normalized.slice(4, end);
  const rest = normalized.slice(end + 4).replace(/^\n/, '');
  const data = {};
  let currentList = null;

  for (const raw of header.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    if (/^\s*-\s+/.test(raw) && currentList) {
      currentList.push(unquote(raw.replace(/^\s*-\s+/, '')));
      continue;
    }
    const kv = raw.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    currentList = null;
    const key = kv[1];
    const val = kv[2].trim();
    if (val === '') {
      data[key] = [];
      currentList = data[key];
    } else if (val.startsWith('[') && val.endsWith(']')) {
      data[key] = val.slice(1, -1).split(',').map((s) => unquote(s)).filter(Boolean);
    } else if (/^(true|false)$/i.test(val)) {
      data[key] = /^true$/i.test(val);
    } else {
      data[key] = unquote(val);
    }
  }
  return { data, body: rest };
}

/* ------------------------------------------------------------------ */
/* Inline markdown                                                     */
/* ------------------------------------------------------------------ */
function emphasize(t) {
  t = t.replace(/\*\*([\s\S]+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/__([\s\S]+?)__/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*(?!\s)([\s\S]+?)\*(?!\*)/g, '$1<em>$2</em>');
  t = t.replace(/(^|[^\w])_(?!\s)([\s\S]+?)_(?![\w])/g, '$1<em>$2</em>');
  t = t.replace(/~~([\s\S]+?)~~/g, '<del>$1</del>');
  return t;
}

function anchor(url, labelHtml) {
  const safe = sanitizeUrl(url);
  const external = /^https?:\/\//i.test(safe);
  return `<a href="${esc(safe)}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${labelHtml}</a>`;
}

function renderInline(input) {
  const slots = [];
  const hold = (html) => {
    slots.push(html);
    return `\u0000${slots.length - 1}\u0000`;
  };

  let text = String(input);

  // 1) code spans
  text = text.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (m, ticks, code) => {
    let inner = code;
    if (/^ .* $/.test(inner)) inner = inner.slice(1, -1);
    return hold(`<code>${esc(inner)}</code>`);
  });

  // 2) autolinks
  text = text.replace(/<((?:https?:\/\/|mailto:)[^>\s]+)>/g, (m, url) => {
    const label = url.replace(/^mailto:/, '');
    return hold(anchor(url, esc(label)));
  });
  text = text.replace(/<([^\s@<>]+@[^\s@<>]+\.[^\s@<>]+)>/g, (m, email) =>
    hold(`<a href="mailto:${esc(email)}">${esc(email)}</a>`)
  );

  // 3) escape HTML
  text = esc(text);

  // 4) images
  text = text.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([\s\S]*?)&quot;)?\)/g, (m, alt, url, title) => {
    const src = sanitizeUrl(url);
    const t = title ? ` title="${title}"` : '';
    return hold(`<img src="${esc(src)}" alt="${alt}"${t} loading="lazy" decoding="async">`);
  });

  // 5) links
  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;([\s\S]*?)&quot;)?\)/g, (m, label, url) =>
    hold(anchor(url, emphasize(label)))
  );

  // 6) emphasis / strikethrough
  text = emphasize(text);

  // 7) hard breaks sentinel
  text = text.replace(/\u0002/g, '<br>');

  // 8) restore placeholders
  text = text.replace(/\u0000(\d+)\u0000/g, (m, idx) => slots[Number(idx)]);
  return text;
}

/* ------------------------------------------------------------------ */
/* Syntax highlighting (tiny, build-time)                              */
/* ------------------------------------------------------------------ */
const KEYWORDS = {
  js: 'async await break case catch class const continue debugger default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof undefined var void while with yield true false null',
  kotlin: 'abstract annotation as break by catch class companion const constructor continue crossinline data do else enum external final finally for fun get if import in init inline inner interface internal is lateinit noinline object open operator out override package private protected public reified return sealed set super suspend tailrec throw try typealias typeof val var vararg when where while true false null this',
  dart: 'abstract as assert async await base break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory false final finally for Function get hide if implements import in interface is late library mixin new null on operator part required rethrow return sealed set show static super switch sync this throw true try typedef var void while with yield',
  java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for goto if implements import instanceof int interface long native new package private protected public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null',
  bash: 'if then else elif fi for in do done case esac function return local export readonly declare unset shift true false echo cd exit set source alias',
  python: 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda None nonlocal not or pass raise return True try while with yield',
  json: 'true false null',
  yaml: 'true false null yes no',
  generic: 'if else for while do switch case break continue return class new function const let var true false null this import export public private protected static void int string boolean',
};
const LANG_ALIASES = {
  js: 'js', javascript: 'js', jsx: 'js', ts: 'js', typescript: 'js', tsx: 'js', mjs: 'js',
  kt: 'kotlin', kts: 'kotlin', kotlin: 'kotlin',
  dart: 'dart', flutter: 'dart',
  java: 'java',
  sh: 'bash', shell: 'bash', bash: 'bash', zsh: 'bash', console: 'bash',
  py: 'python', python: 'python',
  json: 'json', jsonc: 'json',
  yaml: 'yaml', yml: 'yaml',
  css: 'css', scss: 'css',
  html: 'markup', xml: 'markup', svg: 'markup', markup: 'markup',
  gradle: 'kotlin', groovy: 'java',
};

function normalizeLang(raw) {
  if (!raw) return '';
  const l = raw.toLowerCase();
  return LANG_ALIASES[l] || '';
}

function highlightMarkup(code) {
  const re = /(<!--[\s\S]*?-->)|(<\/?)([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'>])*)(\/?>)/g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    if (m[1]) {
      out += `<span class="tok-com">${esc(m[1])}</span>`;
    } else {
      out += `<span class="tok-type">${esc(m[2] + m[3])}</span>`;
      const attrs = m[4];
      const attrRe = /([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*')/g;
      let a = '';
      let al = 0;
      let am;
      while ((am = attrRe.exec(attrs))) {
        a += esc(attrs.slice(al, am.index));
        a += `<span class="tok-fn">${esc(am[1])}</span>${esc(am[2])}<span class="tok-str">${esc(am[3])}</span>`;
        al = am.index + am[0].length;
      }
      a += esc(attrs.slice(al));
      out += a + esc(m[5]);
    }
    last = m.index + m[0].length;
  }
  out += esc(code.slice(last));
  return out;
}

function highlight(code, langRaw) {
  const lang = normalizeLang(langRaw);
  if (!lang) return esc(code);
  if (lang === 'markup') return highlightMarkup(code);

  const kw = new Set((KEYWORDS[lang] || KEYWORDS.generic).split(/\s+/));
  const commentType =
    lang === 'bash' || lang === 'python' || lang === 'yaml' ? 'hash'
    : lang === 'css' ? 'block'
    : lang === 'json' ? 'none'
    : 'cline';

  let commentAlt = '';
  if (commentType === 'cline') commentAlt = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/';
  else if (commentType === 'hash') commentAlt = '(?:^|(?<=\\s))#[^\\n]*';
  else if (commentType === 'block') commentAlt = '\\/\\*[\\s\\S]*?\\*\\/';

  const stringAlt =
    '"""[\\s\\S]*?"""|\'\'\'[\\s\\S]*?\'\'\'|"(?:\\\\.|[^"\\\\\\n])*"|\'(?:\\\\.|[^\'\\\\\\n])*\'' +
    (lang === 'js' || lang === 'bash' ? '|`(?:\\\\.|[^`\\\\])*`' : '');
  const numberAlt = '\\b0[xX][0-9a-fA-F]+\\b|\\b\\d+(?:\\.\\d+)?\\b';
  const identAlt = '[A-Za-z_$][\\w$]*';

  const alts = [];
  if (commentAlt) alts.push(commentAlt);
  alts.push(stringAlt);
  alts.push(numberAlt);
  alts.push(identAlt);

  const re = new RegExp(alts.join('|'), 'g');
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(code))) {
    out += esc(code.slice(last, m.index));
    const tok = m[0];
    if (commentAlt && (tok.startsWith('//') || tok.startsWith('/*') || (commentType === 'hash' && tok.startsWith('#')))) {
      out += `<span class="tok-com">${esc(tok)}</span>`;
    } else if (/^["'`]/.test(tok)) {
      out += `<span class="tok-str">${esc(tok)}</span>`;
    } else if (/^(\d|0[xX])/.test(tok)) {
      out += `<span class="tok-num">${esc(tok)}</span>`;
    } else {
      const rest = code.slice(re.lastIndex);
      const nextChar = rest.match(/^\s*(\S)/);
      if (kw.has(tok)) {
        out += `<span class="tok-kw">${esc(tok)}</span>`;
      } else if (nextChar && nextChar[1] === '(') {
        out += `<span class="tok-fn">${esc(tok)}</span>`;
      } else if (/^[A-Z]/.test(tok) && lang !== 'yaml' && lang !== 'json') {
        out += `<span class="tok-type">${esc(tok)}</span>`;
      } else {
        out += esc(tok);
      }
    }
    last = m.index + tok.length;
  }
  out += esc(code.slice(last));
  return out;
}

/* ------------------------------------------------------------------ */
/* Block markdown                                                      */
/* ------------------------------------------------------------------ */
function leadingSpaces(line) {
  const m = line.match(/^\s*/);
  return m ? m[0].length : 0;
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|')) s = s.slice(0, -1);
  const cells = [];
  let cur = '';
  for (let k = 0; k < s.length; k++) {
    const ch = s[k];
    if (ch === '\\' && s[k + 1] === '|') { cur += '|'; k++; continue; }
    if (ch === '|') { cells.push(cur); cur = ''; continue; }
    cur += ch;
  }
  cells.push(cur);
  return cells;
}

function isTableSep(line) {
  return line.includes('-') && /^\s{0,3}\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
}

function isBlockStart(line) {
  return (
    /^\s{0,3}(`{3,}|~{3,})/.test(line) ||
    /^\s{0,3}#{1,6}\s+/.test(line) ||
    /^\s{0,3}>/.test(line) ||
    /^\s{0,3}([-*+]|\d+[.)])\s+/.test(line) ||
    /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line) ||
    /^\s{0,3}</.test(line)
  );
}

function joinParagraph(rawLines) {
  let out = '';
  let prevHard = false;
  rawLines.forEach((raw, idx) => {
    const hard = /\s{2,}$/.test(raw) || /\\$/.test(raw.trimEnd());
    const text = raw.trim().replace(/\\$/, '');
    if (idx === 0) out = text;
    else out += (prevHard ? '\u0002' : ' ') + text;
    prevHard = hard;
  });
  return out;
}

function parseList(lines, start, ctx) {
  const itemRe = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const first = lines[start].match(itemRe);
  const baseIndent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const items = [];
  let i = start;

  while (i < lines.length) {
    const m = lines[i].match(itemRe);
    if (!m || m[1].length !== baseIndent) break;

    let contentText = m[3];
    let task = null;
    const tm = contentText.match(/^\[([ xX])\]\s+(.*)$/);
    if (tm) { task = tm[1].toLowerCase() === 'x'; contentText = tm[2]; }

    i++;
    const childLines = [];
    const lazy = [];

    while (i < lines.length) {
      const l = lines[i];
      if (l.trim() === '') {
        let j = i;
        while (j < lines.length && lines[j].trim() === '') j++;
        if (j < lines.length && leadingSpaces(lines[j]) > baseIndent) {
          childLines.push('');
          i++;
          continue;
        }
        break;
      }
      const ls = leadingSpaces(l);
      if (ls > baseIndent) {
        childLines.push(l.slice(Math.min(ls, baseIndent + 2)));
        i++;
        continue;
      }
      if (!isBlockStart(l)) {
        lazy.push(l.trim());
        i++;
        continue;
      }
      break;
    }

    if (lazy.length) contentText += ' ' + lazy.join(' ');
    let inner = parseBlocks([contentText, ...childLines], ctx);
    inner = inner.replace(/^<p>([\s\S]*?)<\/p>/, (all, p) => {
      const check = task !== null ? `<input type="checkbox" disabled${task ? ' checked' : ''}> ` : '';
      return check + p;
    });
    items.push(`<li>${inner}</li>`);
  }

  const tag = ordered ? 'ol' : 'ul';
  return { html: `<${tag}>${items.join('')}</${tag}>`, next: i };
}

function parseBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) { i++; continue; }

    // fenced code
    const fence = line.match(/^\s{0,3}(`{3,}|~{3,})\s*(.*)$/);
    if (fence) {
      const ch = fence[1][0];
      const len = fence[1].length;
      const info = fence[2].trim();
      const lang = (info.split(/\s+/)[0] || '').toLowerCase();
      const buf = [];
      i++;
      const closeRe = new RegExp('^\\s{0,3}' + (ch === '`' ? '`' : '~') + '{' + len + ',}\\s*$');
      while (i < lines.length && !closeRe.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++;
      const code = buf.join('\n');
      const langAttr = lang ? ` data-lang="${esc(lang)}"` : '';
      const cls = lang ? ` class="language-${esc(lang)}"` : '';
      out.push(`<pre${langAttr}><code${cls}>${highlight(code, lang)}</code></pre>`);
      continue;
    }

    // heading
    const h = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      const level = h[1].length;
      const rawText = h[2].trim();
      const inline = renderInline(rawText);
      const plain = rawText
        .replace(/`([^`]*)`/g, '$1')
        .replace(/\*\*|__|\*|_|~~/g, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
      const baseId = slugify(plain);
      const n = ctx.usedIds.get(baseId) || 0;
      ctx.usedIds.set(baseId, n + 1);
      const id = n === 0 ? baseId : `${baseId}-${n}`;
      if (level >= 2 && level <= 3) ctx.headings.push({ level, id, text: inline });
      out.push(`<h${level} id="${id}">${inline}</h${level}>`);
      i++;
      continue;
    }

    // horizontal rule
    if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // blockquote
    if (/^\s{0,3}>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i])) {
        buf.push(lines[i].replace(/^\s{0,3}>\s?/, ''));
        i++;
      }
      out.push(`<blockquote>${parseBlocks(buf, ctx)}</blockquote>`);
      continue;
    }

    // table
    if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
      const header = splitRow(line);
      const aligns = splitRow(lines[i + 1]).map((c) => {
        const s = c.trim();
        if (/^:.*:$/.test(s)) return 'center';
        if (/:$/.test(s)) return 'right';
        if (/^:/.test(s)) return 'left';
        return '';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      const cell = (tag, txt, idx) => {
        const a = aligns[idx] ? ` style="text-align:${aligns[idx]}"` : '';
        return `<${tag}${a}>${renderInline((txt || '').trim())}</${tag}>`;
      };
      let html = '<table><thead><tr>' + header.map((c, idx) => cell('th', c, idx)).join('') + '</tr></thead><tbody>';
      for (const r of rows) {
        html += '<tr>' + header.map((_, idx) => cell('td', r[idx], idx)).join('') + '</tr>';
      }
      html += '</tbody></table>';
      out.push(html);
      continue;
    }

    // raw HTML block / comment
    if (/^\s{0,3}</.test(line)) {
      const buf = [];
      while (i < lines.length && lines[i].trim() !== '') {
        buf.push(lines[i]);
        i++;
      }
      const raw = buf.join('\n');
      if (!/^\s*<!--[\s\S]*-->\s*$/.test(raw)) out.push(raw);
      continue;
    }

    // list
    if (/^\s{0,3}([-*+]|\d+[.)])\s+/.test(line)) {
      const res = parseList(lines, i, ctx);
      out.push(res.html);
      i = res.next;
      continue;
    }

    // paragraph
    const buf = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !isBlockStart(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1]))
    ) {
      buf.push(lines[i]);
      i++;
    }
    if (buf.length) out.push(`<p>${renderInline(joinParagraph(buf))}</p>`);
    else i++; // safety
  }

  return out.join('\n');
}

function renderMarkdown(src) {
  const ctx = { headings: [], usedIds: new Map() };
  const html = parseBlocks(src.replace(/\r\n?/g, '\n').split('\n'), ctx);
  return { html, headings: ctx.headings };
}

function readingTime(md) {
  const text = md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~\-|]/g, ' ');
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  return Math.max(1, Math.round(words / 200));
}

/* ------------------------------------------------------------------ */
/* Load content                                                        */
/* ------------------------------------------------------------------ */
function loadPosts() {
  if (!fs.existsSync(CONTENT_DIR)) {
    console.error(`Content directory not found: ${CONTENT_DIR}`);
    process.exit(1);
  }
  const files = fs.readdirSync(CONTENT_DIR).filter((f) => /\.(md|markdown)$/i.test(f)).sort();
  const posts = [];

  for (const file of files) {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), 'utf8');
    const { data, body } = parseFrontMatter(raw);

    if (data.draft === true || String(data.draft).toLowerCase() === 'true') {
      console.log(`  · skip draft: ${file}`);
      continue;
    }

    let lang = String(data.lang || '').toLowerCase();
    if (!lang) {
      const fm = file.match(/\.(es|en)\.(md|markdown)$/i);
      if (fm) lang = fm[1].toLowerCase();
    }
    if (!LANGS.includes(lang)) lang = DEFAULT_LANG;

    let base = file.replace(/\.(es|en)\.(md|markdown)$/i, '').replace(/\.(md|markdown)$/i, '');
    base = base.replace(/^\d{4}-\d{2}-\d{2}[-_]?/, '').replace(/\.(es|en)$/i, '');
    const slug = slugify(data.slug || base);

    const date = String(data.date || '').slice(0, 10);
    const dateObj = new Date(date + 'T00:00:00Z');
    if (!data.title) throw new Error(`${file}: missing "title" in front matter`);
    if (!data.summary) throw new Error(`${file}: missing "summary" in front matter`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(dateObj.getTime())) {
      throw new Error(`${file}: "date" must be YYYY-MM-DD`);
    }

    const tags = Array.isArray(data.tags) ? data.tags.map(String) : [];
    posts.push({
      file,
      lang,
      slug,
      title: String(data.title),
      summary: String(data.summary),
      date,
      tags,
      minutes: readingTime(body),
      body,
    });
  }

  // group by slug: { es: post, en: post }
  const bySlug = new Map();
  for (const p of posts) {
    if (!bySlug.has(p.slug)) bySlug.set(p.slug, {});
    const group = bySlug.get(p.slug);
    if (group[p.lang]) {
      throw new Error(`Duplicate post for slug "${p.slug}" and lang "${p.lang}": ${group[p.lang].file} and ${p.file}`);
    }
    group[p.lang] = p;
  }
  return { posts, bySlug };
}

function slugsByDateDesc(bySlug) {
  return [...bySlug.keys()].sort((a, b) => {
    const da = latestDate(bySlug.get(a));
    const db = latestDate(bySlug.get(b));
    return db.localeCompare(da) || a.localeCompare(b);
  });
}
function latestDate(group) {
  return LANGS.map((l) => (group[l] ? group[l].date : '')).sort().pop();
}

/* ------------------------------------------------------------------ */
/* Page templates                                                      */
/* ------------------------------------------------------------------ */
const THEME_SCRIPT = `<script>
  // set theme before paint (no flash of wrong theme)
  (function () {
    document.documentElement.classList.add('js');
    var saved = null;
    try { saved = localStorage.getItem('theme'); } catch (e) {}
    document.documentElement.dataset.theme = saved || 'dark';
  })();
</script>`;

function headHtml(o) {
  const rel = (p) => relHref(o.pagePath, p);
  return `<!DOCTYPE html>
<html lang="${o.lang}" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<meta name="author" content="Oscar Cid">
<meta name="theme-color" content="#0b2239">
<meta property="og:type" content="${o.ogType || 'website'}">
<meta property="og:site_name" content="Oscar Cid">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
${o.canonical ? `<meta property="og:url" content="${esc(o.canonical)}">\n<link rel="canonical" href="${esc(o.canonical)}">` : ''}
<meta name="twitter:card" content="summary">
<link rel="icon" href="${FAVICON}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500&display=swap" rel="stylesheet">
<link rel="alternate" type="application/rss+xml" title="${esc(UI[o.lang].feedTitle)}" href="${rel(o.feedPath)}">
${THEME_SCRIPT}
<link rel="stylesheet" href="${rel('assets/site.css')}">
<link rel="stylesheet" href="${rel('assets/blog.css')}">
${o.extraHead || ''}
</head>`;
}

const GLOBE_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
const SUN_SVG = `<svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.6 12h2.2M19.2 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/></svg>`;
const MOON_SVG = `<svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.6A8.6 8.6 0 1 1 9.4 3.5a7 7 0 0 0 11.1 11.1Z"/></svg>`;

function navHtml({ pagePath, lang, langHref }) {
  const ui = UI[lang];
  const rel = (p) => relHref(pagePath, p);
  const home = rel('index.html');
  const other = otherLang(lang);
  const link = (href, label, current) =>
    `<a href="${href}"${current ? ' aria-current="page"' : ''}>${esc(label)}</a>`;

  return `<a class="skip" href="#content">${esc(ui.skip)}</a>

<nav class="nav" id="nav" aria-label="${esc(ui.navLabel)}">
  <div class="wrap nav-in">
    <a class="brand" href="${home}">
      <span class="brand-mark" aria-hidden="true">OC</span>
      <span>Oscar Cid<small>Senior Mobile Engineer</small></span>
    </a>
    <div class="nav-links">
      ${link(`${home}#perfil`, ui.nav.profile)}
      ${link(`${home}#experiencia`, ui.nav.experience)}
      ${link(`${home}#stack`, ui.nav.stack)}
      ${link(`${home}#formacion`, ui.nav.education)}
      ${link(rel(indexPath(lang)), ui.nav.blog, true)}
      ${link(`${home}#contacto`, ui.nav.contact)}
    </div>
    <a class="lang-switch" href="${langHref}" data-lang-nav="${other}" aria-label="${esc(ui.switchLabel)}">
      ${GLOBE_SVG}
      <span>${other.toUpperCase()}</span>
    </a>
    <button class="icon-btn" id="theme" type="button" aria-label="Toggle theme">
      ${SUN_SVG}
      ${MOON_SVG}
    </button>
  </div>
</nav>`;
}

function footerHtml({ pagePath, lang, feedPath }) {
  const ui = UI[lang];
  const rel = (p) => relHref(pagePath, p);
  return `<footer>
  <div class="wrap">
    <span>© <span id="year">2026</span> Oscar Cid · Senior Mobile Engineer</span>
    <span class="foot-links">
      <a href="${rel('index.html')}">${esc(ui.home)}</a>
      <a href="${rel(indexPath(lang))}">${esc(ui.nav.blog)}</a>
      <a href="${rel(feedPath)}">${esc(ui.rss)}</a>
      <span>${esc(ui.footer)}</span>
    </span>
  </div>
</footer>

<script src="${rel('assets/blog.js')}" defer></script>
</body>
</html>`;
}

function cardHtml(p, labelLang, fromPage, attrs = '') {
  const ui = UI[labelLang];
  const href = relHref(fromPage, postPath(p.slug, p.lang));
  const langBadge = p.lang !== labelLang ? ` · <span class="tag">${p.lang.toUpperCase()}</span>` : '';
  const tags = p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('');
  return `<a class="post-card" href="${href}"${attrs}>
          <span class="post-card-meta"><time datetime="${p.date}">${formatDate(p.date, labelLang)}</time> · <span>${p.minutes} ${esc(ui.minRead)}</span>${langBadge}</span>
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.summary)}</p>
          <span class="tags">${tags}</span>
          <span class="post-card-read">${esc(ui.readArticle)}</span>
        </a>`;
}

function renderIndexPage(lang, bySlug, orderedSlugs) {
  const ui = UI[lang];
  const pagePath = indexPath(lang);
  const other = otherLang(lang);
  const feedPath = lang === 'es' ? 'blog/es/feed.xml' : 'blog/feed.xml';
  const list = orderedSlugs.map((slug) => bySlug.get(slug)[lang]).filter(Boolean);

  const cards = list.map((p) => cardHtml(p, lang, pagePath)).join('\n        ');
  const body = cards
    ? `<div class="post-grid reveal">
        ${cards}
      </div>`
    : `<p class="blog-empty">${esc(ui.empty)}</p>`;

  const langHref = relHref(pagePath, indexPath(other));
  const title = `${ui.blogTitle} — Oscar Cid`;

  return `${headHtml({
    lang,
    pagePath,
    title,
    description: ui.blogSubtitle,
    canonical: indexUrl(lang),
    ogType: 'website',
    feedPath,
  })}
<body>
${navHtml({ pagePath, lang, langHref })}

<main id="content">
  <section class="blog-head">
    <div class="wrap">
      <div class="sec-head">
        <p class="eyebrow">${esc(ui.blogEyebrow)}</p>
        <h1 class="post-title">${esc(ui.blogTitle)}</h1>
        <p>${esc(ui.blogSubtitle)}</p>
      </div>
    </div>
  </section>

  <section class="blog-list" aria-label="${esc(ui.blogEyebrow)}">
    <div class="wrap">
      ${body}
    </div>
  </section>
</main>

${footerHtml({ pagePath, lang, feedPath })}
`;
}

function renderPostPage(p, group) {
  const lang = p.lang;
  const ui = UI[lang];
  const other = otherLang(lang);
  const pagePath = postPath(p.slug, lang);
  const feedPath = lang === 'es' ? 'blog/es/feed.xml' : 'blog/feed.xml';
  const otherPost = group[other];
  const otherPostPath = otherPost ? postPath(p.slug, other) : indexPath(other);
  const langHref = relHref(pagePath, otherPostPath);
  const { html, headings } = renderMarkdown(p.body);

  let toc = '';
  if (headings.length >= 2) {
    let items = '';
    let liOpen = false;
    let subOpen = false;
    for (const hd of headings) {
      if (hd.level === 2) {
        if (subOpen) { items += '</ol>'; subOpen = false; }
        if (liOpen) items += '</li>';
        items += `<li><a href="#${hd.id}">${hd.text}</a>`;
        liOpen = true;
      } else if (hd.level === 3) {
        if (!liOpen) { items += '<li>'; liOpen = true; }
        if (!subOpen) { items += '<ol>'; subOpen = true; }
        items += `<li><a href="#${hd.id}">${hd.text}</a></li>`;
      }
    }
    if (subOpen) items += '</ol>';
    if (liOpen) items += '</li>';
    if (items) {
      toc = `\n      <nav class="toc" aria-label="${esc(ui.toc)}">
        <p class="toc-title">${esc(ui.toc)}</p>
        <ol>${items}</ol>
      </nav>`;
    }
  }

  const tags = p.tags.length
    ? `<span class="dot" aria-hidden="true"></span><span class="tags" style="border:0;padding:0;margin:0">${p.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</span>`
    : '';

  const translation = otherPost
    ? `\n      <p class="post-translation">${esc(ui.alsoIn)} <a href="${langHref}" data-lang-nav="${other}">${esc(UI[other].langName)}</a></p>`
    : '';

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: p.title,
    description: p.summary,
    datePublished: p.date,
    dateModified: p.date,
    inLanguage: lang === 'es' ? 'es-ES' : 'en',
    author: { '@type': 'Person', name: 'Oscar Cid', url: `${SITE_URL}/` },
    mainEntityOfPage: { '@type': 'WebPage', '@id': postUrl(p.slug, lang) },
  };
  const extraHead = `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>`;

  return `${headHtml({
    lang,
    pagePath,
    title: `${p.title} — Oscar Cid`,
    description: p.summary,
    canonical: postUrl(p.slug, lang),
    ogType: 'article',
    feedPath,
    extraHead,
  })}
<body>
${navHtml({ pagePath, lang, langHref })}

<main id="content">
  <article class="post-wrap">
    <header class="post-head">
      <a class="post-back" href="${relHref(pagePath, indexPath(lang))}">${esc(ui.back)}</a>
      <p class="eyebrow">${esc(ui.blogEyebrow)}</p>
      <h1 class="post-title">${esc(p.title)}</h1>
      <div class="post-meta">
        <time datetime="${p.date}">${formatDate(p.date, lang)}</time>
        <span class="dot" aria-hidden="true"></span>
        <span>${p.minutes} ${esc(ui.minRead)}</span>
        ${tags}
      </div>${translation}${toc}
    </header>

    <div class="prose">
${html}
    </div>
  </article>
</main>

${footerHtml({ pagePath, lang, feedPath })}
`;
}

/* ------------------------------------------------------------------ */
/* Feeds & sitemap                                                     */
/* ------------------------------------------------------------------ */
function renderFeed(lang, posts) {
  const ui = UI[lang];
  const list = posts.filter((p) => p.lang === lang).sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
  const self = lang === 'es' ? `${SITE_URL}/blog/es/feed.xml` : `${SITE_URL}/blog/feed.xml`;
  const home = indexUrl(lang);
  const latest = list.length ? new Date(list[0].date + 'T09:00:00Z').toUTCString() : new Date('2026-01-01T00:00:00Z').toUTCString();

  const items = list.map((p) => {
    const link = postUrl(p.slug, lang);
    return `    <item>
      <title>${xml(p.title)}</title>
      <link>${xml(link)}</link>
      <guid isPermaLink="true">${xml(link)}</guid>
      <pubDate>${new Date(p.date + 'T09:00:00Z').toUTCString()}</pubDate>
      <description>${xml(p.summary)}</description>
${p.tags.map((t) => `      <category>${xml(t)}</category>\n`).join('')}    </item>`;
  }).join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xml(ui.feedTitle)}</title>
    <link>${xml(home)}</link>
    <atom:link href="${xml(self)}" rel="self" type="application/rss+xml"/>
    <description>${xml(ui.blogSubtitle)}</description>
    <language>${lang}</language>
    <lastBuildDate>${latest}</lastBuildDate>
${items}
  </channel>
</rss>
`;
}

function renderSitemap(posts, bySlug) {
  const latest = slugsByDateDesc(bySlug)[0];
  const latestDate = latest ? latestDateOf(bySlug.get(latest)) : '2026-01-01';
  function latestDateOf(group) { return LANGS.map((l) => (group[l] ? group[l].date : '')).sort().pop(); }

  const enLatest = posts.filter((p) => p.lang === 'en').sort((a, b) => b.date.localeCompare(a.date))[0];
  const esLatest = posts.filter((p) => p.lang === 'es').sort((a, b) => b.date.localeCompare(a.date))[0];

  const entries = [
    { loc: `${SITE_URL}/`, lastmod: latestDate },
    { loc: indexUrl('en'), lastmod: enLatest ? enLatest.date : latestDate },
    { loc: indexUrl('es'), lastmod: esLatest ? esLatest.date : latestDate },
    ...posts.map((p) => ({ loc: postUrl(p.slug, p.lang), lastmod: p.date })),
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url>\n    <loc>${xml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n  </url>`).join('\n')}
</urlset>
`;
}

/* ------------------------------------------------------------------ */
/* Home page: latest posts injection                                   */
/* ------------------------------------------------------------------ */
function injectLatest(orderedSlugs, bySlug) {
  if (!fs.existsSync(HOME_FILE)) return;
  let html = fs.readFileSync(HOME_FILE, 'utf8');
  const start = '<!-- BLOG:LATEST:START -->';
  const end = '<!-- BLOG:LATEST:END -->';
  if (!html.includes(start) || !html.includes(end)) {
    console.warn('  ! index.html: BLOG:LATEST markers not found, skipping injection');
    return;
  }
  const cards = [];
  for (const slug of orderedSlugs.slice(0, 3)) {
    const group = bySlug.get(slug);
    for (const lang of LANGS) {
      const p = group[lang] || group[otherLang(lang)];
      const attrs = ` data-lang-${lang} data-lang-display="flex"${lang === DEFAULT_LANG ? '' : ' style="display:none"'}`;
      cards.push(cardHtml(p, lang, 'index.html', attrs));
    }
  }
  const block = `\n        ${cards.join('\n        ')}\n        `;
  const re = new RegExp(`${start.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?${end.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
  html = html.replace(re, `${start}${block}${end}`);
  fs.writeFileSync(HOME_FILE, html);
}

/* ------------------------------------------------------------------ */
/* Build                                                               */
/* ------------------------------------------------------------------ */
function build() {
  console.log('Building blog…');
  const { posts, bySlug } = loadPosts();
  const orderedSlugs = slugsByDateDesc(bySlug);

  // fresh output dir
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const write = (relPath, content) => {
    const full = path.join(ROOT, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
    console.log(`  ✓ ${relPath}`);
  };

  // indexes
  for (const lang of LANGS) {
    write(indexPath(lang), renderIndexPage(lang, bySlug, orderedSlugs));
  }

  // posts
  for (const slug of orderedSlugs) {
    const group = bySlug.get(slug);
    for (const lang of LANGS) {
      const p = group[lang];
      if (p) write(postPath(slug, lang), renderPostPage(p, group));
    }
  }

  // feeds
  write('blog/feed.xml', renderFeed('en', posts));
  write('blog/es/feed.xml', renderFeed('es', posts));

  // sitemap
  write('sitemap.xml', renderSitemap(posts, bySlug));

  // manifest
  const manifest = posts
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug) || a.lang.localeCompare(b.lang))
    .map((p) => ({
      slug: p.slug,
      lang: p.lang,
      title: p.title,
      summary: p.summary,
      date: p.date,
      tags: p.tags,
      minutes: p.minutes,
      path: postPath(p.slug, p.lang),
      url: postUrl(p.slug, p.lang),
    }));
  write('blog/posts.json', JSON.stringify(manifest, null, 2) + '\n');

  // home page latest block
  injectLatest(orderedSlugs, bySlug);
  console.log('  ✓ index.html (latest posts block)');

  console.log(`\nDone. ${posts.length} post file(s), ${orderedSlugs.length} slug(s).`);
}

build();
