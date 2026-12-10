import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  realpathSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';

const knownCatalogues = new Set([
  '293330e6cde87a69c34a352b08600afae3df584aca50143a9fd0929b4627479d',
  'a554549e2b24b2a65894b454e8c21fb1055b73286b81fd6a65524ca4ce3e4dfc',
]);
const exportNames = [
  'iconShapes',
  'nativeRoutes',
  'lucideRoutes',
  'vendorRoutes',
  'lightRoutes',
  'nativeAliases',
  'vendorShortNames',
];
const virtualId = '\0threadshelf-local-icon-catalogue';

// Both accepted revisions contain seven literal data declarations. The shape
// array uses one trailing comma. Re-encode JSON values into a virtual module
// so the input file never becomes a module, source map entry, or static asset.
export function catalogueModule(text) {
  const sections = text.split(/^export const (\w+) = /m);
  if (
    sections.length !== exportNames.length * 2 + 1 ||
    !sections[0].split('\n').every((line) => line === '' || line.startsWith('//'))
  ) {
    throw new Error('Invalid local icon catalogue declarations.');
  }
  return exportNames
    .map((name, index) => {
      const declaration = sections[2 * index + 2].trimEnd();
      if (sections[2 * index + 1] !== name || !declaration.endsWith(';')) {
        throw new Error('Invalid local icon catalogue declaration.');
      }
      const literal = declaration.slice(0, -1).replace(/,\n\]$/, '\n]');
      const value = JSON.parse(literal);
      return `export const ${name} = ${JSON.stringify(value)};`;
    })
    .join('\n');
}

function readLocalCatalogue(file, root) {
  if (!file || !isAbsolute(file)) {
    throw new Error(
      'Set THREADSHELF_LOCAL_ICON_CATALOGUE to an absolute file path outside the installation.',
    );
  }
  let fd;
  let bytes;
  try {
    const path = realpathSync(file);
    const inside = relative(realpathSync(root), path);
    if (!isAbsolute(inside) && inside !== '..' && !inside.startsWith('..' + sep)) {
      throw new Error();
    }
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
    const stat = fstatSync(fd);
    if (!stat.isFile() || stat.size > 3 * 1024 * 1024) throw new Error();
    bytes = Buffer.alloc(stat.size + 1);
    let used = 0;
    while (used < bytes.length) {
      const count = readSync(fd, bytes, used, bytes.length - used, null);
      if (!count) break;
      used += count;
    }
    if (used !== stat.size) throw new Error();
    bytes = bytes.subarray(0, used);
  } catch {
    // OS errors can include the user's absolute path.
    throw new Error('The local icon catalogue must be a readable external file under 3 MiB.');
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
  if (!knownCatalogues.has(createHash('sha256').update(bytes).digest('hex'))) {
    throw new Error(
      'Unsupported local icon catalogue SHA-256. Use an unmodified supported catalogue.',
    );
  }
  return catalogueModule(bytes.toString('utf8'));
}

export function localIconBuild(root, file, version) {
  const moduleSource = readLocalCatalogue(file, root);
  const outDir = join(root, '.local', 'icon-client');
  let loaded = false;
  const resolverPath = join(root, 'client', 'src', 'enhanced-renderer', 'official-icons.js');
  const requireLocalOutput = (path) => {
    if (!path || resolve(path) !== outDir)
      throw new Error('Local icon builds require the designated local output directory.');
    for (const dir of [join(root, '.local'), outDir]) {
      const entry = lstatSync(dir, { throwIfNoEntry: false });
      if (entry && !entry.isDirectory())
        throw new Error('Local icon builds require a regular output directory.');
    }
  };
  return {
    outDir,
    plugin: {
      name: 'threadshelf-local-icons',
      enforce: 'pre',
      configResolved(config) {
        requireLocalOutput(resolve(config.root, config.build.outDir));
      },
      resolveId(source, importer) {
        if (source === './official-icon-data.js' && importer && resolve(importer) === resolverPath)
          return virtualId;
      },
      load(id) {
        if (id !== virtualId) return;
        loaded = true;
        return moduleSource;
      },
      generateBundle(options) {
        requireLocalOutput(options.dir);
        if (!loaded) throw new Error('The local icon catalogue was not bound to the renderer.');
        this.emitFile({ type: 'asset', fileName: '.threadshelf-local-client', source: version });
      },
    },
  };
}
