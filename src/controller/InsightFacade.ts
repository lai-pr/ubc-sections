import Section, {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import JSZip from "jszip";

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade implements IInsightFacade {
	private datasets: Map<InsightDataset, any>;

	constructor() {
		this.datasets = new Map();
	}

	private validateInputs(id: string, kind: InsightDatasetKind): void {
		if (id.trim() === "" || id.includes("_")) {
			throw new InsightError("invalid id argument to addDataset");
		}
		if (kind !== InsightDatasetKind.Sections) {
			throw new InsightError("invalid kind argument to addDataset");
		}
		for (const insightDataset of this.datasets.keys()) {
			if (insightDataset.id === id) {
				throw new InsightError("id already exists");
			}
		}
	}

	private async getCoursesFromZip(content: string): Promise<any[]> {
		const zip = new JSZip();
		let zipContent;
		try {
			zipContent = await zip.loadAsync(content, { base64: true });
		} catch (_) {
			throw new InsightError("invalid content argument to addDataset");
		}
		const coursesFolder = zipContent.folder("courses");
		if (!coursesFolder) {
			throw new InsightError("invalid content argument to addDataset: no courses folder");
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

	private checkAllKeys(section: any): boolean {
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
			(section?.Year !== undefined || section?.Section === "overall")
		);
	}

	private getValidSections(validCourses: any[]): Section[] {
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

	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		this.validateInputs(id, kind);
		const courses = await this.getCoursesFromZip(content);
		const coursesWithResult = courses.filter((course) => course?.result !== undefined);
		const validSections = this.getValidSections(coursesWithResult);
		this.datasets.set({ id: id, kind: kind, numRows: validSections.length }, validSections);
		return Array.from(this.datasets.keys()).map((k) => k.id);
	}

	public async removeDataset(id: string): Promise<string> {
		if (id.includes("_") || id.trim() === "") {
			throw new InsightError("invalid id argument to removeDataset");
		}
		for (const insightDataset of this.datasets.keys()) {
			if (insightDataset.id === id) {
				this.datasets.delete(insightDataset);
				return insightDataset.id;
			}
		}
		throw new NotFoundError("no such id exists");
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		// TODO: Remove this once you implement the methods!
		throw new Error(`InsightFacadeImpl::performQuery() is unimplemented! - query=${query};`);
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		return Array.from(this.datasets.keys());
	}
}
