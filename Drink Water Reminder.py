
import ctypes
import os
import time
from datetime import datetime


# ========== CONFIGURATION ==========

REMINDER_INTERVAL = 10  # Seconds between reminders (for testing)
MAX_REMINDERS = 5       # Set to 0 for unlimited reminders
ENABLE_SOUND = True


# ========== REMINDER FUNCTION ==========

def show_reminder(reminder_number):
    """Display a water reminder popup."""

    message = (
        f"It's time to drink water!\n\n"
        f"Reminder number: {reminder_number}\n"
        f"Time: {datetime.now().strftime('%I:%M:%S %p')}"
    )

    try:
        if os.name == "nt":
            flags = 0x40  # Information icon

            if ENABLE_SOUND:
                flags |= 0x1000  # MessageBox stays on top

            ctypes.windll.user32.MessageBoxW(
                0,
                message,
                "Water Reminder",
                flags
            )

        else:
            import tkinter as tk
            from tkinter import messagebox

            root = tk.Tk()
            root.withdraw()
            messagebox.showinfo("Water Reminder", message, parent=root)
            root.destroy()

    except Exception as error:
        print(f"\n{message}")
        print(f"Popup unavailable: {error}")


# ========== MAIN PROGRAM ==========

def main():
    reminder_count = 0

    print("=" * 40)
    print("       WATER DRINKING REMINDER")
    print("=" * 40)
    print(f"Interval: {REMINDER_INTERVAL} seconds")

    if MAX_REMINDERS == 0:
        print("Reminders: Unlimited")
    else:
        print(f"Maximum reminders: {MAX_REMINDERS}")

    print("Press Ctrl + C to stop.\n")

    try:
        while MAX_REMINDERS == 0 or reminder_count < MAX_REMINDERS:

            reminder_count += 1

            print(
                f"[{datetime.now().strftime('%H:%M:%S')}] "
                f"Reminder {reminder_count}"
            )

            show_reminder(reminder_count)

            # Don't wait after the final reminder.
            if MAX_REMINDERS != 0 and reminder_count >= MAX_REMINDERS:
                break

            print(
                f"Next reminder in {REMINDER_INTERVAL} seconds..."
            )

            time.sleep(REMINDER_INTERVAL)

        print("\nAll scheduled reminders completed!")

    except KeyboardInterrupt:
        print("\nReminder stopped by user.")

    finally:
        print("Water Reminder app closed.")


# ========== PROGRAM ENTRY POINT ==========

if __name__ == "__main__":
    main()
