#!/usr/bin/env node
// Moves markdown files into an archive folder with `git mv`, then repairs links so nothing breaks:
// relative markdown links to the moved files, relative links inside the moved files, and
// repository-root mentions such as `docs/old-plan.md` in docs and code comments.
//
//   node archive-docs.mjs --to <dir> [--dry] [--frozen <path>]... <file>...
//
// --to      destination folder, relative to the repository root
// --dry     print what would change and change nothing
// --frozen  a path whose files must stay byte for byte (applied migrations, vendored code);
//           repeatable. Mentions inside them keep the old path.
//
// Run from the repository root. Existing files in the destination's parent "archive" tree are
// history and keep their root-style mentions as written; only their relative links are repaired.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const frozen = [];
const sources = [];
let to = null;
for (let i = 0; i < args.length; i++) {
	const arg = args[i];
	if (arg === '--dry') continue;
	else if (arg === '--to') to = args[++i];
	else if (arg === '--frozen') frozen.push(args[++i]);
	else if (arg.startsWith('--')) fail(`Unknown option ${arg}`);
	else sources.push(arg);
}
if (!to || sources.length === 0) {
	fail('Usage: node archive-docs.mjs --to <dir> [--dry] [--frozen <path>]... <file>...');
}

function fail(message) {
	console.error(message);
	process.exit(1);
}

const posix = (value) => value.split(path.sep).join('/').replace(/^\.\//, '').replace(/\/$/, '');
const git = (...gitArgs) =>
	execFileSync('git', gitArgs, { encoding: 'utf8', maxBuffer: 1 << 28 });

const destination = posix(to);
const frozenPaths = frozen.map(posix);
const isFrozen = (file) =>
	frozenPaths.some((prefix) => file === prefix || file.startsWith(`${prefix}/`));
// The archive root: the destination, or its nearest ancestor named like an archive.
const archiveRoot =
	destination
		.split('/')
		.map((_, index, parts) => parts.slice(0, index + 1).join('/'))
		.find((prefix) => /(^|\/)(archive|archived|history)$/.test(prefix)) ?? destination;

const tracked = new Set(git('ls-files').split('\n').filter(Boolean));
const moves = new Map();
for (const source of sources.map(posix)) {
	if (!tracked.has(source)) fail(`${source} is not a tracked file.`);
	const target = `${destination}/${path.posix.basename(source)}`;
	if (source === target) continue;
	if (existsSync(target)) fail(`${target} already exists; rename one of them first.`);
	if ([...moves.values()].includes(target)) fail(`Two sources would both become ${target}.`);
	moves.set(source, target);
}
console.log(`${dry ? 'Would move' : 'Moving'} ${moves.size} file(s) to ${destination}/`);

if (!dry) {
	mkdirSync(destination, { recursive: true });
	for (const [from, target] of moves) git('mv', from, target);
}

const newToOld = new Map([...moves].map(([from, target]) => [target, from]));
const present = (file) => existsSync(file) || (dry && existsSync(newToOld.get(file) ?? ''));
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mention = new RegExp(
	`(?<![\\w./-])(${[...moves.keys()].map(escapeRegExp).join('|')})(?![\\w-])`,
	'g'
);
const TEXT = /\.(md|mdc|txt|js|mjs|cjs|ts|tsx|jsx|svelte|vue|py|rb|go|rs|java|kt|cs|php|sh|ps1|json|toml|ya?ml|css|scss|html|sql)$/;

let linkEdits = 0;
let mentionEdits = 0;
const edited = [];
const skippedFrozen = new Set();
for (const listed of tracked) {
	const file = moves.get(listed) ?? listed;
	const onDisk = dry ? listed : file;
	if (!TEXT.test(file) || !existsSync(onDisk) || statSync(onDisk).size > 2_000_000) continue;
	const original = readFileSync(onDisk, 'utf8');
	const wasMoved = newToOld.has(file);
	const oldPath = newToOld.get(file) ?? file;
	let text = original;
	let fileLinks = 0;
	let fileMentions = 0;

	if (/\.(md|mdc)$/.test(file)) {
		text = text.replace(/\]\(([^)\s]+)\)/g, (whole, target) => {
			if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('#') || target.startsWith('/'))
				return whole;
			const [relative, anchor] = target.split('#');
			if (!relative) return whole;
			const resolved = path.posix.normalize(
				path.posix.join(path.posix.dirname(oldPath), relative)
			);
			if (!wasMoved && !moves.has(resolved)) return whole;
			const finalTarget = moves.get(resolved) ?? resolved;
			if (!present(finalTarget)) return whole;
			const next = path.posix.relative(path.posix.dirname(file), finalTarget);
			if (next === relative) return whole;
			fileLinks++;
			return `](${next}${anchor === undefined ? '' : `#${anchor}`})`;
		});
	}

	const insideArchive = file.startsWith(`${archiveRoot}/`);
	if (!insideArchive) {
		text = text.replace(mention, (found) => {
			fileMentions++;
			return moves.get(found);
		});
	}

	if (text === original) continue;
	if (isFrozen(file)) {
		skippedFrozen.add(file);
		continue;
	}
	edited.push(file);
	linkEdits += fileLinks;
	mentionEdits += fileMentions;
	if (!dry) writeFileSync(onDisk, text);
}

console.log(`Relative links rewritten: ${linkEdits}; path mentions rewritten: ${mentionEdits}`);
const live = edited.filter((file) => !file.startsWith(`${archiveRoot}/`));
console.log(`Files ${dry ? 'that would be edited' : 'edited'}: ${edited.length} (${live.length} outside the archive)`);
for (const file of live) console.log(`  ${file}`);
if (skippedFrozen.size > 0) {
	console.log(`Frozen files left untouched although they mention a moved file: ${skippedFrozen.size}`);
	for (const file of skippedFrozen) console.log(`  ${file}`);
}
