"""Rebuild the editable studies and publish their compact meshes into the local worktree."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile


HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / 'public/world/blender'
MODELS = ('hall-roofs', 'craft-settle', 'craft-tea', 'craft-go')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blender', default='blender')
    parser.add_argument('--gltfpack', default='gltfpack')
    options = parser.parse_args()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='export-', dir=HERE) as tmp:
        staging = Path(tmp)
        env = {**os.environ, 'LIUYUN_GLTF_STAGING': tmp, 'PYTHONDONTWRITEBYTECODE': '1'}
        for recipe in ('hall_roofs.py', 'craft.py', 'courtyard.py'):
            subprocess.run([options.blender, '--background', '--factory-startup', '--python-exit-code', '1',
                            '--python', str(HERE / recipe)], check=True, env=env)
        for name in MODELS:
            subprocess.run([options.gltfpack, '-i', str(staging / (name + '.glb')),
                            '-o', str(staging / (name + '.packed.glb')), '-cc', '-kn', '-km', '-vp', '16'],
                           check=True)
        for name in MODELS:
            output = PUBLIC / (name + '.glb')
            os.replace(staging / (name + '.packed.glb'), output)
            print(f'{output.name}: {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
