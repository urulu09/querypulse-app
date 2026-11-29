"""Render promo videos (Reel / YouTube Short / Story) for the Query Pulse app.

Run with any Python that has Pillow + edge-tts, e.g. the bot's venv:
  ~/devops-shorts-bot/venv/bin/python promo/render.py [es|en] [reel|short|story]
Needs frames from `node promo/capture.mjs <lang> promo/frames/<lang>` first.
"""
import json
import math
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "out"
MUSIC = Path.home() / "devops-shorts-bot/music/champion.mp3"
MUSIC_CREDIT = "Champion - Telecasted (YouTube Audio Library)"
W, H, FPS = 1080, 1920, 30
URL = "urulu09.github.io/querypulse-app"

BG = (11, 16, 32)
CYAN = (34, 211, 238)
GOOD = (52, 211, 153)
TEXT = (230, 235, 245)
DIM = (141, 153, 181)
PINK = (251, 207, 232)

AV = "/System/Library/Fonts/Avenir Next.ttc"
MONO = "/System/Library/Fonts/SFNSMono.ttf"


def font(size, face="heavy"):
    idx = {"heavy": 8, "bold": 0, "demi": 2, "medium": 5}[face]
    return ImageFont.truetype(AV, size, index=idx)


def mono(size):
    return ImageFont.truetype(MONO, size)


VOICES = {"es": "es-ES-AlvaroNeural", "en": "en-US-ChristopherNeural"}

COPY = {
    "es": {
        "handle": "@querypulse.es",
        "hook": ("¿Sabes SQL", "de verdad?"),
        "hook_sub": "Demuéstralo en tu móvil",
        "sql_cap": ("20 retos SQL", "corrección al instante"),
        "term_cap": ("Terminal Linux", "guardias DevOps reales"),
        "feats": ["Gratis", "Sin registro", "Sin instalar nada"],
        "cta": {
            "reel": ("Link en la bio", "Practica gratis hoy"),
            "short": ("Link en el canal", "Practica gratis hoy"),
            "story": ("Toca el enlace", "y practica gratis"),
        },
        "vo": {
            "hook": "¿Sabes SQL de verdad? Demuéstralo.",
            "sql": "Query Pulse tiene veinte retos de SQL que se ejecutan en tu móvil, con corrección al instante.",
            "term": "Y un simulador de terminal Linux, para practicar guardias reales de DevOps.",
            "feats": "Gratis, sin registro y sin instalar nada.",
            "cta_reel": "El enlace está en la bio.",
            "cta_short": "El enlace está en el canal.",
        },
    },
    "en": {
        "handle": "@querypulse",
        "hook": ("Think you", "know SQL?"),
        "hook_sub": "Prove it on your phone",
        "sql_cap": ("20 SQL challenges", "instant feedback"),
        "term_cap": ("Linux terminal", "real DevOps on-call drills"),
        "feats": ["Free", "No sign-up", "Nothing to install"],
        "cta": {
            "reel": ("Link in bio", "Practice free today"),
            "short": ("Link on the channel", "Practice free today"),
            "story": ("Tap the link", "and practice free"),
        },
        "vo": {
            "hook": "Think you know SQL? Prove it.",
            "sql": "Query Pulse gives you twenty SQL challenges that run right on your phone, with instant feedback.",
            "term": "Plus a Linux terminal simulator, to practice real DevOps on-call scenarios.",
            "feats": "Free. No sign-up. Nothing to install.",
            "cta_reel": "Link in bio.",
            "cta_short": "Find the link on the channel.",
        },
    },
}

# ---------------------------------------------------------------- helpers


def ease(x):
    x = max(0.0, min(1.0, x))
    return 1 - (1 - x) ** 3


def make_bg():
    img = Image.new("RGB", (W, H), BG)
    glow = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(glow)
    d.ellipse((-300, -350, W + 300, 700), fill=70)
    d.ellipse((200, H - 600, W + 500, H + 400), fill=40)
    glow = glow.filter(ImageFilter.GaussianBlur(180))
    tint = Image.new("RGB", (W, H), (20, 90, 130))
    img = Image.composite(tint, img, glow)
    # subtle grid
    g = ImageDraw.Draw(img)
    for x in range(0, W, 90):
        g.line([(x, 0), (x, H)], fill=(16, 23, 44))
    for y in range(0, H, 90):
        g.line([(0, y), (W, y)], fill=(16, 23, 44))
    return img


def text_layer(draw, xy, text, fnt, fill, alpha=1.0, anchor="mm"):
    r, g, b = fill
    draw.text(xy, text, font=fnt, fill=(r, g, b, int(255 * alpha)), anchor=anchor)


def logo(draw, cx, cy, scale, progress=1.0, alpha=1.0):
    pts = [(3, 17), (9, 17), (12, 9), (17, 24), (20, 17), (29, 17)]
    pts = [(cx + (x - 16) * scale, cy + (y - 16) * scale) for x, y in pts]
    total = sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
    left = total * progress
    out = [pts[0]]
    for i in range(len(pts) - 1):
        seg = math.dist(pts[i], pts[i + 1])
        if left >= seg:
            out.append(pts[i + 1])
            left -= seg
        else:
            f = left / seg
            out.append((pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f))
            break
    if len(out) > 1:
        draw.line(out, fill=CYAN + (int(255 * alpha),), width=int(scale * 3), joint="curve")


def brand(draw, y, alpha):
    logo(draw, 395, y, 3.2, 1, alpha)
    f = font(58, "demi")
    draw.text((460, y), "Query", font=f, fill=TEXT + (int(255 * alpha),), anchor="lm")
    qw = draw.textlength("Query", font=f)
    draw.text((460 + qw, y), "Pulse", font=font(58, "heavy"), fill=CYAN + (int(255 * alpha),), anchor="lm")


# ---------------------------------------------------------------- phone


class Phone:
    SCREEN_W = 820
    CROP_H = 1420  # source px (975 wide frames)

    def __init__(self, frames_dir):
        self.dir = frames_dir
        self.cache = {}
        self.scale = self.SCREEN_W / 975
        self.screen_h = int(self.CROP_H * self.scale)
        self.mask = Image.new("L", (self.SCREEN_W, self.screen_h), 0)
        ImageDraw.Draw(self.mask).rounded_rectangle((0, 0, self.SCREEN_W - 1, self.screen_h - 1), 48, fill=255)

    def screen(self, name):
        if name not in self.cache:
            im = Image.open(self.dir / name).convert("RGB").crop((0, 0, 975, self.CROP_H))
            self.cache[name] = im.resize((self.SCREEN_W, self.screen_h), Image.LANCZOS)
        return self.cache[name]

    def draw(self, canvas, name, y, alpha=1.0, zoom=1.0):
        bez = 22
        pw, ph = self.SCREEN_W + 2 * bez, self.screen_h + 2 * bez
        body = Image.new("RGBA", (pw, ph), (0, 0, 0, 0))
        d = ImageDraw.Draw(body)
        d.rounded_rectangle((0, 0, pw - 1, ph - 1), 70, fill=(28, 34, 52, 255), outline=(70, 82, 110, 255), width=3)
        body.paste(self.screen(name), (bez, bez), self.mask)
        if zoom != 1.0:
            body = body.resize((int(pw * zoom), int(ph * zoom)), Image.BILINEAR)
        if alpha < 1:
            body.putalpha(body.getchannel("A").point(lambda v: int(v * alpha)))
        # shadow
        sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        sx = (W - body.width) // 2
        ImageDraw.Draw(sh).rounded_rectangle((sx + 10, y + 30, sx + body.width + 10, y + body.height + 30), 70, fill=(0, 0, 0, int(140 * alpha)))
        sh = sh.filter(ImageFilter.GaussianBlur(30))
        canvas.alpha_composite(sh)
        canvas.alpha_composite(body, (sx, y))


# ---------------------------------------------------------------- scenes


def scene_hook(c, d, t, dur, cp, phone, shots):
    a = ease(t / 0.4)
    logo(d, W // 2, 560, 9, ease(t / 0.9), 1)
    l1, l2 = cp["hook"]
    y = 800 + (1 - a) * 60
    text_layer(d, (W // 2, y), l1, font(130), TEXT, a)
    text_layer(d, (W // 2, y + 160), l2, font(130), CYAN, ease((t - 0.25) / 0.4))
    text_layer(d, (W // 2, y + 330), cp["hook_sub"], font(56, "demi"), DIM, ease((t - 0.6) / 0.4))


def caption(d, t, lines):
    a = ease(t / 0.35)
    text_layer(d, (W // 2, 230 - (1 - a) * 30), lines[0], font(92), TEXT, a)
    text_layer(d, (W // 2, 340 - (1 - a) * 30), lines[1], font(54, "demi"), CYAN, ease((t - 0.15) / 0.35))


def timeline_pick(seq, t):
    """seq: list of (name, seconds). Returns name shown at time t."""
    acc = 0
    for name, s in seq:
        acc += s
        if t < acc:
            return name
    return seq[-1][0]


def scene_sql(c, d, t, dur, cp, phone, shots):
    caption(d, t, cp["sql_cap"])
    typing = [s["file"] for s in shots if s["scene"] == "sql"]
    ok = [s["file"] for s in shots if s["scene"] == "sqlok"][0]
    type_time = min(dur * 0.55, 3.6)
    seq = [(f, type_time / len(typing)) for f in typing] + [(ok, 99)]
    name = timeline_pick(seq, max(0, t - 0.3))
    a = ease(t / 0.45)
    y = 440 + int((1 - a) * 200)
    # gentle push-in on the result
    z = 1.0 + 0.04 * ease((t - 0.3 - type_time) / 1.2) if t > type_time else 1.0
    phone.draw(c, name, y, a, z)


def scene_term(c, d, t, dur, cp, phone, shots):
    caption(d, t, cp["term_cap"])
    seq = []
    typing_frames = sum(1 for s in shots if s["scene"] == "term")
    outs = sum(1 for s in shots if s["scene"] == "termout")
    budget = max(dur - 0.6, 3.0)
    per_type = budget * 0.55 / typing_frames
    per_out = budget * 0.45 / outs
    for s in shots:
        if s["scene"] == "term":
            seq.append((s["file"], per_type))
        elif s["scene"] == "termout":
            seq.append((s["file"], per_out))
    seq[-1] = (seq[-1][0], 99)
    name = timeline_pick(seq, max(0, t - 0.3))
    a = ease(t / 0.45)
    phone.draw(c, name, 440 + int((1 - a) * 200), a)


def scene_feats(c, d, t, dur, cp, phone, shots):
    brand(d, 560, ease(t / 0.4))
    ff = font(84)
    maxw = max(d.textlength(f, font=ff) for f in cp["feats"])
    left = (W - (140 + maxw)) / 2
    for i, f in enumerate(cp["feats"]):
        a = ease((t - 0.2 - i * 0.35) / 0.35)
        y = 860 + i * 190
        x0 = left + (1 - a) * 80
        d.ellipse((x0, y - 50, x0 + 100, y + 50), fill=GOOD + (int(255 * a),))
        d.line([(x0 + 28, y), (x0 + 45, y + 18), (x0 + 74, y - 18)], fill=(5, 46, 28, int(255 * a)), width=12, joint="curve")
        text_layer(d, (x0 + 140, y), f, ff, TEXT, a, anchor="lm")


def scene_cta(c, d, t, dur, cp, phone, shots, kind="reel"):
    big, sub = cp["cta"][kind]
    a = ease(t / 0.4)
    brand(d, 480, a)
    pulse = 1 + 0.03 * math.sin(t * 6)
    f = font(int(118 * pulse))
    text_layer(d, (W // 2, 790), big, f, TEXT, a)
    text_layer(d, (W // 2, 930), sub, font(60, "demi"), CYAN, ease((t - 0.2) / 0.4))
    # handle pill
    ha = ease((t - 0.4) / 0.4)
    hf = font(64, "bold")
    tw = d.textlength(cp["handle"], font=hf)
    d.rounded_rectangle((W / 2 - tw / 2 - 50, 1050, W / 2 + tw / 2 + 50, 1170), 60, fill=(74, 29, 63, int(255 * ha)))
    text_layer(d, (W // 2, 1110), cp["handle"], hf, PINK, ha)
    if kind == "story":
        # leave room for the link sticker; point at it
        aa = ease((t - 0.6) / 0.4)
        bob = 14 * math.sin(t * 5)
        cx, cy = W // 2, 1280 + bob
        d.polygon([(cx - 45, cy), (cx + 45, cy), (cx, cy + 55)], fill=CYAN + (int(255 * aa),))
        d.rounded_rectangle((190, 1390, W - 190, 1550), 40, outline=CYAN + (int(110 * aa),), width=4)
    else:
        ua = ease((t - 0.6) / 0.4)
        uf = mono(40)
        uw = d.textlength(URL, font=uf)
        d.rounded_rectangle((W / 2 - uw / 2 - 36, 1240, W / 2 + uw / 2 + 36, 1330), 22, fill=(5, 8, 15, int(230 * ua)), outline=CYAN + (int(160 * ua),), width=3)
        text_layer(d, (W // 2, 1285), URL, uf, CYAN, ua)


# ---------------------------------------------------------------- audio


def tts(text, voice, path):
    exe = Path(sys.executable).with_name("edge-tts")
    subprocess.run([str(exe), "--voice", voice, "--rate=+8%", "--text", text, "--write-media", str(path)], check=True, capture_output=True)


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True, check=True)
    return float(out.stdout.strip())


# ---------------------------------------------------------------- main


def render(lang, kind):
    cp = COPY[lang]
    frames_dir = ROOT / "frames" / lang
    shots = json.loads((frames_dir / "shots.json").read_text())
    phone = Phone(frames_dir)
    OUT.mkdir(exist_ok=True)
    tmp = Path(tempfile.mkdtemp(prefix="qp-promo-"))

    # Stories posted through the API can't carry a link sticker, so they point to the bio like the Reel.
    cta_kind = "reel" if kind == "story" else kind
    cta = lambda *a: scene_cta(*a, kind=cta_kind)
    if kind == "story":
        plan = [("hook", scene_hook, 2.4, None), ("sql", scene_sql, 4.6, None), ("term", scene_term, 4.2, None), ("cta", cta, 3.8, None)]
    else:
        mins = {"hook": 2.6, "sql": 6.0, "term": 6.4, "feats": 3.0, "cta": 3.4}
        vo_key = {"cta": f"cta_{kind}"}
        plan = []
        for key, fn in [("hook", scene_hook), ("sql", scene_sql), ("term", scene_term), ("feats", scene_feats), ("cta", cta)]:
            mp3 = tmp / f"{key}.mp3"
            tts(cp["vo"][vo_key.get(key, key)], VOICES[lang], mp3)
            plan.append((key, fn, max(mins[key], duration(mp3) + 0.45), mp3))

    total = sum(p[2] for p in plan)
    bg = make_bg().convert("RGBA")
    silent = tmp / "video.mp4"
    ff = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", str(silent)],
        stdin=subprocess.PIPE,
    )
    starts, acc = [], 0.0
    for key, fn, dur, _ in plan:
        starts.append(acc)
        nframes = int(round(dur * FPS))
        for i in range(nframes):
            t = i / FPS
            canvas = bg.copy()
            layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            d = ImageDraw.Draw(layer)
            fn(canvas, d, t, dur, cp, phone, shots)
            canvas.alpha_composite(layer)
            # quick fade between scenes
            fade = min(1.0, t / 0.18, (dur - t) / 0.18) if key != "hook" else min(1.0, (dur - t) / 0.18)
            if fade < 1:
                canvas = Image.blend(bg, canvas, max(0.0, fade))
            ff.stdin.write(canvas.convert("RGB").tobytes())
        acc += dur
    ff.stdin.close()
    ff.wait()

    out = OUT / f"{kind}_{lang}.mp4"
    inputs = ["-i", str(silent), "-stream_loop", "-1", "-i", str(MUSIC)]
    filters = [f"[1:a]atrim=0:{total:.2f},volume={0.35 if kind == 'story' else 0.14},afade=t=in:d=0.5,afade=t=out:st={total - 1.2:.2f}:d=1.2[m]"]
    mix = ["[m]"]
    n = 2
    for (key, _, dur, mp3), st in zip(plan, starts):
        if mp3:
            inputs += ["-i", str(mp3)]
            ms = int((st + 0.15) * 1000)
            filters.append(f"[{n}:a]adelay={ms}|{ms},volume=1.6[v{n}]")
            mix.append(f"[v{n}]")
            n += 1
    filters.append(f"{''.join(mix)}amix=inputs={len(mix)}:normalize=0,alimiter=limit=0.95[a]")
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", ";".join(filters), "-map", "0:v", "-map", "[a]",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", str(out)],
        check=True,
    )
    print(f"{out.name}: {total:.1f}s")


if __name__ == "__main__":
    langs = sys.argv[1:2] or ["es", "en"]
    kinds = sys.argv[2:3] or ["reel", "short", "story"]
    for lg in langs:
        for k in kinds:
            render(lg, k)
