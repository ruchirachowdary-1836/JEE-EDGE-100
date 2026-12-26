// Starts the built site on the port the host gives in PORT, or on 3100 on your own computer.
process.env.PORT ||= "3100";
process.argv.splice(2, 0, "start");
await import("../node_modules/next/dist/bin/next");
