<p align="center">
<img src="../../icons-lc/lucodear/file-lucode.svg" alt="@lucodear" width="100" height="100">
</p>

<h1 align="center"><code>@lucodear</code> additions</h1>

---

## What I added

Most of the main additions have already been merged into the
[upstream repository](https://github.com/material-extensions/vscode-material-icon-theme) (icon
cloning, pixel-perfect icons, etc); so, this repo now only contains the most opinionated icons that
we created for our projects.

## Architecture

### How does this extension plugs into the main one?

This extension adds some icon "packs" that are independent from the main extension. They are located
in the `/icons-lc` folder and organized in different subfolders (by language, framework, app, or
whatever makes sense).

Currently:

```
icons-lc
  ├── ai       # contains icons related to Artificial Intelligence
  ├── lucodear # contains icons related to lucodear projects
  ├── misc     # contains miscellaneous icons *
  ├── python   # contains icons related to Python and the lucodear's Pest framework
  ├── react    # contains icons related to React, different from the ones in the main extension
  ├── rust     # contains icons related to Rust, different from the ones in the main extension (including ferris packs)
  └── node     # contains icons related to ts and js, different from the ones in the main extension
```

\* The `misc` folder contains:

- icons that don't fit in any of the other categories
- replacements for icons from the main extension
- icons that are not in the main extension but could be in the future

#### Technical details

This extensions adds:

- a new generator called [`lucodearIconGenerator`](./core/generators/index.ts), that adds the icons
  from the `icons-lc` folder to the manifest.
- a new manifest generator: [`generateManifest`](core/generators/manifest.ts)
- an override mechanism, used to override some configurations from the main extension:
  - [`applyLucodearOverrides`](./core/generators/override/index.ts)
  - [`fileIconsOverrides`](./core/overrides/file.ts)
  - [`folderIconsOverrides`](./core/overrides/folder.ts)

The `generateManifest` function is basically a copy of the main extension's `generateManifest`
function, but after all the other generators are run, it runs the `lucodearIconGenerator` to add the
icons from the `icons-lc` folder.

So, all changes left in the main extensions are basically replacing the original `generateManifest`
function with the new one and getting the icons from `applyLucodearOverrides` instead of the
original `fileIcons` and `folderIcons`.

In all cases, when a change was made to the main extension, it was marked with a region comment like
the following, so it's easy to find them:

```ts
// #region 🍭 » lucode (changed with custom generateManifest and overrides)
const manifest = generateManifest();
const [fileIcons, folderIcons] = applyLucodearOverrides(
  originalFileIcons,
  originalFolderIcons
);
// #endregion
```

### Open folder icons

Upstream no longer keeps `folder-*-open.svg` files: they are generated at build time from the
closed folder (`npm run generateOpenFolders`). lucodear folders in `icons-lc/` work the same way,
with two differences (see [`scripts/folders`](./scripts/folders/index.ts)):

- They can be drawn at 32x32 on a 16x16 grid, besides 16x16.
- Generation is opt-in per icon. A closed folder SVG with an element `id="folder"` (the folder
  path, or a group holding only that path, which is what Illustrator exports for a layer named
  `folder`) and an element `id="motive"` gets its open variant generated. A closed folder without
  `id="folder"` keeps its hand-made `-open` SVG, which must be committed with `git add -f`
  because generated open variants are git-ignored.

The folder path must be the canonical folder shape for its size. It is compared by geometry, so
Illustrator and SVGO spellings of the same path are both accepted. `npm run check` validates both
kinds of folders.
