import type {
  AssistantContent,
  ModelMessage,
  TextStreamPart,
  ToolResultPart,
  ToolSet,
  UserModelMessage,
} from "ai";

type ToolState = "running" | "done" | "failed";

type EntryContent =
  | { kind: "mascot" }
  | { kind: "user"; text: string }
  | { kind: "text" | "reasoning"; partId?: string; text: string }
  | {
      kind: "tool";
      callId: string;
      name: string;
      summary: string;
      state: ToolState;
    }
  | { kind: "error"; text: string };

export type Entry = EntryContent & { key: number };

interface Transcript {
  live: Entry[];
  nextKey: number;
  settled: Entry[];
}

type TranscriptAction =
  | TextStreamPart<ToolSet>
  | { type: "user-message"; text: string }
  | { type: "history"; messages: ModelMessage[] };

const initialTranscript: Transcript = {
  settled: [{ kind: "mascot", key: 0 }],
  live: [],
  nextKey: 1,
};

const append = (transcript: Transcript, content: EntryContent): Transcript => ({
  ...transcript,
  live: [...transcript.live, { ...content, key: transcript.nextKey }],
  nextKey: transcript.nextKey + 1,
});

const settle = (transcript: Transcript): Transcript => ({
  ...transcript,
  settled: [...transcript.settled, ...transcript.live],
  live: [],
});

const updateLast = (
  transcript: Transcript,
  matches: (entry: Entry) => boolean,
  update: (entry: Entry) => Entry
): Transcript => {
  const index = transcript.live.findLastIndex(matches);
  return {
    ...transcript,
    live: transcript.live.map((entry, i) =>
      i === index ? update(entry) : entry
    ),
  };
};

const appendText = (transcript: Transcript, partId: string, text: string) =>
  updateLast(
    transcript,
    (entry) => "partId" in entry && entry.partId === partId,
    (entry) => ("text" in entry ? { ...entry, text: entry.text + text } : entry)
  );

const setToolState = (
  transcript: Transcript,
  callId: string,
  state: ToolState
) =>
  updateLast(
    transcript,
    (entry) => entry.kind === "tool" && entry.callId === callId,
    (entry) => ({ ...entry, state })
  );

const summarize = (input: unknown) => {
  const firstText = Object.values(input ?? {}).find(
    (value) => typeof value === "string"
  );
  return firstText?.split("\n")[0] ?? "";
};

export const textOf = ({ content }: UserModelMessage) =>
  typeof content === "string"
    ? content
    : content
        .flatMap((part) => (part.type === "text" ? [part.text] : []))
        .join("\n");

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

const failedOutputs = new Set(["error-text", "error-json", "execution-denied"]);

const toolStatesOf = (messages: ModelMessage[]) =>
  new Map(
    messages
      .flatMap(({ content }) =>
        typeof content === "string" ? [] : [...content]
      )
      .filter((part): part is ToolResultPart => part.type === "tool-result")
      .map((part): [string, ToolState] => [
        part.toolCallId,
        failedOutputs.has(part.output.type) ? "failed" : "done",
      ])
  );

const assistantEntries = (
  content: AssistantContent,
  toolStates: Map<string, ToolState>
): EntryContent[] =>
  typeof content === "string"
    ? [{ kind: "text", text: content }]
    : content.flatMap((part): EntryContent[] => {
        switch (part.type) {
          case "text":
          case "reasoning":
            return [{ kind: part.type, text: part.text }];
          case "tool-call":
            return [
              {
                kind: "tool",
                callId: part.toolCallId,
                name: part.toolName,
                summary: summarize(part.input),
                state: toolStates.get(part.toolCallId) ?? "failed",
              },
            ];
          default:
            return [];
        }
      });

export const appendHistory = (
  history: ModelMessage[],
  transcript = initialTranscript
): Transcript => {
  const toolStates = toolStatesOf(history);
  const entries = history.flatMap((message): EntryContent[] => {
    switch (message.role) {
      case "user":
        return [{ kind: "user", text: textOf(message) }];
      case "assistant":
        return assistantEntries(message.content, toolStates);
      default:
        return [];
    }
  });
  return settle(entries.reduce(append, transcript));
};

export const reduceTranscript = (
  transcript: Transcript,
  action: TranscriptAction
): Transcript => {
  switch (action.type) {
    case "history":
      return appendHistory(action.messages, transcript);
    case "user-message":
      return settle(append(transcript, { kind: "user", text: action.text }));
    case "steering-message":
      return append(transcript, { kind: "user", text: textOf(action.message) });
    case "text-start":
      return append(transcript, { kind: "text", partId: action.id, text: "" });
    case "reasoning-start":
      return append(transcript, {
        kind: "reasoning",
        partId: action.id,
        text: "",
      });
    case "text-delta":
    case "reasoning-delta":
      return appendText(transcript, action.id, action.text);
    case "tool-call":
      return append(transcript, {
        kind: "tool",
        callId: action.toolCallId,
        name: action.toolName,
        summary: summarize(action.input),
        state: "running",
      });
    case "tool-result":
      return setToolState(transcript, action.toolCallId, "done");
    case "tool-error":
      return setToolState(transcript, action.toolCallId, "failed");
    case "finish-step":
      return settle(transcript);
    case "error":
      return settle(
        append(transcript, { kind: "error", text: errorText(action.error) })
      );
    default:
      return transcript;
  }
};
