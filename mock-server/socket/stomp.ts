export interface Frame {
  command: string;
  headers: Record<string, string>;
  body: string;
}

export function parseFrames(raw: string): Frame[] {
  return raw
    .split('\0')
    .map((chunk) => chunk.replace(/^(\r?\n)+/, ''))
    .filter((chunk) => chunk.length > 0)
    .map((chunk) => {
      const sep = /\r?\n\r?\n/.exec(chunk);
      const head = sep ? chunk.slice(0, sep.index) : chunk;
      const body = sep ? chunk.slice(sep.index + sep[0].length) : '';
      const [command, ...headerLines] = head.split(/\r?\n/);
      const headers: Record<string, string> = {};
      for (const line of headerLines) {
        const idx = line.indexOf(':');
        if (idx > 0) headers[line.slice(0, idx)] = line.slice(idx + 1);
      }
      return { command: command.trim(), headers, body };
    });
}

export function buildFrame(command: string, headers: Record<string, string>, body = ''): string {
  const headerText = Object.entries(headers)
    .map(([k, v]) => `${k}:${v}`)
    .join('\n');
  return `${command}\n${headerText}\n\n${body}\0`;
}
