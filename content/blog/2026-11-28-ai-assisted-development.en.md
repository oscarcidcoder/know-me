---
title: "AI-assisted development: my 2026 SDLC"
date: 2026-11-28
summary: "How I use agents and AI assistants without losing control: where they help, where they get in the way, and what I always review by hand."
tags: [ai, productivity, quality]
lang: en
slug: ai-assisted-development
---

I have been writing software for over a decade, and AI has not changed *what* I build, but it has changed a lot of *how* I build it. The difference between a useful assistant and a source of technical debt lies in the rules you use it with.

## Where AI really helps

- **Legacy code exploration**: summarizing huge classes and locating entry points.
- **Fast prototyping**: a first skeleton I then refine by hand.
- **Tests**: proposing edge cases I miss at 6 p.m.
- **Assisted refactoring**: renaming, extracting and applying patterns consistently.
- **Documentation**: README, changelogs and PR descriptions.

## Where I keep the steering wheel

| Task | Who decides |
| --- | --- |
| Architecture design | me + the team |
| Security review | me, always |
| Merge to `main` | mandatory human review |
| Boilerplate generation | AI, with review |
| Domain names | me |

> AI writes fast, but the judgment about whether the code is correct is still yours.

## A concrete workflow

What works best for me is short loops with automated verification at every step:

```bash
# 1. Clean branch with a narrow task
git switch -c feat/nfc-timeout

# 2. Generate changes with the agent on a small scope
# 3. Run the quality suite before even looking at the diff
flutter analyze && flutter test

# 4. Review the diff as if a junior had written it
git diff --stat
```

If a step fails, the agent sees the error and retries, but it **never** skips verification. The goal is not to delegate responsibility, it is to speed up the mechanical part.

## What I always review by hand

1. New dependencies — one line in `pubspec.yaml` can pull in a whole tree.
2. Error handling and edge states.
3. Permissions and sensitive data.
4. Concurrency: `async`, streams and cancellation.
5. Anything touching money, payments or hardware.

## Closing thoughts

AI has raised the ceiling of what one person can sustain. But the floor is still set by discipline: tests, review and understanding the business. If the assistant writes the code, you are still accountable for what happens in production.

How do you use it? I would love to compare workflows — you can reach me from the contact section.
