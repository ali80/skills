#!/usr/bin/env node
// Keeps an agent instruction file honest. Copy this into the repository and run it from the docs
// lint, so the check does not depend on the skill being installed.
//
//   node instructions-audit.mjs [--root <dir>] --instructions <file> [--max-bytes <n>]
//                               [--index <file>]... [--indexed-dir <dir>]... [--no-emphasis]
//
// It fails when:
//   - the instruction file is larger than --max-bytes (it loads into every task, so growth there
//     costs every task);
//   - with --no-emphasis, the instruction file uses capitalised emphasis (IMPORTANT, MUST,
//     NEVER ...) outside code and quotes;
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

// Capitalised emphasis used as a booster ("IMPORTANT:", "you MUST", "do NOT"). Literal capitals are
// skipped: fenced and indented code, inline backticks, double-quoted text, HTML comments, lines
// that cite RFC 2119, words joined to = - or _ (LOG_LEVEL=CRITICAL, NEVER-CACHE), and any line
// ending in <!-- emphasis-ok -->. Returns [{ line, word }].
const EMPHASIS =
	/(?<![\w=\-])(IMPORTANT|CRITICAL|MANDATORY|MUST(?: NOT)?|NEVER|ALWAYS|(?:DO|Do|do) NOT|DON'T)(?![\w=\-])/g;
export function emphasisWords(markdown) {
	const found = [];
	let inFence = false;
	markdown.split(/\r?\n/).forEach((text, index) => {
		if (/^\s*(```|~~~)/.test(text)) {
			inFence = !inFence;
			return;
		}
		if (inFence || /^(\t| {4,})(?![-*+] |\d+\. )/.test(text)) return;
		if (/<!--\s*emphasis-ok\s*-->\s*$/.test(text) || /RFC\s*2119/i.test(text)) return;
		const prose = text
			.replace(/<!--.*?-->/g, '')
			.replace(/`[^`]*`/g, '')
			.replace(/"[^"]*"|“[^”]*”/g, '');
		for (const match of prose.matchAll(EMPHASIS)) found.push({ line: index + 1, word: match[1] });
	});
	return found;
}

export function emphasisIssue(file, hits) {
	if (hits.length === 0) return null;
	const numbers = [...new Set(hits.map((hit) => hit.line))];
	const lines = `${numbers.length === 1 ? 'line' : 'lines'} ${numbers.join(', ')} ${numbers.length === 1 ? 'uses' : 'use'}`;
	const words = [...new Set(hits.map((hit) => hit.word))].join(', ');
	return `${file} ${lines} capitalised emphasis (${words}). Write the rule in plain case with when it applies and why; add <!-- emphasis-ok --> at the end of a line where the capitals are literal.`;
}

export function sizeIssue(file, bytes, limit) {
	if (!limit || bytes <= limit) return null;
	return `${file} is ${bytes} bytes; the limit is ${limit}. It loads into every task, so move a rule that matters in one area into that area's doc, or replace a rule a check can catch with the check.`;
}

export function audit({ root, instructions, maxBytes, indexes, indexedDirs, noEmphasis = false }) {
	const issues = [];
	const at = (...parts) => path.join(root, ...parts);

	const instructionBytes = readFileSync(at(instructions));
	const size = sizeIssue(instructions, instructionBytes.byteLength, maxBytes);
	if (size) issues.push(size);
	const instructionText = instructionBytes.toString('utf8');
	if (noEmphasis) {
		const emphasis = emphasisIssue(instructions, emphasisWords(instructionText));
		if (emphasis) issues.push(emphasis);
	}
	const instructionDir = path.dirname(instructions);
	for (const docPath of backtickedDocPaths(instructionText)) {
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
	const options = { root: '.', instructions: null, maxBytes: 0, indexes: [], indexedDirs: [], noEmphasis: false };
	for (let i = 0; i < argv.length; i++) {
		const value = () => argv[++i];
		if (argv[i] === '--root') options.root = value();
		else if (argv[i] === '--instructions') options.instructions = value();
		else if (argv[i] === '--max-bytes') options.maxBytes = Number(value());
		else if (argv[i] === '--index') options.indexes.push(value());
		else if (argv[i] === '--indexed-dir') options.indexedDirs.push(value());
		else if (argv[i] === '--no-emphasis') options.noEmphasis = true;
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
