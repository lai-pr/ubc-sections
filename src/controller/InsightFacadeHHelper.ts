import { InsightError, InsightResult, Section } from "./IInsightFacade";
import fs from "fs-extra";
export default class InsightFacadeHHelper {
	protected datasetID: string;
	protected datasets: Map<string, any>;
	protected readonly sfields: string[];
	protected readonly mfields: string[];
	private readonly path: string;
	protected queryDataset: Section[];

	public async readDisk(): Promise<Map<string, any>> {
		if (await fs.pathExists(this.path)) {
			const datasetObj = await fs.readJSON(this.path);
			return new Map<string, any>(Object.entries(datasetObj));
		}
		await fs.ensureFile(this.path);
		await this.writeDisk();
		return new Map<string, any>();
	}

	public async writeDisk(): Promise<void> {
		await fs.writeJSON(this.path, Object.fromEntries(this.datasets));
	}

	constructor() {
		this.datasets = new Map<string, any>();
		this.datasetID = "";
		this.sfields = ["dept", "id", "instructor", "title", "uuid"];
		this.mfields = ["avg", "pass", "fail", "audit", "year"];
		this.queryDataset = [];
		this.path = "./data/loadedDatasets.json";
	}

	public checkAllKeys(section: any): boolean {
		return (
			section?.id !== undefined &&
			section?.Course !== undefined &&
			typeof section.Course === "string" &&
			section?.Title !== undefined &&
			typeof section.Title === "string" &&
			section?.Professor !== undefined &&
			typeof section.Professor === "string" &&
			section?.Subject !== undefined &&
			typeof section.Subject === "string" &&
			section?.Avg !== undefined &&
			typeof section.Avg === "number" &&
			section?.Pass !== undefined &&
			typeof section.Pass === "number" &&
			section?.Fail !== undefined &&
			typeof section.Fail === "number" &&
			section?.Audit !== undefined &&
			typeof section.Audit === "number" &&
			((section?.Year !== undefined && !isNaN(parseInt(section.Year, 10))) || section?.Section === "overall")
		);
	}

	public validateKey(s: string, fields: string[]): boolean {
		const keyParts = 2;
		if (s.split("_").length !== keyParts) {
			throw new InsightError("invalid key");
		}
		const [idstring, field] = s.split("_");
		if (this.datasetID === "") {
			if (!this.datasets.has(idstring)) {
				throw new InsightError("query doesn't refer to any dataset");
			}
			this.datasetID = idstring;
			this.queryDataset = this.datasets.get(idstring).sec;
		} else if (this.datasetID !== idstring) {
			throw new InsightError("query refers to multiple datasets");
		}
		return fields.includes(field);
	}

	public performSComp(sfield: keyof Section, val: string): Set<Section> {
		const filteredSections = new Set<Section>();
		for (const section of this.queryDataset) {
			const sectionVal: string = section[sfield];
			if (val === "**" || val === "*") {
				return new Set(this.queryDataset);
			}
			if (
				(val.startsWith("*") && val.endsWith("*") && sectionVal.includes(val.slice(1, -1))) ||
				(val.startsWith("*") && sectionVal.endsWith(val.slice(1))) ||
				(val.endsWith("*") && sectionVal.startsWith(val.slice(0, -1))) ||
				sectionVal === val
			) {
				filteredSections.add(section);
			}
		}
		return filteredSections;
	}

	public performMComp(mfield: keyof Section, val: number, op: string): Set<Section> {
		const filteredSections = new Set<Section>();
		for (const section of this.queryDataset) {
			const sectionVal: number = section[mfield];
			if (
				(op === "LT" && sectionVal < val) ||
				(op === "GT" && sectionVal > val) ||
				(op === "EQ" && sectionVal === val)
			) {
				filteredSections.add(section);
			}
		}
		return filteredSections;
	}

	public intersection(set1: Set<Section>, set2: Set<Section>): Set<Section> {
		const intersectedSets = new Set<Section>();
		for (const section of set1) {
			if (set2.has(section)) {
				intersectedSets.add(section);
			}
		}
		return intersectedSets;
	}

	public union(set1: Set<Section>, set2: Set<Section>): Set<Section> {
		const unionedSets: Set<Section> = set2;
		for (const section of set1) {
			unionedSets.add(section);
		}
		return unionedSets;
	}

	public difference(set2: Set<Section>): Set<Section> {
		const differencedSets: Set<Section> = new Set<Section>();
		for (const section of this.queryDataset) {
			if (!set2.has(section)) {
				differencedSets.add(section);
			}
		}
		return differencedSets;
	}

	public orderResult(result: InsightResult[], order: string): InsightResult[] {
		return result.sort((a, b) => {
			const aOrder = a[order];
			const bOrder = b[order];
			if (typeof aOrder === "number" && typeof bOrder === "number") {
				return aOrder - bOrder;
			} else if (typeof aOrder === "string" && typeof bOrder === "string") {
				return aOrder.localeCompare(bOrder);
			} else {
				return 0;
			}
		});
	}
}
