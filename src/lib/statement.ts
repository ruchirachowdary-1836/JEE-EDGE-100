type Asked = { statement: string; passage?: { title: string; body: string } | null };
/** The question with its paragraph in front, for places that show or send it as one text. */
export const fullStatement = (q: Asked) => (q.passage ? `**Paragraph: ${q.passage.title}**\n\n${q.passage.body}\n\n${q.statement}` : q.statement);
