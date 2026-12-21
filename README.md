# DPQL Execution Engine

A first prototype of a holistic dependency discovery engine for the **Data Profiling Query Language (DPQL)**.

Many data management tasks, such as schema design, data cleaning, and query optimization, rely on structural metadata that often consists of specific combinations of connected data dependencies. For example, discovering foreign keys in a raw dataset requires an inclusion dependency (IND) whose right-hand side (RHS) is a unique column combination (UCC), and an IND between two UCCs indicates redundant normalization ([Seeger et al., 2025](https://dl.gi.de/server/api/core/bitstreams/f7da8905-3d8c-4f67-ac81-816059499340/content)). The [Data Profiling Query Language (DPQL)](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/naumann/publications/PDFs/2023_seeger_dpql.pdf) expresses such combinations declaratively as patterns, such as `IND(X,Y) AND UCC(Y)`, but an engine that executes them dynamically is still an open problem.

### Why post-hoc matching fails

The straightforward approach profiles each dependency type separately and matches the results afterwards. This is costly, because each algorithm profiles the entire dataset, even if the query needs only a small part of it. More importantly, it can miss valid results. Profiling algorithms return minimal functional dependencies (FDs), minimal UCCs, and maximal INDs, but a valid result of a query can contain dependencies that are neither.

For example, assume that separate runs find the minimal UCC `S:{2,4}` and the maximal IND `R:[0,1,5] ⊆ S:[4,3,2]`. The IND does not reference the UCC, so a direct match finds no foreign key. Only its projection `R:[0,5] ⊆ S:[4,2]`, which is not maximal, references `S:{2,4}`.

### What makes a solution possible

[Seeger et al. (2026)](https://dl.acm.org/doi/pdf/10.1145/3799992) define minimality for whole result tuples: a tuple is minimal if no attribute can be removed from any of its dependencies while the whole pattern stays valid. They also derive a minimality constraint for each dependency of a query:

| Dependency | Categories |
|---|---|
| UCC | minimal (`U`) or any valid UCC (`U+`) |
| FD | minimal (`F`) or any valid FD (`F+`); `Fv` and `Fv+` for a multi-attribute RHS |
| IND | unary (`I-`), maximal (`I`), or any valid IND (`I+`) |

Dependencies in `U`, `F`, and `I` can be discovered by standard algorithms. Dependencies in `U+`, `F+`, and `I+` instead require checking given attribute combinations. In the foreign key pattern, the UCC belongs to `U` and the IND to `I+`.

### Idea of this engine

This engine is a first step towards a holistic DPQL profiling engine that builds on this theory. It first profiles the dependencies that must be minimal and then passes their results to the connected dependencies as fixed search spaces. A side of a dependency is **Lock** if it searches only within such given combinations, and **Free** if it searches all combinations of its attributes. In the foreign key pattern, `UCC(Y)` runs first, and `IND(X,Y)` then searches only for left-hand sides that reference one of its results, which directly yields `R:[0,5] ⊆ S:[4,2]`. Finally, combinations that take part in no complete result are removed backwards through the query.

---

## Overview

![Architecture](docs/images/architecture.png)

Attribute combinations are written by column index: `R:{0,2,5}` is a set (FDs and UCCs), and `R:[2,5,0]` is an ordered list (INDs). The figure shows the engine for the following query, which finds foreign keys `X` that reference a unique key `Y` and determine another unique key `Z`:

```sql
SELECT X, Y, Z FROM CC(R, S) X, CC(R, S) Y, CC(R, T) Z
WHERE UCC(Z) AND FD(X,Z) AND IND(X,Y) AND UCC(Y)
```

### 1. Ordering

The engine receives the minimality constraint category of each dependency ([Seeger et al., 2026](https://dl.acm.org/doi/pdf/10.1145/3799992)) and orders the dependencies by these categories:

`{U, F}` → `{U+, F+}` → `{I-, I}` → `I+` → `Fv+`

Dependencies in `U` or `F` must be minimal on their own, so every result tuple built from their results is minimal. Dependencies in `Fv+` can have any LHS, so they come last and only check combinations that other dependencies provide.

### 2. Execution graph

The engine wires the ordered dependencies into a DAG. For each variable of a dependency, the first earlier dependency that uses this variable becomes its parent and passes its results as a **Lock** search space (a set of given combinations). A variable without a parent is **Free** (all combinations of its relations). Dependencies without parents are anchors and start in parallel. Every other node starts as soon as all its parents have finished.

In the example, `UCC(Y)` and `UCC(Z)` are anchors, `IND(X,Y)` runs as `IND(Free, Lock)`, and `FD(X,Z)` runs as `FD(Lock, Lock)`.

### 3. Profiling

Each node selects its profiler and mode from the Free or Lock state of its variables:

| Profiler | Based on | Modes |
|---|---|---|
| `FDProfiler` | HyFD | Free/Free, Free/Lock, Lock/Free, Lock/Lock |
| `UCCProfiler` | HyUCC | Free, Lock |
| `INDProfiler` | De Marchi | Free/Free, Free/Lock, Lock/Free, Lock/Lock |

All profilers share one `ProfilingContext`, which loads each relation once and holds its PLIs, a sampler (negative cover), validators, and the positive covers. The FD positive cover is extended with a validated bitset per node, so Lock modes can reuse results already validated instead of searching the full lattice. The IND profiler computes unary INDs only for the relation pairs that a query requests.

### 4. Cropping

After all leaves have finished, results are cropped backward: each node removes from its parents the results that are not part of any of its own results, and the parents then crop their own parents.

---

## Requirements

- Java 21 (OpenJDK 21)
- Maven 3.1.0 or later

---

## Usage

1. Place the CSV dataset files in the `data/` folder.
2. Write a DPQL query following the [DPQL guidelines](https://github.com/SeegerM/DPQL/wiki).
3. Run the engine and read the results in the console.

---

## Evaluation

The engine is compared with a **Post-hoc Matcher**, which runs HyFD, HyUCC, and De Marchi separately on the full dataset and matches their results to the query afterwards. Both use two TPC-H instances:

| Dataset | Size | Relations |
|---|---|---|
| TPC-H Small | 11.2 MB | 8 |
| TPC-H Large | 425 MB | 7 |

Datasets: https://drive.google.com/file/d/1hxErQkLSeWK_H9mVPJnO3xwI1_KXCyeM/view?usp=sharing

All variables range over all relations (`CC(*)`). The eight query patterns cover the pairwise combinations of UCCs, FDs, and INDs. Each table reports the result count (#), the average runtime of three runs including data loading and building all data structures, and the speedup of Holistic over Post-hoc. Result Schema gives the number of distinct combinations per dependency in the final result.

**TPC-H Small (11.2 MB)**, runtime in seconds:

| Ref | Query | Constraints | Post-hoc # | Post-hoc T (sec) | Holistic # | Holistic T (sec) | Speedup | Result Schema |
|---|---|---|---:|---:|---:|---:|---:|---|
| `q1` | `UCC(X) AND IND(X,Y) AND UCC(Y)` | U : I+ : U | 33 | 7.20 | 4 | 3.29 | 2.19 | XY=4 |
| `q2` | `FD(X,W) AND IND(X,Y) AND FD(Z,Y)` | F : I+ : Fv+ | 8165 | 9.66 | 8646 | 5.71 | 1.69 | XW=35 XY=22 ZY=702 |
| `q3` | `IND(X,Z) AND IND(X,Y) AND UCC(Y)` | I+ : I+ : U | 209 | 12.11 | 209 | 2.51 | 4.82 | XY=33 XZ=78 |
| `q4` | `IND(Z,X) AND IND(X,Y) AND UCC(X)` | I+ : I+ : U | 93 | 9.90 | 93 | 2.56 | 3.87 | XY=18 ZX=33 |
| `q5` | `FD(Y,Z) AND IND(X,Y) AND UCC(Y)` | F+ : I+ : U | 198 | 9.05 | 200 | 7.54 | 1.20 | YZ=3729 XY=33 |
| `q6` | `FD(X,Z) AND IND(X,Y) AND UCC(X)` | F+ : I+ : U | 94 | 8.97 | 95 | 7.22 | 1.24 | XZ=3729 XY=18 |
| `q7` | `FD(X,Z) AND IND(X,Y) AND UCC(Z)` | Fv+ : I+ : U | 56 | 8.04 | 92 | 12.14 | 0.66 | XZ=36 XY=18 |
| `q8` | `FD(Y,Z) AND IND(X,Y) AND UCC(Z)` | Fv+ : I+ : U | 80 | 8.15 | 226 | 12.64 | 0.64 | YZ=38 XY=33 |

**TPC-H Large (425 MB)**, runtime in minutes:

| Ref | Query | Constraints | Post-hoc # | Post-hoc T (min) | Holistic # | Holistic T (min) | Speedup | Result Schema |
|---|---|---|---:|---:|---:|---:|---:|---|
| `q1` | `UCC(X) AND IND(X,Y) AND UCC(Y)` | U : I+ : U | 25 | 2.08 | 4 | 1.43 | 1.45 | XY=4 |
| `q2` | `FD(X,W) AND IND(X,Y) AND FD(Z,Y)` | F : I+ : Fv+ | 1626 | 3.15 | 1643 | 2.32 | 1.36 | XW=19 XY=12 ZY=262 |
| `q3` | `IND(X,Z) AND IND(X,Y) AND UCC(Y)` | I+ : I+ : U | 113 | 2.05 | 113 | 1.40 | 1.46 | XY=25 XZ=43 |
| `q4` | `IND(Z,X) AND IND(X,Y) AND UCC(X)` | I+ : I+ : U | 34 | 2.10 | 34 | 1.44 | 1.46 | XY=10 ZX=25 |
| `q5` | `FD(Y,Z) AND IND(X,Y) AND UCC(Y)` | F+ : I+ : U | 145 | 2.56 | 147 | 3.90 | 0.66 | YZ=4286 XY=25 |
| `q6` | `FD(X,Z) AND IND(X,Y) AND UCC(X)` | F+ : I+ : U | 39 | 2.59 | 39 | 3.86 | 0.67 | XZ=4286 XY=10 |
| `q7` | `FD(X,Z) AND IND(X,Y) AND UCC(Z)` | Fv+ : I+ : U | 27 | 2.40 | 29 | 5.47 | 0.44 | XZ=13 XY=10 |
| `q8` | `FD(Y,Z) AND IND(X,Y) AND UCC(Z)` | Fv+ : I+ : U | 43 | 2.58 | 151 | 5.38 | 0.48 | YZ=32 XY=25 |

A separate Python script for each query pattern computes the expected results independently. The Holistic results match them for all patterns. The scripts are in `scripts/validation`.

---

## Limitations

- The engine needs at least one dependency in `U` or `F` as an anchor. Otherwise, `U+` or `F+` dependencies become anchors, and some valid tuples can be missed.
- The Lock FD modes are the bottleneck on large relations.
- All in-memory structures are rebuilt on each engine start, and there is no systematic memory management.

---

## Related Work

- [HyFD](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/naumann/publications/PDFs/2016_papenbrock_a.pdf): Hybrid Functional Dependency Discovery
- [HyUCC](https://hpi.de/fileadmin/user_upload/fachgebiete/naumann/publications/2017/paper.pdf): Hybrid Unique Column Combination Discovery
- [De Marchi et al.](https://www.researchgate.net/publication/225160065_Efficient_Algorithms_for_Mining_Inclusion_Dependencies): Efficient Algorithms for Mining Inclusion Dependencies
- [DPQL](https://hpi.de/oldsite/fileadmin/user_upload/fachgebiete/naumann/publications/PDFs/2023_seeger_dpql.pdf): The Data Profiling Query Language
- [Minimality](https://dl.acm.org/doi/pdf/10.1145/3799992): Profiling Minimal Data Dependency Combinations

---

## Supervisors

Developed under the supervision of **Prof. Dr. Thorsten Papenbrock** and **Marcian Seeger** at the Big Data Analytics Research Group, Philipps-Universität Marburg.