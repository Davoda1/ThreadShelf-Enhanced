"""Portable offline regression coverage for the local viewer-catalogue helper."""
from concurrent.futures import ThreadPoolExecutor
import importlib.util
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.parse import quote

REPO = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('extract_viewer_icons', REPO / 'scripts/extract-viewer-icons.py')
icons = importlib.util.module_from_spec(spec)
sys.dont_write_bytecode = True
spec.loader.exec_module(icons)


class ViewerIconExtraction(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory()
        self.addCleanup(temporary.cleanup)
        self.folder = Path(temporary.name)

    def test_selects_only_the_pinned_module_and_preserves_input(self):
        # The synthetic marker is deliberately invalid JavaScript.
        module = b'No runnable code: synthetic viewer marker.'
        prefix = b'<!doctype html><link rel="license" href="data:text/plain;base64,QQ==">'
        start = b'<title>Your Privacy Export</title><script type="module" crossorigin>'
        html = prefix + start + module + b'</script><p>Synthetic trailing field</p>'
        source = self.folder / 'index.html'
        source.write_bytes(html)
        with patch.object(icons, 'MODULE_HASH', icons.digest(module)), patch.object(icons, 'MODULE_SIZE', len(module)):
            self.assertEqual(icons.viewer_module(source), module)
            self.assertEqual(source.read_bytes(), html)
            for bad in [html.replace(b'No runnable', b'Mo runnable'),
                        html.replace(b'<title>', b'<other>'), html.replace(b'</script>', b'</broken>'),
                        html.replace(b'rel="license"', b'rel="unknown"')]:
                source.write_bytes(bad)
                with self.assertRaises(ValueError):
                    icons.viewer_module(source)

    def test_svg_uses_only_local_fragment_references(self):
        svg = '<svg xmlns="http://www.w3.org/2000/svg"><g id="field"><text>Field</text></g><path fill="url(#field)"/></svg>'
        src = json.dumps('data:image/svg+xml,' + quote(svg)).encode()
        cost, scoped, result = icons.uri_shape(src, [0, len(src)])
        self.assertEqual(cost, len(svg))
        self.assertTrue(scoped)
        self.assertEqual(result[2], ['g', {'id': '@@instance@@field'}, ['text', {}, 'Field']])
        self.assertEqual(result[3], ['path', {'fill': 'url(#@@instance@@field)'}])
        unsupported = json.dumps('data:image/svg+xml,' + quote('<svg><image href="unavailable.png"/></svg>')).encode()
        with self.assertRaises(ValueError):
            icons.uri_shape(unsupported, [0, len(unsupported)])

    def test_map_integrity_and_data_boundaries(self):
        data = (REPO / 'scripts/viewer-icon-extraction-map.json').read_bytes()
        self.assertEqual(icons.digest(data), icons.MAP_HASH)
        recipe = json.loads(data)
        self.assertEqual(len(recipe['shapes']), 177)
        self.assertEqual(sum(isinstance(item, dict) for item in recipe['shapes'].values()), 31)
        self.assertTrue(all(0 <= start < start + length <= icons.MODULE_SIZE for start, length in recipe['spans']))
        self.assertNotIn(b'base64,', data)
        base = (REPO / 'client/src/enhanced-renderer/official-icon-data.js').read_bytes()
        self.assertEqual(icons.digest(base), icons.PUBLIC_HASH)
        with self.assertRaisesRegex(ValueError, 'map digest'):
            icons.assemble(b'', base, data + b' ')
        with self.assertRaisesRegex(ValueError, 'base catalogue'):
            icons.assemble(b'', b'Changed base', data)
        with self.assertRaises(ValueError):
            icons.local_path('https://archive.example/index.html')
        with self.assertRaises(ValueError):
            icons.write_external(REPO / 'viewer-test-output.js', b'synthetic')
        with self.assertRaises(ValueError):
            icons.viewer_module(REPO / 'package.json')
        too_large = self.folder / 'large.html'
        with too_large.open('wb') as file:
            file.truncate(32 * 1024**2 + 1)
        with self.assertRaises(ValueError):
            icons.viewer_module(too_large)

    def test_concurrent_output_keeps_first_complete_file(self):
        dest = self.folder / 'result.js'
        def publish(value):
            try:
                icons.write_external(dest, value)
                return True
            except (FileExistsError, ValueError):
                return False
        with ThreadPoolExecutor(2) as pool:
            outcomes = list(pool.map(publish, [b'First', b'Second']))
        self.assertEqual(sum(outcomes), 1)
        self.assertIn(dest.read_bytes(), [b'First', b'Second'])
        self.assertEqual(list(self.folder.iterdir()), [dest])
        with self.assertRaises(ValueError):
            icons.write_external(dest, b'Replacement')


if __name__ == '__main__':
    unittest.main()
