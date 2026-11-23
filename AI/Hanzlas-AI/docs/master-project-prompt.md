# MASTER PROJECT PROMPT — HANZLA'S AI

Act as a senior Python engineer, AI systems architect, Windows automation developer and premium UI/UX designer.

I have an existing open-source project called Jervis, originally designed for macOS. I have downloaded its GitHub repository and am adapting it to Windows.

Your task is to transform this existing project into a powerful personal AI desktop assistant named:

# HANZLA'S AI

**Tagline:** Your Personal AI. Your PC. Your Control.

**IMPORTANT:** Do not simply create a new demonstration dashboard. Build a genuinely functional application.

## 1. First: understand the existing project

Before changing anything:

- Inspect the entire existing repository.
- Understand its architecture, frameworks, dependencies and features.
- Identify macOS-specific functionality.
- Identify existing working components.
- Identify missing, broken or incomplete functionality.
- Understand its current AI integration and memory system.
- Check the existing UI and backend communication.

Create a development plan based on the actual repository. Preserve working functionality wherever possible. Do not unnecessarily rewrite working files, delete existing features or introduce duplicate implementations. Explain the proposed architecture before making major structural changes.

## 2. Project environment

Target operating system: Windows 10 and Windows 11.

My development environment:

- Python 3.14
- Windows 10
- VS Code
- Flask/Python-based development experience
- Ollama already installed
- No dedicated NVIDIA GPU
- 16 GB RAM
- Intel Core i7 11th generation
- 512 GB SSD

Design everything for local execution and limited hardware. Prefer lightweight dependencies, efficient background processing and CPU-compatible AI models. Detect available Ollama models rather than assuming a particular model is installed. Do not require paid APIs or subscriptions for core functionality.

## 3. Premium user interface

Build a beautiful, modern, futuristic dashboard named **HANZLA'S AI**.

Design requirements:

- Premium dark navy/black theme.
- Electric blue and purple accents.
- Glassmorphism.
- Subtle glowing borders.
- Smooth animations.
- Responsive layout.
- Professional typography and beautiful icons.
- Animated voice waveform.
- Modern cards and widgets.
- Collapsible sidebar.
- Light and dark mode.
- Multiple accent color themes.
- Persistent user preferences.

Create these main navigation sections:

1. Home
2. AI Chat
3. Voice Assistant
4. PC Control
5. File Manager
6. Spotify Control
7. Email Assistant
8. Browser Automation
9. Memory
10. Automation Center
11. System Monitor
12. Settings
13. About

The dashboard should display:

- Personalized greeting.
- Current date and time.
- AI connection status.
- Ollama connection status.
- Voice status.
- CPU usage.
- RAM usage.
- Battery status.
- Storage usage.
- Recent activity.
- Quick actions.
- Recent conversations.
- Automation status.

Use the supplied Jervis dashboard image as a visual reference for layout and atmosphere, but rebrand it as Hanzla's AI. Do not copy inaccurate sample values or pretend features are connected when they are not.

## 4. Local AI engine

Integrate Ollama as the primary AI engine.

Requirements:

- Detect whether Ollama is installed and running.
- Discover locally available models.
- Allow model selection.
- Stream responses into the chat interface.
- Maintain conversation history.
- Support context and memory.
- Display connection errors clearly.
- Allow switching models.
- Provide an offline-friendly mode where supported.

Never pretend that an AI model is connected when it is not. Keep AI integration modular so additional providers can be added later.

## 5. Voice assistant

Build a proper voice interaction system.

Features:

- Speech recognition.
- Text-to-speech.
- Start/stop listening.
- Voice activity indicator.
- Animated waveform.
- Interrupt spoken responses.
- Text and voice modes.
- Configurable wake-word support if practical.
- Microphone selection.
- Voice settings.

The assistant should understand natural commands such as:

- “Open Spotify.”
- “Find my Python project.”
- “Explain this file.”
- “Write an email to my teacher.”
- “Play relaxing music.”
- “Open VS Code.”
- “How much RAM am I using?”

Avoid blocking the main application while listening or speaking.

## 6. Windows PC automation

Build a reliable Windows automation layer.

The assistant should be able to:

- Open installed applications.
- Open websites.
- Find files and folders.
- Read supported document formats.
- Create folders.
- Create text files.
- Rename and organize files.
- Search within selected folders.
- Open Windows Settings.
- Launch Calculator, Notepad and VS Code.
- Check system information.
- Monitor running applications.
- Execute approved automation workflows.

Use Windows-compatible APIs and Python libraries. Do not execute arbitrary AI-generated shell commands without validation. Implement a permission system.

Ask for confirmation before:

- Deleting files.
- Overwriting important files.
- Sending external messages.
- Installing software.
- Changing system settings.
- Performing irreversible actions.

Never expose passwords, API keys or private files to the AI unnecessarily.

## 7. Spotify integration

Build a Spotify control module.

Desired capabilities:

- Launch Spotify.
- Search for songs and artists.
- Play and pause.
- Skip tracks.
- Previous track.
- Control volume.
- Display currently playing track.
- Display artist and album information.
- Search playlists.

Use officially supported Spotify integrations where available. Check Spotify API requirements and account restrictions. Provide an alternative for basic desktop launching and supported playback controls if API access is unavailable. Do not promise unrestricted Spotify control without the necessary account permissions.

## 8. Email assistant

Build an email assistant.

Features:

- Connect Gmail securely.
- View authorized inbox information.
- Search emails.
- Summarize conversations.
- Compose emails using AI.
- Generate professional replies.
- Save drafts.
- Send emails after explicit user confirmation.

Use OAuth where supported. Never hardcode credentials or store passwords in plain text. The AI can prepare an email independently, but must show the recipient, subject and message before sending.

## 9. File manager

Create an intelligent file assistant.

It should:

- Search files by name.
- Search within permitted directories.
- Read supported files.
- Summarize documents.
- Create files.
- Organize folders.
- Find duplicate files.
- Open requested files.
- Help locate downloads and projects.

Use a configurable list of permitted directories. Never scan or upload the entire computer without authorization.

## 10. Memory system

Use SQLite for persistent local memory.

Support:

- Conversation history.
- User preferences.
- Important user instructions.
- Saved notes.
- Task history.
- Automation history.

Provide controls to inspect, edit and delete stored memories. Do not silently save passwords or sensitive information.

## 11. Automation center

Create a visual automation builder.

Examples:

- Open VS Code and a selected project.
- Open Spotify and play a selected playlist.
- Prepare an email draft.
- Find and summarize a document.
- Open a set of frequently used applications.
- Create a daily task reminder.

Support multi-step workflows. Display the steps being performed and their status. Include cancellation and confirmation controls.

## 12. System monitor

Display live system information:

- CPU usage.
- RAM usage.
- Available storage.
- Battery level.
- Network status.
- Running processes.
- Application status.

Use efficient polling and avoid unnecessary resource consumption.

## 13. Security and reliability

This is a local personal assistant, not an unrestricted remote-control system.

Implement:

- Localhost-only server by default.
- Secure session management.
- Protected settings.
- Permission-based automation.
- Input validation.
- Safe file operations.
- Error handling.
- Activity logs.
- Secret management through environment variables or a suitable secure credential store.
- Clear confirmation for consequential actions.

Never execute destructive or sensitive actions solely because the AI generated a command.

## 14. Free-of-cost requirement

My goal is to keep the entire project free to operate wherever reasonably possible.

Prioritize:

- Ollama local models.
- Open-source Python libraries.
- SQLite.
- Free local speech recognition.
- Free local text-to-speech.
- Existing Windows capabilities.
- Free frontend libraries.

Avoid paid AI APIs, subscriptions and unnecessary cloud services. Clearly identify any feature that requires an external account, API approval, internet connection or paid service. Do not describe a service as free if it has usage fees or important restrictions.

## 15. Development workflow

Work incrementally. For each development phase:

1. Inspect existing code.
2. Explain the planned changes.
3. Identify files that need modification.
4. Implement the feature.
5. Test the backend.
6. Test the frontend.
7. Fix errors.
8. Verify existing features still work.
9. Explain how to run and test the feature.

Do not generate enormous amounts of unexplained code. Do not overwrite working files without a reason. Do not move to the next major phase while the current phase has unresolved critical errors. Maintain a project progress document.

## 16. Required development phases

1. **Foundation:** Windows compatibility, architecture, backend/dashboard and Ollama connection.
2. **AI intelligence:** Chat, streaming responses, conversation history and SQLite memory.
3. **Voice:** Microphone, speech recognition, text-to-speech and wake-word support where practical.
4. **Windows control:** Applications, files, folders, system monitoring and automation.
5. **Integrations:** Spotify, Gmail and browser automation.
6. **Advanced features:** Automation builder, personalization, security, testing and optimization.

Do not attempt to build every feature simultaneously. Complete and test each phase before moving on.

## Final objective

Deliver a genuinely working Windows desktop AI assistant with a premium web-based dashboard, local AI through Ollama, voice interaction, Windows automation, file management, Spotify integration, email assistance, persistent memory and customizable workflows.

It should feel like a personal AI command center rather than a basic chatbot.

**Project identity:** HANZLA'S AI

**Attribution:** Built and customized by Hanzla, based on and crediting the original open-source project where applicable. Inspect the repository's license and comply with its attribution, redistribution and source-sharing requirements. Clearly distinguish upstream code from Hanzla's original contributions.

**Final instruction:** Make functionality the priority. A beautiful interface must never be a substitute for working features.

## First task for the coding agent

Do not modify files yet. Inspect the supplied Jervis repository and report:

1. Its framework and architecture.
2. Its current working features.
3. macOS-only dependencies and code paths.
4. Features that already work on Windows.
5. The repository license and attribution requirements.
6. A safe, staged Windows migration plan.
7. The exact files you propose to change in Phase 1.

Wait for approval before making major changes.
