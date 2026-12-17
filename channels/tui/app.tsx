import { loadMessages, runAgent } from "@ned/agent";
import type { ModelMessage, TextStreamPart, ToolSet } from "ai";
import { Box, Static, Text } from "ink";
import Spinner from "ink-spinner";
import { useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { PromptInput } from "./prompt-input.tsx";
import type { Entry } from "./transcript.ts";
import { appendHistory, reduceTranscript, textOf } from "./transcript.ts";

export const chatId = "tui";

const withoutFirst = (texts: string[], text: string) => {
  const index = texts.indexOf(text);
  return index === -1 ? texts : texts.toSpliced(index, 1);
};

const mascot = [
  "▄▄  ▄▄ ▄▄▄▄▄ ▄▄▄▄",
  "███▄██ ██▄▄  ██▀██",
  "██ ▀██ ██▄▄▄ ████▀",
].join("\n");

const toolColors = { running: "yellow", done: "green", failed: "red" } as const;

const EntryView = ({ entry }: { entry: Entry }) => {
  switch (entry.kind) {
    case "mascot":
      return (
        <Box marginBottom={1}>
          <Text bold>{mascot}</Text>
        </Box>
      );
    case "user":
      return (
        <Box marginBottom={1}>
          <Text bold color="cyan">
            {"› "}
          </Text>
          <Text bold>{entry.text}</Text>
        </Box>
      );
    case "reasoning":
      return entry.text.trim() ? (
        <Box marginBottom={1}>
          <Text dimColor italic>
            {entry.text.trim()}
          </Text>
        </Box>
      ) : null;
    case "text":
      return entry.text.trim() ? (
        <Box marginBottom={1}>
          <Text>{entry.text.trim()}</Text>
        </Box>
      ) : null;
    case "tool":
      return (
        <Box gap={1} marginBottom={1}>
          <Text color={toolColors[entry.state]}>●</Text>
          <Text bold>{entry.name}</Text>
          <Text dimColor wrap="truncate-end">
            {entry.summary}
          </Text>
        </Box>
      );
    case "error":
      return (
        <Box marginBottom={1}>
          <Text color="red">✗ {entry.text}</Text>
        </Box>
      );
    default:
      return null;
  }
};

export const App = ({
  history,
}: {
  history: { id: number; message: ModelMessage }[];
}) => {
  const [transcript, dispatch] = useReducer(
    reduceTranscript,
    history.map(({ message }) => message),
    appendHistory
  );
  const lastMessageId = useRef(history.at(-1)?.id ?? 0);
  const [pendingSteers, setPendingSteers] = useState<string[]>([]);
  const [runCount, setRunCount] = useState(0);
  const isRunning = runCount > 0;

  const takeNewMessages = async () => {
    const rows = await loadMessages(chatId, lastMessageId.current);
    lastMessageId.current = rows.at(-1)?.id ?? lastMessageId.current;
    return rows.map(({ message }) => message);
  };

  const showNewMessages = useEffectEvent(async () => {
    dispatch({ type: "history", messages: await takeNewMessages() });
  });

  useEffect(() => {
    if (isRunning) {
      return;
    }

    const timer = setInterval(() => showNewMessages(), 5000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const handlePart = (part: TextStreamPart<ToolSet>) => {
    if (part.type === "steering-message") {
      const text = textOf(part.message);
      setPendingSteers((steers) => withoutFirst(steers, text));
    }
    dispatch(part);
  };

  const submit = async (value: string) => {
    const message = value.trim();

    if (!message) {
      return;
    }

    if (isRunning) {
      setPendingSteers((steers) => [...steers, message]);
    }

    setRunCount((count) => count + 1);

    try {
      const result = await runAgent({
        channel: { name: "tui" },
        content: [{ type: "text", text: message }],
      });

      if (result) {
        setPendingSteers((steers) => withoutFirst(steers, message));
        dispatch({ type: "user-message", text: message });

        for await (const part of result.stream) {
          handlePart(part);
        }

        await takeNewMessages();
      }
    } catch (error) {
      dispatch({ type: "error", error });
    }

    setRunCount((count) => count - 1);
  };

  return (
    <>
      <Static items={transcript.settled}>
        {(entry) => <EntryView entry={entry} key={entry.key} />}
      </Static>

      {transcript.live.map((entry) => (
        <EntryView entry={entry} key={entry.key} />
      ))}

      {isRunning && (
        <Box flexDirection="column" marginBottom={1}>
          {pendingSteers.length > 0 && (
            <Text dimColor>
              {pendingSteers.map((text) => `  ↳ ${text}`).join("\n")}
            </Text>
          )}
          <Text color="cyan">
            <Spinner type="dots" /> <Text dimColor>Working</Text>
          </Text>
        </Box>
      )}

      <PromptInput
        onSubmit={submit}
        placeholder={isRunning ? "Steer Ned" : "Message Ned"}
      />
    </>
  );
};
