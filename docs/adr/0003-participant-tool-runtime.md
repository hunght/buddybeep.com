---
status: accepted
---

# Participant tool runtime over signed-in web tabs

To let **Participants** connect to each other and invoke capabilities inside **Group Chat** **Rooms** without breaking signed-in web-tab support or Chrome Web Store safety, BuddyBeep uses a delimited `<buddy_tool>{...}</buddy_tool>` text protocol backed by an MCP-compatible JSON-Schema `ToolDefinition` (`name`, `description`, `inputSchema`, `tier`). Any reply without a tool tag falls back gracefully to a normal chat message.

This refines [ADR-0002](0002-group-chat-room-model.md) with an explicit, bounded autonomy guardrail: **Tools** are OFF by default on regular Rooms (ON on the `Agent Squad (Tools)` template), in-room tools (`ask_participant`, `handoff_to`, `write_note`, `read_notes`) may auto-run only within a per-turn **Hop Budget** (default 3), and browser/external tools (`web_search`, `read_active_tab`, `capture_screenshot`) always require 1-click user approval unless explicitly trusted for that Room session. Streamable HTTP / JSON-RPC **MCP Servers** (`Settings → MCP Servers`) plug into the exact same runtime as `external` tools with namespaced names (`mcp_<server>_<tool>`), HTTPS-or-loopback URL validation, and mandatory 1-click approval.
