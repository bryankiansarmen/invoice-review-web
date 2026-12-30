/** Text from the server, with commands between backticks shown as code. */
export function Message({ text }: { text: string }) {
  return text
    .split("`")
    .map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part));
}
