import type { Plant, PlantingSchedule, SuccessionSchedule, PlannerConfig, PlantScheduleResult, PlantId, ZoneId, FrostTolerance, SowingMethod } from "./types.js";

/**
 * Error thrown when a date string cannot be parsed.
 */
export class InvalidDateError extends Error {
  constructor(dateStr: string) {
    super(`Invalid date string: ${dateStr}. Expected format YYYY-MM-DD.`);
    this.name = "InvalidDateError";
  }
}

/**
 * Error thrown when a plant cannot be scheduled due to configuration constraints.
 */
export class SchedulingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SchedulingError";
  }
}

/**
 * Parses a date string in YYYY-MM-DD format.
 * @param dateStr - Date string to parse
 * @returns Date object
 * @throws {InvalidDateError} If the string is not in YYYY-MM-DD format
 */
function parseDate(dateStr: string): Date {
  const parts = dateStr.split("-");
  if (parts.length !== 3) {
    throw new InvalidDateError(dateStr);
  }
  const year = Number.parseInt(parts[0], 10);
  const month = Number.parseInt(parts[1], 10) - 1; // Date months are 0-indexed
  const day = Number.parseInt(parts[2], 10);
  const date = new Date(year, month, day);
  // Validate that the parsed date matches the input (catches invalid months/days)
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month ||
    date.getDate() !== day
  ) {
    throw new InvalidDateError(dateStr);
  }
  return date;
}

/**
 * Formats a Date object as YYYY-MM-DD.
 * @param date - Date to format
 * @returns Formatted date string
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Adds days to a date.
 * @param date - Starting date
 * @param days - Number of days to add (can be negative)
 * @returns New date
 */
function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Calculates the base planting schedule for a single plant.
 * @param plant - Plant to schedule
 * @param lastFrostDate - Last spring frost date
 * @param firstFrostDate - Optional first fall frost date
 * @returns Planting schedule with calculated dates
 * @throws {SchedulingError} If the plant cannot be scheduled within the season
 */
export function getSchedule(
  plant: Plant,
  lastFrostDate: string,
  firstFrostDate?: string
): PlantingSchedule {
  const lastFrost = parseDate(lastFrostDate);
  const firstFrost = firstFrostDate ? parseDate(firstFrostDate) : undefined;

  // Determine outdoor planting date based on frost tolerance
  let outdoorPlantingDate: Date;
  switch (plant.frostTolerance) {
    case FrostTolerance.Hardy:
      // Hardy plants can be planted 2-4 weeks before last frost
      outdoorPlantingDate = addDays(lastFrost, -28);
      break;
    case FrostTolerance.HalfHardy:
      // Half-hardy plants can be planted around last frost
      outdoorPlantingDate = lastFrost;
      break;
    case FrostTolerance.Tender:
      // Tender plants must be planted after last frost
      outdoorPlantingDate = addDays(lastFrost, 14);
      break;
    default:
      throw new SchedulingError(
        `Unknown frost tolerance: ${plant.frostTolerance}`
      );
  }

  // Calculate indoor start date if applicable
  let indoorStartDate: Date | undefined;
  let transplantDate: Date | undefined;
  let directSowDate: Date | undefined;

  if (
    plant.sowingMethod === SowingMethod.Indoor ||
    plant.sowingMethod === SowingMethod.Both
  ) {
    // Start seeds indoors 6-8 weeks before transplant date
    indoorStartDate = addDays(outdoorPlantingDate, -plant.daysToTransplant);
    transplantDate = outdoorPlantingDate;
  }

  if (
    plant.sowingMethod === SowingMethod.Direct ||
    plant.sowingMethod === SowingMethod.Both
  ) {
    directSowDate = outdoorPlantingDate;
  }

  // Calculate harvest dates
  const harvestStartDate = addDays(outdoorPlantingDate, plant.daysToMaturity);
  // Harvest window is ±10% of days to maturity
  const harvestWindow = Math.max(7, Math.floor(plant.daysToMaturity * 0.1));
  const harvestEndDate = addDays(harvestStartDate, harvestWindow);

  // Validate that harvest occurs before first frost (if provided)
  if (firstFrost && harvestEndDate > firstFrost) {
    throw new SchedulingError(
      `Plant '${plant.name}' cannot be harvested before first frost. ` +
        `Harvest ends ${formatDate(harvestEndDate)}, first frost is ${formatDate(
          firstFrost
        )}.`
    );
  }

  return {
    plant,
    indoorStartDate: indoorStartDate ? formatDate(indoorStartDate) : undefined,
    transplantDate: transplantDate ? formatDate(transplantDate) : undefined,
    directSowDate: directSowDate ? formatDate(directSowDate) : undefined,
    harvestStartDate: formatDate(harvestStartDate),
    harvestEndDate: formatDate(harvestEndDate),
  };
}

/**
 * Generates a succession planting schedule for a plant.
 * @param plant - Plant to schedule
 * @param lastFrostDate - Last spring frost date
 * @param firstFrostDate - Optional first fall frost date
 * @returns Succession schedule with multiple planting dates
 * @throws {SchedulingError} If succession planting is not recommended or cannot be scheduled
 */
export function getSuccessionSchedule(
  plant: Plant,
  lastFrostDate: string,
  firstFrostDate?: string
): SuccessionSchedule {
  if (!plant.successionRecommended) {
    throw new SchedulingError(
      `Succession planting is not recommended for ${plant.name}`
    );
  }

  const interval = plant.successionIntervalDays ?? 14;
  const maxPlantings = plant.successionMaxPlantings ?? 4;

  if (interval <= 0) {
    throw new SchedulingError(
      `Invalid succession interval: ${interval}. Must be positive.`
    );
  }

  const plantingDates: string[] = [];
  const harvestRanges: Array<{ start: string; end: string }> = [];

  for (let i = 0; i < maxPlantings; i++) {
    try {
      const offsetDays = i * interval;
      const offsetLastFrost = addDays(parseDate(lastFrostDate), offsetDays);
      const schedule = getSchedule(
        plant,
        formatDate(offsetLastFrost),
        firstFrostDate
      );

      const plantingDate =
        schedule.transplantDate ?? schedule.directSowDate ?? "";
      if (!plantingDate) {
        throw new SchedulingError("No planting date calculated");
      }

      plantingDates.push(plantingDate);
      harvestRanges.push({
        start: schedule.harvestStartDate,
        end: schedule.harvestEndDate,
      });
    } catch (error) {
      // Stop if we can't schedule another planting
      if (i === 0) {
        throw error; // Re-throw if first planting fails
      }
      break;
    }
  }

  if (plantingDates.length === 0) {
    throw new SchedulingError(
      `Could not schedule any succession plantings for ${plant.name}`
    );
  }

  return {
    plant,
    plantingDates,
    harvestRanges,
  };
}

/**
 * Generates a complete schedule for a plant including optional succession planting.
 * @param plant - Plant to schedule
 * @param config - Planner configuration
 * @returns Complete schedule result
 */
export function getPlantSchedule(
  plant: Plant,
  config: PlannerConfig
): PlantScheduleResult {
  const schedule = getSchedule(
    plant,
    config.lastFrostDate,
    config.firstFrostDate
  );

  let succession: SuccessionSchedule | undefined;
  if (config.includeSuccession && plant.successionRecommended) {
    try {
      succession = getSuccessionSchedule(
        plant,
        config.lastFrostDate,
        config.firstFrostDate
      );
    } catch (error) {
      // Silently ignore succession scheduling errors - primary schedule is still valid
    }
  }

  return { schedule, succession };
}

/**
 * Generates schedules for multiple plants.
 * @param plants - Array of plants to schedule
 * @param config - Planner configuration
 * @returns Array of schedule results
 */
export function getAllSchedules(
  plants: readonly Plant[],
  config: PlannerConfig
): readonly PlantScheduleResult[] {
  const results: PlantScheduleResult[] = [];

  for (const plant of plants) {
    try {
      const result = getPlantSchedule(plant, config);
      results.push(result);
    } catch (error) {
      // Skip plants that cannot be scheduled
      continue;
    }
  }

  return results;
}

/**
 * Creates a complete planner result with all schedules.
 * @param plants - Array of plants to schedule
 * @param config - Planner configuration
 * @returns Complete planner result
 */
export function createPlannerResult(
  plants: readonly Plant[],
  config: PlannerConfig
): {
  config: PlannerConfig;
  schedules: readonly PlantScheduleResult[];
  generatedAt: string;
} {
  const schedules = getAllSchedules(plants, config);
  return {
    config,
    schedules,
    generatedAt: new Date().toISOString(),
  };
}