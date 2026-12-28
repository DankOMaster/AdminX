type ListenError = NodeJS.ErrnoException & { port?: number; address?: string; hostname?: string };

/** Turn Node's HTTP listen errors into a single actionable message for the CLI, or undefined for other errors. */
export const formatListenError = (
  error: unknown,
  fallback: { port?: number; host?: string } = {},
): string | undefined => {
  if (!(error instanceof Error)) return undefined;
  const { code, port, address, hostname } = error as ListenError;
  const listenPort = port ?? fallback.port;
  const listenHost = hostname ?? address ?? fallback.host;

  switch (code) {
    case "EADDRINUSE": {
      const next = listenPort !== undefined && listenPort < 65535 ? listenPort + 1 : 8081;
      const which = listenPort !== undefined ? `Port ${listenPort}` : "That port";
      return `${which} is already in use. Stop what's using it, or choose another with --port ${next} or PORT.`;
    }
    case "EACCES": {
      const which = listenPort !== undefined ? `port ${listenPort}` : "that port";
      if (listenPort !== undefined && listenPort < 1024) {
        return `Can't listen on ${which}. Ports below 1024 can need extra privileges. Choose a higher port with --port 8080 or PORT.`;
      }
      const next = listenPort !== undefined && listenPort < 65535 ? listenPort + 1 : 8081;
      return `Can't listen on ${which}: permission denied. Choose another port with --port ${next} or PORT.`;
    }
    case "EADDRNOTAVAIL":
    case "ENOTFOUND": {
      const which = listenHost ? `"${listenHost}"` : "that host";
      return `Can't listen on ${which}: it isn't an address of this machine. Check --host or HOST (default: localhost).`;
    }
    default:
      return undefined;
  }
};
