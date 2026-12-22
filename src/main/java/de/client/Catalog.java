package de.client;

import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/**
 * What the engine knows about the dataset a query runs against.
 * A dataset is a set of relations, and each relation is one CSV file.
 * {@code CC(Pokemon, Trainers)} in a query refers to relations by name.
 */
public interface Catalog {

    /** One relation, backed by a CSV file that the engine may read. */
    record Relation(String name, Path file, boolean hasHeader, List<String> columns, long rows) {}

    /** The dataset's name. */
    String dataset();

    List<Relation> relations();

    /** Finds a relation by name, ignoring case. */
    default Optional<Relation> relation(String name) {
        return relations().stream().filter(r -> r.name().equalsIgnoreCase(name)).findFirst();
    }
}
