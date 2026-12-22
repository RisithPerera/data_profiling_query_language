package de.client;

/** A problem with the query or the dataset that the user can fix. The message is shown to them. */
public class DpqlException extends RuntimeException {

    public DpqlException(String message) {
        super(message);
    }
}
