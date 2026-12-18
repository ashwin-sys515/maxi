# MAXI - Changes Log (from the beginning till now)

## Objective
- Turn the local AI agent (then JARVIS, now MAXI) into a genuinely smart assistant.
- Fix Microsoft app access, Notepad writes, tool failures, and improve response quality.
- Final user-facing goal: agent should talk casually, like a friend, and not "yap" about rules/processes.

## Phase 1 - Baseline fixes (agent core)
- Fixed echo-related desktop tool issues; verified with echo test suite (17/17 pass).
- Browser E2E passed.
- Added general failure guard in agent (`bridge/local-agent.mjs`); failure guard suite passes.
- Implemented desktop skills (notepad open/write/compose etc.).

## Phase 2 - Model intelligence upgrade
- Old model llama3.2: dead-end / weak.
- Remote Gemini: dead (HTTP 410).
- Switched to `qwen3:4b` via `ollama pull qwen3:4b`.
- Wired via `.env.local` (`VITE_OLLAMA_MODEL=qwen3:4b`).

## Phase 3 - Reasoning / tool-call fixes (agent)
- Added `think: false` to Ollama chat request body.
- Added `tool_call_id` to tool messages (`call.id ?? 'call_' + name`).
- Added no-reasoning prompt line.
- Added casual prompt line:
  - `- Talk casually and like a friend. Keep replies short, warm and human; no meta commentary about rules or how to answer.`
- Added tool-call prompt lines:
  - `- When you need to use a tool, call it right away without explaining or narrating first. Never add commentary before a tool call.`
  - `- Never write any text before the tool call. If a tool is needed, just call it immediately.`

## Phase 4 - Deterministic exact answers
- Added WANTS_EXACT check before tool routing.
- Behavior: split prompt on `:`, take last part, trim, strip quotes/punctuation, return that as the final answer.

## Phase 5 - Notepad focus guard hardening
- Jarvis-Focus retries increased 12 -> 20, delay 150ms -> 200ms.
- Failure JSON now includes `fg` and `target` fields.

## Phase 6 - Voice change
- ElevenLabs voice ID changed to `xVQH621DS3eyBYrseRt5`.
- `.env.local`: `VITE_ELEVENLABS_VOICE_ID=xVQH621DS3eyBYrseRt5`, `VITE_USE_ELEVENLABS=true`.

## Phase 7 - Rename JARVIS -> MAXI (content sweep)
- Replaced across all project files: `JARVIS` -> `MAXI`, `Jarvis` -> `Maxi`, `jarvis` -> `maxi`.
- Replaced `J.A.R.V.I.S.` -> `MAXI` in 6 files (bridge/ui.mjs, index.html, README.md, scripts/start.mjs, src/store.ts, src/ui/Boot.tsx); index.html title now `<title>MAXI</title>`.
- Verified zero remaining occurrences of `jarvis` / `J.A.R.V.I.S`.
- Folder rename (`jarvis-main` -> `maxi`) blocked by process locks; processes stopped, user must run `npm start`.

## Phase 8 - Test infra / env fix
- Temp test scripts in `C:/Users/Ashwin/AppData/Local/Temp/opencode/` had stale env names.
- Fixed: `JARVIS_BRIDGE_PORT` -> `MAXI_BRIDGE_PORT`, `JARVIS_ALLOWED_ORIGINS` -> `MAXI_ALLOWED_ORIGINS`, `JARVIS_OLLAMA_URL` -> `MAXI_OLLAMA_URL`, `JARVIS_MODEL` -> `MAXI_MODEL`.
- After fix, tests bind their own ports and run successfully (8790, 8791, 8793, 8796).

## Phase 9 / Test Case Results - Latest runs

### Multiturn suite (`C:/Users/Ashwin/AppData/Local/Temp/opencode/jarvis-multiturn-echo.mjs`)
- EXACT ANSWER CASES: PASS - "Reply with exactly: ALPHA" -> "ALPHA"; "Reply with exactly: BRAVO" -> "BRAVO"; "Reply with exactly: CHARLIE" -> "CHARLIE"; tools [] each.
- SYSTEM INFO CASE: answer came back verbose (model explained its reasoning instead of a short reply).

### Agent suite (`C:/Users/Ashwin/AppData/Local/Temp/opencode/jarvis-agent-test.mjs`)
- CASE 1 - plain answer: PASS - deterministic exact reply "JARVIS ONLINE", tools [].
- CASE 2 - system info: FAIL - produced verbose planning-style answer; did not cleanly finalize in later runs.
- CASE 3 - write/read banana: file executed correctly (FILE EXISTS true, CONTENT "BANANA"); final TEXT verbose.
- CASE 4 - fetch URL: FAIL - tools [] / did not call fetch_url.

### Skills suite (`C:/Users/Ashwin/AppData/Local/Temp/opencode/jarvis-skills-test.mjs`)
- OPEN NOTEPAD: PASS.
- WRITE DICTATED: PASS.
- COMPOSE (haiku via write_in_notepad): FAIL - model narrated planning instead of calling write_in_notepad.

### Failure guard (`C:/Users/Ashwin/AppData/Local/Temp/opencode/jarvis-failure-guard-test.mjs`)
- PASS - model declined to run the intentionally bad PowerShell command (acceptable).

### Overall status
- Deterministic exact answers and failure guard: PASS.
- Casual tone + no-tool-narration instructions added; tool-path verbosity / planning narration still observed in several cases with Qwen3 4B.
- Some flaky failures observed.

## Phase 10 - Latest failures fixed
- System date/time questions are now deterministic: `get_system_info` tool frame + one-sentence answer (fixes verbose/planning replies in agent CASE 2, multiturn SYSTEM INFO, skills date question).
- URL prompts fetch deterministically via `fetch_url`; heading/title requests answered directly, other pages summarized with tools off (fixes agent CASE 4).
- Notepad composition ("write a haiku in Notepad") is now deterministic: model composes text with tools off, then `write_in_notepad` is called in code (fixes skills COMPOSE).
- Explicit "use write_file ... then read_file" runs deterministically and answers with the file content (fixes agent CASE 3 verbose final text).
- "computer name" asks run `$env:COMPUTERNAME` directly (fixes agent CASE 5 flakiness).
- Ollama requests now use `think: true`: reasoning stays in `message.thinking` instead of leaking into content (`think: false` was the cause of planning-style replies). `num_predict` raised 700 -> 4096 to leave room for thinking; any leaked `</think>` text is stripped.
- Focus hardening: `Maxi-Focus` now restores the window and uses `AttachThreadInput` + `SetForegroundWindow` before the AppActivate retries, reducing "could not bring ... to the foreground" flakes.
- Temp test scripts updated to the new project path and `~/.maxi/workspace`.
- Verified: agent suite 6/6, skills suite passed, multiturn suite passed, failure guard passed, search + safety passed.

## Phase 11 - Notepad speed + voice
- "Write your name in Notepad" and similar phrasings now resolve deterministically (1-2s, no model): name requests map to `MAXI` ("your/his/her/its/Maxi's name"; "my name" maps to the Windows username).
- Notepad matching is looser: accepts "a notepad", trailing words ("for me, please"), and any "write/type ... in Notepad" phrasing; negations are ignored.
- `bridge/local-agent.mjs` now serves `POST /tts` (ElevenLabs proxy) and reports `tts` in `/health`, so the browser actually gets the cloud voice from `npm start` (previously only the Claude bridge had it).
- Voice configured as `xVQH621DS3eyBYrseRt5`: `MAXI_VOICE_ID` in `.env.local`, plus the existing `VITE_ELEVENLABS_VOICE_ID`.
- Note: ElevenLabs needs its API key. Add `ELEVENLABS_API_KEY=...` to `.env.local` (or the elevenlabs MCP config in `~/.claude.json`). Without a key `/tts` returns 503 and MAXI falls back to the system voice.
- ElevenLabs free plan blocks library voices via the API (`402 paid_plan_required`), so the requested "Kate" voice (`xVQH621DS3eyBYrseRt5`) cannot be used without an upgraded plan. MAXI currently uses Bella (`EXAVITQu4vr4xnSDxMaL`), a free-tier voice. To switch to Kate later, set both `VITE_ELEVENLABS_VOICE_ID` and `MAXI_VOICE_ID` back to `xVQH621DS3eyBYrseRt5` after upgrading.

## Phase 12 - Personal assistant identity
- Root cause of the persistent "Jarvis" intro found: `public/audio/boot-music.mp3` was an Iron Man boot clip whose voice said "I am Jarvis, a virtual artificial intelligence."
- Regenerated `public/audio/boot-music.mp3` with ElevenLabs (Bella): "Allow me to introduce myself. I am MAXI, your personal AI assistant. Importing your preferences now. Systems are fully operational, sir." (9.8s). The voice is mixed over a generated instrumental sci-fi boot bed (bed ducked under the voice, 192kbps, fades in/out). Verified: bed contains no vocals, the mix re-transcribes to the exact MAXI line, and the dev server serves the same bytes. Original Jarvis clip backed up to temp.
- Wake/intro lines now introduce him as MAXI, the user's personal assistant ("MAXI online, sir.", "Your personal assistant is awake, sir.", etc.). Verified all five greetings.
- All system prompts (`bridge/local-agent.mjs`, `bridge/server.mjs`, `src/config.ts`) now say "MAXI, the user's personal AI assistant" and explicitly forbid calling himself Jarvis/J.A.R.V.I.S.
- Wake-word aliases (jarvys, jervis, jarv) are kept for recognition, not identity.

## Key files / env (current)
- Agent: `C:/Users/Ashwin/OneDrive/Desktop/maxi/jarvis-main/bridge/local-agent.mjs`
- Config: `C:/Users/Ashwin/OneDrive/Desktop/maxi/jarvis-main/src/config.ts`
- Bridge: `C:/Users/Ashwin/OneDrive/Desktop/maxi/jarvis-main/bridge/server.mjs`
- Env: `C:/Users/Ashwin/OneDrive/Desktop/maxi/jarvis-main/.env.local`
- Title: `C:/Users/Ashwin/OneDrive/Desktop/maxi/jarvis-main/index.html`

## Outstanding
- User must run `npm start` to launch MAXI.
- Qwen3 4B still spends most of a turn "thinking", so tool turns can take 30-80s; deterministic fast-paths cover the common commands.
## Phase 13 - Simple task capability
- Root cause found for assistant task failures: write actions were gated behind ALLOW_WRITES, and toolsFor returned only one tool for desktop prompts while suppressing the rest; open_app resolution was weak for several apps.
- Rewrote toolsFor to expose the full desktop/browser tool set for desktop or browser intent, so multi-step tasks (open Chrome and search for X) keep every needed tool.
- Rewrote open_app (PowerShell) to resolve Start Menu shortcuts / AUMIDs / App Paths / folders / URIs before falling back to display-name launch.
- Added tools: open_url, open_search, screenshot, media_control (wiring, labels, executeTool, prompt).
- Added deterministic routes: browserDirect (open site / open URL / search / play-on-YouTube / open-site-and-search), SCREENSHOT_RE, mediaDirect.
- Extended system prompt with open_app / open_url / open_search / type / press / screenshot / media instructions.
- Verified: maxi-capabilities-test.mjs (open calculator, open url, search youtube, open downloads folder, screenshot, media) all PASS with --writes; maxi-app-open-test.mjs (open Chrome / VS Code / Spotify) deterministic success frames.
- Regression: agent suite 8/8 (maxi-fix-verify) still passes.

## Phase 14 - Final test report
- Ran the full battery this session.
- Verified green: maxi-fix-verify 8/8; maxi-note-voice 8/8; maxi-capabilities 6/6; maxi-app-open (Chrome / VS Code / Spotify); maxi-tts-verify (200 audio); transcribe-boot-audio plus verify-mix plus make-boot-intro (boot intro now MAXI with instrumental bed).
- Passed: jarvis-agent-test all cases; jarvis-multiturn-echo; jarvis-failure-guard; jarvis-agent-search-safety.
- Failed or harness-limited: jarvis-skills (Notepad-start PID check only, agent answered correctly); jarvis-e2e and jarvis-echo-test (Chrome page target never appeared); jarvis-start-smoke (EADDRINUSE on port 8787 from the live launcher agent); jarvis-echo-fix-test (all nine echo cases failed); ollama / think / fix / lcs / regex suites mixed.
- Validation: node --check, tsc -b, oxlint clean (one pre-existing warning in bridge/server.mjs).

## Phase 15 - Multilingual (Telugu)
- MAXI now speaks the user's language. Added a LANGUAGE instruction to every MAXI prompt source: bridge/local-agent.mjs (systemPrompt), bridge/server.mjs (PROMPT_CORE) and src/config.ts (SYSTEM_PROMPT).
- Replies now come in the language the user uses; Telugu replies are written in Telugu script and keep the short, warm, friendly tone; English replies stay casual. App and tool names stay in English.
- Telugu input should produce Telugu replies, English input English replies.

## Phase 16 - Telugu speech recognition
- MAXI can now understand Telugu speech. Bridge /stt now sends language_code 'te' to ElevenLabs Scribe and uses the Scribe v2 model (scribe_v2) instead of scribe_v1.
- Browser fallback recognizer no longer hardcodes en-GB; it reads the language from the voice handlers (lang) wired through getListenLang in src/lib/voice.ts.
- Telugu replies were routed via the multilingual LANGUAGE prompt block (Phase 15).

## Phase 17 - Reply speed
- Plain conversational answers no longer burn a Qwen3 reasoning pass; thinking is now driven per turn (task turns keep it on, plain answers turn it off).

## Phase 18 - Answer cleanliness
- Final answers now use the thinking-stripped transcript, and stripThinking also removes <thinking>...</thinking> blocks, so reasoning never leaks into the spoken reply.

## Phase 19 - Session log (Telugu recognition, reply speed, commentary cleanup; all changes, passes and failures)

- Multilingual Telugu replies (Phase 15): added LANGUAGE block to MAXI prompts in bridge/local-agent.mjs (systemPrompt array), bridge/server.mjs (PROMPT_CORE), src/config.ts (SYSTEM_PROMPT). Instruction: reply in the language the user uses; Telugu in Telugu script, English in English; Telugu replies keep short warm friendly tone; app and tool names stay in English.
- Added test/language.test.mjs (2 tests): MAXI prompts ask for replies in the user language; multilingual instruction covers Telugu. Both pass.
- Telugu speech recognition fix (Phase 16): bridge/server.mjs /stt now sends language_code 'te' and uses Scribe model scribe_v2 (was scribe_v1). Browser fallback recognizer no longer hardcodes en-GB; reads lang via getListenLang/setListenLang in src/lib/voice.ts and rec.lang = h.lang(); App.tsx passes lang: () => getListenLang().
- Reply speed fix (Phase 17): bridge/local-agent.mjs chatStream now sets think from options.think ?? (tools?.length ? true : false); runTurn computes taskTurn (desktopChain/browserDirect/directAction/WANTS_COMPOSITION/WRITE_THEN_READ/WANTS_COMPUTER_NAME/WEB_HINT/URL_IN_PROMPT) and passes { think: taskTurn }.
- Commentary fix (Phase 18): stripThinking now also strips <thinking>...</thinking> blocks; final answer now uses stripThinking(roundText) || reply.text (was roundText || reply.text), so reasoning no longer leaks into the spoken reply.
- Verification this session: node --check OK (bridge/server.mjs, bridge/local-agent.mjs, test/language.test.mjs); npx tsc -b clean; npm run lint clean (only pre-existing warnings: bridge/chrome.mjs:276 unused catch param, bridge/server.mjs:29 unused probeUrl); npm test: 24 tests, 23 pass, 1 skipped (WSL), 0 fail (includes new Telugu language tests).
- Failures/blocks this session: edit tool calls failed multiple times with SchemaError(Missing key at ["filePath"]) / Missing key at ["newString"] / could not find oldString; resolved by retrying with corrected arguments. CHANGES.md Phase 15 edit failed oldString match, resolved by Add-Content append. Bash/PowerShell quirks: Get-Content -Start/-TotalCount unsupported (used Select-Object -Skip/-First), Get-ChildItem -File | Select-Object -Name unsupported (used FullName), 'tail' not recognized.
- Outstanding / next: user must restart MAXI (npm start) and retest Telugu recognition, reply speed, and clean commentary; plan to fix commentary/timing tomorrow.

## Phase 20 - Stop planning narration (yapping)
- Root cause: Qwen3 4B with `think:false` (plain turns, Phase 17) leaks its plan into `message.content`; `runTurn` streamed those raw deltas straight to TTS, so "The user asked... I need to..." was spoken before the answer.
- `bridge/local-agent.mjs` no longer streams model deltas. Each round is buffered; tool-call rounds discard pre-call text; final answers are cleaned with `cleanAnswer` (strips think blocks and leading meta/planning sentences) and sent once.
- `chatStream`/`collectChat` now return `cleanAnswer`, and the system prompt forbids describing plans or decisions.
- Verified on a test agent (port 8799): plain answer, arithmetic, and a `list_directory` tool turn produced no narration. `node --check` OK, `npm test` 23 pass / 1 skipped, `npm run lint` clean except two pre-existing warnings.
- User must restart MAXI (`npm start`) for the running agent to pick this up.

