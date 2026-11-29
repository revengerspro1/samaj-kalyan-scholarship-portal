import os
from PIL import Image, ImageDraw

ext_dir = r"C:\Users\ansh9\.gemini\antigravity\scratch\samaj-kalyan-scholarship-portal\chrome-extension"
os.makedirs(ext_dir, exist_ok=True)

def create_icon(size, filename):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    
    # Outer circle with gradient-like look
    margin = int(size * 0.05)
    draw.rounded_rectangle([margin, margin, size - margin, size - margin], radius=int(size * 0.25), fill="#4f46e5", outline="#818cf8", width=max(1, int(size * 0.04)))
    
    # Inner star or bolt
    center = size / 2
    # Draw simple graduation cap shape
    w = size * 0.35
    h = size * 0.18
    # Cap diamond
    top = (center, center - h * 1.2)
    right = (center + w, center - h * 0.2)
    bottom = (center, center + h * 0.8)
    left = (center - w, center - h * 0.2)
    draw.polygon([top, right, bottom, left], fill="#facc15")
    
    # Cap base
    draw.chord([center - w * 0.6, center - h * 0.2, center + w * 0.6, center + h * 1.4], start=0, end=180, fill="#f59e0b")
    
    img.save(os.path.join(ext_dir, filename), "PNG")
    print(f"Created {filename} ({size}x{size})")

create_icon(16, "icon16.png")
create_icon(48, "icon48.png")
create_icon(128, "icon128.png")
create_icon(128, "icon.png")
