import { InsightError, InsightResult, Order, Section, SectionKey } from "./IInsightFacade";
import fs from "fs-extra";
import { ChildNode } from "parse5/dist/tree-adapters/default";
import { JSZipObject } from "jszip";
import { parse } from "parse5";
import http from "node:http";
import Decimal from "decimal.js";

export default class InsightFacadeHHelper {
	protected datasetID: string;
	protected datasets: Map<string, any>;
	protected sfields: string[];
	protected mfields: string[];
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
		this.sfields = [];
		this.mfields = [];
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

	public async getRequest(url: string): Promise<any> {
		return new Promise((resolve, reject) => {
			http
				.get(url, (res) => {
					let rawData = "";
					res.on("data", (chunk) => {
						rawData += chunk;
					});
					res.on("end", () => {
						resolve(JSON.parse(rawData));
					});
				})
				.on("error", (err) => {
					reject(err);
				});
		});
	}

	public validateTable(table: ChildNode): boolean {
		let flag = false;
		const recurseNode = (node: ChildNode): void => {
			if (node.nodeName === "td") {
				const tdClass = node.attrs.find((attr) => attr.name === "class");
				if (tdClass?.value.includes("views-field")) {
					flag = true;
					return;
				}
			}
			if ("childNodes" in node) {
				node.childNodes.forEach((childNode) => recurseNode(childNode));
			}
		};
		recurseNode(table);
		return flag;
	}

	public async getTables(file: JSZipObject): Promise<ChildNode[]> {
		const document = parse(await file.async("string"));
		const html = document.childNodes.filter((childNode) => childNode.nodeName === "html")[0];
		let bodyArr: ChildNode[] = [];
		if ("childNodes" in html) {
			bodyArr = html.childNodes.filter((childNode) => childNode.nodeName === "body");
		}
		const body = bodyArr[0];
		const tables: ChildNode[] = [];
		const recurseNode = (node: ChildNode): void => {
			if (node.nodeName === "table" && this.validateTable(node)) {
				tables.push(node);
				return;
			}
			if ("childNodes" in node) {
				node.childNodes.forEach((childNode) => recurseNode(childNode));
			}
		};
		recurseNode(body);
		return tables;
	}

	public getRoom(roomInfos: ChildNode[]): Map<string, string> {
		const room = new Map<string, string>();
		for (const roomInfo of roomInfos) {
			if ("attrs" in roomInfo) {
				const roomAttr = roomInfo.attrs.find((attr) => attr.name === "class")?.value;
				const roomInfoChild = roomInfo.childNodes;
				if (roomAttr?.includes("views-field-field-room-number")) {
					const anchor = roomInfoChild.find((childNode) => childNode.nodeName === "a");
					if (anchor !== undefined && "childNodes" in anchor) {
						const roomNumberObj = anchor.childNodes.find((childNode) => childNode.nodeName === "#text");
						if (roomNumberObj !== undefined && "value" in roomNumberObj) {
							room.set("number", roomNumberObj.value.trim());
						}
					}
				} else if (roomAttr?.includes("views-field-nothing")) {
					const anchor = roomInfoChild.find((childNode) => childNode.nodeName === "a");
					if (anchor !== undefined && "attrs" in anchor) {
						const hrefObj = anchor.attrs.find((attr) => attr.name === "href");
						if (hrefObj !== undefined && "value" in hrefObj) {
							room.set("href", hrefObj.value.trim());
						}
					}
				} else if (roomAttr?.includes("views-field-field-room-capacity")) {
					const capacityObj = roomInfoChild.find((childNode) => childNode.nodeName === "#text");
					if (capacityObj !== undefined && "value" in capacityObj) {
						room.set("seats", capacityObj.value.trim());
					}
				} else if (roomAttr?.includes("views-field-field-room-furniture")) {
					const furnitureObj = roomInfoChild.find((childNode) => childNode.nodeName === "#text");
					if (furnitureObj !== undefined && "value" in furnitureObj) {
						room.set("furniture", furnitureObj.value.trim());
					}
				} else if (roomAttr?.includes("views-field-field-room-type")) {
					const typeObj = roomInfoChild.find((childNode) => childNode.nodeName === "#text");
					if (typeObj !== undefined && "value" in typeObj) {
						room.set("type", typeObj.value.trim());
					}
				}
			}
		}
		return room;
	}

	public getBuilding(buildingInfos: ChildNode[]): Map<string, string> {
		const building = new Map<string, string>();
		for (const buildingInfo of buildingInfos) {
			if ("attrs" in buildingInfo) {
				const buildingAttr = buildingInfo.attrs.find((attr) => attr.name === "class")?.value;
				const buildingInfoChild = buildingInfo.childNodes;
				if (buildingAttr?.includes("views-field-field-building-code")) {
					const shortNameObj = buildingInfoChild.find((childNode) => childNode.nodeName === "#text");
					if (shortNameObj !== undefined && "value" in shortNameObj) {
						building.set("shortname", shortNameObj.value.trim());
					}
				} else if (buildingAttr?.includes("views-field-title")) {
					const fullNameObj = buildingInfoChild.find((childNode) => childNode.nodeName === "a");
					if (fullNameObj !== undefined && "childNodes" in fullNameObj && "value" in fullNameObj.childNodes[0]) {
						building.set("fullname", fullNameObj.childNodes[0].value);
						const hrefObj = fullNameObj.attrs.find((attr) => attr.name === "href");
						if (hrefObj !== undefined && "value" in hrefObj) {
							building.set("path", hrefObj.value.trim());
						}
					}
				} else if (buildingAttr?.includes("views-field-field-building-address")) {
					const addressObj = buildingInfoChild.find((childNode) => childNode.nodeName === "#text");
					if (addressObj !== undefined && "value" in addressObj) {
						building.set("address", addressObj.value.trim());
					}
				}
			}
		}
		return building;
	}

	public validateKey(s: string, fields: string): boolean {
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
			this.queryDataset = this.datasets.get(idstring).content;
			if (this.datasets.get(idstring).kd === "sections") {
				this.sfields = ["dept", "id", "instructor", "title", "uuid"];
				this.mfields = ["avg", "pass", "fail", "audit", "year"];
			} else if (this.datasets.get(idstring).kd === "rooms") {
				this.sfields = ["fullname", "shortname", "number", "name", "address", "type", "furniture", "href"];
				this.mfields = ["lat", "lon", "seats"];
			}
		} else if (this.datasetID !== idstring) {
			throw new InsightError("query refers to multiple datasets");
		}
		if (fields === "sfields") {
			return this.sfields.includes(field);
		} else {
			return this.mfields.includes(field);
		}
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

	public orderResultString(result: InsightResult[], order: string): InsightResult[] {
		return result.sort((a, b) => {
			const aOrder = a[order];
			const bOrder = b[order];
			if (typeof aOrder === "number" && typeof bOrder === "number") {
				return aOrder - bOrder;
			} else {
				return aOrder < bOrder ? -1 : 1;
			}
		});
	}

	public orderResult(result: InsightResult[], order: Order): InsightResult[] {
		let i: number;
		const sortResults = (a: InsightResult, b: InsightResult, key: string): number => {
			const aOrder = a[key];
			const bOrder = b[key];
			if (aOrder === bOrder && i < order.keys.length) {
				return sortResults(a, b, order.keys[++i]);
			}
			if (order.dir === "UP") {
				if (typeof aOrder === "number" && typeof bOrder === "number") {
					return aOrder - bOrder;
				} else {
					return aOrder < bOrder ? -1 : 1;
				}
			} else if (order.dir === "DOWN") {
				if (typeof aOrder === "number" && typeof bOrder === "number") {
					return bOrder - aOrder;
				} else {
					return aOrder > bOrder ? -1 : 1;
				}
			} else {
				throw new InsightError("invalid dir in ORDER");
			}
		};
		return result.sort((a, b) => {
			i = 0;
			return sortResults(a, b, order.keys[i]);
		});
	}
	
	public transformGroup(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		dataset_name: string
	): Map<string, InsightResult> {
		var HashMap = new Map<string, InsightResult>();
		for (const entry of dataset) {
			const entry_json: InsightResult = {};
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			for (let [index, field] of filtered_entry.entries()) {
				entry_json[dataset_name + "_" + valid_fields[index]] = field;
			}
			// Add entry_json to the set
			HashMap.set(keys_concat_string, entry_json);
		}
		return HashMap;
	}
	
	public transformMin(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		apply_name: string
	): Map<string, number> {
		var HashMap = new Map<string, number>();
		for (const entry of dataset) {
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			const field = apply_name.split("_")[1] as SectionKey;
			const entry_value = entry[field] as number;
			const hashmap_value = HashMap.get(keys_concat_string) as number;

			if (typeof entry_value !== "number") {
				throw new InsightError("invalid input, is not numeric");
			}

			if (HashMap.has(keys_concat_string)) {
				if (hashmap_value > entry_value) {
					HashMap.set(keys_concat_string, entry_value);
				}
			} else {
				HashMap.set(keys_concat_string, entry_value);
			}
		}
		return HashMap;
	}

	public transformMax(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		apply_name: string
	): Map<string, number> {
		var HashMap = new Map<string, number>();
		for (const entry of dataset) {
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			const field = apply_name.split("_")[1] as SectionKey;
			const entry_value = entry[field] as number;
			const hashmap_value = HashMap.get(keys_concat_string) as number;

			if (typeof entry_value !== "number") {
				throw new InsightError("invalid input, is not numeric");
			}

			if (HashMap.has(keys_concat_string)) {
				if (hashmap_value < entry_value) {
					HashMap.set(keys_concat_string, entry_value);
				}
			} else {
				HashMap.set(keys_concat_string, entry_value);
			}
		}
		return HashMap;
	}

	public transformAverage(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		apply_name: string
	): Map<string, number> {
		var ArrayHashMap = new Map<string, number[]>();
		var AverageHashMap = new Map<string, number>();
		for (const entry of dataset) {
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			const field = apply_name.split("_")[1] as SectionKey;
			const entry_value = entry[field] as number;
			const arrayhashmap_value = ArrayHashMap.get(keys_concat_string) as number[];

			if (typeof entry_value !== "number") {
				throw new InsightError("invalid input, is not numeric");
			}

			if (AverageHashMap.has(keys_concat_string)) {
				arrayhashmap_value.push(entry_value);
				let sum = new Decimal(0);
				let count = 0;
				for (let num of arrayhashmap_value) {
					sum = sum.add(new Decimal(num));
					count += 1;
				}
				const new_average = sum.toNumber() / count;
				const new_average_round = Number(new_average.toFixed(2));
				ArrayHashMap.set(keys_concat_string, arrayhashmap_value);
				AverageHashMap.set(keys_concat_string, new_average_round);
			} else {
				const new_array: number[] = [];
				new_array.push(entry_value);
				ArrayHashMap.set(keys_concat_string, new_array);
				AverageHashMap.set(keys_concat_string, entry_value);
			}
		}
		return AverageHashMap;
	}

	public transformCount(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		apply_name: string
	): Map<string, number> {
		var CountHashMap = new Map<string, number>();
		var VisitedHashMap = new Map<string, number[] | string[]>();
		for (const entry of dataset) {
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			const field = apply_name.split("_")[1] as SectionKey;
			const entry_value = entry[field] as number | string;
			const counthashmap_value = CountHashMap.get(keys_concat_string) as number;

			if (CountHashMap.has(keys_concat_string)) {
				var count = counthashmap_value;
				if (typeof entry_value === "string") {
					const visitedhashmap_value = VisitedHashMap.get(keys_concat_string) as string[];
					if (!visitedhashmap_value.includes(entry_value)) {
						count += 1;
						CountHashMap.set(keys_concat_string, count);
						visitedhashmap_value.push(entry_value);
						VisitedHashMap.set(keys_concat_string, visitedhashmap_value);
					}
				} else if (typeof entry_value === "number") {
					const visitedhashmap_value = VisitedHashMap.get(keys_concat_string) as number[];
					if (!visitedhashmap_value.includes(entry_value)) {
						count += 1;
						CountHashMap.set(keys_concat_string, count);
						visitedhashmap_value.push(entry_value);
						VisitedHashMap.set(keys_concat_string, visitedhashmap_value);
					}
				}
			} else {
				if (typeof entry_value === "string") {
					const new_visited_array: string[] = [];
					new_visited_array.push(entry_value);
					VisitedHashMap.set(keys_concat_string, new_visited_array);
					CountHashMap.set(keys_concat_string, 1);
				} else if (typeof entry_value === "number") {
					const new_visited_array: number[] = [];
					new_visited_array.push(entry_value);
					VisitedHashMap.set(keys_concat_string, new_visited_array);
					CountHashMap.set(keys_concat_string, 1);
				}
			}
		}
		return CountHashMap;
	}

	public transformSum(
		dataset: Section[] | Set<Section>,
		valid_fields: string[],
		apply_name: string
	): Map<string, number> {
		var SumHashMap = new Map<string, number>();
		for (const entry of dataset) {
			const filtered_entry = valid_fields.map((key) => entry[key as SectionKey]);
			const keys_concat_string = filtered_entry.join("|");
			const field = apply_name.split("_")[1] as SectionKey;
			const entry_value = entry[field] as number;
			const sumhashmap_value = SumHashMap.get(keys_concat_string) as number;

			if (typeof entry_value !== "number") {
				throw new InsightError("Error: Input is not numeric");
			}

			if (SumHashMap.has(keys_concat_string)) {
				const new_sum = sumhashmap_value + entry_value
				const new_sum_round = Number(new_sum.toFixed(2));
				SumHashMap.set(keys_concat_string, new_sum_round);
			} else {
				SumHashMap.set(keys_concat_string, entry_value);
			}
		}
		return SumHashMap;
	}
}
