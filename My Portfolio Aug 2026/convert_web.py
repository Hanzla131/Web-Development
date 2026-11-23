from PIL import Image
import os

folder = "Images"

for file in os.listdir(folder):

    if file.lower().endswith((".jpg", ".jpeg", ".png")):

        path = os.path.join(folder, file)

        img = Image.open(path)

        name = os.path.splitext(file)[0]

        output = os.path.join(folder, name + ".webp")

        img.save(output, "WEBP", quality=85)

        print(f"Converted: {file} → {name}.webp")

print("All images converted!")