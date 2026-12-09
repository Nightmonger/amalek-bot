# amalek-bot (אמלק)

A WhatsApp group bot with one job: when someone writes `!אמלק 6`, it replies with a summary of the group's last 6 hours. It's built for Hebrew groups, but the summary comes back in whatever language the group writes in. Summaries are written by **Claude** or **Google Gemini**, and you choose which one in `.env`.

## Usage in a group

| Message | What happens |
|---|---|
| `!אמלק` | Summarizes the last 12 hours (the default) |
| `!אמלק 6` or `!אמלק #6` | Summarizes the last 6 hours |
| `!אמלק 1.5` | Summarizes the last hour and a half |

Anyone in the group can ask. You can go back up to 48 hours, and a group can get one summary every 2 minutes. All of these limits can be changed in `.env`.

## How it works

- **WhatsApp connection:** [Baileys](https://github.com/WhiskeySockets/Baileys) links the bot to a regular WhatsApp account as a "linked device", the same way WhatsApp Web does. Baileys is unofficial, so WhatsApp can ban the number. A bot that only answers when asked is low risk, but **use a spare number, not your personal one**. (Meta's official Cloud API can't join existing groups.)
- **Storage:** WhatsApp doesn't give a bot past history, so the bot saves group messages as they arrive in a local SQLite database (`data/messages.db`): sender name, time, text, and placeholders such as `[תמונה]` or `[הודעה קולית]` for media. Edits and deletions are applied, and messages older than 72 hours are deleted. A summary can only cover the time since the bot joined the group.
- **Summary:** the messages go to the AI provider you chose, with a prompt asking for a short summary formatted for WhatsApp. The summary covers topics, decisions, plans and open questions.
  - **Claude** (`claude-opus-5-5` by default) is paid per use. A typical summary costs a few cents.
  - **Gemini** (`gemini-flash-latest` by default, which always points at Google's newest Flash model) has a [free tier](https://ai.google.dev/gemini-api/docs/rate-limits). The free tier has daily request limits, and Google may use free-tier data to improve its products.

> **Privacy:** group messages are stored on your server and sent to Anthropic or Google to be summarized. Let the group know the bot is there.

## Setup

You need:

- a spare phone number with WhatsApp installed
- an AI API key: either an [Anthropic API key](https://console.anthropic.com) for Claude, or a free [Gemini API key](https://aistudio.google.com/apikey)
- a small always-on server with Docker. Any cheap VPS works: 1 vCPU and 1 GB RAM is plenty.

```bash
git clone <this repo> amalek-bot && cd amalek-bot
cp .env.example .env        # then fill in ANTHROPIC_API_KEY or GEMINI_API_KEY
docker compose up -d --build
docker compose logs -f      # shows the QR code
```

On the bot's phone, open WhatsApp > **Linked devices** > **Link a device** and scan the QR code from the logs.

If you can't scan a QR code from the server logs, link with a pairing code instead:

1. Set `PAIRING_PHONE` in `.env` (digits only, with country code, e.g. `9725XXXXXXXX`) and restart.
2. The logs print an 8-character code.
3. On the phone, choose **Link with phone number instead** and enter the code.

The session is saved in `data/auth.db`, so restarts don't need a new scan. Then add the bot's number to your groups.

If WhatsApp logs the bot out, delete `data/auth.db` and link again.

### Running without Docker

You need Node.js 20 or newer.

```bash
npm ci
npm run build
GEMINI_API_KEY=... npm start   # or ANTHROPIC_API_KEY=...
```

## Configuration (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `ANTHROPIC_API_KEY` | empty | Anthropic API key (for Claude) |
| `GEMINI_API_KEY` | empty | Google AI Studio key (for Gemini) |
| `SUMMARY_PROVIDER` | auto | `claude` or `gemini`. If empty, the bot uses whichever key is set, and Claude if both are |
| `PAIRING_PHONE` | empty | Link with a pairing code for this number instead of a QR code |
| `TRIGGER` | `!אמלק` | Command word |
| `DEFAULT_HOURS` | `12` | Hours to summarize when no number is given |
| `MAX_HOURS` | `48` | Largest window a user can ask for |
| `COOLDOWN_SECONDS` | `120` | Minimum time between summaries in one group |
| `RETENTION_HOURS` | `72` | How long messages are kept |
| `CLAUDE_MODEL` | `claude-opus-5-5` | Claude model used for summaries |
| `GEMINI_MODEL` | `gemini-flash-latest` | Gemini model used for summaries |
| `TIME_ZONE` | `Asia/Jerusalem` | Time zone shown to the model |
| `MAX_TRANSCRIPT_CHARS` | `300000` | Cap on the transcript size; the oldest messages are dropped first |

## Development

```bash
npm ci
npm test          # unit tests
npm run typecheck
npm run dev       # run from source with tsx
```

## License

MIT
