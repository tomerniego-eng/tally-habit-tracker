// Generate the English-first catalog without modifying app sources.
// Source-English keys keep existing factual wording and personal data intact.
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const catalog = {};
function add(s) { if (s && /[a-zA-Z]/.test(s) && !s.startsWith('@/') && !s.startsWith('./') && !s.startsWith('../')) catalog[s] = s; }
function walk(folder) {
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const p = path.join(folder, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.tsx?$/.test(p)) {
      const source = ts.createSourceFile(p, fs.readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true);
      function visit(n) {
        if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) add(n.text);
        else if (ts.isJsxText(n)) add(n.text.replace(/\s+/g, ' ').trim());
        else if (ts.isTemplateExpression(n)) {
          let key = n.head.text;
          n.templateSpans.forEach((span, i) => { key += `{value${i + 1}}${span.literal.text}`; });
          add(key);
        }
        ts.forEachChild(n, visit);
      }
      visit(source);
    }
  }
}
['app', 'components', 'lib', 'contexts', 'hooks'].forEach(walk);
fs.writeFileSync('locales/en.json', JSON.stringify(Object.fromEntries(Object.entries(catalog).sort(([a],[b]) => a.localeCompare(b))), null, 2) + '\n');
console.log(`Extracted ${Object.keys(catalog).length} English lookup phrases and templates.`);
