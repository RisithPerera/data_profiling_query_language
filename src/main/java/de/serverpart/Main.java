package de.serverpart;

import de.metaserve.engine.Metaserve;
import de.metaserve.engine.QueryEngine;
import de.metaserve.util.listener.CompletionListener;
import de.serverpart.cliclient.CLIClient;
import de.serverpart.server.ApiController;
import de.serverpart.server.DatasetStore;
import de.serverpart.server.QueryController;
import io.javalin.Javalin;
import io.javalin.http.staticfiles.Location;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.eclipse.jetty.server.ServerConnector;
import org.eclipse.jetty.util.thread.QueuedThreadPool;
import picocli.CommandLine;

import java.io.IOException;
import java.util.Map;
import java.util.NoSuchElementException;

public final class Main {
    private static final Logger log = LogManager.getLogger(Main.class);

    private Main() {}

    public static void main(String[] args) {
        StartupOptions options = new StartupOptions();

        int code = new CommandLine(options)
                // picocli parses the options, handles --help and --version, then runs this
                .setExecutionStrategy(parsed -> {
                    Integer help = CommandLine.executeHelpRequest(parsed);
                    if (help != null) return help;
                    try {
                        start(options);
                    } catch (Exception e) {   // goes to the exception handler below
                        throw new CommandLine.ExecutionException(parsed.commandSpec().commandLine(), e.getMessage(), e);
                    }
                    return 0;
                })
                // show the message of an error, not a stack trace
                .setExecutionExceptionHandler((e, cmd, parsed) -> {
                    cmd.getErr().println("Error: " + e.getMessage());
                    return 1;
                })
                .execute(args);
        System.exit(code);
    }

    private static void start(StartupOptions options) throws Exception {
        if (options.isCliClient()) {
            startCliClient(options);
            return;
        }

        if (options.isEngine()) {
            startServer(options); //Here it should not server static files. Only engine with API. So give a new method like startEngine
            return;
        }

        if (options.isWebClient()) {
            startWebClient(options); // This should serve only Javalin with UI endpoint
            return;
        }

        //default
        startServer(options); //Here should serve both UI and engine API. startServer/startEngine both look identical only difference is whether serve UI files or not.
    }

    private static void startServer(StartupOptions options) throws IOException {
        QueryEngine engine = startEngine();
        DatasetStore.init(options.data);
        ApiController controller = new ApiController();
        QueryController queryController = new QueryController(engine);

        Javalin.create(config -> {
            config.jetty.threadPool = new QueuedThreadPool(64, 8);
            config.jetty.host = options.host;
            config.jetty.port = options.port;
            config.jetty.modifyServer(server -> {
                server.addConnector(new ServerConnector(server));
                server.setStopAtShutdown(true);
            });

            config.staticFiles.add("/public", Location.CLASSPATH);
            config.routes.get   ("/api/info",                         controller::info);
            config.routes.get   ("/api/query",                        queryController::run);
            config.routes.get   ("/api/datasets",                     controller::list);
            config.routes.get   ("/api/datasets/{name}",              controller::get);
            config.routes.post  ("/api/datasets",                     controller::create);
            config.routes.post  ("/api/datasets/{name}/settings",     controller::update);
            config.routes.put   ("/api/datasets/{name}/files",        controller::addFile);
            config.routes.delete("/api/datasets/{name}/files/{file}", controller::removeFile);
            config.routes.delete("/api/datasets/{name}",              controller::delete);

            // errors, once for all controllers
            config.routes.exception(NoSuchElementException.class,   (e, ctx) -> ctx.status(404).json(Map.of("error", "Not found")));
            config.routes.exception(IllegalArgumentException.class, (e, ctx) -> ctx.status(400).json(Map.of("error", e.getMessage())));
        }).start();
    }

    private static void startWebClient(StartupOptions options){
        //can create new javalin app here with suitable configs only to serve UI.

//        WebClientRoutes.addTo(routes, options.startServer() ? null : options.url);
//        if (options.startServer()) what += " and web client";
    }

    private static void startCliClient(StartupOptions options) throws IOException {
        new CLIClient(options.url).run();
    }

    /** The one place that chooses the engine. */
    private static QueryEngine startEngine() {
        Metaserve metaserve = new Metaserve();
        //This part I took
        metaserve.addListener((CompletionListener) (query, resultSet, totalTime, resultSize) -> {
            log.info("Query completed in " + totalTime + " ms, rows: " + resultSize);
            if (query != null && query.getMetaData() != null) {
                System.out.println("-- Metadata -- Risith");
                System.out.println(query.getMetaData());
                System.out.println();
            }
        });
        return metaserve;
    }
}
