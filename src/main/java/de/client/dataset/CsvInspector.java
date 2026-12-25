package de.client.dataset;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Reads a CSV file's column names and counts its rows. Streams the file, so large files are fine. */
public final class CsvInspector {

    public record Shape(List<String> columns, long rows) {}

    private CsvInspector() {}

    public static Shape inspect(Path file, boolean hasHeader) throws IOException {
        try (BufferedReader reader = Files.newBufferedReader(file, StandardCharsets.UTF_8)) {
            String first = reader.readLine();
            if (first == null || first.isBlank()) {
                throw new IllegalArgumentException(file.getFileName() + " is empty");
            }
            first = first.replace("﻿", "");   // strip a UTF-8 byte order mark

            long lines = 1;
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.isBlank()) lines++;
            }

            List<String> cells = parseLine(first);
            List<String> columns = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            for (int i = 0; i < cells.size(); i++) {
                String name = hasHeader ? cells.get(i) : "";
                if (name.isEmpty() || !seen.add(name)) name = "col" + (i + 1);   // blank or duplicate header
                seen.add(name);
                columns.add(name);
            }
            return new Shape(columns, hasHeader ? lines - 1 : lines);
        }
    }

    /** Splits one CSV line into cells. Handles quotes and "" escapes, not cells that span lines. */
    static List<String> parseLine(String line) {
        List<String> cells = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean quoted = false;

        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '"') {
                if (quoted && i + 1 < line.length() && line.charAt(i + 1) == '"') {
                    cell.append('"');
                    i++;
                } else {
                    quoted = !quoted;
                }
            } else if (c == ',' && !quoted) {
                cells.add(cell.toString().trim());
                cell.setLength(0);
            } else {
                cell.append(c);
            }
        }
        cells.add(cell.toString().trim());
        return cells;
    }
}
