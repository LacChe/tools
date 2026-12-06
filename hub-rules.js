// Which tools the hub shows. Pure: tools.json rows and the answer from the access table in, tools out.
// rows: [{ app_id }] you have access to. A failed check shows none (a rejected sign-in already went to login).
export const visibleTools = (tools, rows, error) => {
  if (error || !rows) return [];
  const allowed = new Set(rows.map((r) => r.app_id));
  return tools.filter((tool) => allowed.has(tool.id));
};
