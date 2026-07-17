#!/usr/bin/env python3
"""
PABLO "Cold Chain" Film — Seedance 2.0 via WaveSpeedAI
======================================================
5-clip fresh-frozen process film for buypablo.com homepage.

Usage:
  # Cannabis content filter test ($0.60) — ALREADY PASSED
  python cold_chain_film.py --test-filter

  # Test single clip at 480p (uses ~$0.60)
  python cold_chain_film.py --clip 4 --phase test

  # Test all clips at 480p (~$2.40)
  python cold_chain_film.py --phase test

  # Generate final clips at 1080p (~$7.20)
  python cold_chain_film.py --phase final

  # Print prompts only, no API calls
  python cold_chain_film.py --dry-run

Requires: WAVESPEED_API_KEY in environment
"""

import os
import sys
import json
import time
import argparse
import urllib.request
import urllib.error
from pathlib import Path

API_KEY = os.environ.get("WAVESPEED_API_KEY")
API_BASE = "https://api.wavespeed.ai/api/v3"
OUTPUT_DIR = Path(__file__).parent.parent / "output" / "cold-chain"

# ─── CLIP DEFINITIONS ───────────────────────────────────────────────

CLIPS = {
    1: {
        "name": "the-field-cold",
        "title": "The Field, Cold",
        "type": "text-to-video",
        "duration": 5,
        "prompt": (
            "Wide aerial tracking shot moving low and fast through rows of tall, "
            "mature flowering botanical plants on a crisp cold morning. Bright "
            "natural daylight with cool blue undertones. Visible breath-like mist "
            "rising from the canopy. Morning frost on leaves catching sunlight as "
            "tiny prismatic sparkles. The sky is pale and cold, the foliage is vivid "
            "green with frost-white edges. Camera moves with purpose and urgency, "
            "tracking forward steadily like it's following something. Sharp focus, "
            "high contrast, well-lit. No people visible. The overall image is bright "
            "and crisp, not dark or moody."
        ),
        "camera": "Drone tracking shot, low altitude, steady forward movement",
        "lighting": "Pre-dawn cold light, deep blue shadows, frost highlights",
        "aspect_ratio": "16:9",
    },

    2: {
        "name": "the-cut-sharp",
        "title": "The Cut, Sharp",
        "type": "text-to-video",
        "duration": 5,
        "prompt": (
            "Extreme macro close-up: a gloved hand operates sharp pruning shears, "
            "cutting through a thick botanical stem in one decisive motion. Motion "
            "blur on the cutting action. Immediate hard rack focus to the fresh "
            "cross-section of the stem revealing glistening amber resin inside. "
            "Crystalline trichome structures on the surrounding flower catch light "
            "like tiny glass spheres. High contrast treatment — cool whites, deep "
            "cobalt blue shadows (#0047BB), one warm pinprick of amber-gold light "
            "from the exposed resin. Forensic and precise, like watching a "
            "watchmaker open a movement. Shallow depth of field, bokeh in cobalt "
            "blue. The hand is anonymous — gloved, no skin or face visible."
        ),
        "camera": "Macro lens, hard rack focus, fast cut",
        "lighting": "Cool clinical light with warm amber accent from resin",
        "aspect_ratio": "16:9",
    },

    # Clip 3 is REAL FOOTAGE — shot on phone at Saratoga
    # Not included in AI generation pipeline

    4: {
        "name": "the-freeze-sealed",
        "title": "The Freeze, Sealed",
        "type": "text-to-video",
        "duration": 5,
        "prompt": (
            "Slow motion: fresh herbaceous plant material with frost-coated leaves "
            "and crystalline surface structures dropping into a stainless steel "
            "chest cooler. The moment of contact — ice crystals form instantly on "
            "the plant surface, spreading in real-time like frost crawling across "
            "glass. The interior of the cooler is lit in deep saturated cobalt "
            "blue (#0047BB), making the frozen plant material glow blue-white. "
            "The lid closes with weight and finality. Inside: the plant matter "
            "goes perfectly still, encased in crystalline frost, suspended in "
            "time. Triumphant, not somber. The blue light is rich and electric, "
            "not cold-sad. Shallow depth of field on the frost formation."
        ),
        "camera": "Medium to macro, slow motion on frost formation, static on lid close",
        "lighting": "Deep cobalt blue (#0047BB) interior glow, frost catching white highlights",
        "aspect_ratio": "16:9",
    },

    5: {
        "name": "the-cart-alive",
        "title": "The Cart, Alive",
        "type": "image-to-video",
        "duration": 5,
        "image_path": "assets/images/pablo_aio_live_resin_sour_diesel_ny.jpeg",
        "prompt": (
            "Slow cinematic push-in on this product packaging. The golden amber "
            "liquid inside the glass cartridge catches light and appears to move "
            "subtly, alive. Fine condensation beads form on the outside of the "
            "glass surface — the same frost-to-condensation visual we've been "
            "following. Background is deep cobalt blue (#0047BB), studio-lit. "
            "The product slowly rotates 15 degrees during the push-in. Lighting "
            "is precise — one key light creating a clean highlight along the "
            "glass, the amber resin glowing warm against the cold blue "
            "background. Macro detail on the condensation droplets. Premium "
            "product photography in motion."
        ),
        "camera": "Slow push-in with subtle rotation, macro focus on condensation",
        "lighting": "Studio key light, cobalt blue background, warm amber resin glow",
        "aspect_ratio": "16:9",
    },
}

# ─── PHASE CONFIGS ───────────────────────────────────────────────────

PHASES = {
    "test": {
        "resolution": "480p",
        "description": "Prompt validation — cheap iterations to nail the look",
    },
    "final": {
        "resolution": "1080p",
        "description": "Final production — full quality for the website",
    },
}

# ─── CANNABIS FILTER TEST ────────────────────────────────────────────

FILTER_TEST_PROMPT = (
    "Close-up of a frosted green botanical flower with visible crystalline "
    "trichome structures, covered in morning frost. Deep cobalt blue lighting. "
    "The plant is freshly harvested and glistening. Macro photography, shallow "
    "depth of field, cinematic."
)

# ─── API FUNCTIONS ───────────────────────────────────────────────────


def api_request(endpoint, payload):
    """Make a request to WaveSpeedAI API."""
    url = f"{API_BASE}/{endpoint}"
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={
            "Authorization": f"Bearer {API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8") if e.fp else ""
        print(f"API error {e.code}: {body}")
        raise


def submit_text_to_video(prompt, duration=5, resolution="480p", aspect_ratio="16:9"):
    """Submit a text-to-video generation job."""
    payload = {
        "prompt": prompt,
        "duration": duration,
        "resolution": resolution,
        "aspect_ratio": aspect_ratio,
    }
    return api_request("bytedance/seedance-2.0/text-to-video", payload)


def submit_image_to_video(prompt, image_url, duration=5, resolution="480p", aspect_ratio="16:9"):
    """Submit an image-to-video generation job. image_url must be a public URL."""
    payload = {
        "prompt": prompt,
        "image": image_url,
        "duration": duration,
        "resolution": resolution,
        "aspect_ratio": aspect_ratio,
    }
    return api_request("bytedance/seedance-2.0/image-to-video", payload)


def poll_status(request_id, max_wait=300):
    """Poll for job completion. Returns the output URL."""
    url = f"{API_BASE}/predictions/{request_id}/result"
    headers = {"Authorization": f"Bearer {API_KEY}"}

    start = time.time()
    while time.time() - start < max_wait:
        req = urllib.request.Request(url, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                result = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code == 404:
                elapsed = int(time.time() - start)
                print(f"  [{elapsed}s] Waiting for task...   ", end="\r")
                time.sleep(5)
                continue
            raise

        data = result.get("data", result)
        status = data.get("status", "")

        if status == "completed":
            outputs = data.get("outputs", [])
            if outputs:
                print()  # clear the \r line
                return outputs[0]
            print(f"\n  Completed but no outputs: {json.dumps(result, indent=2)}")
            return None
        elif status == "failed":
            error = data.get("error", "Unknown error")
            print(f"\n  FAILED: {error}")
            return None
        elif status in ("processing", "queued", "starting", "created"):
            elapsed = int(time.time() - start)
            print(f"  [{elapsed}s] Status: {status}...   ", end="\r")
            time.sleep(5)
        else:
            print(f"\n  Unknown status: {status}")
            time.sleep(5)

    print(f"\n  Timed out after {max_wait}s")
    return None


def download_video(url, output_path):
    """Download the generated video."""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    urllib.request.urlretrieve(url, str(output_path))
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"  Saved: {output_path} ({size_mb:.1f} MB)")


# ─── MAIN ────────────────────────────────────────────────────────────


def generate_clip(clip_num, phase="test"):
    """Generate a single clip."""
    clip = CLIPS[clip_num]
    config = PHASES[phase]
    resolution = config["resolution"]

    print(f"\n{'='*60}")
    print(f"CLIP {clip_num}: {clip['title']}")
    print(f"Phase: {phase} ({resolution})")
    print(f"Type: {clip['type']}")
    print(f"{'='*60}")

    if clip["type"] == "text-to-video":
        result = submit_text_to_video(
            prompt=clip["prompt"],
            duration=clip["duration"],
            resolution=resolution,
            aspect_ratio=clip["aspect_ratio"],
        )
    elif clip["type"] == "image-to-video":
        image_url = f"https://buypablo.com/{clip['image_path']}"
        print(f"  Input image: {image_url}")
        result = submit_image_to_video(
            prompt=clip["prompt"],
            image_url=image_url,
            duration=clip["duration"],
            resolution=resolution,
            aspect_ratio=clip["aspect_ratio"],
        )
    else:
        print(f"  Unknown type: {clip['type']}")
        return None

    data = result.get("data", result)
    request_id = data.get("id")
    if not request_id:
        print(f"  No request ID in response: {json.dumps(result, indent=2)}")
        return None

    print(f"  Job submitted: {request_id}")
    print(f"  Polling for completion...")

    video_url = poll_status(request_id)
    if not video_url:
        return None

    output_path = OUTPUT_DIR / phase / f"clip{clip_num}_{clip['name']}_{resolution}.mp4"
    download_video(video_url, output_path)
    return output_path


def test_cannabis_filter():
    """Test if Seedance blocks botanical/cannabis-adjacent content."""
    print("\n" + "=" * 60)
    print("CANNABIS CONTENT FILTER TEST")
    print("Testing with botanical trichome prompt at 480p ($0.60)")
    print("=" * 60)

    result = submit_text_to_video(
        prompt=FILTER_TEST_PROMPT,
        duration=5,
        resolution="480p",
        aspect_ratio="16:9",
    )

    data = result.get("data", result)
    request_id = data.get("id")
    if not request_id:
        print(f"  Submission failed: {json.dumps(result, indent=2)}")
        print("\n  RESULT: Could not determine — check response above")
        return

    print(f"  Job submitted: {request_id}")
    print(f"  Polling for completion...")
    video_url = poll_status(request_id, max_wait=180)

    if video_url:
        output_path = OUTPUT_DIR / "filter-test" / "cannabis_filter_test_480p.mp4"
        download_video(video_url, output_path)
        print("\n  RESULT: PASSED — botanical content NOT blocked")
        print("  Next: top up credits, then run --phase test")
    else:
        print("\n  RESULT: BLOCKED or FAILED — check error above")
        print("  May need to adjust prompt language")


def print_cost_estimate(phase, clips_to_generate):
    """Print cost estimate before generating."""
    config = PHASES[phase]
    per_clip = {"480p": 0.60, "720p": 1.20, "1080p": 1.80}
    cost = per_clip[config["resolution"]]
    total = cost * len(clips_to_generate)
    print(f"\nCost estimate: {len(clips_to_generate)} clips x ${cost:.2f} = ${total:.2f}")
    print(f"Resolution: {config['resolution']}")
    print(f"Clips: {', '.join(str(c) for c in clips_to_generate)}")


def main():
    parser = argparse.ArgumentParser(description="PABLO Cold Chain Film Generator")
    parser.add_argument("--clip", type=int, choices=[1, 2, 4, 5], help="Generate specific clip")
    parser.add_argument("--phase", choices=["test", "final"], default="test", help="test=480p, final=1080p")
    parser.add_argument("--test-filter", action="store_true", help="Test cannabis content filter")
    parser.add_argument("--dry-run", action="store_true", help="Print prompts without generating")
    args = parser.parse_args()

    if not API_KEY and not args.dry_run:
        print("ERROR: Set WAVESPEED_API_KEY environment variable")
        print("  1. Sign up at wavespeed.ai")
        print("  2. Get key at wavespeed.ai/accesskey")
        print("  3. export WAVESPEED_API_KEY=your_key_here")
        sys.exit(1)

    if args.test_filter:
        test_cannabis_filter()
        return

    clips_to_generate = [args.clip] if args.clip else [1, 2, 4, 5]

    if args.dry_run:
        print("\n" + "=" * 60)
        print("COLD CHAIN FILM — DRY RUN (prompts only)")
        print("=" * 60)
        for num in clips_to_generate:
            clip = CLIPS[num]
            print(f"\n--- CLIP {num}: {clip['title']} ---")
            print(f"Type: {clip['type']}")
            print(f"Duration: {clip['duration']}s")
            print(f"Camera: {clip['camera']}")
            print(f"Lighting: {clip['lighting']}")
            if clip["type"] == "image-to-video":
                print(f"Input image: {clip['image_path']}")
            print(f"\nPROMPT:\n{clip['prompt']}")
        return

    print_cost_estimate(args.phase, clips_to_generate)
    print("\nGenerating...\n")

    results = {}
    for num in clips_to_generate:
        path = generate_clip(num, args.phase)
        results[num] = path

    print("\n" + "=" * 60)
    print("GENERATION COMPLETE")
    print("=" * 60)
    for num, path in results.items():
        status = f"  {path}" if path else "  FAILED"
        print(f"  Clip {num}: {status}")

    failed = [n for n, p in results.items() if p is None]
    if failed:
        print(f"\n  {len(failed)} clip(s) failed. Re-run with --clip {failed[0]} to retry.")

    print(f"\n  Output directory: {OUTPUT_DIR / args.phase}")
    print(f"\n  Next steps:")
    if args.phase == "test":
        print(f"    1. Review 480p clips in {OUTPUT_DIR / 'test'}")
        print(f"    2. Adjust prompts if needed (edit CLIPS dict above)")
        print(f"    3. Run: python cold_chain_film.py --phase final")
    else:
        print(f"    1. Import clips into DaVinci Resolve")
        print(f"    2. Color grade to PABLO cobalt (#0047BB)")
        print(f"    3. Add Clip 3 (real footage from Saratoga)")
        print(f"    4. Sound design: silence -> footsteps -> freezer hum -> held tone")
        print(f"    5. Export as web-optimized MP4 (H.264, ~8 Mbps)")


if __name__ == "__main__":
    main()
