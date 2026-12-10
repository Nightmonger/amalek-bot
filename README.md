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

A ready-made Docker image for both x86 and ARM servers is built by GitHub Actions on every push to `main` and published as `ghcr.io/nightmonger/amalek-bot:latest`. The server doesn't need the source code, only two files: `docker-compose.yml` and `.env`.

```bash
mkdir amalek-bot && cd amalek-bot
curl -fsSLO https://raw.githubusercontent.com/Nightmonger/amalek-bot/main/docker-compose.yml
curl -fsSL https://raw.githubusercontent.com/Nightmonger/amalek-bot/main/.env.example -o .env
nano .env                   # fill in GEMINI_API_KEY or ANTHROPIC_API_KEY
docker compose pull
docker compose up -d
docker compose logs -f      # shows the QR code (Ctrl+C to stop watching)
```

On the bot's phone, open WhatsApp > **Linked devices** > **Link a device** and scan the QR code from the logs.

If you can't scan a QR code from the server logs, link with a pairing code instead:

1. Set `PAIRING_PHONE` in `.env` (digits only, with country code, e.g. `9725XXXXXXXX`).
2. Run `docker compose up -d` again.
3. The logs print an 8-character code.
4. On the phone, choose **Link with phone number instead** and enter the code.

The WhatsApp session and the stored messages live in the `amalek-data` Docker volume, so restarts don't need a new scan. Then add the bot's number to your groups.

**Updating** to the latest version:

```bash
docker compose pull && docker compose up -d
```

**If WhatsApp logs the bot out**, link it again from scratch. This also deletes the stored messages.

```bash
docker compose down -v && docker compose up -d
```

To build the image yourself instead of pulling it, run `docker build -t ghcr.io/nightmonger/amalek-bot:latest .` from a clone of the repo.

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
