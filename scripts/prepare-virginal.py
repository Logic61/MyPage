"""Optional offline preparation for the dream in Cloudrest Pavilion.

python scripts/prepare-virginal.py path/to/Harpsichord.../Sustains/Low
Requires numpy, soundfile and imageio-ffmpeg. CC0 recordings from VCSL
c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e, Flemish Harpsichord, low stop.
No downloads, audio processing or Python dependency in the site build.
"""
from pathlib import Path
from subprocess import run
from sys import argv

import imageio_ffmpeg
import numpy as np
import soundfile as sf

DESTINATION = Path(__file__).resolve().parents[1] / "public/world/music/flemish"
PITCHES = ("C", "D", "E", "F#", "G#", "A#")


def convert(src: Path, midi: int) -> None:
    # Original C3 sounds at 261 Hz (middle C). Use scientific pitch names
    # for the website so both banks use the same MIDI numbering.
    note = PITCHES[midi % 12 // 2]
    name = f"HarpsiRH_Low_Far_{note}{midi // 12 - 2}_rr1.wav"
    output = f"{note.replace('#', 's')}{midi // 12 - 1}.mp3"
    samples, rate = sf.read(src / name, dtype="float32")
    assert rate == 44100 and samples.shape[1] == 2
    seconds = np.interp(midi, [36, 48, 60, 72, 84], [7.5, 6, 4.5, 3.4, 2.8])
    samples = samples[:round(rate * seconds)]
    # Level by ear against the existing upright, retaining the full attack,
    # stereo field and a quieter upper register. No dynamic compression.
    rms = np.sqrt(np.mean(samples[:round(.36 * rate)] ** 2))
    target = np.interp(midi, [36, 55, 66, 75, 84], [.085, .077, .068, .055, .047])
    samples *= min(.76 / np.max(np.abs(samples)), (target / rms) ** .86)
    n = round(rate * .52)
    samples[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    run([imageio_ffmpeg.get_ffmpeg_exe(), "-hide_banner", "-loglevel", "error",
         "-f", "f32le", "-ar", str(rate), "-ac", "2", "-i", "pipe:0",
         "-map_metadata", "-1", "-codec:a", "libmp3lame", "-b:a", "128k",
         "-y", str(DESTINATION / output)], input=samples.astype("<f4").tobytes(), check=True)


if __name__ == "__main__":
    DESTINATION.mkdir(exist_ok=True)
    for key in range(36, 85, 2):
        convert(Path(argv[1]), key)
