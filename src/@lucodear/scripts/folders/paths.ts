/**
 * Folder path geometry helpers for lucodear folder icons.
 *
 * lucodear icons are designed at 32x32 on a 16x16 grid, so their folder shapes are exactly the
 * upstream canonical 16x16 folder paths scaled by 2. Exporters (Illustrator, SVGO, …) write the
 * same shape in different ways (absolute vs relative commands, H/V vs L, number precision), so
 * paths are compared by geometry instead of by text.
 */

/** Upstream canonical 16x16 closed folder path. */
const CLOSED_FOLDER_PATH_16 =
  'm6.922 3.768-.644-.536A1 1 0 0 0 5.638 3H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1H7.562a1 1 0 0 1-.64-.232';

/** Upstream canonical 16x16 open folder path. */
const OPEN_FOLDER_PATH_16 =
  'M14.483 6H4.721a1 1 0 0 0-.949.684L2 12V5h12a1 1 0 0 0-1-1H7.562a1 1 0 0 1-.64-.232l-.644-.536A1 1 0 0 0 5.638 3H2a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h11l2.403-5.606A1 1 0 0 0 14.483 6';

/** 32x32 open folder path: the canonical 16x16 one scaled by 2. */
const OPEN_FOLDER_PATH_32 =
  'M28.967 12H9.442a2 2 0 0 0-1.898 1.368L4 24V10h24a2 2 0 0 0-2-2H15.124a2 2 0 0 1-1.28-.464l-1.288-1.072A2 2 0 0 0 11.276 6H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h22l4.805-11.212A2 2 0 0 0 28.967 12';

export type FolderIconSize = 16 | 32;

export const supportedViewBoxes: Record<string, FolderIconSize> = {
  '0 0 16 16': 16,
  '0 0 32 32': 32,
};

export const openFolderPaths: Record<FolderIconSize, string> = {
  16: OPEN_FOLDER_PATH_16,
  32: OPEN_FOLDER_PATH_32,
};

/** A path segment reduced to its command letter and absolute numeric arguments. */
type Segment = { cmd: 'M' | 'L' | 'A' | 'C' | 'Q'; args: number[] };

const ARG_COUNT: Record<string, number> = {
  m: 2,
  l: 2,
  h: 1,
  v: 1,
  a: 7,
  c: 6,
  s: 4,
  q: 4,
  t: 2,
  z: 0,
};

/**
 * Parses SVG path data into absolute segments. H/V become L, S/T become C/Q and Z is dropped,
 * so two spellings of the same shape produce the same list.
 */
export const toAbsoluteSegments = (d: string): Segment[] => {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const segments: Segment[] = [];
  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  let lastCtrl: [number, number] | undefined;
  let cmd = '';
  let i = 0;

  const num = () => Number.parseFloat(tokens[i++]);
  // arc flags may be written without separators, e.g. "a1 1 0 011 1" (SVGO does this)
  const flag = () => {
    const token = tokens[i];
    if (token.length === 1) {
      i++;
      return Number(token);
    }
    tokens[i] = token.slice(1);
    return Number(token[0]);
  };

  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) {
      cmd = tokens[i++];
    } else if (cmd === '') {
      throw new Error(`Invalid path data: ${d}`);
    }
    const lower = cmd.toLowerCase();
    const rel = cmd === lower;
    const count = ARG_COUNT[lower];
    if (count === undefined)
      throw new Error(`Unsupported path command: ${cmd}`);

    if (lower === 'z') {
      x = startX;
      y = startY;
      lastCtrl = undefined;
      // a bare "z" consumes no numbers; avoid looping forever on it
      cmd = '';
      continue;
    }

    const ox = rel ? x : 0;
    const oy = rel ? y : 0;

    switch (lower) {
      case 'm': {
        x = ox + num();
        y = oy + num();
        startX = x;
        startY = y;
        segments.push({ cmd: 'M', args: [x, y] });
        // subsequent pairs after a moveto are implicit linetos
        cmd = rel ? 'l' : 'L';
        lastCtrl = undefined;
        break;
      }
      case 'l':
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'L', args: [x, y] });
        lastCtrl = undefined;
        break;
      case 'h':
        x = (rel ? x : 0) + num();
        segments.push({ cmd: 'L', args: [x, y] });
        lastCtrl = undefined;
        break;
      case 'v':
        y = (rel ? y : 0) + num();
        segments.push({ cmd: 'L', args: [x, y] });
        lastCtrl = undefined;
        break;
      case 'a': {
        const [rx, ry, rot] = [num(), num(), num()];
        const [large, sweep] = [flag(), flag()];
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'A', args: [rx, ry, rot, large, sweep, x, y] });
        lastCtrl = undefined;
        break;
      }
      case 'c': {
        const c1 = [ox + num(), oy + num()];
        const c2: [number, number] = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'C', args: [...c1, ...c2, x, y] });
        lastCtrl = c2;
        break;
      }
      case 's': {
        const c1 = lastCtrl
          ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]]
          : [x, y];
        const c2: [number, number] = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'C', args: [...c1, ...c2, x, y] });
        lastCtrl = c2;
        break;
      }
      case 'q': {
        const c: [number, number] = [ox + num(), oy + num()];
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'Q', args: [...c, x, y] });
        lastCtrl = c;
        break;
      }
      case 't': {
        const c: [number, number] = lastCtrl
          ? [2 * x - lastCtrl[0], 2 * y - lastCtrl[1]]
          : [x, y];
        x = ox + num();
        y = oy + num();
        segments.push({ cmd: 'Q', args: [...c, x, y] });
        lastCtrl = c;
        break;
      }
    }
  }

  return segments;
};

/**
 * Whether two path data strings describe the same shape, within `tolerance` (in user units).
 * `scale` is applied to `b` before comparing.
 */
export const isSamePath = (
  a: string,
  b: string,
  scale = 1,
  tolerance = 0.01
): boolean => {
  const sa = toAbsoluteSegments(a);
  const sb = toAbsoluteSegments(b);
  if (sa.length !== sb.length) return false;
  return sa.every((seg, i) => {
    const other = sb[i];
    if (seg.cmd !== other.cmd || seg.args.length !== other.args.length) {
      return false;
    }
    return seg.args.every((value, j) => {
      // arc rotation and flags are not coordinates: they never scale
      const isArcFlag = seg.cmd === 'A' && j >= 2 && j <= 4;
      const expected = isArcFlag ? other.args[j] : other.args[j] * scale;
      return Math.abs(value - expected) <= tolerance * Math.max(scale, 1);
    });
  });
};

/** Whether `d` is the canonical closed folder shape for an icon of the given size. */
export const isCanonicalClosedFolder = (d: string, size: FolderIconSize) =>
  isSamePath(d, CLOSED_FOLDER_PATH_16, size / 16);

/** Whether `d` is the canonical open folder shape for an icon of the given size. */
export const isCanonicalOpenFolder = (d: string, size: FolderIconSize) =>
  isSamePath(d, OPEN_FOLDER_PATH_16, size / 16);
