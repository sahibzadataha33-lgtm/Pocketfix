# PocketFix — Interactive AI Phone Troubleshooting Assistant

A genuine AI-powered smartphone troubleshooting web application built with Node.js (zero external dependencies), semantic HTML5, Vanilla CSS, and modern ES Modules.

## Features

- **Device-specific guidance**: Brand selector (with custom brand support), exact model input with model suggestions, and optional OS/event context.
- **Real AI API integration**: Proxies requests securely through a Node.js backend (`POST /api/troubleshoot`) supporting Google Gemini, OpenAI, and Anthropic APIs. No fake responses or hardcoded troubleshooting libraries.
- **Structured, easy-to-read output**: Possible causes ranked by likelihood, ordered solutions from easiest to most advanced, estimated time, difficulty badges, and clear signs for when to visit a service center.
- **Safety-first guardrails**: Urgent hazard detection (swollen battery, smoke, heat, liquid damage), safety warnings placed **before** risky actions, and dual-layer protection (prompt + server-side audit) ensuring factory resets and data wipes always warn users about permanent data loss and require explicit backup acknowledgment before revealing reset steps.
- **Interactive diagnostics**: Animated loading state, step completion tracking, "Solved it" celebration, live AI follow-up questions, copy-to-clipboard summary, and print-friendly layout.

## Setup

1. Ensure Node.js 20+ is installed.
2. Copy `.env.example` to `.env` or export one provider API key in your environment:
   - `GEMINI_API_KEY` (default, uses `gemini-2.5-flash`)
   - `OPENAI_API_KEY` (uses `gpt-4o-mini`)
   - `ANTHROPIC_API_KEY` (uses `claude-sonnet-4-20250514`)
3. Start the server:
   ```bash
   npm start
   ```
4. Open `http://localhost:3000`.
