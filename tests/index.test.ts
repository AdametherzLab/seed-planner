import { describe, it, expect } from "bun:test";
import {
  PLANTS_DB,
  findPlantById,
  findPlantsByName,
  getSchedule,
  getSuccessionSchedule,
  getAllSchedules,
  type Plant,
  type PlannerConfig,
  type PlantId,
  FrostTolerance,
  SowingMethod,
} from "../src/index.ts";

describe("seed-planner public API", () => {
  const REFERENCE_LAST_FROST = new Date("2024-05-15");
  const REFERENCE_CONFIG: PlannerConfig = {
    lastFrostDate: REFERENCE_LAST_FROST,
  };

  it("PLANTS_DB contains at least 60 entries with valid required fields", () => {
    expect(PLANTS_DB.length).toBeGreaterThanOrEqual(60);

    PLANTS_DB.forEach((plant: Plant) => {
      expect(plant.id).toBeDefined();
      expect(typeof plant.id).toBe("string");
      expect(plant.id.length).toBeGreaterThan(0);

      expect(plant.name).toBeDefined();
      expect(typeof plant.name).toBe("string");
      expect(plant.name.length).toBeGreaterThan(0);

      expect(plant.daysToMaturity).toBeDefined();
      expect(typeof plant.daysToMaturity).toBe("number");
      expect(plant.daysToMaturity).toBeGreaterThan(0);

      expect(plant.frostTolerance).toBeDefined();
      expect(Object.values(FrostTolerance)).toContain(plant.frostTolerance);

      expect(plant.sowingMethod).toBeDefined();
      expect(Object.values(SowingMethod)).toContain(plant.sowingMethod);

      expect(plant.spacingInches).toBeDefined();
      expect(typeof plant.spacingInches).toBe("number");
      expect(plant.spacingInches).toBeGreaterThan(0);

      expect(plant.rowSpacingInches).toBeDefined();
      expect(typeof plant.rowSpacingInches).toBe("number");
      expect(plant.rowSpacingInches).toBeGreaterThan(0);

      if (plant.sowingMethod === SowingMethod.Indoor || plant.sowingMethod === SowingMethod.Both) {
        expect(plant.weeksIndoorBeforeTransplant).toBeDefined();
        expect(typeof plant.weeksIndoorBeforeTransplant).toBe("number");
        expect(plant.weeksIndoorBeforeTransplant).toBeGreaterThan(0);
      }

      if (plant.sowingMethod === SowingMethod.Direct || plant.sowingMethod === SowingMethod.Both) {
        expect(plant.weeksAfterLastFrost).toBeDefined();
        expect(typeof plant.weeksAfterLastFrost).toBe("number");
      }
    });
  });

  it("getSchedule produces correct startIndoorDate for indoor-start plant", () => {
    const tomatoPlant = findPlantById("tomato-cherry" as PlantId);
    expect(tomatoPlant).toBeDefined();
    expect(tomatoPlant!.sowingMethod).toBe(SowingMethod.Indoor);

    const schedule = getSchedule(tomatoPlant!, REFERENCE_CONFIG);
    expect(schedule.startIndoorDate).toBeDefined();
    expect(schedule.startIndoorDate!.toISOString().slice(0, 10)).toBe("2024-03-06");
    expect(schedule.transplantDate).toBeDefined();
    expect(schedule.transplantDate!.toISOString().slice(0, 10)).toBe("2024-05-15");
    expect(schedule.directSowDate).toBeUndefined();
    expect(schedule.harvestStartDate).toBeDefined();
  });

  it("getSchedule produces correct directSowDate for direct-sow plant", () => {
    const carrotPlant = findPlantById("carrot-nantes" as PlantId);
    expect(carrotPlant).toBeDefined();
    expect(carrotPlant!.sowingMethod).toBe(SowingMethod.Direct);

    const schedule = getSchedule(carrotPlant!, REFERENCE_CONFIG);
    expect(schedule.directSowDate).toBeDefined();
    expect(schedule.directSowDate!.toISOString().slice(0, 10)).toBe("2024-04-17");
    expect(schedule.startIndoorDate).toBeUndefined();
    expect(schedule.transplantDate).toBeUndefined();
    expect(schedule.harvestStartDate).toBeDefined();
  });

  it("getSuccessionSchedule returns correct number of entries matching successionCount", () => {
    const lettucePlant = findPlantById("lettuce-butterhead" as PlantId);
    expect(lettucePlant).toBeDefined();
    expect(lettucePlant!.successionCount).toBeGreaterThan(0);

    const successionSchedule = getSuccessionSchedule(lettucePlant!, REFERENCE_CONFIG);
    expect(successionSchedule).toBeDefined();
    expect(successionSchedule!.entries.length).toBe(lettucePlant!.successionCount);
    expect(successionSchedule!.entries[0].round).toBe(1);
    expect(successionSchedule!.entries[0].directSowDate).toBeDefined();
    expect(successionSchedule!.entries[successionSchedule!.entries.length - 1].round).toBe(
      lettucePlant!.successionCount,
    );
  });

  it("getAllSchedules returns a result for every plant in the database", () => {
    const allSchedules = getAllSchedules(PLANTS_DB, REFERENCE_CONFIG);
    expect(allSchedules.length).toBe(PLANTS_DB.length);

    allSchedules.forEach((scheduleResult, index) => {
      expect(scheduleResult.plant).toBe(PLANTS_DB[index]);
      expect(scheduleResult.schedule).toBeDefined();
      expect(scheduleResult.schedule.harvestStartDate).toBeDefined();
    });
  });

  it("findPlantById returns correct plant and undefined for unknown id", () => {
    const knownPlant = findPlantById("tomato-cherry" as PlantId);
    expect(knownPlant).toBeDefined();
    expect(knownPlant!.id).toBe("tomato-cherry");
    expect(knownPlant!.name).toBe("Cherry Tomato");

    const unknownPlant = findPlantById("nonexistent-plant" as PlantId);
    expect(unknownPlant).toBeUndefined();
  });
});