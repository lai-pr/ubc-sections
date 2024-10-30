import {
	ApplyToken,
	Filter,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	LComp,
	MComp,
	Neg,
	Options,
	Query,
	ResultTooLargeError,
	Room,
	SComp,
	Section,
} from "./IInsightFacade";
import JSZip from "jszip";
import InsightFacadeHHelper from "./InsightFacadeHHelper";
import { ChildNode } from "parse5/dist/tree-adapters/default";

export default class InsightFacadeHelper extends InsightFacadeHHelper {
	public async validateInputs(id: string, kind: InsightDatasetKind): Promise<void> {
		if (id.trim() === "" || id.includes("_")) {
			throw new InsightError("invalid id argument to addDataset");
		}
		if (kind !== InsightDatasetKind.Sections && kind !== InsightDatasetKind.Rooms) {
			throw new InsightError("invalid kind argument to addDataset");
		}
		this.datasets = await this.readDisk();
		if (this.datasets.has(id)) {
			throw new InsightError("id already exists");
		}
	}

	public async getCoursesFromZip(zipContent: JSZip): Promise<any[]> {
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

	public getValidRooms(buildings: Map<string, string>[], rooms: Map<string, string>[][]): Room[] {
		const validRooms: Room[] = [];
		let i = 0;
		for (const building of buildings) {
			const fullName = building.get("fullname");
			const shortName = building.get("shortname");
			const address = building.get("address");
			const lat = building.get("lat");
			const lon = building.get("lon");
			for (const room of rooms[i]) {
				{
					const seats = room.get("seats");
					const number = room.get("number");
					const type = room.get("type");
					const furniture = room.get("furniture");
					const href = room.get("href");
					if (
						fullName !== undefined &&
						shortName !== undefined &&
						address !== undefined &&
						seats !== undefined &&
						!isNaN(parseInt(seats, 10)) &&
						type !== undefined &&
						furniture !== undefined &&
						href !== undefined &&
						number !== undefined &&
						lat !== undefined &&
						lon !== undefined
					) {
						validRooms.push(
							new Room(
								fullName,
								shortName,
								number,
								`${shortName}_${number}`,
								address,
								Number(lat),
								Number(lon),
								parseInt(seats, 10),
								type,
								furniture,
								href
							)
						);
					}
				}
			}
			i++;
		}
		return validRooms;
	}

	public getBuildingsOrRooms(validTable: ChildNode, fn: any): Map<string, string>[] {
		const buildingsOrRooms: Map<string, string>[] = [];
		const recurseNode = (node: ChildNode): void => {
			if (node.nodeName === "tr") {
				const buildingInfos = node.childNodes.filter((childNode) => childNode.nodeName === "td");
				buildingsOrRooms.push(fn(buildingInfos));
			}
			if ("childNodes" in node) {
				node.childNodes.forEach((childNode) => recurseNode(childNode));
			}
		};
		recurseNode(validTable);
		return buildingsOrRooms;
	}

	public async getRoomsFromZip(zipContent: JSZip, building: Map<string, string>): Promise<Map<string, string>[]> {
		const path = building.get("path");
		if (path === undefined) {
			return [];
		}
		const fixPath = 2;
		const buildingHTML = zipContent.file(path.slice(fixPath));
		if (!buildingHTML) {
			return [];
		}
		const validTables = await this.getTables(buildingHTML);
		if (validTables.length === 0) {
			return [];
		}
		return this.getBuildingsOrRooms(validTables[0], this.getRoom);
	}

	public async getBuildingsFromZip(zipContent: JSZip): Promise<Map<string, string>[]> {
		const datasetHTML = zipContent.file("index.htm");
		if (!datasetHTML) {
			throw new InsightError("invalid content argument to addDataset");
		}
		const validTables = await this.getTables(datasetHTML);
		if (validTables.length === 0) {
			throw new InsightError("Invalid content argument to addDataset: no valid table");
		}
		return this.getBuildingsOrRooms(validTables[0], this.getBuilding);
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

	private validateSComp(scomp: SComp): Set<Section> {
		const svalue = scomp.IS;
		if (typeof svalue !== "object" || svalue === null) {
			throw new InsightError("scomp not an object");
		}
		if (Object.keys(svalue).length !== 1) {
			throw new InsightError("scomp contains multiple keys");
		}
		const skey: string = Object.keys(svalue)[0];
		if (
			this.validateKey(skey, "sfields") &&
			typeof svalue[skey] === "string" &&
			!svalue[skey].slice(1, -1).includes("*")
		) {
			return this.performSComp(skey.split("_")[1] as keyof Section, svalue[skey]);
		}
		throw new InsightError("invalid scomp");
	}

	private validateMComp(mcomp: MComp): Set<Section> {
		const mvalue = "LT" in mcomp ? mcomp.LT : "GT" in mcomp ? mcomp.GT : mcomp.EQ;
		if (typeof mvalue !== "object" || mvalue === null) {
			throw new InsightError("mcomp not an object");
		}
		if (Object.keys(mvalue).length !== 1) {
			throw new InsightError("mcomp contains multiple keys");
		}
		const mkey = Object.keys(mvalue)[0];
		if (this.validateKey(mkey, "mfields") && typeof mvalue[mkey] === "number") {
			return this.performMComp(
				mkey.split("_")[1] as keyof Section,
				mvalue[mkey],
				"LT" in mcomp ? "LT" : "GT" in mcomp ? "GT" : "EQ"
			);
		}
		throw new InsightError("invalid mcomp");
	}

	private validateLComp(lcomp: LComp): Set<Section> {
		const lvalue = "AND" in lcomp ? lcomp.AND : lcomp.OR;
		if (!Array.isArray(lvalue) || lvalue.length === 0) {
			throw new InsightError("LComp contains empty array");
		}
		let filteredSections = new Set<Section>();
		let first = true;
		for (const filter of lvalue) {
			if (first) {
				filteredSections = this.validateFilter(filter);
				first = false;
				continue;
			}
			if ("AND" in lcomp) {
				filteredSections = this.intersection(filteredSections, this.validateFilter(filter));
			} else {
				filteredSections = this.union(filteredSections, this.validateFilter(filter));
			}
		}
		return filteredSections;
	}

	private validateFilter(filter: Filter): Set<Section> {
		if (typeof filter !== "object" || filter === null) {
			throw new InsightError("filter not an object");
		}
		if (Object.keys(filter).length !== 1) {
			throw new InsightError("invalid query keys");
		}
		if ("AND" in filter || "OR" in filter) {
			return this.validateLComp(filter as LComp);
		}
		if ("LT" in filter || "GT" in filter || "EQ" in filter) {
			return this.validateMComp(filter as MComp);
		}
		if ("IS" in filter) {
			return this.validateSComp(filter as SComp);
		}
		if ("NOT" in filter) {
			return this.difference(this.validateFilter((filter as Neg).NOT));
		}
		throw new InsightError("invalid query keys");
	}

	private validateOptions(options: Options): void {
		const noOptions = 2;
		if (Object.keys(options).length > noOptions) {
			throw new InsightError("invalid query keys");
		}
		if (options?.ORDER === undefined && Object.keys(options).length === noOptions) {
			throw new InsightError("invalid query keys");
		}
		if (options?.COLUMNS === undefined) {
			throw new InsightError("query missing columns");
		}
		const columns = options.COLUMNS;
		if (!Array.isArray(columns) || columns.length === 0) {
			throw new InsightError("empty columns");
		}
		if (options?.ORDER !== undefined) {
			const order = options.ORDER;
			if (typeof order === "string" && !options.COLUMNS.includes(order)) {
				throw new InsightError("order key is not present in column");
			} else if (typeof order === "object") {
				for (const key of order.keys) {
					if (!options.COLUMNS.includes(key)) {
						throw new InsightError("order key is not present in column");
					}
				}
			}
		}
	}

	public validateQuery(q: Query): InsightResult[] {
		if (q?.WHERE === undefined) {
			throw new InsightError("query missing where");
		}
		if (q?.OPTIONS === undefined) {
			throw new InsightError("query missing options");
		}
		// const options = 3;
		// if (Object.keys(q).length !== options) {
		// 	throw new InsightError("incorrect options in query");
		// }
		this.validateOptions(q.OPTIONS);
		let result: InsightResult[] = [];
		const apply_names_array: string[] = [];
		if (q.TRANSFORMATIONS !== undefined) {
			for (let entry of q.TRANSFORMATIONS.APPLY) {
				const apply_name = Object.keys(entry)[0];
				apply_names_array.push(apply_name);
			}
		}
		for (const column of q.OPTIONS.COLUMNS) {
			if (apply_names_array.includes(column)) {
				continue;
			} else if (!this.validateKey(column, "sfields") && !this.validateKey(column, "mfields")) {
				throw new InsightError("column contains invalid key");
			}
		}
		const validFilter = Object.keys(q.WHERE).length === 0 ? this.queryDataset : this.validateFilter(q.WHERE);
		if (q.TRANSFORMATIONS !== undefined) {
			const GROUP = q.TRANSFORMATIONS.GROUP;
			if (GROUP.length === 0) {
				throw new InsightError("Error: Empty Group");
			}
			const APPLY = q.TRANSFORMATIONS.APPLY;
			const dataset = validFilter;
			const valid_fields = GROUP.map((group_individual) => group_individual.split("_")[1]);
			const dataset_name = GROUP[0].split("_")[0];
			interface hashmap_object {
				apply_key: string;
				hashmap: Map<string, number>;
			}
			const hashmap_object_array: hashmap_object[] = [];
			var parsed_json_array: InsightResult[] = [];
			if (APPLY.length === 0) {
				const valid_groupings = this.transformGroup(dataset, valid_fields, dataset_name);
				return Array.from(valid_groupings.values());
			}
			const visited_apply_keys: string[] = [];
			for (const apply of APPLY) {
				const apply_key = Object.keys(apply)[0];
				const apply_rule = apply[apply_key];
				const apply_token = Object.keys(apply_rule)[0];
				const apply_field = apply_rule[apply_token as ApplyToken];
				var HashMap: Map<string, number> = new Map();
				if (visited_apply_keys.includes(apply_key)) {
					throw new InsightError("Error: Apply key already exists");
				}
				const total_keys: string[] = [];
				for (let obj of APPLY) {
					var key = Object.keys(obj)[0];
					total_keys.push(key);
				}
				for (let obj of q.OPTIONS.COLUMNS) {
					if (total_keys.includes(obj)) {
						continue;
					} else if (!GROUP.includes(obj)) {
						throw new InsightError("Error: Transformation columns not in group");
					}
				}
				if (apply_key.includes("_")) {
					throw new InsightError("Error: Apply key has a underscore");
				}
				if (apply_token == "MIN") {
					HashMap = this.transformMin(dataset, valid_fields, apply_field);
				} else if (apply_token == "MAX") {
					HashMap = this.transformMax(dataset, valid_fields, apply_field);
				} else if (apply_token == "AVG") {
					HashMap = this.transformAverage(dataset, valid_fields, apply_field);
				} else if (apply_token == "COUNT") {
					HashMap = this.transformCount(dataset, valid_fields, apply_field);
				} else if (apply_token == "SUM") {
					HashMap = this.transformSum(dataset, valid_fields, apply_field);
				} else {
					throw new InsightError("Error: Invalid apply token");
				}
				const myHashmapObject: hashmap_object = {
					apply_key: apply_key,
					hashmap: HashMap,
				};
				hashmap_object_array.push(myHashmapObject);
				visited_apply_keys.push(apply_key);
			}
			if (APPLY !== undefined) {
				for (let object of hashmap_object_array) {
					for (let [key, value] of object.hashmap.entries()) {
						const result: string[] = key.split("|");
						var parsed_entry: InsightResult = {};
						for (let [index, inner_value] of result.entries()) {
							parsed_entry[GROUP[index]] = inner_value;
						}
						let matchFound = false;
						for (let item of parsed_json_array) {
							let isMatch = true;
							for (let key of Object.keys(parsed_entry)) {
								if (parsed_entry[key] !== item[key]) {
									isMatch = false;
									break;
								}
							}
							if (isMatch) {
								item[object.apply_key] = value;
								matchFound = true;
								break;
							}
						}
						if (!matchFound) {
							parsed_entry[object.apply_key] = value;
							parsed_json_array.push(parsed_entry);
						}
					}
				}
			}
			result = parsed_json_array;
			const tooLarge = 5000;
			if (result.length >= tooLarge) {
				throw new ResultTooLargeError("result is too large");
			}
			if (q.OPTIONS?.ORDER !== undefined) {
				if (typeof q.OPTIONS.ORDER === "string") {
					result = this.orderResultString(result, q.OPTIONS.ORDER);
				} else {
					result = this.orderResult(result, q.OPTIONS.ORDER);
				}
			}
			return result;
		}
		for (const section of validFilter) {
			const queriedResult: Record<string, string | number> = {};
			for (const column of q.OPTIONS.COLUMNS) {
				queriedResult[column] = section[column.split("_")[1] as keyof Section];
			}
			result.push(queriedResult);
		}
		const tooLarge = 5000;
		if (result.length >= tooLarge) {
			throw new ResultTooLargeError("result is too large");
		}
		if (q.OPTIONS?.ORDER !== undefined) {
			if (typeof q.OPTIONS.ORDER === "string") {
				result = this.orderResultString(result, q.OPTIONS.ORDER);
			} else {
				result = this.orderResult(result, q.OPTIONS.ORDER);
			}
		}
		return result;
	}
}
