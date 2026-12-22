package de.client;

/** The user cancelled the query, or the client disconnected. Engines should let it propagate. */
public class QueryCancelledException extends RuntimeException {

    public QueryCancelledException() {
        super("Query cancelled");
    }
}
