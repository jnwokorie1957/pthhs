#!/usr/bin/env node

import { createHash } from "node:crypto";
import { promises as fs, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { marketingHtmlFiles, stripLayoutIndentation } from "./site-scope.mjs";
import { withStaticMobileHeader } from "./mobile-site-header.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "public");

function versionFor(bytes) {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 12);
}

const htmlFiles = await marketingHtmlFiles(publicDir);
const assetVersions = new Map();
let changed = 0;
let references = 0;

for (const file of htmlFiles) {
  const original = await fs.readFile(file, "utf8");
  const withAnalytics = /<meta[^>]+content=["'][^"']*noindex/i.test(original) || !original.includes('rel="canonical"') || original.includes('/assets/analytics.js') ? original : original.replace('</head>', '<script src="/assets/analytics.js" defer></script></head>');
  const normalized = withStaticMobileHeader(withAnalytics)
    .replace(/<p style=["']margin-top:26px["']>/g, '<p class="action-row-spaced">')
    .replace(/<div class=["']hero-actions["'] style=["']margin-top:26px["']>/g, '<div class="hero-actions hero-actions-spaced">')
    .replace(/<h2 class=["']section-title["'] style=["']margin-top:40px["']>/g, '<h2 class="section-title section-title-spaced">');
  const updated = normalized.replace(
    /(\b(?:href|src)=)(["'])(\/assets\/[^"'?#]+\.(?:css|js))(?:\?v=[^"'#]*)?\2/gi,
    (match, attribute, quote, assetUrl) => {
      const assetPath = path.join(publicDir, assetUrl.slice(1));
      if (!assetVersions.has(assetUrl)) {
        assetVersions.set(assetUrl, versionFor(requireBytes(assetPath)));
      }
      references += 1;
      return `${attribute}${quote}${assetUrl}?v=${assetVersions.get(assetUrl)}${quote}`;
    },
  );
  const output = /(?:^|[\\/])articles(?:[\\/]|\.html$)/.test(file)
    ? updated.replace(/>[ \t]*\r?\n\s*</g, '><')
    : stripLayoutIndentation(updated);
  if (output !== original) {
    await fs.writeFile(file, output);
    changed += 1;
  }
}

function requireBytes(assetPath) {
  try {
    return fsSyncRead(assetPath);
  } catch (error) {
    throw new Error(`Unable to version ${path.relative(root, assetPath)}: ${error.message}`);
  }
}

function fsSyncRead(assetPath) {
  // Replacement callbacks are synchronous, so the referenced bytes must be read synchronously.
  return readFileSync(assetPath);
}

console.log(
  `Frontend controls: ${htmlFiles.length} pages; ${references} versioned CSS/JS references; ${assetVersions.size} assets; ${changed} pages changed.`,
);
