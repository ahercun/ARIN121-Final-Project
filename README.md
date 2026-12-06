# Study Planner

An AI application that turns one upcoming exam into a realistic day-by-day study plan. Built for ARIN 121 using Google AI Studio (Playground and Build).

## What it does

College students enter their course, exam date, exam start time, study hours per day, and topics with a confidence rating (1-5). The planner:

- Checks whether the available time is enough, tight, or not enough, and shows its math
- Schedules weaker topics first, finishes with review days, and keeps the day before the exam review only
- Applies an exam-day rule: no study on exam day for a morning exam, and light review only (ending an hour before) for an afternoon exam
- Rebuilds only the remaining days when the student reports a change (for example, "I missed Tuesday"), carrying unfinished work forward
- Declines anything that is not study planning

## Links

Published app: https://study-planner-236787083540.us-east1.run.app 

## Repository contents

| Path | Description |
|---|---|
| `prompts/system-prompt-v0.txt` | Initial system prompt |
| `prompts/system-prompt-v1.txt` to `v4.txt` | Versions saved after each Playground development cycle |
| `prompts/build-prompt.txt` | Main prompt used in Build mode |
| `app/` | Application code exported from Build |

The final system prompt is `prompts/system-prompt.txt`. The app uses it unchanged.

## Prompt versions

| Version | Change |
|---|---|
| v0 | Initial prompt based on the application design |
| v1 | Ask for one missing input at a time, with no lists (Cycle 1) |
| v2 | [Cycle 2: exam start time, exam-day rule, feasibility check] |
| v3 | [Cycle 3: unrelated prompts] |
| v4 | [Cycle 4: step-by-step available-hours calculation and replan contract] |

## How to use

1. Open the app and fill in the course, exam date and time, hours per day, and topics.
2. Set a confidence slider (1 = very weak, 5 = very strong) for each topic.
3. Select "Build my plan" and review the feasibility result and the plan table.
4. Use the box under the plan to report changes or missed days, and the planner will rebuild the remaining days.
