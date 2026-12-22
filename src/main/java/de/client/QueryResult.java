package de.client;

import java.util.List;

/**
 * The result of a DPQL query: one or more normalized tables.
 * Every cell is a column combination.
 */
public record QueryResult(List<Table> tables) {

    /**
     * One result table.
     *
     * @param name        a label, for example the dependency that produced it: "FD(X, Y)"
     * @param columns     the selected column-combination variables, using their AS aliases
     * @param rows        each row holds one column combination per column
     */
    public record Table(String name, List<String> columns, List<List<ColumnCombination>> rows) {}

    public int rowCount() {
        return tables.stream().mapToInt(t -> t.rows().size()).sum();
    }
}
