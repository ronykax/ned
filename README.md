# Ned

This is my idea of a personal agent done right. Ned compacts context cleanly, keeps a small tool set, manages memory like a wiki, and doesn't cut corners on channels.

## Pieces

Ned and everything he needs can each be hosted in a different place.

- **Database:** Turso SQLite database for chats and jobs (`bun db:studio`)
- **Sandbox:** Runs Ned's commands on the host (`bun sandbox`)
- **Scheduler:** Runs one-off and recurring jobs (`bun scheduler`)
- **iMessage:** My daily driver channel, kept simple (`bun channel:imessage`)
- **Discord:** A channel that supports every feature (`bun channel:discord`)
- **TUI:** The first channel, a little rough but it works (`bun channel:tui`)

---

Ned is built for my own simple needs and isn't meant for you to self-host. If you like how he works, feel free to have your agent read through the code and borrow ideas from his capabilities.

Much of Ned's inspiration came from [Catty](https://github.com/buape/catty) by Buape Studios.
