package de.client.dataset;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;

/** Creates a small "pokemon" dataset on first start, so the app has something to query right away. */
public final class SampleData {

    private static final List<String> FILES = List.of("Pokemon.csv", "Trainers.csv", "Teams.csv", "Locations.csv");

    private SampleData() {}

    /** Adds the sample dataset if the store has no datasets yet. Returns true if it did. */
    public static boolean seedIfEmpty(DatasetStore store) throws IOException {
        if (!store.list().isEmpty()) return false;

        store.create("pokemon");
        for (String file : FILES) {
            try (InputStream in = SampleData.class.getResourceAsStream("/samples/pokemon/" + file)) {
                if (in == null) throw new IOException("Missing sample resource " + file);
                store.addFile("pokemon", file, true, in);
            }
        }
        return true;
    }
}
