import {
	IInsightFacade,
	InsightDatasetKind,
	InsightError,
	InsightResult,
	NotFoundError,
	ResultTooLargeError,
} from "../../src/controller/IInsightFacade";
import InsightFacade from "../../src/controller/InsightFacade";
import { clearDisk, getContentFromArchives, loadTestQuery } from "../TestUtil";

import { expect, use } from "chai";
import chaiAsPromised from "chai-as-promised";

use(chaiAsPromised);

export interface ITestQuery {
	title?: string;
	input: unknown;
	errorExpected: boolean;
	expected: any;
}

describe("InsightFacade", function () {
	let facade: IInsightFacade;

	// Declare datasets used in tests. You should add more datasets like this!
	let sections: string;
	let invalidDatasetEmpty: string;
	let invalidDatasetImproperJSON: string;
	let invalidDatasetNoSection: string;
	let invalidDatasetMissingMField: string;
	let invalidDatasetMissingSField: string;
	let invalidDatasetMissingResult: string;
	let invalidDatasetSectionOutsideCourses: string;
	let invalidNoIndexFile: string;
	let invalidNoTables: string;
	let invalidNoValidRooms: string;
	let invalidNoValidTables: string;
	let validMultipleTables: string;
	let sectionsCP: string;
	let sectionsC: string;
	let rooms: string;

	before(async function () {
		// This block runs once and loads the datasets.
		sections = await getContentFromArchives("pair.zip");
		invalidDatasetEmpty = await getContentFromArchives("invalidDatasetEmpty.zip");
		invalidDatasetImproperJSON = await getContentFromArchives("invalidDatasetImproperJSON.zip");
		invalidDatasetNoSection = await getContentFromArchives("invalidDatasetNoSection.zip");
		invalidDatasetMissingMField = await getContentFromArchives("invalidDatasetMissingMField.zip");
		invalidDatasetMissingSField = await getContentFromArchives("invalidDatasetMissingSField.zip");
		invalidDatasetMissingResult = await getContentFromArchives("invalidDatasetMissingResult.zip");
		invalidDatasetSectionOutsideCourses = await getContentFromArchives("invalidDatasetSectionOutsideCourses.zip");
		invalidNoIndexFile = await getContentFromArchives("invalidNoIndexFile.zip");
		invalidNoTables = await getContentFromArchives("invalidNoTables.zip");
		invalidNoValidRooms = await getContentFromArchives("invalidNoValidRooms.zip");
		invalidNoValidTables = await getContentFromArchives("invalidNoValidTables.zip");
		validMultipleTables = await getContentFromArchives("validMultipleTables.zip");
		sectionsCP = await getContentFromArchives("pair2.zip");
		sectionsC = await getContentFromArchives("pair3.zip");
		rooms = await getContentFromArchives("campus.zip");

		// Just in case there is anything hanging around from a previous run of the test suite
		await clearDisk();
	});

	// describe("AddDataset", function () {
	// 	beforeEach(async function () {
	// 		// This section resets the insightFacade instance
	// 		// This runs before each test
	// 		await clearDisk();
	// 		facade = new InsightFacade();
	// 	});

	// 	afterEach(async function () {
	// 		await clearDisk();
	// 	});

	// 	it("should successfully accept special characters", function () {
	// 		const result = facade.addDataset("@#$%", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.have.members(["@#$%"]);
	// 	});

	// 	it("should reject with an empty dataset id", function () {
	// 		const result = facade.addDataset("", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with a invalid dataset id containing underscore when adding a dataset", function () {
	// 		const result = facade.addDataset("ubc_v", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with a invalid dataset id containing only whitespaces when adding a dataset", async function () {
	// 		try {
	// 			await facade.addDataset(" ", sectionsCP, InsightDatasetKind.Sections);
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.addDataset("\t", sectionsCP, InsightDatasetKind.Sections);
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.addDataset("\n", sectionsCP, InsightDatasetKind.Sections);
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 	});

	// 	it("should successfully add a dataset (first)", function () {
	// 		const result = facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.have.members(["ubc"]);
	// 	});

	// 	it("should successfully add a dataset (second)", function () {
	// 		const result = facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.have.members(["ubc"]);
	// 	});

	// 	it("should reject with an empty invalid content argument", function () {
	// 		const result = facade.addDataset("ubc", "", InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with an empty folder invalid content argument", function () {
	// 		const result = facade.addDataset("ubc", invalidDatasetEmpty, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with an improperly formatted invalid content argument", function () {
	// 		const result = facade.addDataset("ubc", invalidDatasetImproperJSON, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with missing key invalid content argument", async function () {
	// 		try {
	// 			await facade.addDataset("ubc", invalidDatasetMissingMField, InsightDatasetKind.Sections);
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.addDataset("ubc", invalidDatasetMissingSField, InsightDatasetKind.Sections);
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 	});

	// 	it("should reject with no section invalid content argument", function () {
	// 		const result = facade.addDataset("ubc", invalidDatasetNoSection, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with missing result invalid content argument", function () {
	// 		const result = facade.addDataset("ubc", invalidDatasetMissingResult, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with valid section outside courses folder", function () {
	// 		const result = facade.addDataset("ubc", invalidDatasetSectionOutsideCourses, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with an invalid content argument with non base64 string", function () {
	// 		const result = facade.addDataset("ubc", "valid dataset!", InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with an id that already exists", async function () {
	// 		await facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		const result = facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should succesfully add datasets with different ids", async function () {
	// 		const result = await facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		expect(result).to.have.members(["ubc"]);
	// 		const result2 = await facade.addDataset("ubc-v", sectionsCP, InsightDatasetKind.Sections);
	// 		expect(result2).to.include.members(["ubc", "ubc-v"]);
	// 	});

	// 	it("should successfully add dataset with rooms kind", async function () {
	// 		const result = await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);
	// 		expect(result).to.have.members(["rooms"]);
	// 	})

	// 	it("should successfully add dataset with room kind containing multiple tables", async  function() {
	// 		const result = await facade.addDataset("validMultipleTables", validMultipleTables, InsightDatasetKind.Rooms);
	// 		expect(result).to.have.members(["validMultipleTables"]);
	// 	})

	// 	it("should reject invalid rooms dataset without index file", function() {
	// 		const result = facade.addDataset("noIndexFile", invalidNoIndexFile, InsightDatasetKind.Rooms);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	})

	// 	it("should reject invalid rooms dataset without table", function() {
	// 		const result = facade.addDataset("noTable", invalidNoTables, InsightDatasetKind.Rooms);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	})

	// 	it("should reject invalid rooms dataset without valid rooms", function () {
	// 		const result = facade.addDataset("noValidRooms", invalidNoValidRooms, InsightDatasetKind.Rooms);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	})

	// 	it("should reject invalid rooms dataset without valid tables", function () {
	// 		const result = facade.addDataset("noValidTables", invalidNoValidTables, InsightDatasetKind.Rooms);
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	})

	// 	it("should reject with rooms content to sections kind and vice versa", async function() {
	// 		try {
	// 			await facade.addDataset("rooms", rooms, InsightDatasetKind.Sections);
	// 			expect.fail("should have rejected");
	// 		} catch(err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Rooms);
	// 			expect.fail("should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 	})
	// });

	// describe("RemoveDataset", function () {
	// 	beforeEach(async function () {
	// 		// This section resets the insightFacade instance
	// 		// This runs before each test
	// 		await clearDisk();
	// 		facade = new InsightFacade();
	// 		await facade.addDataset("ubc", sectionsCP, InsightDatasetKind.Sections);
	// 		await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);
	// 	});

	// 	afterEach(async function() {
	// 		await clearDisk();
	// 	});

	// 	it("should reject removing a dataset not previously added", function () {
	// 		const result = facade.removeDataset("ubc-v");
	// 		return expect(result).to.eventually.be.rejectedWith(NotFoundError);
	// 	});

	// 	it("should successfully remove a previously added dataset", async function () {
	// 		await facade.removeDataset("ubc");
	// 		const result = await facade.listDatasets();
	// 		expect(result.map((insightDataset) => insightDataset.id)).to.not.include.members(["ubc"]);
	// 	});

	// 	it("should succesfully remove a previously added dataset of kind rooms", async function() {
	// 		await facade.removeDataset("rooms");
	// 		const result = await facade.listDatasets();
	// 		expect(result.map((insightDataset) => insightDataset.id)).to.not.include.members(["rooms"]);
	// 	})

	// 	it("should reject with an invalid dataset id containing underscore when removing a dataset", function () {
	// 		const result = facade.removeDataset("ubc_v");
	// 		return expect(result).to.eventually.be.rejectedWith(InsightError);
	// 	});

	// 	it("should reject with an invalid dataset id containing only whitespaces when removing a dataset", async function () {
	// 		try {
	// 			await facade.removeDataset(" ");
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.removeDataset("\t");
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 		try {
	// 			await facade.removeDataset("\n");
	// 			expect.fail("Should have rejected");
	// 		} catch (err) {
	// 			expect(err).to.be.instanceOf(InsightError);
	// 		}
	// 	});
	// });

	// describe("ListDatasets", function () {
	// 	beforeEach(async function () {
	// 		await clearDisk();
	// 		facade = new InsightFacade();
	// 	});

	// 	afterEach(async function() {
	// 		await clearDisk();
	// 	});

	// 	it("should successfully list an empty array of datasets when no datasets exists", async function () {
	// 		const result = await facade.listDatasets();
	// 		expect(result.length).to.equal(0);
	// 	});

	// 	it("should successfully list all available datasets", async function () {
	// 		await facade.addDataset("ubc", sections, InsightDatasetKind.Sections);
	// 		await facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms);
	// 		const expectedResult = [
	// 			{
	// 				id: "ubc",
	// 				kind: InsightDatasetKind.Sections,
	// 				numRows: 64612
	// 			},
	// 			{
	// 				id: "rooms",
	// 				kind: InsightDatasetKind.Rooms,
	// 				numRows: 364
	// 			}
	// 		]
	// 		const result = await facade.listDatasets();
	// 		expect(result).to.have.deep.members(expectedResult);
	// 	});
	// });

	describe("PerformQuery", function () {
		/**
		 * Loads the TestQuery specified in the test name and asserts the behaviour of performQuery.
		 *
		 * Note: the 'this' parameter is automatically set by Mocha and contains information about the test.
		 */
		async function checkQuery(this: Mocha.Context): Promise<void> {
			if (!this.test) {
				throw new Error(
					"Invalid call to checkQuery." +
						"Usage: 'checkQuery' must be passed as the second parameter of Mocha's it(..) function." +
						"Do not invoke the function directly."
				);
			}
			// Destructuring assignment to reduce property accesses
			const { input, expected, errorExpected } = await loadTestQuery(this.test.title);
			let result: InsightResult[];
			try {
				result = await facade.performQuery(input);
				expect(result.length).to.be.gte(0);
				if (errorExpected) {
					expect.fail(`performQuery resolved when it should have rejected with ${expected}`);
				}
				expect(result).to.have.deep.members(expected);
			} catch (err) {
				if (!errorExpected) {
					expect.fail(`performQuery threw unexpected error: ${err}`);
				}
				if (expected === "InsightError") {
					expect(err).to.be.instanceOf(InsightError);
				} else if (expected === "ResultTooLargeError") {
					expect(err).to.be.instanceOf(ResultTooLargeError);
				}
			}
		}

		before(async function () {
			facade = new InsightFacade();

			// Add the datasets to InsightFacade once.
			// Will *fail* if there is a problem reading ANY dataset.
			const loadDatasetPromises: Promise<string[]>[] = [
				facade.addDataset("sections", sections, InsightDatasetKind.Sections),
				facade.addDataset("sections-cp", sectionsCP, InsightDatasetKind.Sections),
				facade.addDataset("sections-c", sectionsC, InsightDatasetKind.Sections),
				facade.addDataset("rooms", rooms, InsightDatasetKind.Rooms),
			];

			try {
				await Promise.all(loadDatasetPromises);
			} catch (err) {
				throw new Error(`In PerformQuery Before hook, dataset(s) failed to be added. \n${err}`);
			}
		});

		after(async function () {
			await clearDisk();
		});

		// Examples demonstrating how to test performQuery using the JSON Test Queries.
		// The relative path to the query file must be given in square brackets.
		// invalid
		// it("[invalid/invalid.json] Query missing WHERE", checkQuery);
		// it("[invalid/invalid_asterisk_middle.json] Query with input*string", checkQuery);
		// it("[invalid/invalid_not_object.json] Query not an object", checkQuery);
		// it("[invalid/invalid_too_large.json] Query result is too large", checkQuery);
		// it("[invalid/invalid_no_dataset.json] Query doesn't refer to any dataset", checkQuery);
		// it("[invalid/invalid_multiple_datasets.json] Query refers to multiple datasets", checkQuery);
		// it("[invalid/invalid_incorrect_filter.json] Query with incorrect filter", checkQuery);
		// it("[invalid/invalid_empty_filter_list.json] Query AND with empty filter list", checkQuery);
		// it("[invalid/invalid_skey_id_mcomp.json] Query using skey id for mcomparison", checkQuery);
		// it("[invalid/invalid_mcomp_lt_not_number.json] Query mcomp LT not using number", checkQuery);
		// it("[invalid/invalid_mkey_year_scomp.json] Query using mkey year for scomparison", checkQuery);
		// it("[invalid/invalid_scomp_not_string.json] Query scomparison not using string", checkQuery);
		// it("[invalid/invalid_negation_without_filter.json] Query negation not using filter", checkQuery);
		// it("[invalid/invalid_no_options.json] Query missing OPTIONS", checkQuery);
		// it("[invalid/invalid_no_columns.json] Query with empty COLUMNS", checkQuery);
		// it("[invalid/invalid_key_underscore.json] Query with keys containing underscore", checkQuery);
		// it("[invalid/invalid_key_scomp.json] Query IS using invalid key", checkQuery);
		// it("[invalid/invalid_asterisk_middle_surround.json] Query with *input*string*", checkQuery);
		// it("[invalid/invalid_multiple_asterisks.json] Query with **inputstring**", checkQuery);
		// it("[invalid/invalid_argument.json] Query object contains arguments other than WHERE and OPTIONS", checkQuery);
		// it("[invalid/invalid_argument_2.json] Query options contains arguments other than COLUMNS and ORDER", checkQuery);
		// it("[invalid/invalid_case_sensitivity.json] Query uses lower case", checkQuery);
		// it("[invalid/invalid_empty_filter_list_2.json] Query OR with empty filter list", checkQuery);
		// it("[invalid/invalid_multiple_operators.json] Query where has multiple operators", checkQuery);
		// it("[invalid/invalid_and_incorrect_filter.json] Query AND not using proper filter", checkQuery);
		// it("[invalid/invalid_key_columns.json] Query with invalid keys in columns", checkQuery);
		// it("[invalid/invalid_mcomp_eq_not_number.json] Query mcomp EQ not using number", checkQuery);
		// it("[invalid/invalid_mcomp_gt_not_number.json] Query mcomp GT not using number", checkQuery);
		// it("[invalid/invalid_mkey_audit_scomp.json] Query using mkey audit for scomparison", checkQuery);
		// it("[invalid/invalid_mkey_avg_scomp.json] Query using mkey avg for scomparison", checkQuery);
		// it("[invalid/invalid_mkey_fail_scomp.json] Query using mkey fail for scomparison", checkQuery);
		// it("[invalid/invalid_mkey_pass_scomp.json] Query using mkey pass for scomparison", checkQuery);
		// it("[invalid/invalid_multiple_where.json] Query with multiple WHERE", checkQuery);
		// it("[invalid/invalid_neg_invalid_filter.json] Query NOT using invalid filter", checkQuery);
		// it("[invalid/invalid_or_incorrect_filter.json] Query OR not using proper filter", checkQuery);
		// it("[invalid/invalid_skey_dept_mcomp.json] Query using skey dept for mcomparison", checkQuery);
		// it("[invalid/invalid_skey_instructor_mcomp.json] Query using skey instructor for mcomparison", checkQuery);
		// it("[invalid/invalid_skey_title_mcomp.json] Query using skey title for mcomparison", checkQuery);
		// it("[invalid/invalid_skey_uuid_mcomp.json] Query using skey uuid for mcomparison", checkQuery);
		// it("[invalid/invalid_where_no_filter.json] Query with where not using filter", checkQuery);
		// it("[invalid/invalid_order.json] Query order using key not in column", checkQuery);
		// it("[invalid/invalid_empty_not.json] Query NOT is empty", checkQuery);
		// it("[invalid/invalid_empty_eq.json] Query EQ is empty", checkQuery);
		// it("[invalid/invalid_empty_gt.json] Query GT is empty", checkQuery);
		// it("[invalid/invalid_empty_is.json] Query IS is empty", checkQuery);
		// it("[invalid/invalid_empty_lt.json] Query LT is empty", checkQuery);
		// it("[invalid/invalid_key_eq.json] Query EQ using invalid key", checkQuery);
		// it("[invalid/invalid_key_gt.json] Query GT using invalid key", checkQuery);
		// it("[invalid/invalid_key_lt.json] Query LT using invalid key", checkQuery);
		// it("[invalid/invalid_and_no_list.json] Query AND not using list", checkQuery);
		// it("[invalid/invalid_eq_multiple_args.json] Query EQ using multiple args", checkQuery);
		// it("[invalid/invalid_gt_multiple_args.json] Query GT using multiple args", checkQuery);
		// it("[invalid/invalid_lt_multiple_args.json] Query LT using multiple args", checkQuery);
		// it("[invalid/invalid_or_no_list.json] Query OR not using list", checkQuery);
		// it("[invalid/invalid_empty_input.json] Query with empty input", checkQuery);
		it("[invalid/invalid_rooms_key_for_section.json] Query uses rooms key for section", checkQuery);
		it("[invalid/invalid_sections_key_for_room.json] Query uses sections key for room", checkQuery);
		it("[invalid/invalid_trans_applytoken_nonnumeric.json] Transformation applytoken on non-numeric key", checkQuery);
		it("[invalid/invalid_trans_applytoken.json] Transformation using invalid apply token", checkQuery);
		it("[invalid/invalid_trans_column_not_in_group.json] Transformation columns not in group", checkQuery);
		it("[invalid/invalid_trans_dir.json] Transformation with invalid dir ORDER", checkQuery);
		it("[invalid/invalid_trans_duplicate_applykey.json] Transformation with duplicated apply keys", checkQuery);
		it("[invalid/invalid_trans_empty_group.json] Transformation with empty GROUP", checkQuery);
		it("[invalid/invalid_trans_too_large.json] Query transformation return large result", checkQuery);
		it("[invalid/invalid_trans_underscore_applykey.json] Transformation using underscore in applykey", checkQuery);
		// // valid
		// it("[valid/valid_two_asterisks_only.json] Query with scomparison taking ** as input", checkQuery);
		// it("[valid/valid_where_no_filter.json] Query where without filter", checkQuery);
		// it("[valid/valid_one_asterisk_only.json] Query with scomparison taking * as input", checkQuery);
		// it("[valid/valid_no_output.json] Query with no outuput", checkQuery);
		// it("[valid/valid_wildcard_two_asterisks.json] Query with *inputstring* for scomparison", checkQuery);
		// it("[valid/valid_asterisk_wildcard.json] Query with *inputstring for scomparison", checkQuery);
		// it("[valid/valid_wildcard_asterisk.json] Query with inputstring* for scomparison", checkQuery);
		// it("[valid/valid_simple_query.json] SELECT dept, avg WHERE avg > 97", checkQuery);
		// it(
		// 	"[valid/valid_complex_query.json] SELECT dept, id, avg ORDER avg where (avg > 90 AND dept is cpsc) OR avg = 95",
		// 	checkQuery
		// );
		// it("[valid/valid_query_1.json] SELECT dept, avg WHERE avg < 70 AND dept is cpsc", checkQuery);
		// it("[valid/valid_query_2.json] SELECT dept, avg WHERE avg = 60", checkQuery);
		// it(
		// 	"[valid/valid_query_3.json] SELECT dept, id, uuid, avg, pass, instructor WHERE avg > 99 AND avg > 98",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_4.json] SELECT dept, avg, pass, instructor ORDER avg WHERE (avg < 90 OR pass > 50) AND dept is cpsc AND instructor is wolfman, steven",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_5.json] SELECT dept, avg, pass, instructor ORDER avg WHERE (avg < 53 OR pass > 50) AND dept is cpsc AND instructor is NOT wolfman, steven AND instructor is little, james joseph",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_6.json] SELECT avg, pass, fail, audit, year ORDER avg WHERE (avg < 60 OR pass > 50) AND dept is cpsc AND instructor is wolfman,steven",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_7.json] SELECT dept, id, instructor, title, uuid WHERE (avg < 60 OR pass > 50) AND dept is cpsc AND instructor is wolfman, steven",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_8.json] SELECT avg, pass, fail, audit, year ORDER avg WHERE avg = 80.64 AND pass = 144 AND fail = 4 AND audit = 0 AND year = 2014",
		// 	checkQuery
		// );
		// it(
		// 	"[valid/valid_query_10.json] SELECT dept, id, uuid, avg, year WHERE (avg > 94 AND avg < 95) AND year = 2010",
		// 	checkQuery
		// );
		// it("[valid/valid_query_11.json] Query with not inside not", checkQuery);
		// it("[valid/valid_order_obj.json] Query with ORDER using object instead of string", checkQuery);
		it("[valid/valid_rooms_query.json] Rooms query", checkQuery);
		it("[valid/valid_trans_min.json] Transformation query with MIN apply", checkQuery);
		it("[valid/valid_trans_max.json] Transformation query with MAX apply", checkQuery);
		it("[valid/valid_trans_avg.json] Transformation query with AVG apply", checkQuery);
		it("[valid/valid_trans_count.json] Transformation query with COUNT apply", checkQuery);
		it("[valid/valid_trans_sum.json] Transformation query with SUM apply", checkQuery);
		it("[valid/valid_trans_simple.json] Transformation simple query", checkQuery);
		it("[valid/valid_trans_complex.json] Transformation complex query", checkQuery);
		it("[valid/valid_trans_empty_apply.json] Transformations query with empty apply", checkQuery);
		it("[valid/valid_trans_multiple_apply.json] Transformation query with multiple apply", checkQuery);
		it("[valid/valid_trans_multiple_options.json] Tranformation complex query with multiple options for order, group and apply", checkQuery);
	});
});
