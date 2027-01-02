# DomitorAI

**Svatantra Dev** (स्वतन्त्र) — building local-first tools.

## Projects

| Project | Description |
| --- | --- |
| [MCP Code Editor](https://github.com/DomitorAI/mcp-code-editor) | Local MCP server (C# / .NET 10, Windows) that lets any AI agent — a cloud web chat or a local MCP client — read, edit, build and test your project on disk. OAuth 2.1 + PKCE, single-file installer, one-line bootstrap. |
| [UiGuide Agent](https://github.com/DomitorAI/ui-guide-agent) | AI help agent for any app with a UI: guides users step by step through the interface (which button, what happens next), in their language. Server (.NET 10 / Docker) + SDKs for WPF, WinForms and web, a Companion for any other Windows app; routes read from your code, answer cache. Only UI structure and labels leave the app. |
| [Scarwise](https://github.com/DomitorAI/scarwise) | Your AI agents make a mistake once. Not twice. A local safety layer between AI agents (Claude Code, Codex, Gemini CLI, Cursor, Copilot, Kiro, Qwen Code, OpenCode, Claude.ai, ChatGPT) and their tools: a tool mistake already made on your computer is stopped before it runs, in every agent. One step to install: `npm install -g scarwise`. |
| [StayLit](https://github.com/DomitorAI/staylit) | Keeps your Windows screen from locking while the PC is idle. Zero setup: finds the lock time (company policy, screen saver, power plan) by itself and moves the mouse 1 pixel and back right before it, only when the PC is idle. No admin rights, single small `.exe`. |
| [Parlanote](https://github.com/DomitorAI/parlanote) | The vocabulary notebook that speaks — for teachers, students and everyone learning a language. Write a word or phrase: it checks the spelling, fills in the translation and says it out loud; test yourself, print a practice sheet, send a word list to your class in any messenger. Windows and Android, 17 languages, works offline. Free, no account, no ads. |
| [ScriVerus](https://github.com/DomitorAI/scriverus) | The AI wrote the note. Who checks the scribe? An open research prototype that reads the consultation transcript next to the note written by an AI medical scribe and flags what was left out, made up or changed — each flag with the exact quote. Vendor-independent. Tested on public datasets only; evaluation data and results are public. Not a medical device. |
| [Saidao](https://github.com/DomitorAI/saidao) | The robot says "done". The hospital checks it. A free test bench for robots that work with the public Hospital Controller simulator (ROS 2): it gives your robot hospital missions, makes things go wrong on the way and decides PASS or FAIL from what the devices show, not from what the robot reports. 40 scenarios; `run first` checks 8 in about 15 minutes. Linux + Docker, GPL-3.0-or-later. |
| [HistoQuiz](https://github.com/DomitorAI/histoquiz) | The practical exam on slides, without the microscopes. Timed practical exams on scanned microscope slides, for university departments of histology, pathology and cytology: the same slides, time and conditions for every student; the teacher follows the exam live, grades and exports the results. Runs on the university's own server. Licensed installation. |
| [Discrimen](https://github.com/DomitorAI/discrimen) | Same call, new answer? An open research prototype that runs your project's own library calls on the old and the new version of a dependency and shows what changed, before you merge the Dependabot or Renovate pull request. Every difference comes with its evidence. Python, JavaScript and TypeScript; code, results and open problems are public. Apache-2.0. |

*More projects coming.*

## How I work

- English READMEs and commits
- every release: full build + test suite (hundreds of tests) in CI before publish
- automatic release flow — the public repo keeps only the latest version
- release notes in plain words: what changed for you, not how
- security issues are reported privately — every repo has a `SECURITY.md`
- public repos hold the docs and releases; the source is public only where the repo says so
