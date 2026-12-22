package de.metaserve.util.configuration;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import lombok.Data;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.util.Objects;

@Data
public class DPQLConfig {
    public enum Parser { ANTLR }
    public enum Executor { HOLISTIC }
    public enum OutputType { DEFAULT, CONSOLE, FILE, PRIMITIVE }

    private Parser parserType = Parser.ANTLR;
    private Executor executorType = Executor.HOLISTIC;

    private boolean logData = false;
    private boolean validateParallel = true;
    private boolean enableMemoryGuardian = true;
    private int timeOutLimit = -1;
    private int memoryLimit = -1;

    private InputConfig input = new InputConfig();
    private OutputConfig output = new OutputConfig();
    private CacheConfig cache = new CacheConfig();

    private DPQLConfig() {}

    @Data
    public static class InputConfig {
        private String path;

        private String fileEnding = "csv";
        private String valueSeparator = ";";
        private String quoteChar = "\"";
        private String escapeChar = "\\";
        private String charSet = "UTF-8";

        private boolean hasHeader = true;
        private int skipLines = 0;
        private boolean skipDifferingLines = true;
        private boolean strictQuotes = false;
        private boolean ignoreLeadingWhitespace = true;

        private String nullString = "";
        private boolean nullEqualsNull = true;
        private int maxRows = -1; // -1 = read all rows
    }

    @Data
    public static class OutputConfig {
        private String path;
        private OutputType type = OutputType.DEFAULT;

        private String resultFileName = "results.txt";
        private String statisticFileName = "statistics.txt";

        private boolean writeResults = true;
        private boolean normalizeResults = true;
    }

    @Data
    public static class CacheConfig {
        private String path;
        private boolean enable = false;
    }

    private static DPQLConfig instance;

    public static synchronized void init(String path) {
        if (Objects.nonNull(instance)) {
            throw new IllegalStateException("DPQLConfig.init() was already called. Config must be loaded exactly once.");
        }
        instance = loadFromFile(path);
    }

    public static synchronized DPQLConfig get() {
        if (Objects.isNull(instance)) {
            throw new IllegalStateException("DPQLConfig.get() called before init(). Call DPQLConfig.init(path) in main() first.");
        }
        return instance;
    }

    private static DPQLConfig loadFromFile(String resourceName) {
        ObjectMapper mapper = new ObjectMapper(new YAMLFactory());
        mapper.configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, true);
        try (InputStream in = DPQLConfig.class.getClassLoader().getResourceAsStream(resourceName)) {
            if (in == null) {
                throw new RuntimeException("Config resource not found on classpath: " + resourceName);
            }
            return mapper.readValue(in, DPQLConfig.class);
        } catch (IOException e) {
            throw new RuntimeException("Could not load DPQL config from " + resourceName, e);
        }
    }
}
