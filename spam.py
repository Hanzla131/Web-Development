try:
    import pyautogui as pg
except ImportError:
    import sys
    print("pyautogui is not installed. Run: python -m pip install pyautogui", file=sys.stderr)
    sys.exit(1)

import random
import time

# Words list
words = ('?',)

# Countdown delay
print("!!! STARTING !!!")
print("You have 8 seconds to quickly click inside your chat box...")
time.sleep(8)

# Loop that types and sends messages
print("Sending messages now...")

for i in range(100):
    chosen_word = random.choice(words)

    # Types the message
    pg.write("?? " + chosen_word)

    # Presses enter
    pg.press('enter')

    # Small delay
    time.sleep(0.1)

print("Done!")