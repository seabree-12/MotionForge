"""Build the offline harbor clip and capture its browser evidence and video."""
from pathlib import Path
import argparse
import subprocess

root = Path(__file__).resolve().parent.parent
parser = argparse.ArgumentParser()
parser.add_argument('--frames-only', action='store_true',
                    help='Skip continuous MP4 export and verify the HTML and its key frames.')
args = parser.parse_args()
subprocess.run(['npm', 'run', 'build:clip'], cwd=root, check=True)
export = ['node', 'tools/clip.mjs']
if not args.frames_only:
    export.append('--video')
subprocess.run(export, cwd=root, check=True)
