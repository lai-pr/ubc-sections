import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	Query,
} from "./IInsightFacade";
import JSZip from "jszip";
import { getCoursesFromZip, getValidSections } from "../helpers/ParseSections";
import { getBuildingsFromZip, getBuildingsWithLocations, getRoomsFromZip, getValidRooms } from "../helpers/ParseRooms";
import { datasets, readDisk, resetQueriedDataset, validateInputs, writeDisk } from "../helpers/SharedVariables";
import { performQ } from "../helpers/WhereAndOptions";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await validateInputs(id, kind);
		const zip = new JSZip();
		let zipContent: JSZip;
		try {
			zipContent = await zip.loadAsync(content, { base64: true });
		} catch (_) {
			throw new InsightError("invalid content argument to addDataset");
		}
		let validContent;
		if (kind === InsightDatasetKind.Sections) {
			const courses = await getCoursesFromZip(zipContent);
			const coursesWithResult = courses.filter((course) => course?.result !== undefined);
			validContent = getValidSections(coursesWithResult);
		} else {
			const buildings = await getBuildingsFromZip(zipContent);
			const buildingsWithLocation = await getBuildingsWithLocations(buildings);
			const roomPromises = [];
			for (const building of buildingsWithLocation) {
				roomPromises.push(getRoomsFromZip(zipContent, building));
			}
			const rooms = await Promise.all(roomPromises);
			validContent = getValidRooms(buildings, rooms);
			if (validContent.length === 0) {
				throw new InsightError("invalid content argument to addDataset");
			}
		}
		datasets.set(id, { kd: kind, content: validContent });
		await writeDisk();
		return Array.from(datasets.keys());
	}

	public async removeDataset(id: string): Promise<string> {
		if (id.includes("_") || id.trim() === "") {
			throw new InsightError("invalid id argument to removeDataset");
		}
		await readDisk();
		if (datasets.has(id)) {
			datasets.delete(id);
			await writeDisk();
			return id;
		}
		throw new NotFoundError("no such id exists");
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		resetQueriedDataset();
		if (typeof query !== "object" || query === null) {
			throw new InsightError("query is not an object");
		}
		let formattedQuery;
		try {
			formattedQuery = query as Query;
		} catch (_) {
			throw new InsightError("invalid query");
		}
		await readDisk();
		return performQ(formattedQuery);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		await readDisk();
		const allDatasets: InsightDataset[] = [];
		for (const [k, v] of datasets.entries()) {
			allDatasets.push({ id: k, kind: v.kd, numRows: v.content.length });
		}
		return allDatasets;
	}
}
