import os
import shutil


# ==========================================
# 1. GET FOLDER PATH
# ==========================================

path = input("Enter The Folder Path: ").strip()

if not os.path.isdir(path):
    print("Folder does not exist!")
    exit()

print("\nFolder found successfully!")


# ==========================================
# 2. FILE CATEGORIES
# ==========================================

file_types = {
    "Images": [
        ".jpg", ".jpeg", ".png", ".webp",
        ".gif", ".bmp", ".svg"
    ],

    "Documents": [
        ".txt", ".pdf", ".docx", ".doc",
        ".pptx", ".ppt", ".xlsx", ".xls"
    ],

    "Music": [
        ".mp3", ".wav", ".flac", ".aac",
        ".m4a", ".ogg"
    ],

    "Videos": [
        ".mp4", ".mkv", ".avi",
        ".mov", ".wmv", ".flv"
    ],

    "Python": [
        ".py", ".pyw"
    ],

    "Archives": [
        ".zip", ".rar", ".7z",
        ".tar", ".gz"
    ],

    "Code": [
        ".html", ".css", ".js",
        ".json", ".xml", ".cpp",
        ".c", ".java"
    ]
}


# ==========================================
# 3. CREATE FOLDERS
# ==========================================

for folder in file_types:

    folder_path = os.path.join(path, folder)

    if not os.path.exists(folder_path):
        os.mkdir(folder_path)

# Folder for unknown file types
others_folder = os.path.join(path, "Others")

if not os.path.exists(others_folder):
    os.mkdir(others_folder)


print("\nFolders are ready!")


# ==========================================
# 4. GET FILES
# ==========================================

files_to_move = []

for root, folders, files in os.walk(path):

    # Don't scan our category folders
    folders[:] = [
        folder for folder in folders
        if folder not in file_types
        and folder != "Others"
    ]

    for file in files:

        old_path = os.path.join(root, file)

        files_to_move.append(old_path)


# ==========================================
# 5. MOVE FILES
# ==========================================

print("\nOrganizing files...\n")

for old_path in files_to_move:

    file = os.path.basename(old_path)

    extension = os.path.splitext(file)[1].lower()

    destination_folder = None

    # Find the correct category
    for folder, extensions in file_types.items():

        if extension in extensions:
            destination_folder = os.path.join(path, folder)
            break

    # Unknown file type
    if destination_folder is None:
        destination_folder = others_folder

    new_path = os.path.join(destination_folder, file)


    # Avoid overwriting files
    if os.path.exists(new_path):

        name, extension = os.path.splitext(file)

        counter = 1

        while os.path.exists(new_path):

            new_file = name + "_" + str(counter) + extension

            new_path = os.path.join(
                destination_folder,
                new_file
            )

            counter += 1


    shutil.move(old_path, new_path)

    print(file, "->", os.path.basename(destination_folder))


print("\n================================")
print("Files organized successfully! 🎉")
print("================================")


# ==========================================
# 6. RENAME A FILE
# ==========================================

choice = input(
    "\nDo you want to rename a file? (yes/no): "
).strip().lower()


if choice == "yes":

    old_name = input(
        "Enter the current file name: "
    ).strip()

    found_path = None

    # Search for the file
    for root, folders, files in os.walk(path):

        if old_name in files:

            found_path = os.path.join(
                root,
                old_name
            )

            break


    if found_path:

        name, extension = os.path.splitext(old_name)

        new_name = input(
            "Enter the new name (without extension): "
        ).strip()

        new_name = new_name + extension

        new_path = os.path.join(
            os.path.dirname(found_path),
            new_name
        )


        if os.path.exists(new_path):

            print("A file with that name already exists!")

        else:

            os.rename(
                found_path,
                new_path
            )

            print(
                "File renamed successfully!"
            )

    else:

        print("File not found!")


# ==========================================
# 7. EDIT TEXT FILE
# ==========================================

choice = input(
    "\nDo you want to change a text file? (yes/no): "
).strip().lower()


if choice == "yes":

    file_name = input(
        "Enter the text file name: "
    ).strip()

    found_path = None

    # Search in all folders
    for root, folders, files in os.walk(path):

        if file_name in files:

            found_path = os.path.join(
                root,
                file_name
            )

            break


    if found_path and file_name.lower().endswith(".txt"):

        print("\nCurrent text:\n")

        with open(
            found_path,
            "r",
            encoding="utf-8"
        ) as file:

            old_text = file.read()

        print(old_text)


        new_text = input(
            "\nEnter the new text: "
        )


        with open(
            found_path,
            "w",
            encoding="utf-8"
        ) as file:

            file.write(new_text)


        print(
            "\nText file updated successfully!"
        )

    else:

        print("Text file not found!")


# ==========================================
# 8. FINISHED
# ==========================================

print("\nProgram finished! ✅")