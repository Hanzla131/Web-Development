import win32com.client

speaker = win32com.client.Dispatch("SAPI.SpVoice")
names = ["Harry Potter", "Battosai", "Vincenzo", "Michael","Hanzla"]

for name in names:
    text = f"Shoutout to {name}!"
    print(text)
    try:
        speaker.Speak(text)
    except Exception as e:
        print("Error:", e)



try:
    speaker = win32com.client.Dispatch("SAPI.SpVoice")

    text = input("Enter what you want the computer to say: ")

    speaker.Speak(text)

except Exception as e:
    print("An error occurred:", e)

"""
import edge_tts
import asyncio
import os
import time


VOICE = "en-US-GuyNeural"
FILE = "speech.mp3"


async def speak(text):
    try:
        communicate = edge_tts.Communicate(text, VOICE)
        await communicate.save(FILE)

        os.startfile(FILE)

        # Give the audio player time to start
        time.sleep(1)

    except Exception as e:
        print("❌ Error:", e)


async def main():

    # Shoutouts
    names = [
        "Harry Potter",
        "Battosai",
        "Vincenzo",
        "Michael",
        "Hanzla"
    ]

    print("\n🎙️ SHOUTOUTS\n")

    for name in names:
        text = f"Shoutout to {name}!"
        print("🔊", text)

        await speak(text)

        time.sleep(1)

    # Custom speech
    print("\n🎤 CUSTOM SPEECH")
    print("Type anything and the computer will speak it.")
    print("Type 'exit' to stop.\n")

    while True:

        text = input("You: ")

        if text.lower() == "exit":
            print("👋 Program ended.")
            break

        if text.strip() == "":
            print("⚠️ Please enter something.")
            continue

        print("🔊 Speaking...")
        await speak(text)


if __name__ == "__main__":
    asyncio.run(main())

"""
