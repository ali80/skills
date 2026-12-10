#!/usr/bin/env node
// Keeps an agent instruction file honest. Copy this into the repository and run it from the docs
// lint, so the check does not depend on the skill being installed.
//
//   node instructions-audit.mjs [--root <dir>] --instructions <file> [--max-bytes <n>]
//                               [--index <file>]... [--indexed-dir <dir>]...
//
// It fails when:
//   - the instruction file is larger than --max-bytes (it loads into every task, so growth there
//     costs every task);
//   - the instruction file names a markdown path in backticks that does not exist;
//   - an --index file links to a markdown file that does not exist;
//   - a markdown file in an --indexed-dir has no link in that folder's README.md.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Paths written in backticks, such as `docs/kits.md`. Globs and placeholders are skipped.
export function backtickedDocPaths(markdown) {
	return [
		...new Set(
			[...markdown.matchAll(/`([\w.-]+(?:\/[\w.-]+)+\.md)`/g)]
				.map((match) => match[1])
				.filter((found) => !found.startsWith('.'))
		)
	];
}

// Relative markdown links, such as [kits.md](kits.md) or [x](a/b.md#part).
export function relativeLinks(markdown) {
	return [
		...new Set(
			[...markdown.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)]
				.map((match) => match[1])
				.filter((target) => !/^[a-z][a-z0-9+.-]*:/i.test(target) && !target.startsWith('/'))
		)
	];
}

export function sizeIssue(file, bytes, limit) {
	if (!limit || bytes <= limit) return null;
	return `${file} is ${bytes} bytes; the limit is ${limit}. It loads into every task, so move a rule that matters in one area into that area's doc, or replace a rule a check can catch with the check.`;
}

export function audit({ root, instructions, maxBytes, indexes, indexedDirs }) {
	const issues = [];
	const at = (...parts) => path.join(root, ...parts);

	const instructionBytes = readFileSync(at(instructions));
	const size = sizeIssue(instructions, instructionBytes.byteLength, maxBytes);
	if (size) issues.push(size);
	const instructionDir = path.dirname(instructions);
	for (const docPath of backtickedDocPaths(instructionBytes.toString('utf8'))) {
		if (!existsSync(at(docPath)) && !existsSync(at(instructionDir, docPath))) {
			issues.push(`${instructions} names ${docPath}, which does not exist; fix or delete the line.`);
		}
	}

	for (const index of indexes) {
		if (!existsSync(at(index))) {
			issues.push(`Index ${index} does not exist.`);
			continue;
		}
		for (const target of relativeLinks(readFileSync(at(index), 'utf8'))) {
			if (!existsSync(at(path.dirname(index), target))) {
				issues.push(`${index} links to ${target}, which does not exist; fix or delete the row.`);
			}
		}
	}

	for (const dir of indexedDirs) {
		const readme = at(dir, 'README.md');
		if (!existsSync(readme)) {
			issues.push(`${dir} has no README.md to index its files.`);
			continue;
		}
		const text = readFileSync(readme, 'utf8');
		for (const name of readdirSync(at(dir))) {
			if (name === 'README.md' || !name.endsWith('.md')) continue;
			if (!text.includes(`(${name})`)) {
				issues.push(`${dir}/${name} has no row in ${dir}/README.md, so nobody will find it; add one.`);
			}
		}
	}
	return issues;
}

function parseArgs(argv) {
	const options = { root: '.', instructions: null, maxBytes: 0, indexes: [], indexedDirs: [] };
	for (let i = 0; i < argv.length; i++) {
		const value = () => argv[++i];
		if (argv[i] === '--root') options.root = value();
		else if (argv[i] === '--instructions') options.instructions = value();
		else if (argv[i] === '--max-bytes') options.maxBytes = Number(value());
		else if (argv[i] === '--index') options.indexes.push(value());
		else if (argv[i] === '--indexed-dir') options.indexedDirs.push(value());
		else throw new Error(`Unknown option ${argv[i]}`);
	}
	if (!options.instructions) throw new Error('--instructions <file> is required');
	if (Number.isNaN(options.maxBytes)) throw new Error('--max-bytes needs a number');
	return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	let options;
	try {
		options = parseArgs(process.argv.slice(2));
	} catch (error) {
		console.error(error.message);
		process.exit(2);
	}
	const issues = audit(options);
	if (issues.length > 0) {
		console.error(`Instructions audit found ${issues.length} issue${issues.length === 1 ? '' : 's'}:`);
		for (const issue of issues) console.error(`- ${issue}`);
		process.exitCode = 1;
	} else {
		console.log('Instructions audit passed.');
	}
}
