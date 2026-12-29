/**
 * World-backup ingestion hook — DESIGN + TYPES ONLY (no ingestion runs yet).
 *
 * Incoming: a world backup via Google Drive (cjtheswimmer account) from
 * Evan Stein / Jacob Rios, FORMAT UNKNOWN. It may be a zip/tar archive, a
 * raw Minecraft world folder, a BlueMap export, or something else.
 * Nothing here touches Drive or the filesystem; a future offline script
 * (scripts/ingest-world-backup.mjs, not yet built) implements this shape.
 * Full runbook: ~/workspace/cowboy-city/sim-build/WORLD-BACKUP-INGESTION.md
 *
 * Fail-safe rules (non-negotiable):
 *  1. Detect format by magic bytes / structure, never by filename alone.
 *  2. Unknown or ambiguous format => STOP, report, change nothing.
 *     Never guess-extract, never execute anything from the backup.
 *  3. Extract only into a quarantine dir; reject path traversal
 *     (../, absolute paths, symlinks out of quarantine), cap total size
 *     and file count before extraction (zip-bomb guard).
 *  4. Scanned coordinates are CANDIDATES. They replace inferred pins /
 *     borders only after a diff vs lib/maps/inferred.ts is reviewed by
 *     CJ/GM in the review queue — inferred geometry is never silently
 *     overwritten, and scanned data never becomes "canon" by itself.
 *  5. No credentials in code/repo: Drive access uses CJ's existing
 *     connected account flow at ingest time, read-only.
 */

export type BackupFormat =
  | "zip" | "tar" | "tar.gz" | "world-folder" | "bluemap-export" | "unknown";

export interface BackupProbe {
  /** Drive file id / name as received (provenance, not trusted for format). */
  sourceName: string;
  receivedFrom: string; // e.g. "Evan Stein" | "Jacob Rios"
  sizeBytes: number;
  /** Magic-byte + structure detection result. */
  format: BackupFormat;
  /** Evidence for the detection (magic bytes, marker files found). */
  evidence: string[];
  /** True only when format is known AND structure checks pass. */
  safeToExtract: boolean;
  /** Why not, when safeToExtract is false — surfaced to CJ, ingest stops. */
  blockers: string[];
}

/** Marker files that identify each format inside an archive/folder. */
export const FORMAT_MARKERS: Record<Exclude<BackupFormat, "unknown">, string[]> = {
  zip: ["PK\\x03\\x04 magic bytes"],
  tar: ["ustar magic at offset 257"],
  "tar.gz": ["1f 8b gzip magic, tar inside"],
  "world-folder": ["level.dat", "region/*.mca", "DIM-1/ (Nether)", "DIM1/ (End)"],
  "bluemap-export": ["maps/*/tiles/", "settings.json or web/ assets", "marker JSON"],
};

export interface ScannedStructure {
  /** Registry building id matched by sign text / name, when matched. */
  buildingId: string | null;
  /** Raw sign / block-entity text the match came from (audit trail). */
  signText: string[];
  dimension: "overworld" | "nether" | "end";
  /** World block coordinates from the scan — candidate, not canon. */
  block: { x: number; y: number; z: number };
  /** Normalized 0..1 map-image coords, once image<->world transform is fit. */
  mapXY: { x: number; y: number } | null;
  matchConfidence: "exact-sign" | "fuzzy-sign" | "unmatched-cluster";
}

export interface InferredDiffEntry {
  buildingId: string | null;
  cityId: string;
  kind: "pin-moved" | "pin-new" | "pin-missing-in-scan" | "border-changed" | "city-relocated";
  /** Normalized distance between inferred pin and scanned pin, if both exist. */
  deltaMapUnits: number | null;
  detail: string;
  /** Review state: nothing applies until a human approves. */
  review: "pending" | "approved" | "rejected";
  reviewer?: string;
}

export interface IngestionReport {
  probe: BackupProbe;
  /** Image<->world affine fit (from known landmarks); null until fit+reviewed. */
  transform: { scaleBlocksPerMapUnit: number; originBlock: { x: number; z: number }; fitResidualBlocks: number } | null;
  scanned: ScannedStructure[];
  diffVsInferred: InferredDiffEntry[];
  /** Structures/buildings with no registry match — GM review queue. */
  unmatched: ScannedStructure[];
  summary: string;
}

/**
 * Pipeline (future script, offline, deterministic):
 *  1. Download from Drive (read-only, CJ's connected account) to quarantine.
 *  2. probe(): magic bytes + marker scan -> BackupProbe. Unknown => stop.
 *  3. Safe-extract (traversal/size/count guards) into quarantine only.
 *  4. Scan: region/*.mca (Anvil NBT) for signs + block entities per
 *     dimension (overworld/DIM-1/DIM1); BlueMap export => parse marker
 *     JSON / tile metadata instead. No server run, no code execution.
 *  5. Match sign text against buildings.json names/signs[] (exact, then
 *     fuzzy with review). Unmatched clusters -> review queue, never
 *     auto-created as buildings/cities.
 *  6. Fit image<->world transform from matched landmarks spread across
 *     the map; report residual. Bad fit => stop, ask CJ/Evan/Jacob.
 *  7. Diff vs inferred pins/borders (InferredDiffEntry[]); CJ/GM approves
 *     per entry. Approved pins gain coordinates{source:"world-backup-scan"}
 *     in the registry; borders redrawn from scanned cluster extents +
 *     owner ruling (see UNCERTAIN_QUESTIONS askWho). Inferred layer stays
 *     as the fallback/audit trail.
 */
export const INGESTION_STATUS = "awaiting-backup" as const;
