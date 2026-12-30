'use strict';

const fs = require('node:fs');
const path = require('node:path');

const FILES = ['index.html', 'deck.js', 'made-by.svg', 'manifest.webmanifest'];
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
  if (!stat.isDirectory() || stat.isSymbolicLink()) fail(`Expected a real docs directory: ${docs}`);
  return Object.fromEntries(FILES.map((name) => [name, regularFile(path.join(docs, name))]));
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
    fail('Develop manifest.webmanifest is not valid JSON');
  }
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) fail('Develop manifest must be a JSON object');
  manifest.id = '/daily-riff/preview/';
  manifest.start_url = './';
  manifest.scope = './';
  return Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
}

function within(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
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
  const previewDeck = replaceUniqueKey(develop['deck.js'], 'Develop deck.js');
  const manifest = previewManifest(develop['manifest.webmanifest']);

  try {
    const stat = fs.lstatSync(output);
    if (!stat.isDirectory() || stat.isSymbolicLink()) fail('Output must be a real empty directory');
    if (fs.readdirSync(output).length !== 0) fail('Output directory must be empty');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    fs.mkdirSync(output, { recursive: true });
  }

  for (const name of FILES) fs.writeFileSync(path.join(output, name), main[name]);
  const preview = path.join(output, 'preview');
  fs.mkdirSync(preview);
  for (const name of FILES) {
    const contents = name === 'deck.js' ? previewDeck : name === 'manifest.webmanifest' ? manifest : develop[name];
    fs.writeFileSync(path.join(preview, name), contents);
  }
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
