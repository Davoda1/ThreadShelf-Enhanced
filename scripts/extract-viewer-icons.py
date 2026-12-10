#!/usr/bin/env python3
"""Read the supported official offline index.html and save a local icon catalogue."""
import argparse
import errno
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import sys
import tempfile
from urllib.parse import unquote
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
MODULE_SIZE = 17345922
MODULE_HASH = 'c3500746555483fbac7ae928ad21c876c47865c2b7cf1d760ed5ed27ca929a0e'
MAP_HASH = 'd72507724ef8a91ae2650f511b3dbf2fef79dbc0fd7451ad91dc402c383a8230'
PUBLIC_HASH = 'a842ffe1ad5c1074801696a406dc73ca4d201571048958a552eed60fcf550cd9'
RESULT_HASH = 'a554549e2b24b2a65894b454e8c21fb1055b73286b81fd6a65524ca4ce3e4dfc'
ID_PREFIX = '@@instance@@'
ROUTES = ('nativeRoutes', 'lucideRoutes', 'vendorRoutes', 'lightRoutes', 'nativeAliases', 'vendorShortNames')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def local_path(raw):
    if '://' in raw or raw.startswith(('//', '\\\\')):
        raise ValueError('Use a regular local file path.')
    return Path(raw)


def viewer_module(path):
    if ROOT in path.resolve(strict=True).parents:
        raise ValueError('Keep the original viewer outside the software checkout.')
    entry = path.lstat()
    if not stat.S_ISREG(entry.st_mode) or not MODULE_SIZE < entry.st_size <= 32 * 1024**2:
        raise ValueError('Unsupported input. Select the standalone official index.html (up to 32 MiB).')
    flags = os.O_RDONLY | getattr(os, 'O_BINARY', 0) | getattr(os, 'O_NOFOLLOW', 0) | getattr(os, 'O_NONBLOCK', 0)
    with os.fdopen(os.open(path, flags), 'rb') as stream:
        opened = os.fstat(stream.fileno())
        if not os.path.samestat(entry, opened) or not stat.S_ISREG(opened.st_mode) or opened.st_size != entry.st_size:
            raise ValueError('Input changed before it could be read.')
        # Only a viewer with an embedded licence in its head is a candidate. Old HTML
        # transcripts commonly start a large jsonData assignment later in the document.
        prefix = stream.read(192)
        if b'<!doctype html>' not in prefix.lower() or b'<link rel="license" href="data:text/plain;base64,' not in prefix:
            raise ValueError('Unsupported HTML. Select the official standalone export viewer.')
        head = prefix + stream.read(256 * 1024 - len(prefix))
        tag = b'<script type="module" crossorigin>'
        title = head.find(b'<title>Your Privacy Export</title>')
        start = head.find(tag, title) if title >= 0 else -1
        if start < 0:
            raise ValueError('The recognized viewer header was not found.')
        stream.seek(start + len(tag))
        data = stream.read(MODULE_SIZE)
        if digest(data) != MODULE_HASH or stream.read(9).lower() != b'</script>':
            raise ValueError('Unsupported viewer revision. The local icon client requires the documented module digest.')
        return data


def package_constants(data):
    # The base is a first-party pinned, generated module. Read only JSON constants.
    text = data.decode('ascii')
    values = {}
    for match in re.finditer(r'^export const (\w+) = ', text, re.M):
        name = match.group(1)
        if name == 'iconShapes':
            start = match.end()
            end = text.index('\n];', start)
            rows = text[start:end].splitlines()
            if rows[0] != '[' or not all(row.endswith(',') for row in rows[1:]):
                raise ValueError('Invalid public catalogue rows.')
            values[name] = [json.loads(row[:-1]) for row in rows[1:]]
        else:
            value, end = json.JSONDecoder().raw_decode(text, match.end())
            if text[end:end + 1] != ';':
                raise ValueError('Invalid public catalogue constant.')
            values[name] = value
    return values


def uri_shape(module, positions):
    """Decode a local SVG data URI, keeping its child order, namespaces and cost."""
    start, end = positions
    url = json.loads(module[start:end])
    prefix = 'data:image/svg+xml,'
    if not url.startswith(prefix):
        raise ValueError('Missing SVG data URI at source offset.')
    svg = unquote(url[len(prefix):], errors='strict')
    root = ET.fromstring(svg)
    ids = {e.attrib['id'] for e in root.iter() if 'id' in e.attrib}

    def scoped(key):
        if key not in ids:
            raise ValueError('Unknown SVG fragment.')
        return ID_PREFIX + key

    def element(node):
        tag = node.tag.removeprefix('{http://www.w3.org/2000/svg}')
        attrs = {}
        for key, value in node.attrib.items():
            key = key.replace('{http://www.w3.org/1999/xlink}', 'xlink:')
            if key == 'id':
                value = scoped(value)
            elif key in ('href', 'xlink:href'):
                if value.startswith('#'):
                    value = '#' + scoped(value[1:])
                elif tag != 'image' or not value.startswith('data:image/png;base64,'):
                    raise ValueError('Unexpected SVG resource.')
            else:
                value = re.sub(r'url\(#([^)]+)\)', lambda m: 'url(#' + scoped(m[1]) + ')', value)
            attrs[key] = value
        result = [tag, attrs]
        if node.text and node.text.strip():
            result.append(node.text)
        result.extend(element(child) for child in node)
        return result

    return [len(svg), bool(ids), element(root)]


def restore_shapes(module, recipe):
    spans = []
    for start, length in recipe['spans']:
        if start < 0 or length < 1 or start + length > len(module):
            raise ValueError('Invalid extraction offset.')
        spans.append(module[start:start + length].decode('utf-8'))

    def value(ref):
        if isinstance(ref, int):
            return spans[ref]
        if ref == []:
            return ''
        kind, payload = next(iter(ref.items()))
        if kind == 'unique':
            return 'extracted-komi-instance'.join(value(piece) for piece in payload)
        raw = value(payload)
        if kind == 'id':
            return ID_PREFIX + raw
        if kind == 'paint':
            return 'url(#' + ID_PREFIX + raw + ')'
        if kind == 'fraction':
            return '0.' + raw
        if kind == 'negativeFraction':
            return '-0.' + raw
        raise ValueError('Unknown extraction transformation.')

    def tree(node):
        if isinstance(node, dict):
            return value(node['text'])
        tag, attrs, *children = node
        return [tag, {k: value(v) for k, v in attrs.items()}, *(tree(child) for child in children)]

    missing = {}
    for index, item in recipe['shapes'].items():
        if isinstance(item, dict):
            missing[int(index)] = uri_shape(module, item['svg'])
        else:
            cost, scoped, body = item
            missing[int(index)] = [cost, scoped, tree(body)]
    return missing


def assemble(module, base_bytes, map_bytes):
    if digest(base_bytes) != PUBLIC_HASH:
        raise ValueError('Unexpected base catalogue. Use the matching public source release.')
    base = package_constants(base_bytes)
    if digest(map_bytes) != MAP_HASH:
        raise ValueError('Unexpected extraction map digest.')
    recipe = json.loads(map_bytes)
    if recipe['schema'] != 1 or recipe['moduleBytes'] != MODULE_SIZE:
        raise ValueError('Unsupported icon source map.')
    missing = restore_shapes(module, recipe)
    if len(missing) != 177 or len(base['iconShapes']) != 2280:
        raise ValueError('Unexpected icon count.')
    positions = [i for i in range(2457) if i not in missing]
    by_position = dict(zip(positions, base['iconShapes']))
    by_position.update(missing)
    for name in ROUTES[:4]:
        omitted = recipe['omittedRoutes'].get(name, {})
        base[name] = {k: omitted[k] if idx == -1 else positions[idx] for k, idx in base[name].items()}
    output = ['// Offline geometry from the ThreadShelf Local Reader export icon catalogue.',
              '// See licenses/Export-Viewer-Notices.txt. Array entries contain cost, ID flag and SVG element data.',
              'export const iconShapes = [']
    output.extend(json.dumps(by_position[i], separators=(',', ':')) + ',' for i in range(2457))
    output.append('];')
    for name in ROUTES:
        output.append('export const ' + name + ' = ' + json.dumps(base[name], sort_keys=True, indent=2) + ';')
    data = ('\n'.join(output) + '\n').encode()
    if digest(data) != RESULT_HASH:
        raise ValueError('Icon reconstruction failed its output digest check.')
    return data


def write_external(path, data):
    parent = path.parent.resolve(strict=True)
    if parent == ROOT or ROOT in parent.parents:
        raise ValueError('Choose an output path outside the software checkout.')
    if os.path.lexists(path):
        raise ValueError('Output already exists. Choose a new filename.')
    # Link a completed file into place. A concurrent creator always keeps its file.
    with tempfile.NamedTemporaryFile(dir=parent, delete=False) as temp:
        stage = Path(temp.name)
        try:
            temp.write(data)
            temp.flush()
            os.fsync(temp.fileno())
        except BaseException:
            temp.close()
            stage.unlink(missing_ok=True)
            raise
    try:
        if os.name == 'nt':
            # Windows rename is atomic within this directory and refuses existing targets,
            # including on removable drives without hard links.
            os.rename(stage, parent / path.name)
        else:
            try:
                os.link(stage, parent / path.name)
            except OSError as error:
                if error.errno in {errno.ENOSYS, errno.EPERM, errno.ENOTSUP, errno.EOPNOTSUPP}:
                    raise ValueError('Choose a local destination supporting hard links for atomic file creation.') from error
                raise
    finally:
        stage.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('viewer', help='standalone official index.html')
    parser.add_argument('output', help='new local file outside this checkout')
    args = parser.parse_args()
    if sys.version_info < (3, 9):
        parser.exit(1, 'Python 3.9 or later is required.\n')
    try:
        module = viewer_module(local_path(args.viewer))
        data = assemble(module, (ROOT / 'client/src/enhanced-renderer/official-icon-data.js').read_bytes(),
                        (ROOT / 'scripts/viewer-icon-extraction-map.json').read_bytes())
        write_external(local_path(args.output), data)
    except (OSError, ValueError, KeyError, IndexError, ET.ParseError) as error:
        # Operating-system errors can include the user's absolute paths.
        parser.exit(1, (type(error).__name__ if isinstance(error, OSError) else str(error)) + '\n')
    print('Saved 2,457 local icon shapes. SHA-256 ' + RESULT_HASH)


if __name__ == '__main__':
    main()
