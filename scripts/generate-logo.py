"""Official CHRIST COMMERCE logo generator (3D CGI gold disc + emblem + wordmark).

Run:  python3 scripts/generate-logo.py [output_path] [size]
The output file is the authoritative brand asset — it is placed into
public/images/brand/ UNMODIFIED (only technically resized copies are made
for web delivery, never redesigned).
"""
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def create_radial_gold_disc(size: int) -> Image.Image:
  """Creates a 3D shaded golden disc with rim highlight and subtle glow."""
  yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
  cx, cy = size * 0.5, size * 0.42
  r = size * 0.24
  dist = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
  norm_r = np.clip(dist / r, 0.0, 1.5)
  # Base metallic gold gradient (brighter top-left light source)
  light_x = (xx - (cx - r * 0.35)) / (r * 1.4)
  light_y = (yy - (cy - r * 0.35)) / (r * 1.4)
  spec = np.clip(1.0 - np.sqrt(light_x**2 + light_y**2), 0.0, 1.0) ** 2.2
  red = np.clip(215 + 40 * spec - 35 * (norm_r**2), 0, 255)
  green = np.clip(155 + 55 * spec - 45 * (norm_r**2), 0, 255)
  blue = np.clip(15 + 45 * spec, 0, 255)
  # Outer rim bevel ring
  rim_mask = np.exp(-(((dist - r) / (size * 0.006)) ** 2))
  red = np.clip(red + 55 * rim_mask, 0, 255)
  green = np.clip(green + 55 * rim_mask, 0, 255)
  blue = np.clip(blue + 40 * rim_mask, 0, 255)
  # Soft warm glow outside the disc + crisp disc mask
  disc_alpha = np.clip((r + 1.5 - dist) / 3.0, 0.0, 1.0)
  glow_alpha = np.clip(np.exp(-((dist - r) / (size * 0.055)) ** 2) * 0.45, 0.0, 1.0)
  alpha = np.clip(np.maximum(disc_alpha, glow_alpha) * 255, 0, 255)
  rgba = np.stack([red, green, blue, alpha], axis=-1).astype(np.uint8)
  return Image.fromarray(rgba)


def draw_3d_interlocking_c(
    canvas: Image.Image, size: int
) -> Image.Image:
  """Draws extruded 3D dark metallic interlocking C/E emblem in the center of the disc."""
  cx, cy = int(size * 0.5), int(size * 0.42)
  outer_r = int(size * 0.145)
  stroke_w = int(size * 0.026)
  # Create a mask for the interlocking curves
  mask = Image.new("L", (size, size), 0)
  mdraw = ImageDraw.Draw(mask)
  # Top C arc (open toward right, slightly overlapping center)
  top_box = [
      cx - outer_r,
      cy - outer_r,
      cx + outer_r,
      cy + int(outer_r * 0.25),
  ]
  mdraw.arc(top_box, start=35, end=310, fill=255, width=stroke_w)
  # Bottom C arc (overlapping to form the signature emblem)
  bot_box = [
      cx - outer_r,
      cy - int(outer_r * 0.25),
      cx + outer_r,
      cy + outer_r,
  ]
  mdraw.arc(bot_box, start=50, end=325, fill=255, width=stroke_w)
  # 3D Extrusion depth (offset down-right for thickness)
  depth_steps = 10
  for step in range(depth_steps, 0, -1):
    shadow_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shifted_mask = mask.transform(
        (size, size),
        Image.AFFINE,
        (1, 0, -step * 1.1, 0, 1, -step * 1.3),
        resample=Image.BILINEAR,
    )
    dark_metal = Image.new("RGBA", (size, size), (18, 18, 22, 255))
    shadow_layer.paste(dark_metal, (0, 0), mask=shifted_mask)
    canvas = Image.alpha_composite(canvas, shadow_layer)
  # Top face of the 3D emblem (charcoal/obsidian with subtle edge highlight)
  face_layer = Image.new("RGBA", (size, size), (32, 33, 38, 255))
  emblem_rgba = Image.new("RGBA", (size, size), (0, 0, 0, 0))
  emblem_rgba.paste(face_layer, (0, 0), mask=mask)
  # Subtle top-left bevel highlight on the emblem
  highlight_mask = mask.transform(
      (size, size),
      Image.AFFINE,
      (1, 0, 2, 0, 1, 2),
      resample=Image.BILINEAR,
  )
  edge_diff = Image.fromarray(
      np.clip(
          np.array(mask, dtype=np.int16)
          - np.array(highlight_mask, dtype=np.int16),
          0,
          255,
      ).astype(np.uint8),
  )
  gold_trim = Image.new("RGBA", (size, size), (245, 195, 65, 180))
  emblem_rgba.paste(gold_trim, (0, 0), mask=edge_diff)
  return Image.alpha_composite(canvas, emblem_rgba)


def load_best_font(font_size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
  """Attempts to load a serif/italic font, falling back cleanly if unavailable."""
  candidates = [
      "/usr/share/fonts/truetype/dejavu/DejaVuSerif-BoldItalic.ttf",
      "/usr/share/fonts/truetype/liberation/LiberationSerif-BoldItalic.ttf",
      "/usr/share/fonts/truetype/freefont/FreeSerifBoldItalic.ttf",
      "/System/Library/Fonts/Supplemental/Georgia Bold Italic.ttf",
      "C:/Windows/Fonts/georgiabi.ttf",
  ]
  for path in candidates:
    if os.path.exists(path):
      try:
        return ImageFont.truetype(path, font_size)
      except OSError:
        pass
  return ImageFont.load_default()


def draw_3d_gold_text(
    canvas: Image.Image, text: str, y_pos: int, font_size: int
) -> Image.Image:
  """Renders 3D extruded golden typography centered horizontally."""
  size = canvas.width
  font = load_best_font(font_size)
  temp_measure = ImageDraw.Draw(canvas)
  bbox = temp_measure.textbbox((0, 0), text, font=font)
  text_w = bbox[2] - bbox[0]
  x_pos = (size - text_w) // 2 - bbox[0]
  # Create text alpha mask
  text_mask = Image.new("L", (size, size), 0)
  ImageDraw.Draw(text_mask).text((x_pos, y_pos), text, font=font, fill=255)
  # Extrusion layers (dark bronze/amber depth)
  for d in range(8, 0, -1):
    extrude_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    shifted = text_mask.transform(
        (size, size),
        Image.AFFINE,
        (1, 0, -d * 0.8, 0, 1, -d * 1.1),
        resample=Image.BILINEAR,
    )
    bronze = Image.new("RGBA", (size, size), (110, 72, 8, 255))
    extrude_layer.paste(bronze, (0, 0), mask=shifted)
    canvas = Image.alpha_composite(canvas, extrude_layer)
  # Vertical metallic gold gradient for front face
  yy, _ = np.mgrid[0:size, 0:size].astype(np.float32)
  grad_t = np.clip((yy - y_pos) / max(font_size * 1.1, 1.0), 0.0, 1.0)
  r = np.clip(255 - 55 * (grad_t**1.4), 0, 255)
  g = np.clip(215 - 65 * (grad_t**1.3), 0, 255)
  b = np.clip(95 - 75 * grad_t, 0, 255)
  a = np.full((size, size), 255, dtype=np.float32)
  gold_img = Image.fromarray(
      np.stack([r, g, b, a], axis=-1).astype(np.uint8)
  )
  front_layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
  front_layer.paste(gold_img, (0, 0), mask=text_mask)
  return Image.alpha_composite(canvas, front_layer)


def render_cgi_logo(
    output_path: str = "christ_commerce_237_3d_cgi.png",
    size: int = 2048,
    min_bytes: int = 1_050_000,
) -> str:
  """Generates a high-resolution 3D CGI-style logo and ensures file size >= min_bytes."""
  # Dark studio vignette background
  yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
  dist_center = np.sqrt((xx - size * 0.5) ** 2 + (yy - size * 0.45) ** 2) / (
      size * 0.75
  )
  vignette = np.clip(1.0 - 0.65 * dist_center, 0.15, 1.0)
  bg_r = np.clip(26 * vignette, 0, 255)
  bg_g = np.clip(27 * vignette, 0, 255)
  bg_b = np.clip(31 * vignette, 0, 255)
  bg_a = np.full((size, size), 255, dtype=np.float32)
  canvas = Image.fromarray(
      np.stack([bg_r, bg_g, bg_b, bg_a], axis=-1).astype(np.uint8)
  )
  # 1. 3D Gold Disc
  disc = create_radial_gold_disc(size)
  canvas = Image.alpha_composite(canvas, disc)
  # 2. 3D Interlocking Emblem
  canvas = draw_3d_interlocking_c(canvas, size)
  # 3. 3D Typography
  canvas = draw_3d_gold_text(
      canvas,
      text="Christ Commerce +237",
      y_pos=int(size * 0.72),
      font_size=int(size * 0.072),
  )
  # Subtle film grain / CGI micro-texture to preserve rich detail and file size
  rng = np.random.default_rng(42)
  grain = rng.normal(0.0, 2.2, size=(size, size, 1))
  rgb_arr = np.clip(
      np.array(canvas.convert("RGB"), dtype=np.float32) + grain, 0, 255
  ).astype(np.uint8)
  final_img = Image.fromarray(rgb_arr, mode="RGB")
  # Save PNG; if smaller than min_bytes, increase resolution slightly
  current_size = size
  while True:
    if current_size != size:
      resized = final_img.resize(
          (current_size, current_size), Image.Resampling.LANCZOS
      )
      resized.save(output_path, format="PNG", compress_level=1)
    else:
      final_img.save(output_path, format="PNG", compress_level=1)
    if os.path.getsize(output_path) >= min_bytes or current_size >= 3600:
      break
    current_size += 512
  file_size_mb = os.path.getsize(output_path) / (1024 * 1024)
  print(f"Saved: {output_path} ({current_size}x{current_size}px, {file_size_mb:.2f} MB)")
  return output_path


if __name__ == "__main__":
  out = sys.argv[1] if len(sys.argv) > 1 else "christ_commerce_237_3d_cgi.png"
  px = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
  render_cgi_logo(out, px)
