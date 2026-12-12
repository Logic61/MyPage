"""Export the saved Blender assets and pack their meshes for the local website."""
import argparse
import os
from pathlib import Path
import subprocess
import tempfile


HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / 'public/world/blender'
MODELS = ('hall-roofs', 'craft-settle', 'craft-tea', 'craft-go', 'architecture',
          'scholars-rooms', 'garden-landscape', 'garden-lotus', 'mountain-swift', 'court-fabric')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--blender', default='blender')
    parser.add_argument('--gltfpack', default='gltfpack')
    parser.add_argument('--output', type=Path, default=PUBLIC, help='Directory for the ten packed GLBs')
    parser.add_argument('--regenerate', action='store_true',
                        help='Run the original modelling recipes, overwriting their editable .blend sources and rebuilding the assembly')
    options = parser.parse_args()
    output_dir = options.output.resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.blender-export-', dir=output_dir) as tmp:
        staging = Path(tmp)
        env = {**os.environ, 'LIUYUN_GLTF_STAGING': tmp, 'PYTHONDONTWRITEBYTECODE': '1'}
        blender = [options.blender, '--background', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1', '--python']
        if options.regenerate:
            for recipe in ('hall_roofs.py', 'craft.py', 'architecture.py', 'scholars_rooms.py', 'garden.py',
                           'swift.py', 'fabric.py', 'courtyard.py'):
                subprocess.run([*blender, str(HERE / recipe)], check=True, env=env)
        else:
            subprocess.run([*blender, str(HERE / 'export_edited.py'), '--', str(HERE), str(staging)], check=True, env=env)
        for name in MODELS:
            # Live manuscript and architectural materials bind textures after loading.
            # Their UVs must survive without a material-level dequantization transform.
            uv_options = ['-kv','-vtf'] if name in ('court-fabric','scholars-rooms','garden-lotus','garden-landscape') else []
            subprocess.run([options.gltfpack, '-i', str(staging / (name + '.glb')),
                            '-o', str(staging / (name + '.packed.glb')), '-cc', '-kn', '-km', '-vp', '16', *uv_options],
                           check=True)
        for name in MODELS:
            output = output_dir / (name + '.glb')
            os.replace(staging / (name + '.packed.glb'), output)
            print(f'{output.name}: {output.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
