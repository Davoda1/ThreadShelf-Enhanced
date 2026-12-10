#!/usr/bin/env python3
"""Validate the complete shipped Transformers package before installing dependencies."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / 'vendor' / 'transformers'
RUNTIME = '1.31.1'
TRANSFORMERS = '4.3.2+threadshelf.onnx.1.31.1'
ONNX = {'onnxruntime-' + part for part in ('node', 'web', 'common')}
BUNDLES = {'transformers.node.mjs', 'transformers.node.cjs', 'transformers.web.js'}
PATCHED_HUB = '9fc2df12f36225ba474b81acd7266534831ef9bf22e7e267050633e4af190d53'


def require(condition, message):
    if not condition:
        sys.exit('Runtime verification failed: ' + message)


def manifest(path):
    return json.loads(path.read_bytes())


def verify_archive(lock, package, report, sources, installed):
    archive = VENDOR / 'transformers-4.3.2-onnx-1.31.1.tgz'
    data = archive.read_bytes()
    require(report['archive'] == archive.name, 'archive name')
    require(hashlib.sha256(data).hexdigest() == report['archiveSha256'], 'archive SHA-256')
    integrity = 'sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode('ascii')
    ref = lock['node_modules/@huggingface/transformers']
    require(ref['resolved'] == 'file:vendor/transformers/' + archive.name, 'archive location')
    require(ref['integrity'] == integrity and ref['version'] == TRANSFORMERS, 'npm package integrity')
    require(package['version'] == TRANSFORMERS and package['name'] == '@huggingface/transformers', 'package identity')
    require({k: package['threadshelfBuild']['externalDependencies'].get(k) for k in ONNX} == dict.fromkeys(ONNX, RUNTIME), 'package dependencies')
    require(report['localVersion'] == sources['localVersion'] == TRANSFORMERS, 'build version')
    require(report['onnxRuntimeVersion'] == sources['onnxRuntimeVersion'] == RUNTIME, 'build runtime')
    require(report['esbuild'] == sources['esbuild'] == lock['node_modules/esbuild']['version'], 'builder version')
    require(report['upstreamVersion'] == sources['upstreamVersion'] == '4.3.2', 'source version')
    require({entry['file'] for entry in report['bundles']} == BUNDLES, 'bundle entry points')
    hashes = dict(sources['sourceFiles'])
    require(all(p in ('LICENSE', 'README.md') or p.startswith(('src/', 'types/')) for p in hashes), 'unexpected upstream source')
    require(all('..' not in p.split('/') and '\\' not in p for p in hashes), 'unsafe source path')
    hashes['src/utils/hub.js'] = PATCHED_HUB
    for name, path in [('package.json', VENDOR / 'package-template.json'), ('THREADSHELF-BUILD.md', VENDOR / 'README.md')]:
        hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
    for bundle in report['bundles']:
        require(bundle['onnxEmbedded'] is False and bundle['upstreamSourceFiles'] > 0, 'embedded runtime or missing sources')
        require('onnxruntime-common' in bundle['externalImports'], 'missing external Common dependency')
        hashes['dist/' + bundle['file']] = bundle['sha256']
    found = set()
    with tarfile.open(archive, 'r:gz') as tar:
        for entry in tar:
            name = entry.name.removeprefix('package/')
            require(entry.name.startswith('package/') and entry.isfile() and name not in found, 'archive member ' + name)
            require(name in hashes or name == 'dist/threadshelf-build.json', 'unexpected member ' + name)
            found.add(name)
            contents = tar.extractfile(entry).read()
            if installed:
                require((ROOT / 'node_modules/@huggingface/transformers' / name).read_bytes() == contents, 'installed Transformers member ' + name)
            if name == 'dist/threadshelf-build.json':
                require(json.loads(contents) == {k: v for k, v in report.items() if k not in ('archive', 'archiveSha256')}, 'embedded report')
            else:
                require(hashlib.sha256(contents).hexdigest() == hashes[name], 'payload SHA-256: ' + name)
            if name.startswith('dist/transformers.'):
                for signature in (rb'onnxruntime[^\n]{0,80}\d+\.\d+\.\d+-(?:dev|alpha|beta|rc)', rb'1\.31\.0-dev', rb'is_ci/\$\{IS_CI\}'):
                    require(not re.search(signature, contents, re.I), 'unstable or reporting payload ' + name)
                backend = b'onnxruntime-web/webgpu' if name.endswith('.web.js') else b'onnxruntime-node'
                require(backend in contents, 'missing external backend ' + name)
    require(found == set(hashes) | {'dist/threadshelf-build.json'}, 'incomplete payload')
    if installed:
        location = ROOT / 'node_modules/@huggingface/transformers'
        actual = {p.relative_to(location).as_posix() for p in location.rglob('*') if p.is_file()}
        require(actual == found, 'unexpected additional installed Transformers files')
    print(f'{len(found)} verified Transformers members, 3 external-runtime bundles, SHA-512 lock integrity verified')


def verify_installed_payloads(lock):
    modules = ROOT / 'node_modules'
    expected_paths = {}
    for line in (VENDOR / 'ONNX-PAYLOADS.sha256').read_text().splitlines():
        digest, member = line.split('  ', 1)
        expected_paths[member] = digest
    found = {path.relative_to(modules).as_posix() for path in (modules / 'onnxruntime-node/bin').rglob('*') if path.is_file()}
    found.update(path.relative_to(modules).as_posix() for path in (modules / 'onnxruntime-web/dist').glob('*.wasm'))
    require(found == expected_paths.keys(), 'installed native and WASM inventory')
    for member, digest in expected_paths.items():
        require(hashlib.sha256((modules / member).read_bytes()).hexdigest() == digest, 'installed binary ' + member)
    for name in ONNX:
        for path in modules.rglob('node_modules/' + name + '/package.json'):
            require(path.relative_to(ROOT).parent.as_posix() in lock and manifest(path)['version'] == RUNTIME, 'unexpected nested runtime ' + str(path))
        require(manifest(modules / name / 'package.json')['version'] == RUNTIME, 'installed package ' + name)
    print(f'{len(found)} verified installed native and WASM payloads')


def verify(installed):
    app = manifest(ROOT / 'package.json')
    lock = manifest(ROOT / 'package-lock.json')['packages']
    for mod in ONNX:
        require(app['dependencies'][mod] == RUNTIME, 'application pin ' + mod)
        require(lock['node_modules/' + mod]['version'] == RUNTIME, 'lock pin ' + mod)
    for path, entry in lock.items():
        mod = path.split('node_modules/')[-1]
        if mod in ONNX:
            require(entry['version'] == RUNTIME, 'nested ONNX ' + path)
            require(entry['resolved'] == f'https://registry.npmjs.org/{mod}/-/{mod}-{RUNTIME}.tgz', 'registry ' + path)
        if mod == '@huggingface/transformers':
            require(path == 'node_modules/@huggingface/transformers', 'additional Transformers copy')
        for group in ('dependencies', 'optionalDependencies', 'peerDependencies'):
            for name, version in entry.get(group, {}).items():
                if name in ONNX:
                    require(version == RUNTIME, 'transitive runtime spec ' + path + '/' + name)
    integration = manifest(VENDOR / 'package-template.json')
    for name, version in integration['threadshelfBuild']['externalDependencies'].items():
        require(app['dependencies'].get(name) == version, 'external package application pin ' + name)
        require(lock['node_modules/' + name]['version'] == version, 'external package resolved version ' + name)
    verify_archive(lock, integration, manifest(VENDOR / 'build-report.json'),
                   manifest(VENDOR / 'source-lock.json'), installed)
    if installed:
        verify_installed_payloads(lock)
    speech = manifest(ROOT / 'tts/cpu/assets-manifest.json')
    python_pin = speech['onnxruntime']
    require(re.fullmatch(r'\d+\.\d+\.\d+', python_pin), 'optional speech runtime must be stable')
    wheels = [asset for asset in speech['assets'] if asset.get('filename', '').startswith('onnxruntime-')]
    require(len(wheels) == 2, 'expected speech runtimes for both supported platforms')
    for item in wheels:
        name = item['filename']
        require(name.startswith(f'onnxruntime-{python_pin}-cp311-cp311-') and item['url'].endswith('/' + name), 'speech wheel pin')
        require(item['url'].startswith('https://files.pythonhosted.org/') and re.fullmatch(r'[0-9a-f]{64}', item['sha256']), 'speech wheel integrity')
    print(f'Stable JavaScript ONNX Node, Web and Common {RUNTIME}; CPython 3.11 speech wheels {python_pin}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--installed', action='store_true', help='Also verify installed package files and the native and WASM payload inventory.')
    verify(parser.parse_args().installed)
