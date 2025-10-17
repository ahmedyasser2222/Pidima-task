# PIDIMA Chat UI

A small messaging demo built with plain HTML, CSS, and vanilla JavaScript. It showcases a clean chat layout, message status updates, and persistent history storage.

## Design Decisions

- **Separated layers:** The structure lives in `index.html`, styles in `styles.css`, and logic in `script.js` to keep navigation straightforward.
- **Theme toggle via `data-theme`:** Dark and light palettes rely on CSS variables switched at the `<body>` level—minimal duplication, instant theme flip.
- **Responsive layout:** Rounded containers, gentle shadows, and entry animations mimic modern chat apps while remaining mobile friendly.
- **Message status flow:** Timers promote each outgoing message from `sent` to `delivered` to `read`, persisting every step in `localStorage` so reloads keep the same state.
- **Timer cleanup on reset:** Clearing the chat also cancels all pending timers to avoid late-arriving updates after the UI has been wiped.
- **Seeded content:** A welcome message and light bot replies ensure first-time visitors see how the interface behaves without extra setup.

Open `index.html` in a browser to try sending messages, watch status transitions, and toggle between themes.***
