# Stack several CSV files into one

> Part of a set of small tools for spreadsheet files: https://mr-noor-aldeen.github.io/csv-tools/

Twelve monthly exports, one header row, one file to sort and filter. The files do not have to agree on column order, and a column only some of them carry is filled in rather than thrown away.

The files can be dropped in together, or pasted in one at a time.

https://mr-noor-aldeen.github.io/stackcsv/

## What it does

- Takes any number of CSV files, dropped together or picked one by one, and writes one file with a single header row.
- Matches columns by name, so a file that puts `city` before `name` still lines up under the right headers.
- Three ways to settle the columns: keep every column any file has (the gaps filled blank), keep only the columns every file has, or ignore the names and stack by position.
- Names the columns a later file added, and which files did not have them.
- Optionally adds a column saying which file each row came from, which is what makes a stack of monthly exports usable.
- Skips an empty file and says so, drops a trailing blank line, and strips a byte order mark.

## What it does not do

It does not compare values or remove duplicate rows: two files holding the same record give two rows. Column names are matched exactly, so `Name` and `name` are two different columns, and the page tells you when that happened rather than merging them quietly.

## Runs offline

One page, two scripts, no dependencies, no network calls. Open `index.html` from disk and it works.

## Checks

```
node test.js
```

Twenty-nine checks: two files stacking, one header row, the total row count, rows per file, a column only one file has, that column reported with its file, a column missing from a file reported, a different column order aligned by name, shared columns only, nothing missing when only shared columns are kept, the order fixed under shared columns, position mode, a source column, a named source column, no source column unless asked, an empty file skipped, a header-only file, nothing readable refused, no files refused, a trailing blank line, a byte order mark, a semicolon file, a quoted comma on the way out, a short row padded, a case difference reported rather than merged, the first file fixing the order, and the loaded files left untouched.
