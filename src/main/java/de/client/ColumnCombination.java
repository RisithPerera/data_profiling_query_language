package de.client;

import java.util.List;

/** A list of columns from one relation, shown as {@code Relation(Col1, Col2)}. */
public record ColumnCombination(String relation, List<String> columns) {

    public ColumnCombination {
        columns = List.copyOf(columns);
    }

    @Override
    public String toString() {
        return relation + "(" + String.join(", ", columns) + ")";
    }
}
