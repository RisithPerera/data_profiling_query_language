package de.client;

/**
 * Where an engine reports progress while a query runs.
 * Metaserve's implementation prints each line to the server console and streams it to the client.
 * It throws {@link QueryCancelledException} once the client has gone away.
 */
@FunctionalInterface
public interface QueryLog {

    enum Level { INFO, WARN, ERROR }

    void log(Level level, String message);

    default void info(String message) { log(Level.INFO, message); }

    default void warn(String message) { log(Level.WARN, message); }

    default void error(String message) { log(Level.ERROR, message); }
}
