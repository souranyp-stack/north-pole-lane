// Makes the static site in dist/: the page, its code and models, and the few Three.js files it uses. node tools/build.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist'), three = path.join(root, 'node_modules/three');
fs.rmSync(out, { recursive: true, force: true });
for (const d of ['src', 'assets']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });
fs.cpSync(path.join(root, 'docs/images/arrive.jpg'), path.join(out, 'cover.jpg'));
// the Three.js core, then every add-on the code imports and whatever those import themselves
const done = new Set(), copy = (f) => {
  if (done.has(f)) return; done.add(f);
  const from = path.join(three, f), to = path.join(out, 'vendor/three', f), s = fs.readFileSync(from, 'utf8');
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to);
  for (const [, m] of s.matchAll(/from\s*['"](\.[^'"]+)['"]/g)) copy(path.join(path.dirname(f), m));
};
copy('build/three.module.js'); fs.cpSync(path.join(three, 'LICENSE'), path.join(out, 'vendor/three/LICENSE'));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
for (const f of walk(path.join(out, 'src')).filter((x) => x.endsWith('.js'))) for (const [, m] of fs.readFileSync(f, 'utf8').matchAll(/['"]three\/addons\/([^'"]+)['"]/g)) copy('examples/jsm/' + m);
fs.writeFileSync(path.join(out, 'index.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8').replaceAll('./node_modules/three/', './vendor/three/'));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`dist/: ${walk(out).length} files, ${(walk(out).reduce((a, f) => a + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB`);
