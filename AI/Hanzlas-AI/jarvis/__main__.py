"""``python -m jarvis``  -> desktop HUD.   ``python -m jarvis --text|--voice|--test-mic ...`` -> console modes."""

import sys

CONSOLE_FLAGS = {"--text", "--voice", "--test-mic", "--list-mics", "--help", "-h"}


def run() -> None:
    args = sys.argv[1:]
    if any(a in CONSOLE_FLAGS for a in args):
        from jarvis.assistant import main

        main()
    else:
        from jarvis.web import main as web_main

        web_main(args)


if __name__ == "__main__":
    run()
