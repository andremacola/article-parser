// scripts/merge-driver.ts
//
// Git merge driver that formats the three versions of a file (base, ours,
// theirs) with this project's Biome rules before merging them. Upstream uses
// another code style, so without this every line would conflict.
//
// Setup (once per clone), see README "Syncing with upstream":
//   git config merge.biome.name "Format with Biome, then merge"
//   git config merge.biome.driver "bun scripts/merge-driver.ts %O %A %B %P"
//
// Files that use it are listed in .gitattributes.

export {}

const [base, ours, theirs, path] = process.argv.slice(2)

if (!base || !ours || !theirs || !path) {
  console.error('Usage: bun scripts/merge-driver.ts <base> <ours> <theirs> <path>')
  process.exit(2)
}

const format = async (file: string): Promise<void> => {
  const proc = Bun.spawnSync(['bunx', 'biome', 'format', `--stdin-file-path=${path}`], {
    stdin: Bun.file(file),
    stdout: 'pipe',
    stderr: 'pipe'
  })
  // Keep the file as is when Biome cannot format it (syntax error, ignored).
  if (proc.exitCode === 0 && proc.stdout.length > 0) {
    await Bun.write(file, proc.stdout)
  }
}

await Promise.all([format(base), format(ours), format(theirs)])

// Merge the formatted versions; the result is written to `ours`.
const merge = Bun.spawnSync(['git', 'merge-file', '-L', 'ours', '-L', 'base', '-L', 'theirs', ours, base, theirs], {
  stdout: 'inherit',
  stderr: 'inherit'
})

// git merge-file exits with the number of conflicts; any non-zero value
// tells git the file still has conflicts.
process.exit(merge.exitCode === 0 ? 0 : 1)
