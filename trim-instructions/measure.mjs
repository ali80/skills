#!/usr/bin/env node
// Reports what an agent is made to read in this repository: the instruction files that load into
// every task (following @imports), then every folder of markdown with its size, then files that
// look like dated history. Run from the repository root. Reads only; changes nothing.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const ALWAYS_LOADED = [
	'AGENTS.md',
	'CLAUDE.md',
	'CLAUDE.local.md',
	'GEMINI.md',
	'.cursorrules',
	'.windsurfrules',
	'.github/copilot-instructions.md'
];
const ALWAYS_LOADED_DIRS = ['.claude/rules/', '.cursor/rules/'];
const DATED = /(^|[-_/])(19|20)\d{2}[-_]?\d{2}[-_]?\d{2}([-_.]|$)/;

function trackedFiles() {
	try {
		return execFileSync('git', ['ls-files'], { encoding: 'utf8', maxBuffer: 1 << 28 })
			.split('\n')
			.filter(Boolean);
	} catch {
		console.error('Not a git repository; run this from a repository root.');
		process.exit(1);
	}
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const size = (file) => (existsSync(file) ? statSync(file).size : 0);

// CLAUDE.md-style imports: a line or token of the form @path/to/file.md
function imports(file, seen = new Set()) {
	if (seen.has(file) || !existsSync(file)) return seen;
	seen.add(file);
	const text = readFileSync(file, 'utf8');
	for (const match of text.matchAll(/(?:^|\s)@([\w./~-]+\.(?:md|mdc|txt))/g)) {
		if (match[1].startsWith('~')) continue;
		const target = path.posix.normalize(path.posix.join(path.posix.dirname(file), match[1]));
		imports(target, seen);
	}
	return seen;
}

const files = trackedFiles();
const always = new Set();
for (const file of files) {
	const base = path.posix.basename(file);
	const nested = file.includes('/') && (base === 'AGENTS.md' || base === 'CLAUDE.md');
	if (ALWAYS_LOADED.includes(file) || ALWAYS_LOADED_DIRS.some((dir) => file.startsWith(dir))) {
		for (const loaded of imports(file)) always.add(loaded);
	} else if (nested) {
		always.add(`${file}  (loads only for work under ${path.posix.dirname(file)}/)`);
	}
}

console.log('Loaded into every task');
let alwaysTotal = 0;
for (const entry of [...always].sort()) {
	const file = entry.split('  ')[0];
	const bytes = size(file);
	if (!entry.includes('loads only')) alwaysTotal += bytes;
	console.log(`  ${kb(bytes).padStart(9)}  ${entry}`);
}
console.log(`  ${kb(alwaysTotal).padStart(9)}  total (about ${Math.round(alwaysTotal / 4)} tokens)`);
if (always.size === 0) console.log('  none found');

const markdown = files.filter((file) => /\.(md|mdc)$/.test(file) && !always.has(file));
const folders = new Map();
for (const file of markdown) {
	const dir = path.posix.dirname(file);
	const entry = folders.get(dir) ?? { count: 0, bytes: 0, dated: 0, largest: ['', 0] };
	const bytes = size(file);
	entry.count++;
	entry.bytes += bytes;
	if (DATED.test(path.posix.basename(file))) entry.dated++;
	if (bytes > entry.largest[1]) entry.largest = [path.posix.basename(file), bytes];
	folders.set(dir, entry);
}

console.log('\nOpened on demand (markdown by folder, largest first)');
const rows = [...folders].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, 25);
for (const [dir, entry] of rows) {
	const dated = entry.dated ? `, ${entry.dated} dated` : '';
	console.log(
		`  ${kb(entry.bytes).padStart(9)}  ${dir}/  (${entry.count} files${dated}; largest ${entry.largest[0]} ${kb(entry.largest[1])})`
	);
}
if (folders.size > rows.length) console.log(`  ... and ${folders.size - rows.length} more folders`);

const history = markdown.filter(
	(file) => DATED.test(path.posix.basename(file)) && !/(^|\/)(archive|archived|history)\//.test(file)
);
console.log(`\nLooks like dated history outside an archive folder: ${history.length} files`);
const byDir = new Map();
for (const file of history) {
	const dir = path.posix.dirname(file);
	byDir.set(dir, (byDir.get(dir) ?? 0) + 1);
}
for (const [dir, count] of [...byDir].sort((a, b) => b[1] - a[1]).slice(0, 10)) {
	console.log(`  ${String(count).padStart(5)}  ${dir}/`);
}

const big = markdown
	.map((file) => [file, size(file)])
	.filter(([file, bytes]) => bytes > 15_000 && !/(^|\/)(archive|archived|history)\//.test(file))
	.sort((a, b) => b[1] - a[1])
	.slice(0, 15);
console.log('\nLive docs over 15 KB (the ones worth reading for removable material)');
for (const [file, bytes] of big) console.log(`  ${kb(bytes).padStart(9)}  ${file}`);
if (big.length === 0) console.log('  none');
