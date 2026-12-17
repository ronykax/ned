import { cursorTo } from "node:readline";
import { loadMessages } from "@ned/agent";
import { render } from "ink";
import { App, chatId } from "./app.tsx";

const scrollScreenIntoHistory = () => {
  process.stdout.write("\n".repeat(process.stdout.rows - 1));
  cursorTo(process.stdout, 0, 0);
};

const history = await loadMessages(chatId);

scrollScreenIntoHistory();
await render(<App history={history} />).waitUntilExit();
process.stdout.write("\n");
