"""Bundle and then take the offline Chrome frame from the built application."""
import argparse
from pathlib import Path
import subprocess

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--preview', action='store_true')
args = parser.parse_args()
output = root / ('.scratch/preview.png' if args.preview else 'bell-crossing-source.png')
output.parent.mkdir(exist_ok=True)
subprocess.run(['npm', 'run', 'build'], cwd=root, check=True)
subprocess.run(['node', 'tools/take-frame.mjs', str(output)], cwd=root, check=True)
