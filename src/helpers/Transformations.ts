import Decimal from "decimal.js";
import {
	Apply,
	ApplyMapObject,
	ApplyToken,
	InsightError,
	InsightResult,
	Query,
	Section,
	SectionKey,
} from "../controller/IInsightFacade";
import { validateKey } from "./SharedVariables";

export function performQWithTransformation(q: Query, dataset: Section[] | Set<Section>): InsightResult[] {
	if (q.TRANSFORMATIONS.GROUP.length === 0) {
		throw new InsightError("empty group");
	}
	for (const key of q.TRANSFORMATIONS.GROUP) {
		if (!validateKey(key, "fields")) {
			throw new InsightError("group contains invalid keys");
		}
	}
	const groupFields = q.TRANSFORMATIONS.GROUP.map((group_individual) => group_individual.split("_")[1]);
	const datasetName = q.TRANSFORMATIONS.GROUP[0].split("_")[0];
	const applyMapObjectArray: ApplyMapObject[] = [];
	const visitedKeys: string[] = [];
	if (q.TRANSFORMATIONS.APPLY.length === 0) {
		const validGroupings = transformGroup(dataset, groupFields, datasetName);
		return Array.from(validGroupings.values());
	}
	for (const entry of q.TRANSFORMATIONS.APPLY) {
		const applyKey = Object.keys(entry)[0];
		const applyRule = entry[applyKey];
		const applyToken = Object.keys(entry[applyKey])[0];
		const applyField = applyRule[applyToken as ApplyToken];
		if (!validateKey(applyField, "fields")) {
			throw new InsightError("invalid apply field");
		}
		validateApply(visitedKeys, applyKey, q.TRANSFORMATIONS.APPLY, q.TRANSFORMATIONS.GROUP, q);
		const applyMapObject: ApplyMapObject = createApplyMap(applyToken, groupFields, applyKey, applyField, dataset);
		applyMapObjectArray.push(applyMapObject);
		visitedKeys.push(applyKey);
	}
	const result = constructResult(q.TRANSFORMATIONS.GROUP, applyMapObjectArray);
	return parseResult(q, result);
}

function parseResult(q: Query, result: InsightResult[]): InsightResult[] {
	const dummyArray: string[] = [];
	for (const entry of q.TRANSFORMATIONS.GROUP) {
		if (!q.OPTIONS.COLUMNS.includes(entry)) {
			dummyArray.push(entry);
		}
	}
	for (const entry of result) {
		for (const innerEntry of dummyArray) {
			delete entry[innerEntry];
		}
	}
	return result;
}

function validateApply(visitedKeys: string[], applyKey: string, apply: Apply[], group: string[], q: Query): void {
	if (visitedKeys.includes(applyKey)) {
		throw new InsightError("duplicate apply key exists");
	}
	const totalKeys: string[] = [];
	for (const entry of apply) {
		const key = Object.keys(entry)[0];
		totalKeys.push(key);
	}
	for (const obj of q.OPTIONS.COLUMNS) {
		if (totalKeys.includes(obj)) {
			continue;
		} else if (!group.includes(obj)) {
			throw new InsightError("Error: Transformation columns not in group");
		}
	}
	if (applyKey.includes("_")) {
		throw new InsightError("Error: Apply key has a underscore");
	}
}

function createApplyMap(
	applyToken: string,
	groupFields: string[],
	applyKey: string,
	applyField: string,
	dataset: Section[] | Set<Section>
): ApplyMapObject {
	let applyMap: Map<string, number> = new Map<string, number>();
	if (applyToken === "MIN") {
		applyMap = transformMin(dataset, groupFields, applyField);
	} else if (applyToken === "MAX") {
		applyMap = transformMax(dataset, groupFields, applyField);
	} else if (applyToken === "AVG") {
		applyMap = transformAverage(dataset, groupFields, applyField);
	} else if (applyToken === "COUNT") {
		applyMap = transformCount(dataset, groupFields, applyField);
	} else if (applyToken === "SUM") {
		applyMap = transformSum(dataset, groupFields, applyField);
	} else {
		throw new InsightError("invalid apply token");
	}
	const applyMapObject = {
		applyKey: applyKey,
		applyMap: applyMap,
	};
	return applyMapObject;
}

function constructResult(group: string[], applyMapObjectArray: ApplyMapObject[]): InsightResult[] {
	const result: InsightResult[] = [];
	for (const object of applyMapObjectArray) {
		for (const [key, value] of object.applyMap.entries()) {
			const groupValues: string[] = key.split("|");
			const parsedEntry: InsightResult = {};
			for (const [index, innerValue] of groupValues.entries()) {
				parsedEntry[group[index]] = innerValue;
			}
			let matchFound = false;
			for (const item of result) {
				let isMatch = true;
				for (const innerKey of Object.keys(parsedEntry)) {
					if (parsedEntry[innerKey] !== item[innerKey]) {
						isMatch = false;
						break;
					}
				}
				if (isMatch) {
					item[object.applyKey] = value;
					matchFound = true;
					break;
				}
			}
			if (!matchFound) {
				parsedEntry[object.applyKey] = value;
				result.push(parsedEntry);
			}
		}
	}
	return result;
}

function transformMin(
	dataset: Section[] | Set<Section>,
	groupFields: string[],
	applyField: string
): Map<string, number> {
	const applyMap = new Map<string, number>();
	for (const entry of dataset) {
		const filteredGroupFields = groupFields.map((key) => entry[key as SectionKey]);
		const groupName = filteredGroupFields.join("|");
		const field = applyField.split("_")[1] as SectionKey;
		const currentEntryValue = entry[field] as number;
		const applyMapValue = applyMap.get(groupName) as number;
		if (typeof currentEntryValue !== "number") {
			throw new InsightError("value is not numeric");
		}
		if (applyMap.has(groupName)) {
			if (applyMapValue > currentEntryValue) {
				applyMap.set(groupName, currentEntryValue);
			}
		} else {
			applyMap.set(groupName, currentEntryValue);
		}
	}
	return applyMap;
}

function transformMax(
	dataset: Section[] | Set<Section>,
	groupFields: string[],
	applyField: string
): Map<string, number> {
	const applyMap = new Map<string, number>();
	for (const entry of dataset) {
		const filteredGroupFields = groupFields.map((key) => entry[key as SectionKey]);
		const groupName = filteredGroupFields.join("|");
		const field = applyField.split("_")[1] as SectionKey;
		const currentEntryValue = entry[field] as number;
		const applyMapValue = applyMap.get(groupName) as number;
		if (typeof currentEntryValue !== "number") {
			throw new InsightError("value is not numeric");
		}
		if (applyMap.has(groupName)) {
			if (applyMapValue < currentEntryValue) {
				applyMap.set(groupName, currentEntryValue);
			}
		} else {
			applyMap.set(groupName, currentEntryValue);
		}
	}
	return applyMap;
}
function transformAverage(
	dataset: Section[] | Set<Section>,
	groupFields: string[],
	applyField: string
): Map<string, number> {
	const arrayHashMap = new Map<string, number[]>();
	const averageHashMap = new Map<string, number>();
	for (const entry of dataset) {
		const groupName = getGroupName(entry, groupFields);
		const currentEntryValue = getCurrentEntryValue(entry, applyField);
		if (averageHashMap.has(groupName)) {
			const arrayHashMapValue = arrayHashMap.get(groupName) as number[];
			arrayHashMapValue.push(currentEntryValue);
			const newAverage = calculateAverage(arrayHashMapValue);
			averageHashMap.set(groupName, newAverage);
		} else {
			const newArray: number[] = [currentEntryValue];
			arrayHashMap.set(groupName, newArray);
			const maxNum = 2;
			averageHashMap.set(groupName, Number(currentEntryValue.toFixed(maxNum)));
		}
	}
	return averageHashMap;
}

function getGroupName(entry: Section, groupFields: string[]): string {
	const filteredGroupFields = groupFields.map((key) => entry[key as SectionKey]);
	return filteredGroupFields.join("|");
}

function getCurrentEntryValue(entry: Section, applyField: string): number {
	const field = applyField.split("_")[1] as SectionKey;
	const currentEntryValue = entry[field] as number;

	if (typeof currentEntryValue !== "number") {
		throw new InsightError("Invalid input: entry value is not numeric");
	}
	return currentEntryValue;
}

function calculateAverage(values: number[]): number {
	let sum = new Decimal(0);
	for (const num of values) {
		sum = sum.add(new Decimal(num));
	}
	const newAverage = sum.toNumber() / values.length;
	const maxNum = 2;
	return Number(newAverage.toFixed(maxNum));
}

function transformCount(
	dataset: Section[] | Set<Section>,
	validFields: string[],
	applyName: string
): Map<string, number> {
	const countHashMap = new Map<string, number>();
	const visitedHashMap = new Map<string, Set<number | string>>();
	const field = applyName.split("_")[1] as SectionKey;
	for (const entry of dataset) {
		const filteredEntry = validFields.map((key) => entry[key as SectionKey]);
		const keysConcatString = filteredEntry.join("|");
		const entryValue = entry[field] as number | string;
		if (!countHashMap.has(keysConcatString)) {
			countHashMap.set(keysConcatString, 0);
			visitedHashMap.set(keysConcatString, new Set());
		}
		const visitedSet = visitedHashMap.get(keysConcatString)!;
		if (!visitedSet.has(entryValue)) {
			visitedSet.add(entryValue);
			countHashMap.set(keysConcatString, countHashMap.get(keysConcatString)! + 1);
		}
	}
	return countHashMap;
}

function transformSum(
	dataset: Section[] | Set<Section>,
	validFields: string[],
	applyName: string
): Map<string, number> {
	const sumHashMap = new Map<string, number>();
	for (const entry of dataset) {
		const filteredEntry = validFields.map((key) => entry[key as SectionKey]);
		const keysConcatString = filteredEntry.join("|");
		const field = applyName.split("_")[1] as SectionKey;
		const entryValue = entry[field] as number;
		const sumHashMapValue = sumHashMap.get(keysConcatString) as number;

		if (typeof entryValue !== "number") {
			throw new InsightError("Error: Input is not numeric");
		}

		if (sumHashMap.has(keysConcatString)) {
			const newSum = sumHashMapValue + entryValue;
			const maxNum = 2;
			const newSumRound = Number(newSum.toFixed(maxNum));
			sumHashMap.set(keysConcatString, newSumRound);
		} else {
			sumHashMap.set(keysConcatString, entryValue);
		}
	}
	return sumHashMap;
}

function transformGroup(
	dataset: Section[] | Set<Section>,
	validFields: string[],
	datasetName: string
): Map<string, InsightResult> {
	const hashMap = new Map<string, InsightResult>();
	for (const entry of dataset) {
		const entryJson: InsightResult = {};
		const filteredEntry = validFields.map((key) => entry[key as SectionKey]);
		const keysConcatString = filteredEntry.join("|");

		for (const [index, field] of filteredEntry.entries()) {
			entryJson[datasetName + "_" + validFields[index]] = field;
		}
		hashMap.set(keysConcatString, entryJson);
	}
	return hashMap;
}
