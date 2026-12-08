from PIL import Image, ImageChops, ImageDraw, ImageFont

FONT = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
PURPLE = (108, 0, 245, 255)
WHITE = (255, 255, 255, 255)
WEDGE = (234, 231, 242, 255)


def render(size: int) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), PURPLE)
    square = Image.new("L", (size, size), 0)
    circle = Image.new("L", (size, size), 0)
    side = int(size * 0.34)
    left = int(size * 0.18)
    top = int(size * 0.14)
    ImageDraw.Draw(square).rectangle((left, top, left + side, top + side), fill=255)
    radius = side // 2
    cx = left + side
    cy = top + side
    ImageDraw.Draw(circle).ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=255)
    union = ImageChops.lighter(square, circle)
    overlap = ImageChops.multiply(square, circle)
    mark = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    mark.paste(Image.new("RGBA", (size, size), WHITE), mask=union)
    mark.paste(Image.new("RGBA", (size, size), WEDGE), mask=overlap)
    canvas.alpha_composite(mark)
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(FONT, int(size * 0.16))
    text = "byte"
    box = draw.textbbox((0, 0), text, font=font)
    width = box[2] - box[0]
    draw.text(((size - width) / 2, int(size * 0.68)), text, font=font, fill=WHITE)
    return canvas.convert("RGB")


if __name__ == "__main__":
    targets = {
        180: ["public/apple-touch-icon.png", "public/icon-180.png", "public/__grok/icon-180.png"],
        192: ["public/icon-192.png"],
        512: ["public/icon-512.png"],
    }
    for size, paths in targets.items():
        image = render(size)
        for path in paths:
            image.save(path, "PNG")
