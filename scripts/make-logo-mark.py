"""Derives the coin-only brand mark from the official logo artwork.

Uses the same disc + emblem algorithm as scripts/generate-logo.py, but:
  - transparent background (no black studio backdrop),
  - no "Christ Commerce +237" wordmark (the site renders its own wordmark),
  - a slightly larger disc (diameter 0.60 x size instead of 0.48 x size).

Run:  python3 scripts/make-logo-mark.py [output_path] [size]
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

R_FRac = 0.30
CY_FRac = 0.50
EMBLEM_R_FRAC = 0.180
STROKE_FRAC = 0.033


def create_transparent_gold_disc(size: int) -> Image.Image:
  yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
  cx, cy = size * 0.5, size * CY_FRac
  r = size * R_FRac
  dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
  norm_r = np.clip(dist / r, 0.0, 1.5)
  light_x = (xx - (cx - r * 0.35)) / (r * 1.4)
  light_y = (yy - (cy - r * 0.35)) / (r * 1.4)
  spec = np.clip(1.0 - np.sqrt(light_x**2 + light_y**2), 0.0, 1.0) ** 2.2
  red = np.clip(215 + 40 * spec - 35 * (norm_r**2), 0, 255)
  green = np.clip(155 + 55 * spec - 45 * (norm_r**2), 0, 255)
  blue = np.clip(15 + 45 * spec, 0, 255)
  rim_mask = np.exp(-(((dist - r) / (size * 0.006)) ** 2))
  red = np.clip(red + 55 * rim_mask, 0, 255)
  green = np.clip(green + 55 * rim_mask, 0, 255)
  blue = np.clip(blue + 40 * rim_mask, 0, 255)
  disc_alpha = np.clip((r + 1.5 - dist) / 3.0, 0.0, 1.0)
  glow_alpha = np.clip(np.exp(-((dist - r) / (size * 0.055)) ** 2) * 0.45, 0.0, 1.0)
  alpha = np.clip(np.maximum(disc_alpha, glow_alpha) * 255, 0, 255)
  rgba = np.stack([red, green, blue, alpha], axis=-1).astype(np.uint8)
  return Image.fromarray(rgba)


def draw_3d_interlocking_c(canvas: Image.Image, size: int) -> Image.Image:
  cx, cy = int(size * 0.5), int(size * CY_FRac)
  outer_r = int(size * EMBLEM_R_FRAC)
  stroke_w = int(size * STROKE_FRAC)
  mask = Image.new("L", (size, size), 0)
  mdraw = ImageDraw.Draw(mask)
  top_box = [cx - outer_r, cy - outer_r, cx + outer_r, cy + int(outer_r * 0.25)]
  mdraw.arc(top_box, start=35, end=310, fill=255, width=stroke_w)
  bot_box = [cx - outer_r, cy - int(outer_r * 0.25), cx + outer_r, cy + outer_r]
  mdraw.arc(bot_box, start=50, end=325, fill=255, width=stroke_w)
  depth_steps = 10
  for step in range(depth_steps, 0, -1):
    shadow_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shifted_mask = mask.transform(
        (size, size), Image.AFFINE, (1, 0, -step * 1.1, 0, 1, -step * 1.3),
        resample=Image.BILINEAR)
    dark_metal = Image.new("RGBA", (size, size), (18, 18, 22, 255))
    shadow_layer.paste(dark_metal, (0, 0), mask=shifted_mask)
    canvas = Image.alpha_composite(canvas, shadow_layer)
  face_layer = Image.new("RGBA", (size, size), (32, 33, 38, 255))
  emblem_rgba = Image.new("RGBA", (size, size), (0, 0, 0, 0))
  emblem_rgba.paste(face_layer, (0, 0), mask=mask)
  highlight_mask = mask.transform(
      (size, size), Image.AFFINE, (1, 0, 2, 0, 1, 2), resample=Image.BILINEAR)
  edge_diff = Image.fromarray(
      np.clip(np.array(mask, dtype=np.int16) - np.array(highlight_mask, dtype=np.int16), 0, 255).astype(np.uint8))
  gold_trim = Image.new("RGBA", (size, size), (245, 195, 65, 180))
  emblem_rgba.paste(gold_trim, (0, 0), mask=edge_diff)
  return Image.alpha_composite(canvas, emblem_rgba)


def main() -> None:
  out = sys.argv[1] if len(sys.argv) > 1 else "christ-commerce-mark.png"
  size = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
  canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
  canvas = Image.alpha_composite(canvas, create_transparent_gold_disc(size))
  canvas = draw_3d_interlocking_c(canvas, size)
  # Subtle grain on opaque pixels only, to keep the CGI finish.
  rng = np.random.default_rng(42)
  arr = np.array(canvas)
  grain = rng.normal(0.0, 2.2, size=(size, size, 1))
  opaque = arr[..., 3:4] > 0
  arr[..., :3] = np.clip(arr[..., :3].astype(np.float32) + grain * opaque, 0, 255).astype(np.uint8)
  Image.fromarray(arr).save(out, format="PNG")
  print(f"Saved: {out} ({size}x{size}px, {os.path.getsize(out) / 1024:.0f} KB)")


if __name__ == "__main__":
  main()
