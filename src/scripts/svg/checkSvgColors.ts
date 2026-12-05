import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
// #region 🍭 » lucode
import { join } from 'node:path';
// #endregion
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Check changed (not yet committed) SVG files for correct colors.
 */
const checkColors = async () => {
  try {
    // Execute Git command to get list of modified SVG files
    const { stdout: gitOutput } = await execFileAsync('git', [
      'diff',
      '--cached',
      '--name-only',
      '--',
      '*.svg',
    ]);
    const svgFiles = gitOutput
      .trim()
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((p) => existsSync(p));
    console.log('SVG files to check:', svgFiles.join(' '));

    if (svgFiles.length > 0) {
      try {
        // #region 🍭 » lucode (run the linter with node: on Windows npx is a .cmd file, which execFile can't spawn)
        const { stdout: linterOutput } = await execFileAsync(process.execPath, [
          join('node_modules', 'svg-color-linter', 'bin', 'cli.js'),
          '--config',
          'material-colors.yml',
          ...svgFiles,
        ]);
        // #endregion
        console.log('Colors check output:\n\n', linterOutput);
      } catch (error: unknown) {
        // execFile rejects on non-zero exit code
        const execError = error as {
          stdout?: string;
          stderr?: string;
          code?: number;
        };
        if (execError.stdout) {
          console.log('Colors check output:\n\n', execError.stdout);
        }
        if (execError.stderr) {
          console.error(execError.stderr);
        }
        // #region 🍭 » lucode (spawn errors carry a string code such as 'ENOENT')
        process.exit(typeof execError.code === 'number' ? execError.code : 1);
        // #endregion
      }
    } else {
      console.log('No SVG files to check.');
    }
  } catch (error) {
    console.error('Error checking colors:', error);
    process.exit(1);
  }
};

checkColors();
