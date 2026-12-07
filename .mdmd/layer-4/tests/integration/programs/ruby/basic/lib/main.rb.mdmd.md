# `tests/integration/programs/ruby/basic/lib/main.rb`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/ruby/basic/lib/main.rb`
- File Bytes: 381
- Generated At: 2026-12-07T05:04:59.684Z

## Authored
### Purpose
Provides the entry point for the Ruby basic benchmark, coordinating the data store and reporter modules for dependency coverage.

### Notes
Keep imports limited to the existing modules; the benchmark depends on this compact orchestration.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `BenchmarkApp` {#symbol-benchmarkapp}
- Type: module
- Source: [source](../../../../../../../../tests/integration/programs/ruby/basic/lib/main.rb#L6)

#### `self.run` {#symbol-selfrun}
- Type: method
- Source: [source](../../../../../../../../tests/integration/programs/ruby/basic/lib/main.rb#L13)

##### `self.run` — Summary
Runs the minimal benchmark pipeline.

##### `self.run` — Parameters
- `key`: Dataset name to process.

##### `self.run` — Returns
[String] Generated summary.

##### `self.run` — Examples
```ruby
  BenchmarkApp.run("baseline")
```
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`data_store`](./data_store.rb.mdmd.md)
- [`reporter`](./reporter.rb.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
