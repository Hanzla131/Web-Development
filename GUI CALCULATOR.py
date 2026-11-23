from os import name
import tkinter as tk
import math
import re

# First Calculator By Hanzla
# Create main window
root = tk.Tk()
root.configure(bg="black")
root.title("Calculator")
root.geometry("450x500")
root.resizable(False, False)
# Variable for display
expression = ""

# Function to update display
def press(num):
    global expression
    if num == "Goat":
        expression += "7"
    else:
        expression += str(num)
    display_var.set(expression)

# Function to calculate result safely
def equal():
    global expression
    try:
        exp = expression

        # Handle power and percentage conversions
        exp = exp.replace("^", "**")
        exp = exp.replace("%", "/100")

        # SMART UNDER00T PARSING:
        # Find any numbers placed right before a square root symbol (e.g., "9√2" or "9√")
        matches = list(re.finditer(r'([0-9.]+)(√)', exp))
        for m in reversed(matches):
            num = m.group(1)
            start, end = m.span()
            
            # If there is a number AFTER the √ (like 9√2), treat it as multiplication: 9 * √2
            if end < len(exp) and (exp[end].isdigit() or exp[end] == '.'):
                exp = exp[:start] + num + "*" + "√" + exp[end:]
            # If nothing follows the √ (like 9√), treat it as a trailing entry: √9
            else:
                exp = exp[:start] + "√" + num + exp[end:]

        # Convert all standard √x strings to math.sqrt(x)
        matches_sqrt = list(re.finditer(r'√([0-9.]+)', exp))
        for m in reversed(matches_sqrt):
            num = m.group(1)
            start, end = m.span()
            exp = exp[:start] + f"math.sqrt({num})" + exp[end:]

        # Fallback safeguard for lonely root symbols
        exp = exp.replace("√", "math.sqrt(0)")

        # Safety Check: Stop execution if expression is completely blank
        if not exp.strip():
            return

        result = str(eval(exp))
        
        # Format long float answers nicely
        if "." in result and len(result) > 10:
            result = str(round(float(result), 6))

        display_var.set(result)
        expression = result

    except Exception:
        display_var.set("Error")
        expression = ""

# Function to clear full display
def clear():
    global expression
    expression = ""
    display_var.set("")

# Function to delete last character (Backspace)
def backspace():
    global expression
    expression = expression[:-1]
    display_var.set(expression)

# Display box
display_var = tk.StringVar()

entry = tk.Entry(
    root,
    textvariable=display_var,
    font=("Arial", 22),
    justify="right",
    bd=12,
    bg="black",
    fg="lime",
    insertbackground="lime"  # Lime blinking typing cursor
)
entry.pack(fill="both", padx=15, pady=20, ipady=20)

# Button Frame
frame = tk.Frame(root, bg="black") 
frame.pack()

# Buttons Layout
buttons = [
    ('7', 0, 0), ('8', 0, 1), ('9', 0, 2), ('/', 0, 3), ("%", 0, 4),
    ('4', 1, 0), ('5', 1, 1), ('6', 1, 2), ('*', 1, 3), ('√', 1, 4),
    ('1', 2, 0), ('2', 2, 1), ('3', 2, 2), ('-', 2, 3), ('^', 2, 4),
    ('0', 3, 0), ('.', 3, 1), ('=', 3, 2), ('+', 3, 3), ("Goat", 3, 4),
]

# Create Grid Buttons with Dynamic Matrix Cyberpunk Palette
for (text, row, col) in buttons:
    if text.isdigit() or text in [".", "Goat"]:
        bg_color = "#1A1A1A"  # Matte Black
        fg_color = "#39FF14"  # Neon Lime
    elif text == '=':
        bg_color = "#39FF14"  # Neon Lime Base
        fg_color = "#000000"  # Black Text
    elif text == '√':
        bg_color = "#2A2A2A"  # Slightly distinct Dark Gray
        fg_color = "#39FF14"  # Neon Lime highlight
    else:
        bg_color = "#2A2A2A"  # Dark Gray Operators
        fg_color = "#FFFFFF"  # Clean White Text

    if text == '=':
        btn = tk.Button(
            frame, text=text, font=("Arial", 20), width=4, height=1,
            bg=bg_color, fg=fg_color, relief="flat",
            activebackground="#2ECC71", activeforeground="white", command=equal
        )
    else:
        btn = tk.Button(
            frame, text=text, font=("Arial", 20), width=4, height=1,
            bg=bg_color, fg=fg_color, relief="flat",
            activebackground="#333333", activeforeground="#39FF14",
            command=lambda t=text: press(t)
        )

    btn.grid(row=row, column=col, padx=7, pady=10)

# Bottom Action Button Frame (Clear All & Backspace)
bottom_frame = tk.Frame(root, bg="black")
bottom_frame.pack(fill="x", padx=15, pady=10)

clear_btn = tk.Button(
    bottom_frame, text="Clear", font=("Arial", 14, "bold"),
    bg="#8B0000", fg="white", width=14, relief="flat",
    activebackground="#FF0000", activeforeground="white", command=clear
)
clear_btn.pack(side="left", expand=True, fill="x", padx=5)

back_btn = tk.Button(
    bottom_frame, text="✖ ", font=("Arial", 14, "bold"),
    bg="#D35400", fg="white", width=14, relief="flat",
    activebackground="#E67E22", activeforeground="white", command=backspace
)
back_btn.pack(side="right", expand=True, fill="x", padx=5)

# Run application
root.mainloop()