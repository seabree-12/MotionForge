"""Build the self-contained Three.js harbor and capture its actual Chrome frame."""
from pathlib import Path
import argparse
import subprocess

directory = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--preview', action='store_true')
args = parser.parse_args()
output = directory / ('.scratch/preview.png' if args.preview else 'bell-crossing-harbor.png')
output.parent.mkdir(exist_ok=True)
subprocess.run(['npm', 'run', 'build'], cwd=directory, check=True)
subprocess.run(['node', 'tools/capture.mjs', str(output)], cwd=directory, check=True)
