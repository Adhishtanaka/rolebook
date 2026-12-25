## Honest evidence on limits
Companies like to share good news. These studies show a more mixed picture. Some found no gain, or a new risk.

| Study | Who or what | Result | Limits of the study |
|---|---|---|---|
| METR, 2025 | 16 experienced open-source developers, 246 real tasks, random assignment | With AI they were **19% slower**. They believed they were 20% faster. | Small group, big projects they knew well, tools from early 2025. |
| METR, Feb 2026 | New experiment, late 2025 tools | Returning developers: about 18% faster, but the range is 38% faster to 9% slower. New developers: about 4% faster, also not certain. | METR calls the data unreliable, because many developers refused to work without AI. It thinks the real gain is probably higher. |
| Carnegie Mellon, Nov 2025 | Open-source projects that started to use Cursor, compared with similar projects | Speed went up a lot, but **only for a short time**. Code warnings and complexity went up and **stayed up**. | Open-source projects only. Not a random experiment. |
| DORA (Google), Sep 2025 | Large survey, 90% of people use AI at work | AI use goes with more delivery **and less stability**. AI makes strong teams stronger and weak teams weaker. | A survey shows links, not causes. I found no 2026 edition of this yearly report. |
| Veracode, Jul 2026 | Security tests of code from many AI models | About **44% of tasks** gave code with a known weakness. The pass rate, 56%, is almost the same as in the first report (55%). | Veracode sells security tools. The tasks were chosen to test security. |
| Anthropic, Jan 2026 | 52 mostly junior developers learned a new Python library | The AI group scored **50% on a quiz, against 67%** without AI. The time saved was small and not certain. | Small, short study. Anthropic sells AI tools, but this result is against its own interest. |
| AGENTS.md study, Feb 2026 | Coding agents with and without a repository instruction file | Files **did not generally improve success**, and raised cost by over 20%. | Public projects. Meta says its private code is different, because AI has never seen it. |
| Microsoft, Jul 2026 | Tens of thousands of Microsoft engineers | People who used command-line agents merged **about 24% more** pull requests. | Counts pull requests, not value or quality. Microsoft sells one of the tools. |

### What this means for you
- **Do not trust your feeling of speed.** Measure time from start to “works in production”, including review and fixes.
- **More code is not more value.** Count finished features that people use, and bugs that came back.
- **Speed without tests becomes slow later.** Watch code size and complexity.
- **Keep learning.** Ask AI to explain, and write some code by hand, above all when the topic is new.
