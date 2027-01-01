package de.serverpart;

import picocli.CommandLine.ArgGroup;
import picocli.CommandLine.Command;
import picocli.CommandLine.Option;

import java.nio.file.Path;

/**
 * The options given when the program starts, parsed by picocli.
 * Each value option falls back to an environment variable, then to a default.
 *
 * The commands typed inside the CLI client (:datasets, :create, ...) are in cliclient.ShellCommands.
 */
@Command(name = "serverpart", mixinStandardHelpOptions = true, version = "Metaserve 0.1.0",
        description = {
                "DPQL engine with a web client and a CLI client.",
                "Without a part option, the server and the web client start together:",
                "open http://localhost:8080 in a browser. Query logs are printed here."})
public final class StartupOptions {

    /** Which part to start. picocli allows at most one; none means server and web client together. */
    static private class Part {
        @Option(names = "--engine", description = "Only the engine and its HTTP API, no web client.")
        boolean engine;

        @Option(names = "--web-client", description = "Only the web client; /api is forwarded to the server at --url.")
        boolean webClient;

        @Option(names = "--cli-client", description = "Only the CLI client, connected to the server at --url.")
        boolean cliClient;
    }

    @ArgGroup(exclusive = true, multiplicity = "0..1")
    Part part = new Part();

    @Option(names = {"-u", "--url"}, paramLabel = "URL", defaultValue = "${env:METASERVE_URL:-http://localhost:8080}",
            description = "Server used by --web-client and --cli-client (env METASERVE_URL, default ${DEFAULT-VALUE}).")
    String url;

    @Option(names = {"-p", "--port"}, paramLabel = "PORT", defaultValue = "${env:PORT:-8080}",
            description = "Port for the server and the web client (env PORT, default ${DEFAULT-VALUE}).")
    int port;

    @Option(names = "--host", paramLabel = "HOST", defaultValue = "${env:HOST:-0.0.0.0}",
            description = "Address to listen on (env HOST, default ${DEFAULT-VALUE}).")
    String host;

    @Option(names = "--data", paramLabel = "DIR", defaultValue = "${env:METASERVE_DATA:-data}",
            description = "Folder with the datasets, for the server (env METASERVE_DATA, default ${DEFAULT-VALUE}).")
    Path data;

    boolean isCliClient(){
        return part.cliClient; //Only the cli-client
    }

    boolean isEngine() {
        return part.engine;    //Only the engine
    }

    boolean isWebClient() {
        return part.webClient; //Only web-client
    }
}
