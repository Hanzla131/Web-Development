import os
import shutil
import qrcode

from urllib.parse import quote

from PIL import Image, ImageDraw, ImageFont, ImageFilter


# ============================================================
# HANZLA — FINAL PREMIUM QR COLLECTION
# ============================================================


# ============================================================
# INFORMATION
# ============================================================

NAME = "HANZLA NADEEM"

PORTFOLIO = "https://hanzlaportfolio131.netlify.app/"
GITHUB = "https://github.com/Hanzla131"

EMAIL = "hanzlanadeem@gmail.com"

# EXACT INTERNATIONAL NUMBER
PHONE = "+923377868200"


# ============================================================
# OUTPUT FOLDER
# ============================================================

OUTPUT_FOLDER = "Hanzla_QR"


# ============================================================
# DELETE OLD FILES
# ============================================================

if os.path.exists(OUTPUT_FOLDER):
    shutil.rmtree(OUTPUT_FOLDER)

os.makedirs(OUTPUT_FOLDER)


# ============================================================
# COLORS
# ============================================================

BACKGROUND = "#020617"
CARD = "#0B1220"

CYAN = "#38BDF8"
CYAN_SOFT = "#7DD3FC"

WHITE = "#F8FAFC"
GRAY = "#94A3B8"

QR_DARK = "#020617"
QR_LIGHT = "#FFFFFF"

LINE = "#1E293B"


# ============================================================
# CARD SIZE
# ============================================================

WIDTH = 1100
HEIGHT = 1300

QR_SIZE = 800


# ============================================================
# FONTS
# ============================================================

def get_font(size, bold=False):

    if bold:

        paths = [
            "C:/Windows/Fonts/arialbd.ttf",
            "C:/Windows/Fonts/segoeuib.ttf"
        ]

    else:

        paths = [
            "C:/Windows/Fonts/arial.ttf",
            "C:/Windows/Fonts/segoeui.ttf"
        ]

    for path in paths:

        if os.path.exists(path):

            return ImageFont.truetype(
                path,
                size
            )

    return ImageFont.load_default()


FONT_LOGO = get_font(52, True)

FONT_SUBTITLE = get_font(21)

FONT_TITLE = get_font(34, True)

FONT_H = get_font(29, True)

FONT_NAME = get_font(24, True)

FONT_SMALL = get_font(19)


# ============================================================
# CENTER TEXT
# ============================================================

def center_text(
    draw,
    y,
    text,
    font,
    fill
):

    box = draw.textbbox(
        (0, 0),
        text,
        font=font
    )

    text_width = box[2] - box[0]

    x = (
        WIDTH - text_width
    ) // 2

    draw.text(
        (x, y),
        text,
        font=font,
        fill=fill
    )


# ============================================================
# VALIDATE INFORMATION
# ============================================================

def validate_information():

    if not PORTFOLIO.startswith("https://"):
        raise ValueError(
            "Portfolio URL must start with https://"
        )

    if not GITHUB.startswith("https://"):
        raise ValueError(
            "GitHub URL must start with https://"
        )

    if "@" not in EMAIL:
        raise ValueError(
            "Invalid email address."
        )

    if not PHONE.startswith("+"):
        raise ValueError(
            "Phone must use international format."
        )

    if not PHONE[1:].isdigit():
        raise ValueError(
            "Phone must contain only digits after +."
        )


validate_information()


# ============================================================
# BACKGROUND
# ============================================================

def create_background():

    image = Image.new(
        "RGB",
        (
            WIDTH,
            HEIGHT
        ),
        BACKGROUND
    )

    glow = Image.new(
        "RGBA",
        (
            WIDTH,
            HEIGHT
        ),
        (0, 0, 0, 0)
    )

    draw = ImageDraw.Draw(
        glow
    )

    # Top-right glow

    draw.ellipse(
        (
            700,
            -250,
            1400,
            400
        ),
        fill=(
            56,
            189,
            248,
            32
        )
    )

    # Bottom-left glow

    draw.ellipse(
        (
            -350,
            1000,
            350,
            1550
        ),
        fill=(
            14,
            165,
            233,
            20
        )
    )

    glow = glow.filter(
        ImageFilter.GaussianBlur(
            120
        )
    )

    return Image.alpha_composite(
        image.convert("RGBA"),
        glow
    )


# ============================================================
# CREATE QR
# ============================================================

def create_qr(data):

    qr = qrcode.QRCode(

        version=None,

        # Highest standard error correction
        error_correction=qrcode.constants.ERROR_CORRECT_H,

        box_size=12,

        # Standard quiet zone
        border=4
    )

    qr.add_data(
        data,
        optimize=0
    )

    qr.make(
        fit=True
    )

    image = qr.make_image(
        fill_color=QR_DARK,
        back_color=QR_LIGHT
    ).convert("RGB")

    # Keep QR modules perfectly sharp

    image = image.resize(
        (
            QR_SIZE,
            QR_SIZE
        ),
        Image.Resampling.NEAREST
    )

    return image


# ============================================================
# INTEGRATED H LOGO
# ============================================================

def add_logo(qr):

    draw = ImageDraw.Draw(
        qr
    )

    center = QR_SIZE // 2


    # --------------------------------------------------------
    # PROTECTION AREA
    # --------------------------------------------------------

    # Small enough to preserve scanning
    protection = 92

    draw.rounded_rectangle(

        (
            center - protection // 2,
            center - protection // 2,

            center + protection // 2,
            center + protection // 2
        ),

        radius=18,

        fill=QR_LIGHT
    )


    # --------------------------------------------------------
    # CYAN RING
    # --------------------------------------------------------

    outer = 70

    draw.ellipse(

        (
            center - outer // 2,
            center - outer // 2,

            center + outer // 2,
            center + outer // 2
        ),

        fill=CYAN
    )


    # --------------------------------------------------------
    # DARK CENTER
    # --------------------------------------------------------

    inner = 54

    draw.ellipse(

        (
            center - inner // 2,
            center - inner // 2,

            center + inner // 2,
            center + inner // 2
        ),

        fill=QR_DARK
    )


    # --------------------------------------------------------
    # H
    # --------------------------------------------------------

    box = draw.textbbox(
        (0, 0),
        "H",
        font=FONT_H
    )

    w = box[2] - box[0]
    h = box[3] - box[1]

    draw.text(

        (
            center - w / 2,
            center - h / 2 - 4
        ),

        "H",

        font=FONT_H,

        fill=CYAN_SOFT
    )

    return qr


# ============================================================
# QR SHADOW
# ============================================================

def create_qr_shadow():

    shadow = Image.new(

        "RGBA",

        (
            QR_SIZE + 60,
            QR_SIZE + 60
        ),

        (0, 0, 0, 0)
    )

    draw = ImageDraw.Draw(
        shadow
    )

    draw.rounded_rectangle(

        (
            30,
            30,

            QR_SIZE + 30,
            QR_SIZE + 30
        ),

        radius=32,

        fill=(
            0,
            0,
            0,
            150
        )
    )

    return shadow.filter(
        ImageFilter.GaussianBlur(15)
    )


# ============================================================
# CREATE CARD
# ============================================================

def create_card(
    data,
    filename,
    title
):

    canvas = create_background()

    draw = ImageDraw.Draw(
        canvas
    )


    # ========================================================
    # CARD
    # ========================================================

    draw.rounded_rectangle(

        (
            25,
            25,

            WIDTH - 25,
            HEIGHT - 25
        ),

        radius=50,

        fill=CARD,

        outline=CYAN,

        width=2
    )


    # ========================================================
    # HEADER
    # ========================================================

    center_text(

        draw,

        55,

        "HANZLA",

        FONT_LOGO,

        CYAN
    )


    center_text(

        draw,

        120,

        "HANZLA DEVELOPER",

        FONT_SUBTITLE,

        GRAY
    )


    # ========================================================
    # HEADER LINE
    # ========================================================

    draw.line(

        (
            190,
            165,

            WIDTH - 190,
            165
        ),

        fill=LINE,

        width=2
    )


    # ========================================================
    # TITLE
    # ========================================================

    center_text(

        draw,

        195,

        title,

        FONT_TITLE,

        WHITE
    )


    # ========================================================
    # QR
    # ========================================================

    qr = create_qr(
        data
    )

    qr = add_logo(
        qr
    )


    qr_x = (
        WIDTH - QR_SIZE
    ) // 2

    qr_y = 275


    # ========================================================
    # SHADOW
    # ========================================================

    shadow = create_qr_shadow()

    canvas.alpha_composite(

        shadow,

        (
            qr_x - 30,
            qr_y - 30
        )
    )


    # ========================================================
    # WHITE FRAME
    # ========================================================

    frame = 18

    draw.rounded_rectangle(

        (
            qr_x - frame,
            qr_y - frame,

            qr_x + QR_SIZE + frame,
            qr_y + QR_SIZE + frame
        ),

        radius=30,

        fill=QR_LIGHT
    )


    # ========================================================
    # QR
    # ========================================================

    canvas.paste(

        qr,

        (
            qr_x,
            qr_y
        )
    )


    # ========================================================
    # BOTTOM LINE
    # ========================================================

    separator_y = 1110

    draw.line(

        (
            190,
            separator_y,

            WIDTH - 190,
            separator_y
        ),

        fill=LINE,

        width=2
    )


    # ========================================================
    # NAME
    # ========================================================

    center_text(

        draw,

        1140,

        NAME,

        FONT_NAME,

        WHITE
    )


    # ========================================================
    # DEVELOPER
    # ========================================================

    center_text(

        draw,

        1180,

        "HANZLA DEVELOPER",

        FONT_SMALL,

        GRAY
    )


    # ========================================================
    # SAVE
    # ========================================================

    path = os.path.join(

        OUTPUT_FOLDER,

        filename
    )

    canvas.convert(
        "RGB"
    ).save(

        path,

        "PNG",

        optimize=True
    )

    print(
        f"✓ Created: {filename}"
    )


# ============================================================
# EMAIL DATA
# ============================================================

email_data = (

    f"mailto:{EMAIL}"

    f"?subject={quote('Hello Hanzla')}"

    f"&body={quote('Hello Hanzla,')}"
)


# ============================================================
# PHONE DATA
# ============================================================

# IMPORTANT:
#
# This is the ONLY data encoded into the Phone QR.
#
# It is an international tel URI.
#
# No visible number is placed on the card.

phone_data = (
    f"tel:{PHONE}"
)


# ============================================================
# CONTACT DATA
# ============================================================

vcard = (

    "BEGIN:VCARD\r\n"

    "VERSION:3.0\r\n"

    f"FN:{NAME}\r\n"

    "N:Nadeem;Hanzla;;;\r\n"

    f"TEL;TYPE=CELL,VOICE:{PHONE}\r\n"

    f"EMAIL:{EMAIL}\r\n"

    f"URL:{PORTFOLIO}\r\n"

    "NOTE:Hanzla Developer\r\n"

    "END:VCARD"
)


# ============================================================
# GENERATE PORTFOLIO
# ============================================================

create_card(

    PORTFOLIO,

    "Portfolio.png",

    "PORTFOLIO"
)


# ============================================================
# GENERATE GITHUB
# ============================================================

create_card(

    GITHUB,

    "GitHub.png",

    "GITHUB"
)


# ============================================================
# GENERATE EMAIL
# ============================================================

create_card(

    email_data,

    "Email.png",

    "EMAIL"
)


# ============================================================
# GENERATE PHONE
# ============================================================

create_card(

    phone_data,

    "Phone.png",

    "PHONE"
)


# ============================================================
# GENERATE CONTACT
# ============================================================

create_card(

    vcard,

    "Contact.png",

    "CONTACT"
)


# ============================================================
# FINAL INFORMATION
# ============================================================

print()
print("==============================================")
print("        HANZLA PREMIUM QR COLLECTION")
print("==============================================")
print("Portfolio QR       ✓")
print("GitHub QR          ✓")
print("Email QR           ✓")
print("Phone QR           ✓")
print("Contact QR         ✓")
print("----------------------------------------------")
print("Phone QR data:")
print(phone_data)
print("----------------------------------------------")
print("Output folder:")
print(OUTPUT_FOLDER)
print("==============================================")