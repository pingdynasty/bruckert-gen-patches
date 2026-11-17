"""owlrec.py <out.wav> [seconds] [--params a,b,c,d,e] [--push HZ]

Record the OWL's USB audio input (OpenWare TX is post-FX: the patch output) at 48 kHz, 2 channels.
--params: set parameters A..E (0..1) by MIDI CC 20..24 after switching to MIDI remote control (CC 26 = 127), so the
          pedal's knobs do not affect the render. Default 0.5 each.
--push HZ: pulse the pushbutton (CC 25: 127 then 0, 10 ms apart) at HZ while recording; 0 = never.
Writes a 24-bit PCM WAV. Do not play audio to the pedal while recording: OpenWare's USB RX is also post-FX and
overwrites the patch output.
"""
import sys, threading, time, wave
import numpy as np, rtmidi, sounddevice as sd

args = sys.argv[1:]
out = args[0]
secs = float(args[1]) if len(args) > 1 and not args[1].startswith("--") else 10.0
params = [0.5] * 5
push = 0.0
if "--params" in args:
    params = [float(v) for v in args[args.index("--params") + 1].split(",")]
if "--push" in args:
    push = float(args[args.index("--push") + 1])

mo = rtmidi.MidiOut()
port = next(i for i, n in enumerate(mo.get_ports()) if "OWL" in n)
mo.open_port(port)
mo.send_message([0xB0, 26, 127])  # MIDI remote control
for i, v in enumerate(params):
    mo.send_message([0xB0, 20 + i, max(0, min(127, int(round(v * 127))))])
time.sleep(0.5)  # let parameter smoothing settle

stop = threading.Event()


def pulse():
    while push > 0 and not stop.is_set():
        mo.send_message([0xB0, 25, 127])
        time.sleep(0.01)
        mo.send_message([0xB0, 25, 0])
        stop.wait(1.0 / push - 0.01)


t = threading.Thread(target=pulse)
t.start()
dev = next(i for i, d in enumerate(sd.query_devices()) if "OWL" in d["name"] and d["max_input_channels"] >= 2)
x = sd.rec(int(secs * 48000), samplerate=48000, channels=2, dtype="float32", device=dev)
sd.wait()
stop.set()
t.join()
mo.close_port()

rms = np.sqrt(np.mean(x ** 2, axis=0))
peak = np.max(np.abs(x), axis=0)
dc = x.mean(axis=0)
i24 = (np.clip(x, -1, 1 - 2 ** -23) * 2 ** 23).astype("<i4")
raw = np.stack([(i24 >> s) & 0xFF for s in (0, 8, 16)], axis=-1).astype("u1").tobytes()
with wave.open(out, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(3)
    w.setframerate(48000)
    w.writeframes(raw)
print("recorded %.1f s params %s push %g Hz: rms L %.4f R %.4f, peak L %.3f R %.3f, dc L %.4f R %.4f -> %s"
      % (secs, ",".join("%.2f" % p for p in params), push, rms[0], rms[1], peak[0], peak[1], dc[0], dc[1], out))
