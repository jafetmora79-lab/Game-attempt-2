"""The terminal mail's sender pictures, from the PixelLab variants picked below (assets/source/pixellab/mail/, made by tools/pl_portrait.py).
Writes assets/ui/mail_faces.png: a 32 px column per sender (voss, mara, pit, lab, drone), 32 px pictures on top, 18 px ones below.
python tools/build_mail_faces.py   (run from the repo root)"""
from PIL import Image, ImageEnhance

# sender: (variant, pixels trimmed off each edge of the 64 px original: the drone and Voss came with a border)
PICK = [('voss', 12, 4), ('mara', 4, 1), ('pit', 3, 2), ('lab', 9, 3), ('drone', 3, 5)]


def small(im, size):
    out = im.resize((size, size), Image.LANCZOS)
    return ImageEnhance.Sharpness(ImageEnhance.Contrast(out).enhance(1.06)).enhance(1.6)


def main():
    sheet = Image.new('RGBA', (32 * len(PICK), 32 + 18))
    for i, (name, variant, trim) in enumerate(PICK):
        im = Image.open('assets/source/pixellab/mail/%s_%d.png' % (name, variant)).convert('RGB').crop((trim, trim, 64 - trim, 64 - trim))
        sheet.paste(small(im, 32), (i * 32, 0))
        sheet.paste(small(im, 18), (i * 32, 32))
    sheet.save('assets/ui/mail_faces.png', optimize=True)
    print('assets/ui/mail_faces.png', sheet.size)


if __name__ == '__main__':
    main()
