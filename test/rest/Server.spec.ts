import { expect } from "chai";
import request, { Response } from "supertest";
import { StatusCodes } from "http-status-codes";
import Log from "@ubccpsc310/folder-test/build/Log";
import Server from "../../src/rest/Server";
import { clearDisk } from "../TestUtil";
import fs from "fs-extra";
import { InsightDatasetKind } from "../../src/controller/IInsightFacade";

describe("Facade C3", function () {
	let server: Server;
	before(async function () {
		try {
			const port = 4321;
			server = new Server(port);
			await server.start();
			Log.info(`Server started successfully at port ${port}`);
		} catch (err) {
			Log.error(`Failed to start server: ${err}`);
			throw err;
		}
	});

	after(async function () {
		await server.stop();
	});

	beforeEach(async function () {
		// might want to add some process logging here to keep track of what is going on
	});

	afterEach(function () {
		// might want to add some process logging here to keep track of what is going on
	});

	describe("PUT dataset/:id/:kind", function () {
		beforeEach(async function () {
			await clearDisk();
		});

		afterEach(async function () {
			await clearDisk();
		});

		it("PUT test for courses dataset", async function () {
			const SERVER_URL = "http://localhost:4321";
			const ENDPOINT_URL = "/dataset/ubc/sections";
			const ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/pair.zip");

			try {
				return request(SERVER_URL)
					.put(ENDPOINT_URL)
					.send(ZIP_FILE_DATA)
					.set("Content-Type", "application/x-zip-compressed")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.OK);
						expect(res.body.result).to.include.members(["ubc"]);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("PUT test for rooms dataset", async function () {
			const SERVER_URL = "http://localhost:4321";
			const ENDPOINT_URL = "/dataset/ubc-rooms/rooms";
			const ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/campus.zip");

			try {
				return request(SERVER_URL)
					.put(ENDPOINT_URL)
					.send(ZIP_FILE_DATA)
					.set("Content-Type", "application/x-zip-compressed")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.OK);
						expect(res.body.result).to.include.members(["ubc-rooms"]);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("PUT test for invalid dataset", async function () {
			const SERVER_URL = "http://localhost:4321";
			const ENDPOINT_URL = "/dataset/ubc/sections";
			const ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/invalidDatasetNoSection.zip");
			try {
				return request(SERVER_URL)
					.put(ENDPOINT_URL)
					.send(ZIP_FILE_DATA)
					.set("Content-Type", "application/x-zip-compressed")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.BAD_REQUEST);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("PUT test for invalid id", async function () {
			const SERVER_URL = "http://localhost:4321";
			const ENDPOINT_URL = "/dataset/ubc_v/sections";
			const ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/pair.zip");
			try {
				return request(SERVER_URL)
					.put(ENDPOINT_URL)
					.send(ZIP_FILE_DATA)
					.set("Content-Type", "application/x-zip-compressed")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.BAD_REQUEST);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("PUT test for invalid kind", async function () {
			const SERVER_URL = "http://localhost:4321";
			const ENDPOINT_URL = "/dataset/ubc/kinds";
			const ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/pair.zip");
			try {
				return request(SERVER_URL)
					.put(ENDPOINT_URL)
					.send(ZIP_FILE_DATA)
					.set("Content-Type", "application/x-zip-compressed")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.BAD_REQUEST);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});
	});

	describe("DELETE /dataset/:id, POST /query, GET /datasets", async function () {
		let SERVER_URL: string;
		let COURSES_ENDPOINT: string;
		let COURSES_ZIP_FILE_DATA: Buffer;
		let ROOMS_ENDPOINT: string;
		let ROOMS_ZIP_FILE_DATA: Buffer;

		before(async function () {
			SERVER_URL = "http://localhost:4321";
			COURSES_ENDPOINT = "/dataset/sections/sections";
			COURSES_ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/pair.zip");
			ROOMS_ENDPOINT = "/dataset/rooms/rooms";
			ROOMS_ZIP_FILE_DATA = await fs.readFile("./test/resources/archives/campus.zip");
		});

		beforeEach(async function () {
			await clearDisk();
			await request(SERVER_URL)
				.put(COURSES_ENDPOINT)
				.send(COURSES_ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.expect(StatusCodes.OK);
			await request(SERVER_URL)
				.put(ROOMS_ENDPOINT)
				.send(ROOMS_ZIP_FILE_DATA)
				.set("Content-Type", "application/x-zip-compressed")
				.expect(StatusCodes.OK);
		});

		afterEach(async function () {
			await clearDisk();
		});

		it("DELETE test for valid id", async function () {
			const ENDPOINT_URL = "/dataset/rooms";
			try {
				return request(SERVER_URL)
					.delete(ENDPOINT_URL)
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.OK);
						expect(res.body.result).to.equal("rooms");
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("DELETE test for invalid id", async function () {
			const ENDPOINT_URL = "/dataset/ubc_sections";
			try {
				return request(SERVER_URL)
					.delete(ENDPOINT_URL)
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.BAD_REQUEST);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("DELETE test for missing id", async function () {
			const ENDPOINT_URL = "/dataset/ubc";
			try {
				return request(SERVER_URL)
					.delete(ENDPOINT_URL)
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.NOT_FOUND);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("POST test for valid query", async function () {
			const ENDPOINT_URL = "/query";
			const FILE_DATA = await fs.readFile("./test/resources/queries/valid/valid_complex_query.json", "utf-8");
			const { input, expected } = JSON.parse(FILE_DATA);
			try {
				return request(SERVER_URL)
					.post(ENDPOINT_URL)
					.send(input as JSON)
					.set("Content-Type", "application/json")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.OK);
						expect(res.body.result).to.have.deep.members(expected);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("POST test for invalid query", async function () {
			const ENDPOINT_URL = "/query";
			const FILE_DATA = await fs.readFile("./test/resources/queries/invalid/invalid.json", "utf-8");
			const { input } = JSON.parse(FILE_DATA);
			try {
				return request(SERVER_URL)
					.post(ENDPOINT_URL)
					.send(input as JSON)
					.set("Content-Type", "application/json")
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.BAD_REQUEST);
						Log.error(res.body.error);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});

		it("GET test for available datasets", async function () {
			const ENDPOINT_URL = "/datasets";
			const expectedResult = [
				{
					id: "sections",
					kind: InsightDatasetKind.Sections,
					numRows: 64612,
				},
				{
					id: "rooms",
					kind: InsightDatasetKind.Rooms,
					numRows: 364,
				},
			];
			try {
				return request(SERVER_URL)
					.get(ENDPOINT_URL)
					.then(function (res: Response) {
						Log.info(`Response status: ${res.status}`);
						expect(res.status).to.be.equal(StatusCodes.OK);
						expect(res.body.result).to.have.deep.members(expectedResult);
					})
					.catch(function (err) {
						Log.error(err);
						expect.fail();
					});
			} catch (err) {
				Log.error(err);
				expect.fail();
			}
		});
	});
});
