import type { Branded } from "./utils/branded-types.js";

/**
 * Frost tolerance classification for plants.
 * Determines planting timing relative to last frost date.
 */
export enum FrostTolerance {
  /** Can be planted before last frost (e.g., spinach, peas) */
  Hardy = "hardy",
  /** Can be planted around last frost (e.g., lettuce, beets) */
  HalfHardy = "half-hardy",
  /** Must be planted after last frost (e.g., tomatoes, peppers) */
  Tender = "tender",
}

/**
 * Primary sowing method for a plant.
 * Influences which schedule dates are calculated.
 */
export enum SowingMethod {
  /** Started indoors then transplanted (e.g., tomatoes) */
  Indoor = "indoor",
  /** Sown directly in garden (e.g., carrots) */
  Direct = "direct",
  /** Can be done either way (e.g., lettuce) */
  Both = "both",
}

/**
 * Unique identifier for a plant species/variety.
 * Branded type for type safety.
 */
export type PlantId = Branded<string, "PlantId">;

/**
 * USDA Plant Hardiness Zone identifier (e.g., "5b").
 * Branded type for type safety.
 */
export type ZoneId = Branded<string, "ZoneId">;

/**
 * Core plant database entry with all growing characteristics.
 * This is the source data for all schedule calculations.
 */
export interface Plant {
  /** Unique identifier (e.g., "tomato-cherry") */
  readonly id: PlantId;
  /** Common name (e.g., "Tomato, Cherry") */
  readonly name: string;
  /** Scientific name (e.g., "Solanum lycopersicum") */
  readonly scientificName?: string;
  /** Frost tolerance classification */
  readonly frostTolerance: FrostTolerance;
  /** Primary sowing method */
  readonly sowingMethod: SowingMethod;
  /** Days from seed to transplant-ready (if started indoors) */
  readonly daysToTransplant: number;
  /** Days from seed/transplant to harvest */
  readonly daysToMaturity: number;
  /** Recommended spacing between plants in inches */
  readonly spacingInches: number;
  /** Recommended row spacing in inches */
  readonly rowSpacingInches: number;
  /** Planting depth in inches */
  readonly plantingDepthInches: number;
  /** Whether succession planting is recommended */
  readonly successionRecommended: boolean;
  /** Ideal days between succession plantings */
  readonly successionIntervalDays?: number;
  /** Maximum number of succession plantings per season */
  readonly successionMaxPlantings?: number;
  /** Optional notes for gardeners */
  readonly notes?: string;
}

/**
 * Computed planting dates for a single plant.
 * All dates are ISO strings (YYYY-MM-DD).
 */
export interface PlantingSchedule {
  /** Plant this schedule is for */
  readonly plant: Plant;
  /** Date to start seeds indoors (if applicable) */
  readonly indoorStartDate?: string;
  /** Date to transplant seedlings outdoors */
  readonly transplantDate?: string;
  /** Date to sow seeds directly outdoors */
  readonly directSowDate?: string;
  /** Expected harvest date range start */
  readonly harvestStartDate: string;
  /** Expected harvest date range end (allows for variance) */
  readonly harvestEndDate: string;
}

/**
 * Succession planting schedule for plants that benefit from multiple sowings.
 */
export interface SuccessionSchedule {
  /** Plant this schedule is for */
  readonly plant: Plant;
  /** All planting dates for the season */
  readonly plantingDates: readonly string[];
  /** Corresponding harvest date ranges */
  readonly harvestRanges: readonly {
    readonly start: string;
    readonly end: string;
  }[];
}

/**
 * User configuration for generating planting schedules.
 */
export interface PlannerConfig {
  /** USDA Plant Hardiness Zone */
  readonly zone: ZoneId;
  /** Last expected spring frost date (YYYY-MM-DD) */
  readonly lastFrostDate: string;
  /** First expected fall frost date (YYYY-MM-DD) - optional */
  readonly firstFrostDate?: string;
  /** Whether to include succession planting schedules */
  readonly includeSuccession: boolean;
  /** Custom data directory path - overrides default */
  readonly dataDir?: string;
}

/**
 * Result of schedule generation for a single plant.
 * Contains both the primary schedule and optional succession schedule.
 */
export interface PlantScheduleResult {
  /** Primary planting schedule */
  readonly schedule: PlantingSchedule;
  /** Succession planting schedule (if applicable and requested) */
  readonly succession?: SuccessionSchedule;
}

/**
 * Complete result of schedule generation for all plants.
 */
export interface PlannerResult {
  /** User configuration used for generation */
  readonly config: PlannerConfig;
  /** All generated plant schedules */
  readonly schedules: readonly PlantScheduleResult[];
  /** Generation timestamp */
  readonly generatedAt: string;
}

/**
 * Filter criteria for selecting plants from the database.
 */
export interface PlantFilter {
  /** Filter by frost tolerance */
  readonly frostTolerance?: FrostTolerance;
  /** Filter by sowing method */
  readonly sowingMethod?: SowingMethod;
  /** Filter by succession recommendation */
  readonly successionRecommended?: boolean;
  /** Filter by maximum days to maturity */
  readonly maxDaysToMaturity?: number;
  /** Filter by minimum days to maturity */
  readonly minDaysToMaturity?: number;
  /** Search term in plant name or scientific name */
  readonly searchTerm?: string;
}

/**
 * Validation error for configuration or input data.
 */
export interface ValidationError {
  /** Field that failed validation */
  readonly field: string;
  /** Error message describing the issue */
  readonly message: string;
  /** Invalid value that caused the error */
  readonly value: unknown;
}

/**
 * Options for exporting schedules to different formats.
 */
export interface ExportOptions {
  /** Output format */
  readonly format: "json" | "csv" | "ical";
  /** Whether to include succession schedules */
  readonly includeSuccession: boolean;
  /** File path for export (if applicable) */
  readonly filePath?: string;
}

/**
 * Utility type for making specific properties required.
 */
export type WithRequired<T, K extends keyof T> = T & {
  [P in K]-?: T[P];
};

/**
 * Utility type for date range operations.
 */
export interface DateRange {
  readonly start: string;
  readonly end: string;
}

/**
 * Season boundaries for planting calculations.
 */
export interface SeasonBoundaries {
  /** Last spring frost date */
  readonly lastFrost: Date;
  /** First fall frost date (if provided) */
  readonly firstFrost?: Date;
  /** Safe planting window */
  readonly plantingWindow: DateRange;
}