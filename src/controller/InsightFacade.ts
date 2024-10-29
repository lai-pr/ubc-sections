import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	Query,
} from "./IInsightFacade";
import InsightFacadeHelper from "./InsightFacadeHelper";
import JSZip from "jszip";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade extends InsightFacadeHelper implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await this.validateInputs(id, kind);
		const zip = new JSZip();
		let zipContent: JSZip;
		try {
			zipContent = await zip.loadAsync(content, { base64: true });
		} catch (_) {
			throw new InsightError("invalid content argument to addDataset");
		}
		let validContent;
		if (kind === InsightDatasetKind.Sections) {
			const courses = await this.getCoursesFromZip(zipContent);
			const coursesWithResult = courses.filter((course) => course?.result !== undefined);
			validContent = this.getValidSections(coursesWithResult);
		} else {
			const buildings = await this.getBuildingsFromZip(zipContent);
			if (buildings.length === 0) {
				throw new InsightError("invalid content argument to addDataset");
			}
			const buildingsWithLocationPromises = buildings.map(async (building) => {
				const address = building.get("address");
				if (address !== undefined) {
					const encodedAddress = encodeURIComponent(address);
					const location = await this.getRequest(
						`http://cs310.students.cs.ubc.ca:11316/api/v1/project_team207/${encodedAddress}`
					);
					if (location?.lat !== undefined && location?.lon !== undefined) {
						building.set("lat", location.lat);
						building.set("lon", location.lon);
					}
				}
				return building;
			});
			const buildingsWithLocation = await Promise.all(buildingsWithLocationPromises);
			const roomPromises = [];
			for (const building of buildingsWithLocation) {
				roomPromises.push(this.getRoomsFromZip(zipContent, building));
			}
			const rooms = await Promise.all(roomPromises);
			if (rooms.length === 0) {
				throw new InsightError("invalid content argument to addDataset");
			}
			validContent = this.getValidRooms(buildings, rooms);
			if (validContent.length === 0) {
				throw new InsightError("invalid content argument to addDataset");
			}
		}
		// console.log(validContent);
		this.datasets.set(id, { kd: kind, content: validContent });
		await this.writeDisk();
		return Array.from(this.datasets.keys());
	}

	public async removeDataset(id: string): Promise<string> {
		if (id.includes("_") || id.trim() === "") {
			throw new InsightError("invalid id argument to removeDataset");
		}
		this.datasets = await this.readDisk();
		if (this.datasets.has(id)) {
			this.datasets.delete(id);
			await this.writeDisk();
			return id;
		}
		throw new NotFoundError("no such id exists");
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		this.datasetID = "";
		this.queryDataset = [];
		if (typeof query !== "object" || query === null) {
			throw new InsightError("query is not an object");
		}
		let formattedQuery;
		try {
			formattedQuery = query as Query;
		} catch (_) {
			throw new InsightError("invalid query");
		}
		this.datasets = await this.readDisk();
		return this.validateQuery(formattedQuery);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		this.datasets = await this.readDisk();
		const allDatasets: InsightDataset[] = [];
		for (const [k, v] of this.datasets.entries()) {
			allDatasets.push({ id: k, kind: v.kd, numRows: v.content.length });
		}
		return allDatasets;
	}
}
