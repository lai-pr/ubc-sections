import { InsightDatasetKind, InsightError, Section } from "../controller/IInsightFacade";
import fs from "fs-extra";

export let datasetID = "";
export let datasets: Map<string, any> = new Map<string, any>();
export let sfields: string[] = [];
export let mfields: string[] = [];
export const path = "./data/loadedDatasets.json";
export let queryDataset: Section[] = [];

export async function readDisk(): Promise<void> {
	if (await fs.pathExists(path)) {
		const datasetObj = await fs.readJSON(path);
		datasets = new Map<string, any>(Object.entries(datasetObj));
	} else {
		await fs.ensureFile(path);
		await writeDisk();
		datasets = new Map<string, any>();
	}
}

export async function writeDisk(): Promise<void> {
	await fs.writeJSON(path, Object.fromEntries(datasets));
}

export async function validateInputs(id: string, kind: InsightDatasetKind): Promise<void> {
	if (id.trim() === "" || id.includes("_")) {
		throw new InsightError("invalid id argument to addDataset");
	}
	if (kind !== InsightDatasetKind.Sections && kind !== InsightDatasetKind.Rooms) {
		throw new InsightError("invalid kind argument to addDataset");
	}
	await readDisk();
	if (datasets.has(id)) {
		throw new InsightError("id already exists");
	}
}

export function resetQueriedDataset(): void {
	datasetID = "";
	queryDataset = [];
}

export function validateKey(s: string, fields: string): boolean {
	const keyParts = 2;
	if (s.split("_").length !== keyParts) {
		throw new InsightError("invalid key");
	}
	const [idstring, field] = s.split("_");
	if (datasetID === "") {
		if (!datasets.has(idstring)) {
			throw new InsightError("query doesn't refer to any dataset");
		}
		datasetID = idstring;
		queryDataset = datasets.get(idstring).content;
		if (datasets.get(idstring).kd === "sections") {
			sfields = ["dept", "id", "instructor", "title", "uuid"];
			mfields = ["avg", "pass", "fail", "audit", "year"];
		} else if (datasets.get(idstring).kd === "rooms") {
			sfields = ["fullname", "shortname", "number", "name", "address", "type", "furniture", "href"];
			mfields = ["lat", "lon", "seats"];
		}
	} else if (datasetID !== idstring) {
		throw new InsightError("query refers to multiple datasets");
	}
	if (fields === "sfields") {
		return sfields.includes(field);
	} else if (fields === "mfields") {
		return mfields.includes(field);
	} else {
		return sfields.includes(field) || mfields.includes(field);
	}
}
