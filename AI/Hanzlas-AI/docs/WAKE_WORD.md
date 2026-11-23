# "Hey Hanzla" wake word

There is no pre-trained openWakeWord model for the phrase "Hey Hanzla" (the project ships stock models such
as `hey_jarvis`, `alexa`, `hey_mycroft`). So Hanzla's AI supports three levels:

1. **Custom model (best)** - train your own for free with openWakeWord's synthetic-speech training notebook
   (search "openWakeWord training colab"), export `hey_hanzla.onnx`, and put it in
   `.jarvis_data/models/wakeword/`. Run `download_models.bat --wake` once first - it fetches the shared
   feature models the engine needs. Detection is then very light on CPU.
2. **Stock stand-in** - if `hey_jarvis_v0.1.onnx` is in that folder (also fetched by `--wake`) and no custom
   model exists, it is used and the UI shows "(stock model)". It answers to "Hey Jarvis", not Hanzla.
3. **Whisper phrase spotting (default fallback)** - a voice-activity gate sends only short speech bursts to
   Whisper and fuzzy-matches the text against "hey hanzla" (tolerating spellings like Hansla / Hanza). It
   needs no training but uses more CPU while people are talking nearby.

Turn it on from Voice Assistant -> Wake word, or set `JARVIS_WAKE_WORD=1`. It is off by default; audio is
processed in memory on this PC only and never saved or sent anywhere.
