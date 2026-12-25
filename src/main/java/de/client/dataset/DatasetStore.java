package de.client.dataset;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import dpql.Catalog;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.locks.ReadWriteLock;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Keeps datasets as plain folders of CSV files:
 *
 *   data/
 *     pokemon/
 *       meta.json        name, created date, and per file: header flag, columns, row count
 *       Pokemon.csv      relation "Pokemon"
 *       Trainers.csv     relation "Trainers"
 *
 * Queries only read, so they run in parallel under the read lock.
 * Uploads, renames and deletes take the write lock, so a query never sees a half-written dataset.
 */
public class DatasetStore {

    public record FileInfo(String name, String relation, boolean hasHeader, List<String> columns, long rows, long bytes) {}

    public record Dataset(String name, String createdAt, List<FileInfo> files) {}

    private static final Pattern NAME = Pattern.compile("[A-Za-z_][A-Za-z0-9_]{0,63}");
    private static final String META = "meta.json";

    private final Path root;
    private final ReadWriteLock lock = new ReentrantReadWriteLock();
    private final Gson gson = new GsonBuilder().setPrettyPrinting().create();

    public DatasetStore(Path root) throws IOException {
        this.root = root.toAbsolutePath().normalize();
        Files.createDirectories(this.root);
    }

    public Path root() {
        return root;
    }

    /** Held by the server while a query runs, so files cannot change under the engine. */
    public ReadWriteLock lock() {
        return lock;
    }

    // ---- reads -------------------------------------------------------------

    public List<Dataset> list() throws IOException {
        lock.readLock().lock();
        try {
            List<Dataset> result = new ArrayList<>();
            try (DirectoryStream<Path> dirs = Files.newDirectoryStream(root, Files::isDirectory)) {
                for (Path dir : dirs) {
                    if (Files.exists(dir.resolve(META))) result.add(read(dir));
                }
            }
            result.sort(Comparator.comparing(d -> d.name().toLowerCase(Locale.ROOT)));
            return result;
        } finally {
            lock.readLock().unlock();
        }
    }

    public Dataset get(String name) throws IOException {
        lock.readLock().lock();
        try {
            return read(datasetDir(name));
        } finally {
            lock.readLock().unlock();
        }
    }

    /** The engine's view of a dataset. Call it while holding the read lock. */
    public Catalog catalog(String name) throws IOException {
        Path dir = datasetDir(name);
        Dataset dataset = read(dir);
        List<Catalog.Relation> relations = dataset.files().stream()
                .map(f -> new Catalog.Relation(f.relation(), dir.resolve(f.name()), f.hasHeader(), f.columns(), f.rows()))
                .toList();
        return new Catalog() {
            public String dataset() { return dataset.name(); }
            public List<Relation> relations() { return relations; }
        };
    }

    // ---- writes ------------------------------------------------------------

    public Dataset create(String name) throws IOException {
        validateName(name);
        lock.writeLock().lock();
        try {
            Path dir = root.resolve(name);
            if (existsIgnoreCase(name)) throw new IllegalArgumentException("Dataset already exists: " + name);
            Files.createDirectories(dir);
            Dataset dataset = new Dataset(name, Instant.now().toString(), List.of());
            write(dir, dataset);
            return dataset;
        } finally {
            lock.writeLock().unlock();
        }
    }

    /** Adds one CSV, or every CSV inside a ZIP. A file with the same relation name is replaced. */
    public Dataset addFile(String name, String filename, boolean hasHeader, InputStream data) throws IOException {
        String lower = filename.toLowerCase(Locale.ROOT);
        if (!lower.endsWith(".csv") && !lower.endsWith(".zip")) {
            throw new IllegalArgumentException("Only .csv and .zip files are allowed: " + filename);
        }

        // Write the upload to a temp file first, without holding the lock.
        Path dir = datasetDir(name);
        Path upload = Files.createTempFile(dir, ".upload-", ".tmp");
        try {
            Files.copy(data, upload, StandardCopyOption.REPLACE_EXISTING);

            lock.writeLock().lock();
            try {
                datasetDir(name);   // it may have been deleted or renamed during the upload
                List<FileInfo> added = lower.endsWith(".zip")
                        ? unzip(upload, dir, hasHeader)
                        : List.of(saveCsv(upload, dir, filename, hasHeader));
                return merge(dir, added);
            } finally {
                lock.writeLock().unlock();
            }
        } finally {
            Files.deleteIfExists(upload);
        }
    }

    public Dataset removeFile(String name, String fileName) throws IOException {
        lock.writeLock().lock();
        try {
            Path dir = datasetDir(name);
            Dataset old = read(dir);
            List<FileInfo> kept = old.files().stream().filter(f -> !f.name().equals(fileName)).toList();
            if (kept.size() == old.files().size()) throw new IllegalArgumentException("No such file: " + fileName);
            Files.deleteIfExists(dir.resolve(fileName));
            Dataset updated = new Dataset(old.name(), old.createdAt(), kept);
            write(dir, updated);
            return updated;
        } finally {
            lock.writeLock().unlock();
        }
    }

    public Dataset rename(String oldName, String newName) throws IOException {
        validateName(newName);
        lock.writeLock().lock();
        try {
            Path dir = datasetDir(oldName);
            if (oldName.equals(newName)) return read(dir);
            if (!oldName.equalsIgnoreCase(newName) && existsIgnoreCase(newName)) {
                throw new IllegalArgumentException("Dataset already exists: " + newName);
            }
            Path target = root.resolve(newName);
            Files.move(dir, target);
            Dataset old = read(target);
            Dataset renamed = new Dataset(newName, old.createdAt(), old.files());
            write(target, renamed);
            return renamed;
        } finally {
            lock.writeLock().unlock();
        }
    }

    public void delete(String name) throws IOException {
        lock.writeLock().lock();
        try {
            Path dir = datasetDir(name);
            try (var paths = Files.walk(dir)) {
                for (Path p : paths.sorted(Comparator.reverseOrder()).toList()) Files.delete(p);
            }
        } finally {
            lock.writeLock().unlock();
        }
    }

    // ---- internals ---------------------------------------------------------

    /** Moves an uploaded CSV into place as {@code <Relation>.csv} and records its shape. */
    private FileInfo saveCsv(Path source, Path dir, String originalName, boolean hasHeader) throws IOException {
        String relation = relationName(originalName);
        String fileName = relation + ".csv";
        Path target = dir.resolve(fileName);

        Path staged = Files.createTempFile(dir, ".csv-", ".tmp");
        Files.copy(source, staged, StandardCopyOption.REPLACE_EXISTING);
        try {
            CsvInspector.Shape shape = CsvInspector.inspect(staged, hasHeader);
            Files.move(staged, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
            return new FileInfo(fileName, relation, hasHeader, shape.columns(), shape.rows(), Files.size(target));
        } finally {
            Files.deleteIfExists(staged);
        }
    }

    /** Extracts every .csv in the ZIP. Folders inside the ZIP are ignored, so entries can't escape the dataset. */
    private List<FileInfo> unzip(Path zip, Path dir, boolean hasHeader) throws IOException {
        List<FileInfo> result = new ArrayList<>();
        try (ZipInputStream in = new ZipInputStream(Files.newInputStream(zip))) {
            ZipEntry entry;
            while ((entry = in.getNextEntry()) != null) {
                String base = entry.getName().substring(entry.getName().lastIndexOf('/') + 1);
                if (entry.isDirectory() || base.startsWith(".") || !base.toLowerCase(Locale.ROOT).endsWith(".csv")) {
                    continue;
                }
                Path part = Files.createTempFile(dir, ".zip-", ".tmp");
                try {
                    Files.copy(in, part, StandardCopyOption.REPLACE_EXISTING);
                    result.add(saveCsv(part, dir, base, hasHeader));
                } finally {
                    Files.deleteIfExists(part);
                }
            }
        }
        if (result.isEmpty()) throw new IllegalArgumentException("The ZIP contains no .csv files");
        return result;
    }

    private Dataset merge(Path dir, List<FileInfo> added) throws IOException {
        Dataset old = read(dir);
        List<FileInfo> files = new ArrayList<>();
        for (FileInfo f : old.files()) {
            if (added.stream().noneMatch(a -> a.name().equals(f.name()))) files.add(f);
        }
        files.addAll(added);
        files.sort(Comparator.comparing(f -> f.name().toLowerCase(Locale.ROOT)));
        Dataset updated = new Dataset(old.name(), old.createdAt(), files);
        write(dir, updated);
        return updated;
    }

    private Path datasetDir(String name) {
        validateName(name);
        Path dir = root.resolve(name);
        if (!Files.isDirectory(dir) || !Files.exists(dir.resolve(META))) {
            throw new IllegalArgumentException("No such dataset: " + name);
        }
        return dir;
    }

    private boolean existsIgnoreCase(String name) throws IOException {
        try (DirectoryStream<Path> dirs = Files.newDirectoryStream(root, Files::isDirectory)) {
            for (Path dir : dirs) {
                if (dir.getFileName().toString().equalsIgnoreCase(name)) return true;
            }
        }
        return false;
    }

    private Dataset read(Path dir) throws IOException {
        return gson.fromJson(Files.readString(dir.resolve(META)), Dataset.class);
    }

    /** Writes meta.json through a temp file, so a crash never leaves it half-written. */
    private void write(Path dir, Dataset dataset) throws IOException {
        Path tmp = Files.createTempFile(dir, ".meta-", ".tmp");
        Files.writeString(tmp, gson.toJson(dataset));
        Files.move(tmp, dir.resolve(META), StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }

    static void validateName(String name) {
        if (name == null || !NAME.matcher(name).matches()) {
            throw new IllegalArgumentException(
                    "Dataset names start with a letter or _ and use only letters, digits and _ (max 64)");
        }
    }

    /** "2024 sales-EU.csv" -> "_2024_sales_EU": a name that can be used in CC(...). */
    static String relationName(String fileName) {
        String base = fileName.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1);
        if (base.toLowerCase(Locale.ROOT).endsWith(".csv")) base = base.substring(0, base.length() - 4);
        String name = base.replaceAll("[^A-Za-z0-9_]", "_");
        if (name.isEmpty()) throw new IllegalArgumentException("Invalid file name: " + fileName);
        if (!Character.isLetter(name.charAt(0)) && name.charAt(0) != '_') name = "_" + name;
        return name.length() > 64 ? name.substring(0, 64) : name;
    }
}
