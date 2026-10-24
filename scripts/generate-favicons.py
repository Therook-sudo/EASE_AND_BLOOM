import os
from PIL import Image

logo_png_path = os.path.join("apps", "web", "public", "logo", "Ease and Bloom Colored.png")
public_dir = os.path.join("apps", "web", "public")
icons_dir = os.path.join(public_dir, "icons")
os.makedirs(icons_dir, exist_ok=True)

img = Image.open(logo_png_path).convert("RGBA")
print(f"Original image size: {img.size}")

# Find bounding box of non-transparent pixels
bbox = img.getbbox()
print(f"Non-transparent bbox: {bbox}")

# The flower is on the left side of the artwork
# In SVG: flower X was 509 to 788, Y was 844 to 1146 (out of 2000x2000)
# Let's crop the flower with small breathing room: X: 490 to 810, Y: 835 to 1155
flower_box = (490, 835, 810, 1155)
flower_img = img.crop(flower_box)
actual_flower_bbox = flower_img.getbbox()
print(f"Actual flower bbox in crop: {actual_flower_bbox}")

if actual_flower_bbox:
    # Make square with nice padding
    fl_w = actual_flower_bbox[2] - actual_flower_bbox[0]
    fl_h = actual_flower_bbox[3] - actual_flower_bbox[1]
    side = max(fl_w, fl_h)
    padding = int(side * 0.1)
    sq_size = side + (padding * 2)
    
    sq_img = Image.new("RGBA", (sq_size, sq_size), (0, 0, 0, 0))
    paste_x = padding + (side - fl_w) // 2
    paste_y = padding + (side - fl_h) // 2
    
    cropped_flower = flower_img.crop(actual_flower_bbox)
    sq_img.paste(cropped_flower, (paste_x, paste_y), cropped_flower)
    
    # Save flower emblem PNG
    sq_img.save(os.path.join(public_dir, "logo-flower.png"), "PNG")
    sq_img.save(os.path.join(public_dir, "apple-touch-icon.png"), "PNG")
    
    # Generate PWA icons
    icon_192 = sq_img.resize((192, 192), Image.Resampling.LANCZOS)
    icon_192.save(os.path.join(icons_dir, "icon-192x192.png"), "PNG")
    
    icon_512 = sq_img.resize((512, 512), Image.Resampling.LANCZOS)
    icon_512.save(os.path.join(icons_dir, "icon-512x512.png"), "PNG")
    
    # Generate favicon.ico (multi-size: 16, 32, 48)
    sq_img.save(
        os.path.join(public_dir, "favicon.ico"),
        format="ICO",
        sizes=[(16, 16), (32, 32), (48, 48)]
    )
    print("SUCCESS: Generated favicon.ico, apple-touch-icon.png, and PWA icons!")

# Also let's crop the horizontal logo tightly without the giant empty 2000x2000 borders!
if bbox:
    padding = 20
    crop_x1 = max(0, bbox[0] - padding)
    crop_y1 = max(0, bbox[1] - padding)
    crop_x2 = min(img.width, bbox[2] + padding)
    crop_y2 = min(img.height, bbox[3] + padding)
    tight_logo = img.crop((crop_x1, crop_y1, crop_x2, crop_y2))
    tight_logo.save(os.path.join(public_dir, "logo.png"), "PNG")
    tight_logo.save(os.path.join(public_dir, "logo", "logo-colored.png"), "PNG")
    print(f"SUCCESS: Saved tight logo.png ({tight_logo.size})")

# Also do tight crop for dark mode logo (White text)
white_png_path = os.path.join("apps", "web", "public", "logo", "Ease and Bloom Logo White.png")
if os.path.exists(white_png_path):
    white_img = Image.open(white_png_path).convert("RGBA")
    w_bbox = white_img.getbbox()
    if w_bbox:
        padding = 20
        wx1 = max(0, w_bbox[0] - padding)
        wy1 = max(0, w_bbox[1] - padding)
        wx2 = min(white_img.width, w_bbox[2] + padding)
        wy2 = min(white_img.height, w_bbox[3] + padding)
        tight_white = white_img.crop((wx1, wy1, wx2, wy2))
        tight_white.save(os.path.join(public_dir, "logo-dark.png"), "PNG")
        tight_white.save(os.path.join(public_dir, "logo", "logo-white.png"), "PNG")
        print(f"SUCCESS: Saved tight logo-dark.png ({tight_white.size})")
