#!/usr/bin/env python3
"""Reproduce the external-ONNX Transformers package from verified upstream source."""
import argparse
import base64
import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import subprocess
import tarfile
import tempfile
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
VENDOR = ROOT / 'vendor' / 'transformers'
LOCK = json.loads((VENDOR / 'source-lock.json').read_text())
ARCHIVE = 'transformers-4.3.2-onnx-1.31.1.tgz'


def verified_sources(archive, target):
    actual = base64.b64encode(hashlib.sha512(archive).digest()).decode('ascii')
    if 'sha512-' + actual != LOCK['integrity']:
        raise ValueError('Upstream archive integrity mismatch')
    found = set()
    with tarfile.open(fileobj=io.BytesIO(archive), mode='r:gz') as tar:
        for entry in tar:
            relative = entry.name.removeprefix('package/')
            if relative not in LOCK['sourceFiles']:
                continue
            if (not entry.name.startswith('package/') or not entry.isfile()
                    or relative in found or '..' in PurePosixPath(relative).parts
                    or PurePosixPath(relative).is_absolute()):
                raise ValueError('Invalid upstream source entry')
            data = tar.extractfile(entry).read()
            if hashlib.sha256(data).hexdigest() != LOCK['sourceFiles'][relative]:
                raise ValueError('Upstream source hash mismatch: ' + relative)
            dest = target / relative
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
            found.add(relative)
    if found != LOCK['sourceFiles'].keys():
        raise ValueError('Incomplete upstream sources')


def write_package(destination, members):
    with destination.open('wb') as target:
        with gzip.GzipFile(filename='', mode='wb', fileobj=target, compresslevel=9, mtime=0) as compressed:
            with tarfile.open(fileobj=compressed, mode='w|', format=tarfile.GNU_FORMAT) as tar:
                for name, data in sorted(members.items()):
                    entry = tarfile.TarInfo('package/' + name)
                    entry.size = len(data)
                    entry.mode = 0o644
                    entry.uid = entry.gid = entry.mtime = 0
                    entry.uname = entry.gname = ''
                    tar.addfile(entry, io.BytesIO(data))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-archive', type=Path)
    args = parser.parse_args()
    if args.source_archive:
        archive = args.source_archive.read_bytes()
    else:
        with urllib.request.urlopen(LOCK['tarball'], timeout=90) as response:
            archive = response.read()
    with tempfile.TemporaryDirectory(prefix='transformers-build-', dir=VENDOR) as temporary:
        temp = Path(temporary)
        source = temp / 'source'
        generated = temp / 'dist'
        verified_sources(archive, source)
        # Preserve upstream ES module interop even under a non-module parent directory.
        (source / 'package.json').write_bytes(b'{"type":"module"}\n')
        subprocess.run(['node', str(ROOT / 'scripts/build-transformers-runtime.mjs'),
                        str(generated), str(source)], cwd=ROOT, check=True)
        members = {n: (source / n).read_bytes() for n in LOCK['sourceFiles']}
        members['package.json'] = (VENDOR / 'package-template.json').read_bytes()
        members['THREADSHELF-BUILD.md'] = (VENDOR / 'README.md').read_bytes()
        members['src/utils/hub.js'] = (generated / 'privacy-hub.js').read_bytes()
        for p in generated.iterdir():
            if p.name != 'privacy-hub.js':
                members['dist/' + p.name] = p.read_bytes()
        output = temp / ARCHIVE
        write_package(output, members)
        digest = hashlib.sha256(output.read_bytes()).hexdigest()
        report = json.loads((generated / 'threadshelf-build.json').read_text())
        report.update(archive=ARCHIVE, archiveSha256=digest)
        output.replace(VENDOR / ARCHIVE)
        (VENDOR / 'build-report.json').write_bytes((json.dumps(report, indent=2) + '\n').encode())
        print(ARCHIVE, digest)


if __name__ == '__main__':
    main()
