import { count } from "console";
import {
	IInsightFacade,
	InsightDataset,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
} from "./IInsightFacade";
import InsightFacadeHelper from "./InsightFacadeHelper";

interface Query {
	WHERE: Filter;
	OPTIONS: Options;
}

interface Options {
	COLUMNS: string[];
	ORDER?: string;
}

type Filter = LogicComparison | MComparison | SComparison | Negation;

interface LogicComparison {
	[key: string]: Filter[];
}

interface MComparison {
	[key: string]: { [mkey: string]: number };
}

interface SComparison {
	IS: { [skey: string]: string };
}

interface Negation {
	NOT: Filter;
}

interface Section {
	uuid: string;
	id: string;
	title: string;
	instructor: string;
	dept: string;
	year: number;
	avg: number;
	pass: number;
	fail: number;
	audit: number;
}

interface Count {
	[key: number]: number;
}

/**
 * This is the main programmatic entry point for the project.
 * Method documentation is in IInsightFacade
 *
 */
export default class InsightFacade extends InsightFacadeHelper implements IInsightFacade {
	public async addDataset(id: string, content: string, kind: InsightDatasetKind): Promise<string[]> {
		await this.validateInputs(id, kind);
		const courses = await this.getCoursesFromZip(content);
		const coursesWithResult = courses.filter((course) => course?.result !== undefined);
		const validSections = this.getValidSections(coursesWithResult);
		this.datasets.set(id, { kd: kind, sec: validSections });
		await this.writeDisk();
		return Array.from(this.datasets.keys());
	}

	public async removeDataset(id: string): Promise<string> {
		if (id.includes("_") || id.trim() === "") {
			throw new InsightError("invalid id argument to removeDataset");
		}
		if (this.datasets.has(id)) {
			this.datasets.delete(id);
			return id;
		}
		throw new NotFoundError("no such id exists");
	}

	public async performQuery(query: unknown): Promise<InsightResult[]> {
		const queryObject = query as Query;
		const optionsObject: Options = queryObject["OPTIONS"];
		const columns_array: string[] = optionsObject["COLUMNS"];

		const valid_fields = [];
		for (var expanded_field of columns_array) {
			const field = expanded_field.split("_")[1];
			valid_fields.push(field);
		}

		const sample_column = optionsObject["COLUMNS"][0];
		const dataset_name = sample_column.split("_")[0];
		const dataset_sections: Section[] = this.datasets.get(dataset_name).sec;

		const valid_sections: Section[] = [];
		for (const [key, val] of Object.entries(queryObject["WHERE"])) {
			if (key === "AND") {
				let total_results: any[] = [];
				let uuid_in_orignal_query = valid_fields.includes("uuid");

				for (var inner_query of val) {
					if (!valid_fields.includes("uuid")) {
						columns_array.concat([dataset_name + "_" + "uuid"]);
					}

					const full_inner_query = {
						WHERE: inner_query,
						OPTIONS: {
							COLUMNS: columns_array.concat(columns_array),
						},
					};

					const current_results = await this.performQuery(full_inner_query);

					// combining all solutions from individual queries
					if (total_results.length == 0) {
						total_results = current_results;
					} else {
						total_results = total_results.concat(current_results);
					}
				}

				// creating hashmap of uuid's and count
				const countMap: Count = {};
				const dataset_uuid = dataset_name + "_" + "uuid";

				for (var i of total_results) {
					const dataset_uuid = dataset_name + "_" + "uuid";
					if (!countMap[i[dataset_uuid]]) {
						countMap[i[dataset_uuid]] = 0;
					}
					countMap[i[dataset_uuid]] += 1;
				}

				// obtain all sections that have duplicate counts = number of inner queries
				// (ensures that we only retrieve queries that match ALL criterias)
				const inner_query_count = val.length;
				const reduced_results: any[] = [];

				for (var uuid in countMap) {
					if (countMap[uuid] === inner_query_count) {
						for (var valid of total_results) {
							if (valid[dataset_uuid] === uuid && !reduced_results.some((item) => item[dataset_uuid] === uuid)) {
                if (!uuid_in_orignal_query) {
                  valid.forEach((obj: { [key: string]: any }) => {
                    delete obj[dataset_uuid];
                  });
                }
                reduced_results.push(valid);
							}
						}
					}
				}

				return reduced_results;
			}

			if (key === "LT" || key === "GT" || key === "EQ") {
				const full_section_field = Object.keys(val)[0];
				const section_field = full_section_field.split("_")[1];
				const comparison_value: Number = val[full_section_field];

				if (key === "LT") {
					for (var section of dataset_sections) {
						const section_val_for_field = section[section_field as keyof Section] as Number;
						if (section_val_for_field < comparison_value) {
							valid_sections.push(section);
						}
					}
				}
				if (key === "GT") {
					for (var section of dataset_sections) {
						const section_val_for_field = section[section_field as keyof Section] as Number;
						if (section_val_for_field > comparison_value) {
							valid_sections.push(section);
						}
					}
				}
				if (key === "EQ") {
					for (var section of dataset_sections) {
						const section_val_for_field = section[section_field as keyof Section] as Number;
						if (section_val_for_field == comparison_value) {
							valid_sections.push(section);
						}
					}
				}
			}
		}

		const filtered_valid_sections: any = [];
		for (var section of valid_sections) {
			const filtered_section: any = {};
			for (var field of valid_fields) {
				filtered_section[dataset_name + "_" + field] = section[field as keyof Section];
			}
			filtered_valid_sections.push(filtered_section);
		}

		return filtered_valid_sections;
	}

	public async listDatasets(): Promise<InsightDataset[]> {
		const allDatasets: InsightDataset[] = [];
		for (const [k, v] of this.datasets.entries()) {
			allDatasets.push({ id: k, kind: v.kd, numRows: v.sec.length });
		}
		return allDatasets;
	}
}
