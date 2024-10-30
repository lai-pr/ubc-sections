import { InsightError, Room } from "../controller/IInsightFacade";
import JSZip, { JSZipObject } from "jszip";
import { ChildNode } from "parse5/dist/tree-adapters/default";
import { parse } from "parse5";
import http from "node:http";

function validateTable(table: ChildNode): boolean {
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

export async function getBuildingsWithLocations(buildings: Map<string, string>[]): Promise<Map<string, string>[]> {
	const buildingsWithLocationPromises = buildings.map(async (building) => {
		const address = building.get("address");
		if (address !== undefined) {
			const encodedAddress = encodeURIComponent(address);
			const location = await getRequest(
				`http://cs310.students.cs.ubc.ca:11316/api/v1/project_team207/${encodedAddress}`
			);
			if (location?.lat !== undefined && location?.lon !== undefined) {
				building.set("lat", location.lat);
				building.set("lon", location.lon);
			}
		}
		return building;
	});
	return await Promise.all(buildingsWithLocationPromises);
}

async function getTables(file: JSZipObject): Promise<ChildNode[]> {
	const document = parse(await file.async("string"));
	const html = document.childNodes.filter((childNode) => childNode.nodeName === "html")[0];
	let bodyArr: ChildNode[] = [];
	if ("childNodes" in html) {
		bodyArr = html.childNodes.filter((childNode) => childNode.nodeName === "body");
	}
	const body = bodyArr[0];
	const tables: ChildNode[] = [];
	const recurseNode = (node: ChildNode): void => {
		if (node.nodeName === "table" && validateTable(node)) {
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

function setRoomNumber(roomInfoChild: ChildNode[], room: Map<string, string>): void {
	const anchor = roomInfoChild.find((childNode) => childNode.nodeName === "a");
	if (anchor !== undefined && "childNodes" in anchor) {
		const roomNumberObj = anchor.childNodes.find((childNode) => childNode.nodeName === "#text");
		if (roomNumberObj !== undefined && "value" in roomNumberObj) {
			room.set("number", roomNumberObj.value.trim());
		}
	}
}

function setRoomHref(roomInfoChild: ChildNode[], room: Map<string, string>): void {
	const anchor = roomInfoChild.find((childNode) => childNode.nodeName === "a");
	if (anchor !== undefined && "attrs" in anchor) {
		const hrefObj = anchor.attrs.find((attr) => attr.name === "href");
		if (hrefObj !== undefined && "value" in hrefObj) {
			room.set("href", hrefObj.value.trim());
		}
	}
}

function setRoomOtherProperties(roomInfoChild: ChildNode[], room: Map<string, string>, property: string): void {
	const propertyObj = roomInfoChild.find((childNode) => childNode.nodeName === "#text");
	if (propertyObj !== undefined && "value" in propertyObj) {
		room.set(property, propertyObj.value.trim());
	}
}

function getRoom(roomInfos: ChildNode[]): Map<string, string> {
	const room = new Map<string, string>();
	for (const roomInfo of roomInfos) {
		if ("attrs" in roomInfo) {
			const roomAttr = roomInfo.attrs.find((attr) => attr.name === "class")?.value;
			const roomInfoChild = roomInfo.childNodes;
			if (roomAttr?.includes("views-field-field-room-number")) {
				setRoomNumber(roomInfoChild, room);
			} else if (roomAttr?.includes("views-field-nothing")) {
				setRoomHref(roomInfoChild, room);
			} else if (roomAttr?.includes("views-field-field-room-capacity")) {
				setRoomOtherProperties(roomInfoChild, room, "seats");
			} else if (roomAttr?.includes("views-field-field-room-furniture")) {
				setRoomOtherProperties(roomInfoChild, room, "furniture");
			} else if (roomAttr?.includes("views-field-field-room-type")) {
				setRoomOtherProperties(roomInfoChild, room, "type");
			}
		}
	}
	return room;
}

function getBuilding(buildingInfos: ChildNode[]): Map<string, string> {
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

interface RoomData {
	fullName: string | undefined;
	shortName: string | undefined;
	address: string | undefined;
	lat: string | undefined;
	lon: string | undefined;
	seats: string | undefined;
	number: string | undefined;
	type: string | undefined;
	furniture: string | undefined;
	href: string | undefined;
}

function validateAndPushRoom(validRooms: Room[], roomData: RoomData): void {
	if (
		roomData.fullName !== undefined &&
		roomData.shortName !== undefined &&
		roomData.address !== undefined &&
		roomData.seats !== undefined &&
		!isNaN(parseInt(roomData.seats, 10)) &&
		roomData.type !== undefined &&
		roomData.furniture !== undefined &&
		roomData.href !== undefined &&
		roomData.number !== undefined &&
		roomData.lat !== undefined &&
		roomData.lon !== undefined
	) {
		validRooms.push(
			new Room(
				roomData.fullName,
				roomData.shortName,
				roomData.number,
				`${roomData.shortName}_${roomData.number}`,
				roomData.address,
				Number(roomData.lat),
				Number(roomData.lon),
				parseInt(roomData.seats, 10),
				roomData.type,
				roomData.furniture,
				roomData.href
			)
		);
	}
}

export function getValidRooms(buildings: Map<string, string>[], rooms: Map<string, string>[][]): Room[] {
	const validRooms: Room[] = [];
	let i = 0;
	for (const building of buildings) {
		for (const room of rooms[i++]) {
			const roomData: RoomData = {
				fullName: building.get("fullname"),
				shortName: building.get("shortname"),
				address: building.get("address"),
				lat: building.get("lat"),
				lon: building.get("lon"),
				seats: room.get("seats"),
				number: room.get("number"),
				type: room.get("type"),
				furniture: room.get("furniture"),
				href: room.get("href"),
			};
			validateAndPushRoom(validRooms, roomData);
		}
	}
	return validRooms;
}

function getBuildingsOrRooms(validTable: ChildNode, fn: any): Map<string, string>[] {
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

export async function getRoomsFromZip(
	zipContent: JSZip,
	building: Map<string, string>
): Promise<Map<string, string>[]> {
	const path = building.get("path");
	if (path === undefined) {
		return [];
	}
	const fixPath = 2;
	const buildingHTML = zipContent.file(path.slice(fixPath));
	if (!buildingHTML) {
		return [];
	}
	const validTables = await getTables(buildingHTML);
	if (validTables.length === 0) {
		return [];
	}
	return getBuildingsOrRooms(validTables[0], getRoom);
}

export async function getBuildingsFromZip(zipContent: JSZip): Promise<Map<string, string>[]> {
	const datasetHTML = zipContent.file("index.htm");
	if (!datasetHTML) {
		throw new InsightError("invalid content argument to addDataset");
	}
	const validTables = await getTables(datasetHTML);
	if (validTables.length === 0) {
		throw new InsightError("Invalid content argument to addDataset: no valid table");
	}
	return getBuildingsOrRooms(validTables[0], getBuilding);
}

async function getRequest(url: string): Promise<any> {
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
