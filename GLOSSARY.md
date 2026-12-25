# BuddyBeep verification

BuddyBeep checks changes across its chat interfaces and provider integrations. Each result states what was actually tested.

## Language

**Dedicated test account**  
A provider account reserved for verification, separate from personal chats and usage.
_Avoid_ Personal profile, test tab

**Live provider check**  
A check that sends prompts through BuddyBeep to a real provider using a **Dedicated test account** and verifies the replies inside BuddyBeep.
_Avoid_ Website check, simulated chat

**Fully verified build**  
A specific version of BuddyBeep for which all required checks passed, including any required **Live provider checks**.
_Avoid_ Build succeeded, looks good

**Daily prompt budget**  
The maximum number of automated test prompts a provider may receive across all verification runs in a day.
_Avoid_ Subscription limit, account quota

## Product

**Group Chat**  
A workspace where 2 to 4 **Participants** collaborate inside a persistent **Room** using your existing signed-in browser sessions.
_Avoid_ All-in-One, squad chat, swarm

**Room**  
A saved multi-bot conversation with 2 to 4 **Participants**, viewable as a chronological Thread or a 2/3/4-column Grid, persisted locally in full.
_Avoid_ Channel, workspace, multi-thread

**Participant**  
One bot slot inside a **Room**, pairing a model provider (Gemini, ChatGPT, Claude, or Grok) with a unique `@handle` and an optional specialist role.
_Avoid_ Agent, contender, agent instance, slot

**Shared Context**  
Cross-bot awareness in a **Room** where each **Participant** receives recent messages from other **Participants** since it last spoke.
_Avoid_ Global memory, full history dump

**Relay Chain**  
Sequential execution mode in a **Room** where **Participants** reply one after another so each builds directly on the previous reply, instead of replying in parallel.
_Avoid_ Auto-loop, pipeline

**AI Battle Arena**  
A competitive 2-bot showdown workspace with 7 game modes, voting, and local Elo ratings, distinct from **Group Chat**.
_Avoid_ Compare tab, multi-chat

**Tool**  
An MCP-compatible capability (built-in or user-connected) that a **Participant** can invoke via a structured **Tool Call** inside a **Room**.
_Avoid_ Action, plugin, function

**Tool Call**  
One structured `<buddy_tool>` invocation emitted by a **Participant**, including its arguments, approval state, and returned result.
_Avoid_ Function call, command block

**Hop Budget**  
The maximum number of chained **Tool Calls** allowed per user turn in a **Room** before control returns to the user (default: 3).
_Avoid_ Loop cap, depth limit

**Room Scratchpad**  
Persistent shared notes stored inside a **Room** that all **Participants** (`read_notes` / `write_note`) and the user can read and update.
_Avoid_ Global memory, clipboard

**Bot**  
A persistent, named specialist assistant with its own colored mascot avatar, backing model (Gemini, ChatGPT, Claude, or Grok), `About` instructions, conversation thread, **Routines**, and **Bot Library**.
_Avoid_ Persona, custom agent

**Primary Bot**  
The starred default **Bot** that acts as Chief of Staff, routes tasks to other **Bots**, and receives completion reports.
_Avoid_ Root bot, manager bot

**Routine**  
A scheduled recurring prompt attached to a **Bot**, executed via `chrome.alarms` while Chrome is open (capped at 10 auto-runs per day).
_Avoid_ Cron job, background task

**Bot Library**  
Saved outputs, reports, and artifacts collected under a **Bot**, inspectable in its right panel.
_Avoid_ Files, bookmarks
