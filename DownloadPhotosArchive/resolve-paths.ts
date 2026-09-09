import { readFile } from "node:fs/promises";
import path from "node:path";
import { glob } from "glob";
import { config } from "./config.js";

/** Упрощённый синтаксис: «**Name**» превращается в «**» + «*Name*» */
function normalizeGlobPattern(pattern: string): string {
  return pattern.replace(/\*\*([^/\\*]+)\*\*/g, "**/*$1*");
}

function parsePathsFile(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"))
    .map((line) => {
      const unquoted = line.replace(/^["']|["']$/g, "");
      return path.normalize(unquoted);
    });
}

function getGlobPatterns(): string[] {
  if (!config.pathsGlob) return [];
  return Array.isArray(config.pathsGlob) ? config.pathsGlob : [config.pathsGlob];
}

export function getPathsSourceDescription(): string {
  if (config.pathsGlob) {
    return `glob: ${getGlobPatterns().join(", ")}`;
  }
  return `файл: ${config.pathsFile}`;
}

async function resolvePathsFromGlob(): Promise<string[]> {
  const patterns = getGlobPatterns().map(normalizeGlobPattern);
  const matches = new Set<string>();

  for (const pattern of patterns) {
    const entries = await glob(pattern, {
      windowsPathsNoEscape: true,
      nocase: true,
      withFileTypes: true,
    });

    for (const entry of entries) {
      if (entry.isDirectory()) {
        matches.add(path.normalize(entry.fullpath()));
      }
    }
  }

  return [...matches].sort((a, b) => a.localeCompare(b, "ru"));
}

export async function resolveSourcePaths(): Promise<string[]> {
  if (config.pathsGlob) {
    return resolvePathsFromGlob();
  }

  const content = await readFile(config.pathsFile, "utf-8");
  return parsePathsFile(content);
}
