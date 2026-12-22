package de.client;

/**
 * The boundary between Metaserve (server, UI, terminal client) and the DPQL engine.
 *
 * Metaserve only talks to the engine through this interface. To use the real engine,
 * implement it in your DPQL repository and pass the implementation to the server
 * (see metaserve.Main).
 *
 * Rules for implementations:
 *  - Report progress through {@code log}. Every line is shown in the web UI, in the
 *    terminal client, and in the server's own console as it happens.
 *  - Throw {@link DpqlException} for problems the user should fix (syntax errors,
 *    unknown relations). The message is shown to the user as is.
 *  - Stop promptly when {@link QueryCancelledException} is thrown by {@code log}
 *    or when the thread is interrupted. Both mean the user cancelled.
 *  - Only read the dataset files. Metaserve owns uploads and deletes.
 */
public interface DpqlEngine {

    /** A short name for logs, for example "fake" or "holistic". */
    String name();

    /**
     * Runs one DPQL query.
     *
     * @param query   the DPQL text, exactly as the user typed it
     * @param catalog the relations (CSV files) of the dataset the query runs against
     * @param log     progress sink
     * @return the normalized result tables
     */
    QueryResult execute(String query, Catalog catalog, QueryLog log);
}
