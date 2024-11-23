import { InsightError, InsightResult, Query, Section, Transformations } from "../controller/IInsightFacade";
import Decimal from "decimal.js";
import { mfields, queryDataset, validateKey } from "./SharedVariables";
import { validateFilter } from "./WhereAndOptions";

function groupTransform(group: string[], validFilter: Section[] | Set<Section>): Section[][] {
	const groupedFilter = new Map<string, Section[]>();
	for (const filter of validFilter) {
		let str = "";
		for (const key of group) {
			str += String(filter[key.split("_")[1] as keyof Section]) + " ";
		}
		const eachGroup = groupedFilter.get(str);
		if (eachGroup !== undefined) {
			eachGroup.push(filter);
			groupedFilter.set(str, eachGroup);
		} else {
			groupedFilter.set(str, [filter]);
		}
	}
	return Array.from(groupedFilter.values());
}

function buildResult(key: string, applyToken: string, group: Section[]): number {
	let result = new Decimal(applyToken === "MAX" ? -Infinity : applyToken === "MIN" ? Infinity : 0);
	const countSet = new Set();
	for (const section of group) {
		const val = section[key.split("_")[1] as keyof Section];
		if (applyToken === "MAX") {
			result = new Decimal(val).greaterThan(result) ? new Decimal(val) : result;
		} else if (applyToken === "MIN") {
			result = new Decimal(val).lessThan(result) ? new Decimal(val) : result;
		} else if (applyToken === "AVG" || applyToken === "SUM") {
			result = Decimal.add(result, new Decimal(val));
		} else if (applyToken === "COUNT") {
			countSet.add(val);
		} else {
			throw new InsightError("invalid apply token");
		}
	}
	let numberResult = 0;
	const fixDecimal = 2;
	if (applyToken === "AVG") {
		numberResult = result.toNumber() / group.length;
		numberResult = Number(numberResult.toFixed(fixDecimal));
	} else if (applyToken === "SUM") {
		numberResult = Number(result.toFixed(fixDecimal));
	} else if (applyToken === "COUNT") {
		numberResult = countSet.size;
	} else {
		numberResult = Number(result);
	}
	return numberResult;
}

function applyTransform(
	apply: Record<string, Record<string, string>>[],
	groupedFilter: Section[][]
): Map<string, number[]> {
	const applyResults = new Map<string, number[]>();
	for (const applyRule of apply) {
		const applyKey = Object.keys(applyRule)[0];
		const applyValue = applyRule[applyKey];
		const applyToken = Object.keys(applyValue)[0];
		const key = applyValue[applyToken];
		if (["MAX", "MIN", "AVG", "SUM"].includes(applyToken) && !mfields.includes(key.split("_")[1])) {
			throw new InsightError("max, min, avg or sum not applied to numeric key");
		}
		const results = [];
		for (const group of groupedFilter) {
			results.push(buildResult(key, applyToken, group));
		}
		applyResults.set(applyKey, results);
	}
	return applyResults;
}

function validateApply(apply: Record<string, Record<string, string>>[]): void {
	const applyKeys = new Set<string>();
	for (const applyRule of apply) {
		if (Object.keys(applyRule).length !== 1) {
			throw new InsightError("multiple apply keys");
		}
		const applyKey = Object.keys(applyRule)[0];
		if (applyKey.includes("_")) {
			throw new InsightError("apply key contains underscore");
		}
		if (applyKeys.has(applyKey)) {
			throw new InsightError("duplicated apply key");
		}
		applyKeys.add(applyKey);
		const applyValue = applyRule[applyKey];
		if (Object.keys(applyValue).length !== 1) {
			throw new InsightError("multiple apply tokens");
		}
		const applyToken = Object.keys(applyValue)[0];
		const key = applyValue[applyToken];
		if (!validateKey(key, "fields")) {
			throw new InsightError("invalid key");
		}
	}
}

function validateTransformations(transformations: Transformations): void {
	if (transformations?.APPLY === undefined || transformations?.GROUP === undefined) {
		throw new InsightError("apply or group not present");
	}
	const transOptions = 2;
	if (Object.keys(transformations).length !== transOptions) {
		throw new InsightError("invalid transformation present");
	}
	if (!Array.isArray(transformations.GROUP) || transformations.GROUP.length === 0) {
		throw new InsightError("empty group");
	}
	for (const key of transformations.GROUP) {
		if (!validateKey(key, "fields")) {
			throw new InsightError("invalid keys in GROUP");
		}
	}
	validateApply(transformations.APPLY);
}

export function performQWithTransformation(q: Query): InsightResult[] {
	validateTransformations(q.TRANSFORMATIONS);
	const result: InsightResult[] = [];
	const validFilter = Object.keys(q.WHERE).length === 0 ? queryDataset : validateFilter(q.WHERE);
	const groupedFilter = groupTransform(q.TRANSFORMATIONS.GROUP, validFilter);
	const applyResults = applyTransform(q.TRANSFORMATIONS.APPLY, groupedFilter);
	for (const column of q.OPTIONS.COLUMNS) {
		if (!q.TRANSFORMATIONS.GROUP.includes(column) && !Array.from(applyResults.keys()).includes(column)) {
			throw new InsightError("column contains invalid key");
		}
	}
	let i = 0;
	for (const group of groupedFilter) {
		const queriedResult: Record<string, string | number> = {};
		for (const column of q.OPTIONS.COLUMNS) {
			const applyResult = applyResults.get(column);
			if (applyResult === undefined) {
				queriedResult[column] = group[0][column.split("_")[1] as keyof Section];
			} else {
				queriedResult[column] = applyResult[i];
			}
		}
		result.push(queriedResult);
		i++;
	}
	return result;
}
