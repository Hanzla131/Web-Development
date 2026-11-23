import os
import sys
import json
import time
import webbrowser
import pyautogui
import pyperclip

from datetime import datetime


# =====================================================
# HANZLA MESSAGE SCHEDULER
# ADVANCED EDITION V2.0
# =====================================================

APP_NAME = "HANZLA MESSAGE SCHEDULER"
VERSION = "2.0"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FILE_NAME = os.path.join(BASE_DIR, "scheduled_messages.json")

MAX_REPEATS = 500000000
MIN_INTERVAL = 2

# Seconds given to switch from terminal to the chat window
SWITCH_DELAY = 10

pyautogui.FAILSAFE = True
pyautogui.PAUSE = 0.1


# =====================================================
# APPLICATION DATABASE
# =====================================================

APPLICATIONS = {
    "1": {
        "name": "WhatsApp",
        "url": "https://web.whatsapp.com"
    },
    "2": {
        "name": "Telegram",
        "url": "https://web.telegram.org"
    },
    "3": {
        "name": "Instagram",
        "url": "https://www.instagram.com/direct/inbox/"
    },
    "4": {
        "name": "Messenger",
        "url": "https://www.messenger.com"
    },
    "5": {
        "name": "Discord",
        "url": "https://discord.com/app"
    },
    "6": {
        "name": "Other",
        "url": None
    }
}


# =====================================================
# TERMINAL FUNCTIONS
# =====================================================

def clear_screen():
    try:
        os.system("cls" if os.name == "nt" else "clear")
    except OSError:
        pass


def header():

    clear_screen()

    print("=" * 58)
    print("          HANZLA MESSAGE SCHEDULER")
    print(f"                  VERSION {VERSION}")
    print("=" * 58)


def pause():
    input("\nPress Enter to continue...")


def get_integer(prompt, minimum, maximum=None):

    while True:

        try:

            value = int(input(prompt))

            if value < minimum:
                print(f"Enter a value of at least {minimum}.")
                continue

            if maximum is not None and value > maximum:
                print(f"Maximum allowed value is {maximum}.")
                continue

            return value

        except ValueError:
            print("Please enter a valid number.")

        except KeyboardInterrupt:
            raise


def focus_delay(action_text):
    """Gives time to click on the chat window before automation runs."""

    print(f"\n{action_text}")
    print(f"Switch to the chat window and click the message box.")

    for remaining in range(SWITCH_DELAY, 0, -1):

        print(f"\rStarting in {remaining} seconds...", end="", flush=True)
        time.sleep(1)

    print("\rRunning now...                    ")


# =====================================================
# JSON DATABASE
# =====================================================

def load_messages():

    if not os.path.exists(FILE_NAME):
        return []

    try:

        with open(FILE_NAME, "r", encoding="utf-8") as file:
            data = json.load(file)

        if not isinstance(data, list):
            raise ValueError("Database must contain a list.")

        return data

    except json.JSONDecodeError as error:

        print("\nJSON DATABASE ERROR:", error)
        print("Please check scheduled_messages.json.")

        # Backup the broken file so it is not overwritten on next save
        try:
            backup_name = FILE_NAME + ".corrupt"
            if not os.path.exists(backup_name):
                os.replace(FILE_NAME, backup_name)
                print("Broken file saved as:", backup_name)
        except OSError:
            pass

        return []

    except (OSError, ValueError) as error:

        print("\nDATABASE ERROR:", error)

        return []


def save_messages(messages):

    temp_file = FILE_NAME + ".tmp"

    try:

        with open(temp_file, "w", encoding="utf-8") as file:

            json.dump(
                messages,
                file,
                indent=4,
                ensure_ascii=False
            )

        os.replace(temp_file, FILE_NAME)

        return True

    except (OSError, TypeError, ValueError) as error:

        print("\nDATABASE SAVE ERROR:", error)

        try:
            if os.path.exists(temp_file):
                os.remove(temp_file)
        except OSError:
            pass

        return False


def generate_id(messages):

    if not messages:
        return 1

    return max(task["id"] for task in messages) + 1


# =====================================================
# APPLICATION SELECTION
# =====================================================

def select_application():

    print("\nSELECT APPLICATION")

    for key, app in APPLICATIONS.items():
        print(f"[{key}] {app['name']}")

    choice = input("\nChoose application: ").strip()

    if choice not in APPLICATIONS:

        print("Invalid application.")
        return None

    return APPLICATIONS[choice]


# =====================================================
# DATE AND TIME INPUT
# =====================================================

def get_scheduled_time():

    while True:

        try:

            date_input = input(
                "\nEnter Date (DD-MM-YYYY): "
            ).strip()

            time_input = input(
                "Enter Time (HH:MM AM/PM): "
            ).strip()

            scheduled_time = datetime.strptime(
                date_input + " " + time_input,
                "%d-%m-%Y %I:%M %p"
            )

            if scheduled_time <= datetime.now():

                print("Please select a future date and time.")
                continue

            return scheduled_time

        except ValueError:

            print("Invalid date or time format.")

        except KeyboardInterrupt:
            raise


# =====================================================
# CREATE MESSAGE
# =====================================================

def schedule_message():

    header()

    print("             SCHEDULE NEW MESSAGE")
    print("-" * 58)

    try:

        app = select_application()

        if app is None:
            pause()
            return

        recipient = input(
            "\nEnter Recipient / Contact: "
        ).strip()

        if not recipient:
            print("Recipient cannot be empty.")
            pause()
            return

        print("\nENTER YOUR MESSAGE")

        message = input("Message: ").strip()

        if not message:
            print("Message cannot be empty.")
            pause()
            return

        repeat_count = get_integer(
            "\nHow many times to send? (1-500000000): ",
            1,
            MAX_REPEATS
        )

        interval = MIN_INTERVAL

        if repeat_count > 1:

            interval = get_integer(
                f"Interval between messages in seconds "
                f"(minimum {MIN_INTERVAL}): ",
                MIN_INTERVAL
            )

        scheduled_time = get_scheduled_time()

        messages = load_messages()

        task = {

            "id": generate_id(messages),

            "application": app["name"],

            "url": app["url"],

            "recipient": recipient,

            "message": message,

            "scheduled_time": scheduled_time.strftime(
                "%Y-%m-%d %H:%M:%S"
            ),

            "repeat_count": repeat_count,

            "interval_seconds": interval,

            "sent_count": 0,

            "status": "Pending"

        }

        messages.append(task)

        if save_messages(messages):

            print("\n" + "=" * 58)
            print("          MESSAGE SCHEDULED SUCCESSFULLY")
            print("=" * 58)

            print("Task ID:", task["id"])
            print("Application:", task["application"])
            print("Recipient:", task["recipient"])
            print("Message:", task["message"])
            print("Scheduled:", task["scheduled_time"])
            print("Repeat:", task["repeat_count"])
            print("Interval:", task["interval_seconds"], "seconds")
            print("Status:", task["status"])

        pause()

    except KeyboardInterrupt:

        print("\n\nOperation cancelled.")
        pause()

    except Exception as error:

        print("\nUNEXPECTED ERROR:", error)
        pause()


# =====================================================
# VIEW MESSAGES
# =====================================================

def view_messages():

    header()

    print("             MESSAGE HISTORY")
    print("-" * 58)

    messages = load_messages()

    if not messages:

        print("\nNo messages found.")

    else:

        for task in messages:

            print(f"\nTask ID: {task['id']}")
            print("Application:", task["application"])
            print("Recipient:", task["recipient"])
            print("Message:", task["message"])
            print("Scheduled:", task["scheduled_time"])

            print(
                "Progress:",
                f"{task['sent_count']}/{task['repeat_count']}"
            )

            print("Interval:", task["interval_seconds"], "seconds")
            print("Status:", task["status"])

            print("-" * 58)

    pause()


# =====================================================
# EDIT MESSAGE
# =====================================================

def edit_message():

    header()

    print("             EDIT MESSAGE")
    print("-" * 58)

    messages = load_messages()

    pending = [
        task for task in messages
        if task["status"] == "Pending"
    ]

    if not pending:

        print("\nNo pending messages.")
        pause()
        return

    for task in pending:

        print(
            f"\nID: {task['id']} | "
            f"{task['recipient']} | "
            f"{task['scheduled_time']}"
        )

    try:

        task_id = get_integer(
            "\nEnter Task ID: ",
            1
        )

        task = next(
            (
                item for item in messages
                if item["id"] == task_id
                and item["status"] == "Pending"
            ),
            None
        )

        if task is None:

            print("Task not found.")
            pause()
            return

        print("\n[1] Edit Message")
        print("[2] Edit Recipient")
        print("[3] Edit Date and Time")
        print("[4] Edit Repeat Count")

        choice = input("\nChoose: ").strip()

        if choice == "1":

            new_message = input("New Message: ").strip()

            if new_message:
                task["message"] = new_message

        elif choice == "2":

            new_recipient = input("New Recipient: ").strip()

            if new_recipient:
                task["recipient"] = new_recipient

        elif choice == "3":

            new_time = get_scheduled_time()

            task["scheduled_time"] = new_time.strftime(
                "%Y-%m-%d %H:%M:%S"
            )

        elif choice == "4":

            new_count = get_integer(
                "New Repeat Count (1-500000000): ",
                1,
                MAX_REPEATS
            )

            if new_count < task["sent_count"]:

                print("Repeat count cannot be below sent count.")

            else:

                task["repeat_count"] = new_count

                # If count was 1 earlier, make sure interval is valid
                if new_count > 1 and task["interval_seconds"] < MIN_INTERVAL:
                    task["interval_seconds"] = MIN_INTERVAL

        else:

            print("Invalid option.")
            pause()
            return

        if save_messages(messages):
            print("\nTask updated successfully.")

        pause()

    except KeyboardInterrupt:

        print("\nEditing cancelled.")
        pause()

    except Exception as error:

        print("\nEDIT ERROR:", error)
        pause()


# =====================================================
# CANCEL MESSAGE
# =====================================================

def cancel_message():

    header()

    messages = load_messages()

    pending = [
        task for task in messages
        if task["status"] == "Pending"
    ]

    if not pending:

        print("\nNo pending tasks.")
        pause()
        return

    print("             CANCEL MESSAGE")
    print("-" * 58)

    for task in pending:

        print(
            f"\nID: {task['id']} | "
            f"{task['recipient']} | "
            f"{task['scheduled_time']}"
        )

    try:

        task_id = get_integer(
            "\nEnter Task ID: ",
            1
        )

        for task in messages:

            if task["id"] == task_id:

                if task["status"] != "Pending":
                    print("Task is not pending.")
                    pause()
                    return

                confirm = input(
                    "Confirm cancellation? (YES/NO): "
                ).strip().upper()

                if confirm == "YES":

                    task["status"] = "Cancelled"

                    if save_messages(messages):
                        print("Task cancelled successfully.")

                else:

                    print("Cancellation aborted.")

                pause()
                return

        print("Task ID not found.")
        pause()

    except KeyboardInterrupt:

        print("\nCancellation aborted.")
        pause()

    except Exception as error:

        print("\nCANCELLATION ERROR:", error)
        pause()


# =====================================================
# COUNTDOWN
# =====================================================

def countdown(target):

    while True:

        remaining = (
            target - datetime.now()
        ).total_seconds()

        if remaining <= 0:
            break

        hours, remainder = divmod(
            int(remaining), 3600
        )

        minutes, seconds = divmod(
            remainder, 60
        )

        print(
            f"\rTime Remaining: "
            f"{hours:02}:{minutes:02}:{seconds:02}",
            end="",
            flush=True
        )

        time.sleep(1)

    print("\nScheduled time reached!")


# =====================================================
# REPEAT INTERVAL
# =====================================================

def wait_interval(seconds):

    print("\nWaiting before next repetition...")

    end_time = time.monotonic() + seconds

    while True:

        remaining = int(end_time - time.monotonic())

        if remaining <= 0:
            break

        mins, secs = divmod(remaining, 60)

        print(
            f"\rNext message in: "
            f"{mins:02}:{secs:02}",
            end="",
            flush=True
        )

        time.sleep(min(1, remaining))

    print("\nInterval completed.")


# =====================================================
# SEND MESSAGE
# =====================================================

def send_message(task):

    print("\n" + "=" * 58)
    print("             MESSAGE SENDING")
    print("=" * 58)

    print("Application:", task["application"])
    print("Recipient:", task["recipient"])
    print("Message:", task["message"])

    print(
        f"Progress: {task['sent_count']}/"
        f"{task['repeat_count']}"
    )

    if task["url"]:

        print("\nOpening application...")

        webbrowser.open(task["url"])

    print("\nMANUAL CHAT SELECTION REQUIRED")

    print("1. Open the correct recipient's chat.")
    print("2. Verify the recipient.")
    print("3. Click inside the message box.")

    ready = input(
        "\nPress Enter when ready, N to cancel: "
    ).strip().lower()

    if ready == "n":

        print("Task cancelled by user.")
        return False

    paste_key = "command" if sys.platform == "darwin" else "ctrl"

    try:

        while task["sent_count"] < task["repeat_count"]:

            print("\n" + "-" * 45)

            print(
                f"Message {task['sent_count'] + 1} "
                f"of {task['repeat_count']}"
            )

            print("Message:", task["message"])

            confirmation = input(
                "\nType SEND to send this message: "
            ).strip()

            if confirmation != "SEND":

                print("Remaining repetitions cancelled.")
                return False

            # Copy message to clipboard
            pyperclip.copy(task["message"])

            # Time to move focus from terminal to the chat box
            focus_delay("Message will be pasted into the chat.")

            # Paste into the selected input box
            pyautogui.hotkey(paste_key, "v")

            confirm_enter = input(
                "Type YES to press Enter and submit: "
            ).strip()

            if confirm_enter != "YES":

                print("Message not submitted.")
                return False

            # Time to move focus back to the chat box
            focus_delay("Enter key will be pressed in the chat.")

            pyautogui.press("enter")

            task["sent_count"] += 1

            # Save progress after every submission
            messages = load_messages()

            for item in messages:

                if item["id"] == task["id"]:

                    item["sent_count"] = task["sent_count"]

                    break

            if not save_messages(messages):

                print("Could not save sending progress.")
                return False

            print(
                f"\nSubmission recorded: "
                f"{task['sent_count']}/{task['repeat_count']}"
            )

            if task["sent_count"] >= task["repeat_count"]:
                break

            wait_interval(task["interval_seconds"])

        print("\nAll repetitions completed.")

        return True

    except pyautogui.FailSafeException:

        print("\nPyAutoGUI emergency stop activated.")
        return False

    except Exception as error:

        print("\nSENDING ERROR:", error)
        return False


# =====================================================
# SCHEDULER ENGINE
# =====================================================

def run_scheduler():

    header()

    print("             SCHEDULER ENGINE")
    print("-" * 58)

    print("\nScheduler is running.")
    print("Press CTRL+C to stop.")

    try:

        while True:

            messages = load_messages()

            pending = [
                task for task in messages
                if task["status"] == "Pending"
            ]

            if not pending:

                print("\nNo pending messages.")
                break

            pending.sort(
                key=lambda task: task["scheduled_time"]
            )

            task = pending[0]

            target = datetime.strptime(
                task["scheduled_time"],
                "%Y-%m-%d %H:%M:%S"
            )

            now = datetime.now()

            if now >= target:

                result = send_message(task)

                messages = load_messages()

                for item in messages:

                    if item["id"] == task["id"]:

                        if result:

                            item["status"] = "Sent"

                        elif item["sent_count"] > 0:

                            item["status"] = "Partially Sent"

                        else:

                            item["status"] = "Cancelled"

                        break

                save_messages(messages)

                print("\nTask processing completed.")

                continue

            remaining = int(
                (target - now).total_seconds()
            )

            hours, remainder = divmod(
                remaining, 3600
            )

            minutes, seconds = divmod(
                remainder, 60
            )

            print(
                f"\rNext Task #{task['id']} | "
                f"Time Remaining: "
                f"{hours:02}:{minutes:02}:{seconds:02}",
                end="",
                flush=True
            )

            time.sleep(1)

    except KeyboardInterrupt:

        print("\n\nScheduler stopped.")
        print("Unfinished tasks remain saved.")

    except Exception as error:

        print("\nSCHEDULER ERROR:", error)

    pause()


# =====================================================
# MAIN MENU
# =====================================================

def main():

    while True:

        header()

        messages = load_messages()

        pending_count = sum(
            1 for task in messages
            if task["status"] == "Pending"
        )

        print(f"\nPending Tasks: {pending_count}")
        print("-" * 58)

        print("[1] Schedule New Message")
        print("[2] View All Messages")
        print("[3] Start Scheduler")
        print("[4] Edit Message")
        print("[5] Cancel Message")
        print("[6] Exit")

        print("-" * 58)

        try:

            choice = input("\nChoose Option: ").strip()

            if choice == "1":

                schedule_message()

            elif choice == "2":

                view_messages()

            elif choice == "3":

                run_scheduler()

            elif choice == "4":

                edit_message()

            elif choice == "5":

                cancel_message()

            elif choice == "6":

                print("\nThank you for using HANZLA MESSAGE SCHEDULER!")
                break

            else:

                print("\nInvalid option.")
                pause()

        except KeyboardInterrupt:

            print("\n\nReturning to main menu.")
            pause()

        except Exception as error:

            print("\nMAIN MENU ERROR:", error)
            pause()


# =====================================================
# PROGRAM ENTRY POINT
# =====================================================

if __name__ == "__main__":

    try:

        main()

    except Exception as error:

        print("\nCRITICAL PROGRAM ERROR:", error)

        input("\nPress Enter to close...")
