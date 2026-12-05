/**
 * Open folder icon support for lucodear's own icons (`icons-lc/`).
 *
 * Mirrors upstream's open folder generation (see `src/scripts/svg/generateOpenFolderIcons.ts`)
 * with two differences:
 *
 * - Icons can be 32x32 (designed on a 16x16 grid) as well as 16x16.
 * - Generation is opt-in per icon: a closed folder SVG with an element `id="folder"` gets its
 *   open variant generated at build time; one without it keeps its hand-made `-open` SVG.
 *
 * The element with `id="folder"` is either the folder `<path>` itself or a group holding exactly
 * one `<path>` (that is what Illustrator exports for a layer named "folder").
 */

import { existsSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join, relative } from 'node:path';
import * as cheerio from 'cheerio';
import {
  type FolderIconSize,
  isCanonicalClosedFolder,
  openFolderPaths,
  supportedViewBoxes,
} from './paths';

export const lucodearIconsDir = join(process.cwd(), 'icons-lc');

type CheerioRoot = ReturnType<typeof cheerio.load>;

/** Whether a file name is a closed folder SVG (not an open, clone or root variant). */
const isClosedFolderSvg = (fileName: string) =>
  fileName.startsWith('folder-') &&
  fileName.endsWith('.svg') &&
  !/-open([_.])/.test(fileName) &&
  !fileName.endsWith('.clone.svg');

/**
 * Open variant path for a closed folder SVG path.
 *   folder-ai.svg       -> folder-ai-open.svg
 *   folder-ai_light.svg -> folder-ai-open_light.svg
 */
export const getOpenFilePath = (closedPath: string): string => {
  const match = basename(closedPath).match(
    /^(folder-.+?)(_(light|highContrast))?\.svg$/
  );
  if (!match) throw new Error(`Unexpected filename format: ${closedPath}`);
  return join(dirname(closedPath), `${match[1]}-open${match[2] ?? ''}.svg`);
};

/** All closed folder SVGs under `icons-lc/`, skipping generated clone folders. */
export const findClosedFolderSvgs = async (
  root = lucodearIconsDir
): Promise<string[]> => {
  const entries = await readdir(root, { recursive: true });
  return entries
    .map(String)
    .filter((entry) => !/(^|[\\/])clones([\\/]|$)/.test(entry))
    .filter((entry) => isClosedFolderSvg(basename(entry)))
    .map((entry) => join(root, entry))
    .sort();
};

/** The `<path>` that draws the folder, or an error describing why there is none. */
type FolderPathLookup =
  | { path: ReturnType<CheerioRoot>; error?: undefined }
  | { path?: undefined; error: string };

const getFolderPath = ($: CheerioRoot): FolderPathLookup => {
  const folder = $('#folder');
  if (folder.length !== 1) {
    return {
      error: `Found ${folder.length} elements with id="folder", expected exactly 1`,
    };
  }
  if (folder.is('path')) return { path: folder };
  const paths = folder.find('path');
  if (paths.length !== 1) {
    return {
      error: `Element with id="folder" must be a <path> or a group with exactly one <path>, found ${paths.length} paths`,
    };
  }
  return { path: paths.first() };
};

const getSize = ($: CheerioRoot): FolderIconSize | undefined =>
  supportedViewBoxes[$('svg').attr('viewBox') ?? ''];

/** Whether a closed folder SVG opts in to generated open variants. */
export const isGeneratedFolder = (content: string) =>
  cheerio.load(content, { xmlMode: true })('#folder').length > 0;

/**
 * Validate a lucodear closed folder SVG that opts in to generation.
 * Returns an array of error messages (empty if valid).
 */
export const validateLucodearFolderSvg = (content: string): string[] => {
  const errors: string[] = [];
  const $ = cheerio.load(content, { xmlMode: true });

  const size = getSize($);
  if (!size) {
    errors.push(
      `viewBox must be one of ${Object.keys(supportedViewBoxes)
        .map((v) => `"${v}"`)
        .join(', ')}, found "${$('svg').attr('viewBox') ?? 'none'}"`
    );
  }

  const folder = getFolderPath($);
  if (!folder.path) {
    errors.push(folder.error);
  } else if (
    size &&
    !isCanonicalClosedFolder(folder.path.attr('d') ?? '', size)
  ) {
    errors.push(
      `Element with id="folder" is not the canonical ${size}x${size} closed folder shape`
    );
  }

  const motiveCount = $('#motive').length;
  if (motiveCount !== 1) {
    errors.push(
      `Found ${motiveCount} elements with id="motive", expected exactly 1`
    );
  }

  return errors;
};

/** Build the open variant of a closed folder SVG that opts in to generation. */
export const createOpenVariant = (content: string): string => {
  const errors = validateLucodearFolderSvg(content);
  if (errors.length > 0) throw new Error(errors.join('; '));

  const $ = cheerio.load(content, { xmlMode: true });
  const size = getSize($) as FolderIconSize;
  const folder = getFolderPath($);
  if (folder.path) folder.path.attr('d', openFolderPaths[size]);
  return $.xml();
};

/**
 * Generate open variants for every lucodear folder that opts in to generation.
 * Returns the number of icons generated and the errors found.
 */
export const generateLucodearOpenFolders = async (root = lucodearIconsDir) => {
  let generated = 0;
  const errors: string[] = [];

  for (const closedPath of await findClosedFolderSvgs(root)) {
    const content = await readFile(closedPath, 'utf8');
    if (!isGeneratedFolder(content)) continue;
    try {
      await writeFile(
        getOpenFilePath(closedPath),
        createOpenVariant(content),
        'utf8'
      );
      generated++;
    } catch (error) {
      errors.push(
        `${relative(process.cwd(), closedPath)}: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  return { generated, errors };
};

/**
 * Check every lucodear closed folder SVG: generated ones must have the expected structure and
 * hand-made ones must ship their open variant. Returns the errors found, per file.
 */
export const checkLucodearFolders = async (root = lucodearIconsDir) => {
  const problems: { file: string; errors: string[] }[] = [];

  for (const closedPath of await findClosedFolderSvgs(root)) {
    const content = await readFile(closedPath, 'utf8');
    const errors = isGeneratedFolder(content)
      ? validateLucodearFolderSvg(content)
      : existsSync(getOpenFilePath(closedPath))
        ? []
        : [
            `Missing hand-made open variant ${basename(getOpenFilePath(closedPath))} (or add id="folder" and id="motive" to generate it)`,
          ];
    if (errors.length > 0)
      problems.push({ file: relative(process.cwd(), closedPath), errors });
  }

  return problems;
};
