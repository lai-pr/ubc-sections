import { InsightDatasetKind, InsightError, Section } from "./IInsightFacade";
import JSZip from "jszip";
import fs from "fs-extra";

export default class InsightFacadeHelper {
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

	public async validateInputs(id: string, kind: InsightDatasetKind): Promise<void> {
		if (id.trim() === "" || id.includes("_")) {
			throw new InsightError("invalid id argument to addDataset");
		}
		if (kind !== InsightDatasetKind.Sections) {
			throw new InsightError("invalid kind argument to addDataset");
		}
		this.datasets = await this.readDisk();
		if (this.datasets.has(id)) {
			throw new InsightError("id already exists");
		}
	}

	public async getCoursesFromZip(content: string): Promise<any[]> {
		const zip = new JSZip();
		let zipContent;
		try {
			zipContent = await zip.loadAsync(content, { base64: true });
		} catch (_) {
			throw new InsightError("invalid content argument to addDataset");
		}
		const coursesFolder = zipContent.folder("courses");
		if (!coursesFolder) {
			throw new InsightError("invalid content argument to addDataset");
		}
		const coursesPromises: Promise<string>[] = [];
		coursesFolder.forEach((_, file) => {
			coursesPromises.push(file.async("string"));
		});
		const courses = await Promise.all(coursesPromises);
		let parsedCourses: any[] = [];
		for (const course of courses) {
			let parsedCourse;
			try {
				parsedCourse = [JSON.parse(course)];
			} catch (_) {
				parsedCourse = [];
			} finally {
				parsedCourses = parsedCourses.concat(parsedCourse);
			}
		}
		if (parsedCourses.length === 0) {
			throw new InsightError("invalid content argument to addDataset: no valid course present");
		} else {
			return parsedCourses;
		}
	}

	public getValidSections(validCourses: any[]): Section[] {
		const sections = validCourses.flatMap((validCourse) => validCourse.result);
		const overallSectionYear = 1900;
		const validSections = [];
		for (const section of sections) {
			if (this.checkAllKeys(section)) {
				validSections.push(
					new Section(
						String(section.id),
						section.Course,
						section.Title,
						section.Professor,
						section.Subject,
						section.Section === "overall" ? overallSectionYear : Number(section.Year),
						section.Avg,
						section.Pass,
						section.Fail,
						section.Audit
					)
				);
			}
		}
		if (validSections.length === 0) {
			throw new InsightError("invalid content argument to addDataset: no valid section present");
		} else {
			return validSections;
		}
	}
}
