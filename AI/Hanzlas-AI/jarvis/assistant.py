from __future__ import annotations

import argparse

from typing import TYPE_CHECKING

from jarvis.config import configure_console, load_config
from jarvis.llm import LlmClient, LlmConfig
from jarvis.memory import MemoryStore
from jarvis.system_tasks import (
    battery_status,
    capabilities,
    current_time,
    list_apps,
    list_workspace_files,
    open_app,
    open_folder,
    search_web,
)
from jarvis.tools import (
    ToolContext,
    chat,
    done,
    forget,
    help_text,
    notes,
    remember,
    reminders,
    remind,
    status,
)
from jarvis.voice import NO_SPEECH, Listener, Speaker, list_microphones, run_mic_test


if TYPE_CHECKING:  # pragma: no cover
    from jarvis.services import Services


class Assistant:
    def __init__(self, context: ToolContext, services: "Services | None" = None) -> None:
        self.context = context
        self.services = services  # None in unit tests / minimal setups

    def handle(self, command: str) -> str:
        command = command.strip()
        lowered = command.lower()

        if not command:
            return "Say `help` to see what I can do."
        if lowered in {"help", "?"}:
            return help_text()
        if lowered in {"capabilities", "what can you do", "what tasks can you perform"}:
            return capabilities()
        if lowered == "status":
            return status()
        if lowered in {"apps", "list apps", "list applications"}:
            return list_apps()
        if lowered.startswith("open app "):
            return open_app(command.removeprefix("open app ").strip())
        if lowered.startswith("launch "):
            return open_app(command.removeprefix("launch ").strip())
        if lowered.startswith("open folder "):
            return open_folder(command.removeprefix("open folder ").strip())
        if lowered.startswith("search web for "):
            return search_web(command.removeprefix("search web for ").strip())
        if lowered.startswith("google "):
            return search_web(command.removeprefix("google ").strip())
        if lowered in {"time", "what time is it", "date"}:
            return current_time()
        if lowered in {"battery", "battery status"}:
            return battery_status()
        if lowered in {"files", "list files"}:
            return list_workspace_files()
        if lowered.startswith("remember "):
            return remember(self.context, command.removeprefix("remember ").strip())
        if lowered == "notes":
            return notes(self.context)
        if lowered.startswith("forget "):
            return forget(self.context, command.removeprefix("forget "))
        if lowered.startswith("remind me to "):
            return remind(self.context, command)
        if lowered == "reminders":
            return reminders(self.context)
        if lowered.startswith("done "):
            return done(self.context, command.removeprefix("done "))
        if lowered.startswith("chat "):
            return chat(self.context, command.removeprefix("chat ").strip())

        if self.services is not None:
            from jarvis.intents import route

            reply = route(self.services, command)
            if reply is not None:
                return reply

        return chat(self.context, command)


def build_assistant() -> Assistant:
    config = load_config()
    memory = MemoryStore(config.database_path)
    llm = LlmClient(
        LlmConfig(
            config.openai_api_key,
            config.openai_model,
            config.ollama_url,
            config.ollama_model,
            config.vision_model,
        )
    )
    from jarvis.services import Services

    services = Services(config, memory, llm)
    return Assistant(ToolContext(memory=memory, llm=llm), services)


def run_text_loop(assistant: Assistant) -> None:
    print("Hanzla's AI online. Type `help` for commands or `exit` to quit.")

    while True:
        try:
            command = input("> ")
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye.")
            return

        if command.strip().lower() in {"exit", "quit"}:
            print("Goodbye.")
            return

        print(assistant.handle(command))


def run_voice_loop(assistant: Assistant) -> None:
    speaker = Speaker()
    listener = Listener()

    if not listener.available:
        print(f"Voice input is unavailable: {listener.error}")
        print("Starting typed fallback.")
        run_text_loop(assistant)
        return

    if speaker.available:
        speaker.say("Hanzla's AI online.")
    else:
        print(f"Voice output is unavailable: {speaker.error}")
        print("Hanzla's AI online.")

    print("Say `help` for commands or `exit` to quit.")

    while True:
        heard = listener.listen()
        if heard.error == NO_SPEECH:
            continue  # Nothing said; keep listening quietly.
        if heard.error:
            print(f"Could not understand audio: {heard.error}")
            continue

        command = heard.text
        print(f"You said: {command}")

        if command.strip().lower() in {"exit", "quit"}:
            speaker.say("Goodbye.")
            return

        speaker.say(assistant.handle(command))


def main() -> None:
    parser = argparse.ArgumentParser(description="Hanzla's AI desktop assistant")
    parser.add_argument(
        "--text",
        action="store_true",
        help="Use typed input instead of microphone input.",
    )
    parser.add_argument(
        "--voice",
        action="store_true",
        help="Use the microphone in the console (this is the default for the console mode).",
    )
    parser.add_argument(
        "--list-mics",
        action="store_true",
        help="List microphone devices (use the number as JARVIS_MIC_INDEX) and exit.",
    )
    parser.add_argument(
        "--test-mic",
        action="store_true",
        help="Record a short phrase, show what was heard, speak it back, and exit.",
    )
    args = parser.parse_args()

    configure_console()
    if args.list_mics:
        print("Input devices:")
        for line in list_microphones():
            print(f"  {line}")
        return
    if args.test_mic:
        run_mic_test()
        return

    assistant = build_assistant()
    if args.text:
        run_text_loop(assistant)
    else:
        run_voice_loop(assistant)
