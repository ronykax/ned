import type { DOMElement, Key } from "ink";
import { Box, Text, useBoxMetrics, useCursor, useInput } from "ink";
import { useRef, useState } from "react";
import stringWidth from "string-width";

const prompt = "› ";
const promptWidth = stringWidth(prompt);

interface Draft {
  offset: number;
  value: string;
}

const emptyDraft: Draft = { value: "", offset: 0 };

const isIgnoredKey = (key: Key) =>
  key.upArrow || key.downArrow || key.tab || key.escape || key.ctrl || key.meta;

const edit = (draft: Draft, input: string, key: Key): Draft => {
  const { value, offset } = draft;
  const before = value.slice(0, offset);
  const after = value.slice(offset);

  if (key.leftArrow) {
    return { value, offset: Math.max(0, offset - 1) };
  }
  if (key.rightArrow) {
    return { value, offset: Math.min(value.length, offset + 1) };
  }
  if (key.backspace || key.delete) {
    return offset > 0
      ? { value: before.slice(0, -1) + after, offset: offset - 1 }
      : draft;
  }
  if (input && !isIgnoredKey(key)) {
    return { value: before + input + after, offset: offset + input.length };
  }
  return draft;
};

interface Props {
  onSubmit: (value: string) => void;
  placeholder: string;
}

export const PromptInput = ({ placeholder, onSubmit }: Props) => {
  const [draft, setDraft] = useState(emptyDraft);
  const { value, offset } = draft;

  const ref = useRef<DOMElement>(null);
  const { top, width, hasMeasured } = useBoxMetrics(ref);
  const { setCursorPosition } = useCursor();

  const textWidth = Math.max(1, width - promptWidth);
  const lastRow = Math.floor(Math.max(0, stringWidth(value) - 1) / textWidth);
  const column = stringWidth(value.slice(0, offset));
  const row = Math.min(Math.floor(column / textWidth), lastRow);

  setCursorPosition(
    hasMeasured
      ? { x: promptWidth + column - row * textWidth, y: top + row }
      : undefined
  );

  useInput((input, key) => {
    if (key.return) {
      setDraft(emptyDraft);
      onSubmit(value);
    } else {
      setDraft((current) => edit(current, input, key));
    }
  });

  return (
    <Box ref={ref}>
      <Box flexShrink={0}>
        <Text bold color="cyan">
          {prompt}
        </Text>
      </Box>
      {value ? (
        <Text wrap="hard">{value}</Text>
      ) : (
        <Text color="gray" wrap="truncate-end">
          {placeholder}
        </Text>
      )}
    </Box>
  );
};
