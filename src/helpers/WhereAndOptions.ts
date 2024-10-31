import {
	Filter,
	InsightError,
	InsightResult,
	LComp,
	MComp,
	Neg,
	Options,
	Order,
	Query,
	ResultTooLargeError,
	SComp,
	Section,
} from "../controller/IInsightFacade";
import { queryDataset, validateKey } from "./SharedVariables";
import { performQWithTransformation } from "./Transformations";

function performSComp(sfield: keyof Section, val: string): Set<Section> {
	const filteredSections = new Set<Section>();
	for (const section of queryDataset) {
		const sectionVal: string = section[sfield];
		if (val === "**" || val === "*") {
			return new Set(queryDataset);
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

function performMComp(mfield: keyof Section, val: number, op: string): Set<Section> {
	const filteredSections = new Set<Section>();
	for (const section of queryDataset) {
		const sectionVal: number = section[mfield];
		if ((op === "LT" && sectionVal < val) || (op === "GT" && sectionVal > val) || (op === "EQ" && sectionVal === val)) {
			filteredSections.add(section);
		}
	}
	return filteredSections;
}

function intersection(set1: Set<Section>, set2: Set<Section>): Set<Section> {
	const intersectedSets = new Set<Section>();
	for (const section of set1) {
		if (set2.has(section)) {
			intersectedSets.add(section);
		}
	}
	return intersectedSets;
}

function union(set1: Set<Section>, set2: Set<Section>): Set<Section> {
	const unionedSets: Set<Section> = set2;
	for (const section of set1) {
		unionedSets.add(section);
	}
	return unionedSets;
}

function difference(set2: Set<Section>): Set<Section> {
	const differencedSets: Set<Section> = new Set<Section>();
	for (const section of queryDataset) {
		if (!set2.has(section)) {
			differencedSets.add(section);
		}
	}
	return differencedSets;
}

function orderResultString(result: InsightResult[], order: string): InsightResult[] {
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

function orderResult(result: InsightResult[], order: Order): InsightResult[] {
	let i: number;
	const sortResults = (a: InsightResult, b: InsightResult, key: string): number => {
		const aOrder = a[key];
		const bOrder = b[key];
		if (aOrder === bOrder && i < order.keys.length - 1) {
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

function validateSComp(scomp: SComp): Set<Section> {
	const svalue = scomp.IS;
	if (typeof svalue !== "object" || svalue === null) {
		throw new InsightError("scomp not an object");
	}
	if (Object.keys(svalue).length !== 1) {
		throw new InsightError("scomp contains multiple keys");
	}
	const skey: string = Object.keys(svalue)[0];
	if (validateKey(skey, "sfields") && typeof svalue[skey] === "string" && !svalue[skey].slice(1, -1).includes("*")) {
		return performSComp(skey.split("_")[1] as keyof Section, svalue[skey]);
	}
	throw new InsightError("invalid scomp");
}

function validateMComp(mcomp: MComp): Set<Section> {
	const mvalue = "LT" in mcomp ? mcomp.LT : "GT" in mcomp ? mcomp.GT : mcomp.EQ;
	if (typeof mvalue !== "object" || mvalue === null) {
		throw new InsightError("mcomp not an object");
	}
	if (Object.keys(mvalue).length !== 1) {
		throw new InsightError("mcomp contains multiple keys");
	}
	const mkey = Object.keys(mvalue)[0];
	if (validateKey(mkey, "mfields") && typeof mvalue[mkey] === "number") {
		return performMComp(
			mkey.split("_")[1] as keyof Section,
			mvalue[mkey],
			"LT" in mcomp ? "LT" : "GT" in mcomp ? "GT" : "EQ"
		);
	}
	throw new InsightError("invalid mcomp");
}

function validateLComp(lcomp: LComp): Set<Section> {
	const lvalue = "AND" in lcomp ? lcomp.AND : lcomp.OR;
	if (!Array.isArray(lvalue) || lvalue.length === 0) {
		throw new InsightError("LComp contains empty array");
	}
	let filteredSections = new Set<Section>();
	let first = true;
	for (const filter of lvalue) {
		if (first) {
			filteredSections = validateFilter(filter);
			first = false;
			continue;
		}
		if ("AND" in lcomp) {
			filteredSections = intersection(filteredSections, validateFilter(filter));
		} else {
			filteredSections = union(filteredSections, validateFilter(filter));
		}
	}
	return filteredSections;
}

export function validateFilter(filter: Filter): Set<Section> {
	if (typeof filter !== "object" || filter === null) {
		throw new InsightError("filter not an object");
	}
	if (Object.keys(filter).length !== 1) {
		throw new InsightError("invalid query keys");
	}
	if ("AND" in filter || "OR" in filter) {
		return validateLComp(filter as LComp);
	}
	if ("LT" in filter || "GT" in filter || "EQ" in filter) {
		return validateMComp(filter as MComp);
	}
	if ("IS" in filter) {
		return validateSComp(filter as SComp);
	}
	if ("NOT" in filter) {
		return difference(validateFilter((filter as Neg).NOT));
	}
	throw new InsightError("invalid query keys");
}

function validateOrder(options: Options): void {
	const noKeys = 2;
	const order = options.ORDER;
	if (typeof order === "string" && !options.COLUMNS.includes(order)) {
		throw new InsightError("order key is not present in column");
	} else if (typeof order === "object") {
		const ord = options.ORDER as Order;
		if (ord?.dir === undefined || ord?.keys === undefined) {
			throw new InsightError("invalid order object");
		}
		if (Object.keys(ord).length !== noKeys) {
			throw new InsightError("invalid keys in object");
		}
		if (ord.keys.length === 0) {
			throw new InsightError("empty order keys");
		}
		for (const key of order.keys) {
			if (!options.COLUMNS.includes(key)) {
				throw new InsightError("order key is not present in column");
			}
		}
	}
}

function validateOptions(options: Options): void {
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
		validateOrder(options);
	}
}

function performQWithoutTransformation(q: Query): InsightResult[] {
	const result: InsightResult[] = [];
	for (const column of q.OPTIONS.COLUMNS) {
		if (!validateKey(column, "fields")) {
			throw new InsightError("column contains invalid key");
		}
	}
	const validFilter = Object.keys(q.WHERE).length === 0 ? queryDataset : validateFilter(q.WHERE);
	for (const section of validFilter) {
		const queriedResult: Record<string, string | number> = {};
		for (const column of q.OPTIONS.COLUMNS) {
			queriedResult[column] = section[column.split("_")[1] as keyof Section];
		}
		result.push(queriedResult);
	}
	return result;
}

export function performQ(q: Query): InsightResult[] {
	validateQ(q);
	let result: InsightResult[] = [];
	if (q?.TRANSFORMATIONS === undefined) {
		result = performQWithoutTransformation(q);
	} else {
		const applyNamesArray: string[] = [];
		if (q.TRANSFORMATIONS !== undefined) {
			for (const entry of q.TRANSFORMATIONS.APPLY) {
				applyNamesArray.push(Object.keys(entry)[0]);
			}
		}
		for (const column of q.OPTIONS.COLUMNS) {
			if (applyNamesArray.includes(column)) {
				continue;
			} else if (!validateKey(column, "fields")) {
				throw new InsightError("column contains invalid key");
			}
		}
		const validFilter = Object.keys(q.WHERE).length === 0 ? queryDataset : validateFilter(q.WHERE);
		result = performQWithTransformation(q, validFilter);
	}
	const tooLarge = 5000;
	if (result.length >= tooLarge) {
		throw new ResultTooLargeError("result is too large");
	}
	if (q.OPTIONS?.ORDER !== undefined) {
		if (typeof q.OPTIONS.ORDER === "string") {
			result = orderResultString(result, q.OPTIONS.ORDER);
		} else {
			result = orderResult(result, q.OPTIONS.ORDER);
		}
	}
	return result;
}

function validateQ(q: Query): void {
	if (q?.WHERE === undefined) {
		throw new InsightError("query missing where");
	}
	if (q?.OPTIONS === undefined) {
		throw new InsightError("query missing options");
	}
	const options = 3;
	if (q?.TRANSFORMATIONS === undefined && Object.keys(q).length !== options - 1) {
		throw new InsightError("incorrect options in query");
	}
	if (q?.TRANSFORMATIONS !== undefined && Object.keys(q).length !== options) {
		throw new InsightError("incorrect options in query");
	}
	validateOptions(q.OPTIONS);
}
