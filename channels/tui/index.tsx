import { cursorTo } from "node:readline";
import { render } from "ink";
import { App } from "./app.tsx";

const scrollScreenIntoHistory = () => {
  process.stdout.write("\n".repeat(process.stdout.rows - 1));
  cursorTo(process.stdout, 0, 0);
};

scrollScreenIntoHistory();
await render(<App />).waitUntilExit();
process.stdout.write("\n");
