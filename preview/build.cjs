'use strict';

const fs = require('node:fs');
const path = require('node:path');

const LEGACY_FILES = ['index.html', 'deck.js', 'made-by.svg', 'manifest.webmanifest'];
const INTEGRATED_FILES = [
  'index.html',
  'deck.js',
  'made-by.svg',
  'manifest.webmanifest',
  'decks.js',
  'manage-decks.js',
  'challenge.js',
  'challenge-ui.js',
  'offline.js',
  'service-worker.js'
];
const LEGACY_HTML_FILES = ['deck.js', 'made-by.svg', 'manifest.webmanifest'];
const INTEGRATED_HTML_FILES = [
  'challenge-ui.js',
  'challenge.js',
  'deck.js',
  'decks.js',
  'made-by.svg',
  'manage-decks.js',
  'manifest.webmanifest',
  'offline.js'
];
const INTEGRATED_REFERENCES = {
  'index.html': {},
  'deck.js': {},
  'decks.js': { require: ['./deck.js'] },
  'manage-decks.js': {},
  'challenge.js': {},
  'challenge-ui.js': {},
  'offline.js': { register: ['./service-worker.js'] },
  'service-worker.js': {
    url: [
      './',
      'deck.js',
      'decks.js',
      'manage-decks.js',
      'challenge.js',
      'challenge-ui.js',
      'offline.js',
      'made-by.svg',
      'manifest.webmanifest'
    ]
  }
};
const PRODUCTION_KEY = "var key = 'the-daily-riff.snapshot.v1';";
const PREVIEW_KEY = "var key = 'the-daily-riff.preview.snapshot.v1';";

function fail(message) {
  throw new Error(message);
}

function regularFile(file) {
  let stat;
  try {
    stat = fs.lstatSync(file);
  } catch (error) {
    fail(`Missing required file: ${file}`);
  }
  if (!stat.isFile() || stat.isSymbolicLink()) fail(`Expected a regular file: ${file}`);
  return fs.readFileSync(file);
}

function rejectSymlinks(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    const stat = fs.lstatSync(file);
    if (stat.isSymbolicLink()) fail(`Symlinks are not allowed in app source: ${file}`);
    if (stat.isDirectory()) rejectSymlinks(file);
    else if (!stat.isFile()) fail(`Expected a regular file or directory: ${file}`);
  }
}

function htmlDependencies(html) {
  const dependencies = [];
  const scripts = [];
  const tags = /<(base|svg|script|img|link|source|video|audio|iframe|object|embed)(?=[\t\n\f\r />])/gi;
  for (const tag of html.matchAll(tags)) {
    if (tag[1].toLowerCase() === 'base') fail('Base elements are not allowed in index.html');
    if (tag[1].toLowerCase() === 'svg') fail('Inline SVG is not supported in index.html');
    let position = tag.index + tag[0].length;
    const attributes = new Set();
    while (true) {
      const whitespace = /^[\t\n\f\r ]+/.exec(html.slice(position));
      if (whitespace) position += whitespace[0].length;
      if (html[position] === '>') break;
      if (html.slice(position, position + 2) === '/>') break;
      if (!whitespace) fail('Unsupported markup in index.html');
      const name = /^[^\t\n\f\r />="'`<]+/.exec(html.slice(position));
      if (!name) fail('Unsupported markup in index.html');
      position += name[0].length;
      const attribute = name[0].toLowerCase();
      if (attributes.has(attribute)) fail(`Duplicate attribute in index.html: ${attribute}`);
      attributes.add(attribute);
      if (attribute.includes(':')) fail(`Unsupported namespaced attribute in index.html: ${attribute}`);
      const equals = /^[\t\n\f\r ]*=/.exec(html.slice(position));
      let value;
      if (equals) {
        position += equals[0].length;
        const space = /^[\t\n\f\r ]*/.exec(html.slice(position))[0];
        position += space.length;
        const quote = html[position];
        if (quote === "'" || quote === '"') {
          const end = html.indexOf(quote, position + 1);
          if (end === -1) fail('Unsupported markup in index.html');
          value = html.slice(position + 1, end);
          position = end + 1;
        } else {
          const unquoted = /^[^\t\n\f\r >"'`<=]+/.exec(html.slice(position));
          if (!unquoted) fail('Unsupported markup in index.html');
          value = unquoted[0];
          position += value.length;
        }
      }
      if (attribute === 'srcset' || attribute === 'srcdoc') {
        fail(`Unsupported ${attribute} dependency in index.html`);
      }
      if (!['src', 'href', 'poster', 'data'].includes(attribute)) continue;
      if (value === undefined || /[&%\\\u0000-\u0020\u007f]/.test(value)) {
        fail('Unsupported app dependency in index.html');
      }
      if (!value || value.startsWith('#')) continue;
      if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(value)) {
        fail(`External app dependencies are not allowed: ${value}`);
      }
      if (value.startsWith('/') || value.split('/').includes('..')) {
        fail(`App dependencies must stay relative to the app root: ${value}`);
      }
      let url;
      try {
        url = new URL(value, 'https://daily-riff.invalid/');
      } catch (error) {
        fail(`Invalid app dependency in index.html: ${value}`);
      }
      if (url.origin !== 'https://daily-riff.invalid') continue;
      if (url.search || url.hash || !/^\/[^/]+$/.test(url.pathname)) {
        fail(`Unsupported app dependency in index.html: ${value}`);
      }
      dependencies.push(url.pathname.slice(1));
    }
    if (tag[1].toLowerCase() === 'script') {
      if (html[position] !== '>') fail('Unsupported script markup in index.html');
      const close = /<\/script(?=[\t\n\f\r />])[^>]*>/gi;
      close.lastIndex = position + 1;
      const end = close.exec(html);
      if (!end || !/^<\/script[\t\n\f\r ]*>$/i.test(end[0])) fail('Unsupported script markup in index.html');
      if (!attributes.has('src')) scripts.push(html.slice(position + 1, end.index));
    }
  }
  return { dependencies: [...new Set(dependencies)].sort(), scripts: scripts.join('\n') };
}

function staticReferences(source, expression) {
  return [...source.matchAll(expression)].map((match) => match[2]).sort();
}

function assertStaticReferences(name, source) {
  const expected = INTEGRATED_REFERENCES[name];
  if (!expected) return;
  const expressions = {
    require: /\brequire\s*\(\s*(['"])([^'"]+)\1\s*\)/g,
    register: /\.register\s*\(\s*(['"])([^'"]+)\1/g,
    import: /\bimport(?:\s*\(\s*|\s+)(['"])([^'"]+)\1/g,
    importFrom: /\bimport\s+[^;\n]*?\bfrom\s+(['"])([^'"]+)\1/g,
    importScripts: /\bimportScripts\s*\(\s*(['"])([^'"]+)\1/g,
    fetch: /\bfetch\s*\(\s*(['"])([^'"]+)\1/g,
    url: /\bnew URL\s*\(\s*(['"])([^'"]+)\1/g
  };
  for (const kind of Object.keys(expressions)) {
    const actual = staticReferences(source, expressions[kind]);
    const wanted = expected[kind] || [];
    if (JSON.stringify(actual) !== JSON.stringify([...wanted].sort())) {
      fail(`Unexpected ${kind} dependencies in ${name}: ${actual.join(', ') || '(none)'}`);
    }
  }
}

function sourceFiles(root) {
  let stat;
  try {
    stat = fs.lstatSync(root);
  } catch (error) {
    fail(`Missing source directory: ${root}`);
  }
  if (!stat.isDirectory() || stat.isSymbolicLink()) fail(`Expected a real source directory: ${root}`);
  const docs = path.join(root, 'docs');
  try {
    stat = fs.lstatSync(docs);
  } catch (error) {
    fail(`Missing docs directory: ${docs}`);
  }
  if (!stat.isDirectory() || stat.isSymbolicLink()) fail(`Expected a real source directory: ${docs}`);
  rejectSymlinks(docs);

  const index = regularFile(path.join(docs, 'index.html')).toString('utf8');
  const { dependencies, scripts } = htmlDependencies(index);
  if (/<style\b[^>]*>[\s\S]*?(?:\burl\s*\(|@import\b)/i.test(index)) {
    fail('Unexpected stylesheet dependencies in index.html');
  }
  assertStaticReferences('index.html', scripts);
  const profiles = [
    { name: 'legacy', files: LEGACY_FILES, html: LEGACY_HTML_FILES },
    { name: 'integrated', files: INTEGRATED_FILES, html: INTEGRATED_HTML_FILES }
  ];
  const profile = profiles.find((candidate) =>
    JSON.stringify(dependencies) === JSON.stringify([...candidate.html].sort()));
  if (!profile) fail(`Unsupported or incomplete index.html dependencies: ${dependencies.join(', ') || '(none)'}`);

  const files = Object.fromEntries(profile.files.map((name) => {
    const contents = name === 'index.html' ? Buffer.from(index) : regularFile(path.join(docs, name));
    if (name.endsWith('.js')) assertStaticReferences(name, contents.toString('utf8'));
    return [name, contents];
  }));
  if (profile.name === 'integrated') {
    for (const name of Object.keys(INTEGRATED_REFERENCES)) {
      if (!Object.prototype.hasOwnProperty.call(files, name)) fail(`Missing integrated dependency: ${name}`);
    }
  }
  return { files, profile: profile.name };
}

function replaceUniqueKey(bytes, label) {
  const source = bytes.toString('utf8');
  const count = source.split(PRODUCTION_KEY).length - 1;
  if (count !== 1) fail(`${label} must contain exactly one production deck key declaration`);
  return Buffer.from(source.replace(PRODUCTION_KEY, PREVIEW_KEY), 'utf8');
}

function previewManifest(bytes) {
  let manifest;
  try {
    manifest = JSON.parse(bytes.toString('utf8'));
  } catch (error) {
    fail('Preview source manifest.webmanifest is not valid JSON');
  }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) fail('Preview source manifest must be a JSON object');
  manifest.id = '/daily-riff/preview/';
  manifest.start_url = './';
  manifest.scope = './';
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function within(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function writeFiles(directory, files, preview) {
  for (const [name, contents] of Object.entries(files)) {
    let output = contents;
    if (preview && name === 'deck.js') output = replaceUniqueKey(contents, 'Preview deck.js');
    if (preview && name === 'manifest.webmanifest') output = previewManifest(contents);
    fs.writeFileSync(path.join(directory, name), output);
  }
}

function build(mainRoot, developRoot, output) {
  if (![mainRoot, developRoot, output].every((value) => typeof value === 'string' && value.length > 0)) {
    fail('Usage: node preview/build.cjs MAIN_ROOT DEVELOP_ROOT EMPTY_OUTPUT');
  }
  mainRoot = path.resolve(mainRoot);
  developRoot = path.resolve(developRoot);
  output = path.resolve(output);
  if (mainRoot === developRoot) fail('Main and develop must be separate source directories');
  if (within(mainRoot, output) || within(developRoot, output)) fail('Output must be outside both source directories');

  const main = sourceFiles(mainRoot);
  const develop = sourceFiles(developRoot);
  try {
    const stat = fs.lstatSync(output);
    if (!stat.isDirectory() || stat.isSymbolicLink()) fail('Output must be a real empty directory');
    if (fs.readdirSync(output).length !== 0) fail('Output directory must be empty');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    fs.mkdirSync(output, { recursive: true });
  }

  writeFiles(output, main.files, false);
  const preview = path.join(output, 'preview');
  fs.mkdirSync(preview);
  writeFiles(preview, develop.files, true);
}

module.exports = { build };

if (require.main === module) {
  try {
    if (process.argv.length !== 5) fail('Usage: node preview/build.cjs MAIN_ROOT DEVELOP_ROOT EMPTY_OUTPUT');
    build(process.argv[2], process.argv[3], process.argv[4]);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
