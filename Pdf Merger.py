import os
from PyPDF2 import PdfMerger

merger = PdfMerger()

output = input("Enter the name of the output PDF file: ")

files = sorted(os.listdir("pdfs"))

pdf_files = [file for file in files if file.lower().endswith(".pdf")]

if not pdf_files:
    print("No PDF files found in the 'pdfs' folder.")
    input("Press Enter to exit...")
    exit()

for file in pdf_files:
    merger.append(f"pdfs/{file}")

merger.write(f"{output}.pdf")
merger.close()

print(f"\nPDF files merged successfully into '{output}.pdf'!")
input("Press Enter to exit...")

