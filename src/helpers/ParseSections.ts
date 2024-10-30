import JSZip from "jszip";
import { InsightError, Section } from "../controller/IInsightFacade";

export async function getCoursesFromZip(zipContent: JSZip): Promise<any[]> {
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

function checkAllKeys(section: any): boolean {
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

export function getValidSections(validCourses: any[]): Section[] {
	const sections = validCourses.flatMap((validCourse) => validCourse.result);
	const overallSectionYear = 1900;
	const validSections = [];
	for (const section of sections) {
		if (checkAllKeys(section)) {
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
