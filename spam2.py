import pyautogui as pg
import time

# User input
message = input("Enter your message: ")
amount = int(input("How many times to send: "))

# Countdown
print("\n!!! STARTING !!!")
print("Click inside your text box within 6 seconds...")
time.sleep(6)

# Start typing
print("Running...")

for i in range(amount):
    pg.write(message)
    pg.press("enter")
    time.sleep(0.1)

print("Done!")