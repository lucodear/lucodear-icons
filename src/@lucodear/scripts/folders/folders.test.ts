import { describe, expect, it } from 'vitest';
import {
  createOpenVariant,
  getOpenFilePath,
  isGeneratedFolder,
  validateLucodearFolderSvg,
} from '.';
import {
  isCanonicalClosedFolder,
  isCanonicalOpenFolder,
  isSamePath,
  openFolderPaths,
} from './paths';

/** The 32x32 closed folder as Illustrator exports it. */
const ILLUSTRATOR_FOLDER_32 =
  'M13.84376,7.53645l-1.28749-1.0729A2,2,0,0,0,11.27591,6H4A2,2,0,0,0,2,8V24a2,2,0,0,0,2,2H28a2,2,0,0,0,2-2V10a2,2,0,0,0-2-2H15.12412A2,2,0,0,1,13.84376,7.53645Z';
/** The same 32x32 closed folder as SVGO writes it. */
const SVGO_FOLDER_32 =
  'm13.844 7.536-1.288-1.072A2 2 0 0 0 11.276 6H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h24a2 2 0 0 0 2-2V10a2 2 0 0 0-2-2H15.124a2 2 0 0 1-1.28-.464';
/** The 32x32 open folder as Illustrator exports it. */
const ILLUSTRATOR_OPEN_FOLDER_32 =
  'M28.96692,12H9.44152a2,2,0,0,0-1.89737,1.36754L4,24V10H28a2,2,0,0,0-2-2H15.1241a2,2,0,0,1-1.28038-.46357L12.5563,6.46357A2,2,0,0,0,11.27592,6H4A2,2,0,0,0,2,8V24a2,2,0,0,0,2,2H26l4.80523-11.21213A2,2,0,0,0,28.96692,12Z';
const CANONICAL_FOLDER_16 =
  'm6.922 3.768-.644-.536A1 1 0 0 0 5.638 3H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1H7.562a1 1 0 0 1-.64-.232';

const svg32 = (
  folder: string,
  motive = '<path id="motive" d="M18 18h10v8H18z"/>'
) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${folder}${motive}</svg>`;

describe('lucodear folder paths', () => {
  it('treats Illustrator and SVGO spellings of the 32px folder as the same shape', () => {
    expect(isSamePath(ILLUSTRATOR_FOLDER_32, SVGO_FOLDER_32)).toBe(true);
  });

  it('recognizes the canonical closed folder at 16px and 32px', () => {
    expect(isCanonicalClosedFolder(CANONICAL_FOLDER_16, 16)).toBe(true);
    expect(isCanonicalClosedFolder(ILLUSTRATOR_FOLDER_32, 32)).toBe(true);
    expect(isCanonicalClosedFolder(SVGO_FOLDER_32, 32)).toBe(true);
    expect(isCanonicalClosedFolder(ILLUSTRATOR_FOLDER_32, 16)).toBe(false);
  });

  it('matches the hand-made 32px open folder with the generated one', () => {
    expect(isCanonicalOpenFolder(ILLUSTRATOR_OPEN_FOLDER_32, 32)).toBe(true);
    expect(isSamePath(ILLUSTRATOR_OPEN_FOLDER_32, openFolderPaths[32])).toBe(
      true
    );
  });

  it('rejects a different shape', () => {
    expect(isCanonicalClosedFolder('M2 6h28v20H2z', 32)).toBe(false);
  });

  it('parses arc flags written without separators', () => {
    expect(isSamePath('M0 0a1 1 0 011 1', 'M0 0A1 1 0 0 1 1 1')).toBe(true);
  });
});

describe('lucodear open folder generation', () => {
  it('derives open variant file names', () => {
    expect(getOpenFilePath('ai/folder-ai.svg')).toMatch(/folder-ai-open\.svg$/);
    expect(getOpenFilePath('ai/folder-ai_light.svg')).toMatch(
      /folder-ai-open_light\.svg$/
    );
  });

  it('only opts in icons that mark the folder', () => {
    expect(
      isGeneratedFolder(svg32(`<path d="${ILLUSTRATOR_FOLDER_32}"/>`))
    ).toBe(false);
    expect(
      isGeneratedFolder(
        svg32(`<path id="folder" d="${ILLUSTRATOR_FOLDER_32}"/>`)
      )
    ).toBe(true);
  });

  it('accepts a 32px folder path marked directly or through an Illustrator layer group', () => {
    expect(
      validateLucodearFolderSvg(
        svg32(`<path id="folder" d="${ILLUSTRATOR_FOLDER_32}"/>`)
      )
    ).toEqual([]);
    expect(
      validateLucodearFolderSvg(
        svg32(
          `<g id="folder"><path d="${ILLUSTRATOR_FOLDER_32}" style="fill: #c0ca33"/></g>`
        )
      )
    ).toEqual([]);
  });

  it('reports structural problems', () => {
    const errors = validateLucodearFolderSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path id="folder" d="M2 6h28v20H2z"/></svg>`
    );
    expect(errors).toHaveLength(2);
    expect(errors[0]).toContain('viewBox');
    expect(errors[1]).toContain('motive');

    expect(
      validateLucodearFolderSvg(svg32(`<path id="folder" d="M2 6h28v20H2z"/>`))
    ).toEqual([
      'Element with id="folder" is not the canonical 32x32 closed folder shape',
    ]);
  });

  it('replaces only the folder path when generating the open variant', () => {
    const closed = svg32(
      `<g id="folder"><path d="${ILLUSTRATOR_FOLDER_32}" style="fill: #c0ca33"/></g>`
    );
    const open = createOpenVariant(closed);
    expect(open).toContain(`d="${openFolderPaths[32]}"`);
    expect(open).toContain('style="fill: #c0ca33"');
    expect(open).toContain('<path id="motive" d="M18 18h10v8H18z"/>');
    expect(open).not.toContain(ILLUSTRATOR_FOLDER_32);
  });
});
