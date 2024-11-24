import {useEffect, useRef, useState} from 'react';
import {Chart} from 'chart.js/auto';
import {Card, Space, Button, message, Tag} from 'antd';
import {CloseCircleOutlined, LeftOutlined, RightOutlined} from '@ant-design/icons';
import PropTypes from "prop-types";

function Graphs({selectedID}) {
	const [selectedDept, setSelectedDept] = useState(null);
	const [selectedCourse, setSelectedCourse] = useState(null);
	const [selectedYear, setSelectedYear] = useState(null);
	const [activeGraphIndex, setActiveGraphIndex] = useState(0);

	const chartRefs = {
		coursesVDept: useRef(null),
		studentsVDept: useRef(null),
		avgVYear: useRef(null),
	};

	const chartInstances = {
		coursesVDept: useRef(null),
		studentsVDept: useRef(null),
		avgVYear: useRef(null),
	};

	const graphs = ["coursesVDept", "avgVYear", "studentsVDept"];

	useEffect(() => {
		setSelectedDept(null);
		setSelectedCourse(null);
		setSelectedYear(null);
	}, [selectedID]);

	useEffect(() => {
		if (selectedID) {
			fetchDataAndCreateGraph();
		}

		return () => {
			Object.values(chartInstances).forEach(instance => {
				if (instance.current) {
					instance.current.destroy();
					instance.current = null;
				}
			});
		};
	}, [selectedID, selectedDept, selectedCourse, selectedYear]);

	const getResponse = async function(query) {
		return await fetch("http://localhost:4321/query", {
			method: "POST",
			headers: {
				"Content-Type": "application/json"
			},
			body: JSON.stringify(query)
		});
	};

	const coursesVDeptGraph = async function (where,
											  colKey,
											  applyKey,
											  title) {
		const coursesVDeptResponse = await getResponse({
			"WHERE": where,
			"OPTIONS": {
				"COLUMNS": [`${selectedID}_${colKey}`, "count"],
				"ORDER": `${selectedID}_${colKey}`
			},
			"TRANSFORMATIONS": {
				"GROUP": [`${selectedID}_${colKey}`],
				"APPLY": [{
					"count": {
						"COUNT": `${selectedID}_${applyKey}`
					}
				}]
			}
		});
		const jsonCoursesVDeptResponse = await coursesVDeptResponse.json();
		if (!coursesVDeptResponse.ok) {
			message.error("Something went wrong while fetching data to display graphs");
		} else {
			const ctx = chartRefs.coursesVDept.current.getContext('2d');
			if (chartInstances.coursesVDept.current) {
				chartInstances.coursesVDept.current.destroy();
			}
			chartInstances.coursesVDept.current = createGraph("bar", ctx, jsonCoursesVDeptResponse.result,
				`${selectedID}_${colKey}`, "count", title, "coursesVDept");
		}
	}

	const avgVYearGraph = async function (where,
										  colKey,
										  title,
										  type) {
		const avgVYearResponse = await getResponse({
			"WHERE": where,
			"OPTIONS": {
				"COLUMNS": [`${selectedID}_${colKey}`, "avg"],
				"ORDER": `${selectedID}_${colKey}`
			},
			"TRANSFORMATIONS": {
				"GROUP": [`${selectedID}_${colKey}`],
				"APPLY": [{
					"avg": {
						"AVG": `${selectedID}_avg`
					}
				}]
			}
		});
		const jsonAvgVYearResponse = await avgVYearResponse.json();
		if (!avgVYearResponse.ok) {
			message.error("Something went wrong while fetching data to display graphs");
		} else {
			const ctx = chartRefs.avgVYear.current.getContext('2d');
			if (chartInstances.avgVYear.current) {
				chartInstances.avgVYear.current.destroy();
			}
			chartInstances.avgVYear.current = createGraph(type, ctx, jsonAvgVYearResponse.result,
				`${selectedID}_${colKey}`, "avg", title, "avgVYear");
		}
	}

	const studentsVDeptGraph = async function (where,
											   colKey,
											   title) {
		const studentsVDeptResponse = await getResponse({
			"WHERE": where,
			"OPTIONS": {
				"COLUMNS": [`${selectedID}_${colKey}`, "passSum", "failSum", "auditSum"],
				"ORDER": `${selectedID}_${colKey}`
			},
			"TRANSFORMATIONS": {
				"GROUP": [`${selectedID}_${colKey}`],
				"APPLY": [{
					"passSum": {
						"SUM": `${selectedID}_pass`
					}
				}, {
					"failSum": {
						"SUM": `${selectedID}_fail`
					}
				}, {
					"auditSum": {
						"SUM": `${selectedID}_audit`
					}
				}]
			}
		});
		const jsonStudentsVDeptResponse = await studentsVDeptResponse.json();
		const result = [];
		for (const obj of jsonStudentsVDeptResponse.result) {
			result.push({
				[`${selectedID}_${colKey}`]: obj[`${selectedID}_${colKey}`],
				"totalRegistrations": Number(obj["passSum"]) + Number(obj["failSum"]) + Number(obj["auditSum"])
			});
		}
		if (!studentsVDeptResponse.ok) {
			message.error("Something went wrong while fetching data to display graphs");
		} else {
			const ctx = chartRefs.studentsVDept.current.getContext('2d');
			if (chartInstances.studentsVDept.current) {
				chartInstances.studentsVDept.current.destroy();
			}
			chartInstances.studentsVDept.current = createGraph("bar", ctx, result,
				`${selectedID}_${colKey}`, "totalRegistrations", title, "studentsVDept");
		}
	}

	const fetchDataAndCreateGraph = async () => {
		try {
			if (selectedDept && selectedYear && selectedCourse) {
				const where = {
					"AND": [
						{
							"IS": {
								[`${selectedID}_dept`]: selectedDept
							}
						},
						{
							"EQ": {
								[`${selectedID}_year`]: selectedYear
							}
						},
						{
							"IS": {
								[`${selectedID}_id`]: selectedCourse
							}
						}
					]
				};
				await coursesVDeptGraph(
					where,
					"instructor",
					"uuid",
					`Number of Sections per ${selectedDept.toUpperCase()} ${selectedCourse} Instructor in ${selectedYear}`
				);
				await avgVYearGraph(
					where,
					"instructor",
					`Overall Average Per ${selectedDept.toUpperCase()} ${selectedCourse} Instructor in ${selectedYear}`,
					"bar"
				);
				await studentsVDeptGraph(
					where,
					"instructor",
					`Number of Registrations Per ${selectedDept.toUpperCase()} ${selectedCourse} Instructor in ${selectedYear}`,
				);
			} else if (selectedDept && selectedYear) {
				const where = {
					"AND": [
						{
							"IS": {
								[`${selectedID}_dept`]: selectedDept
							}
						},
						{
							"EQ": {
								[`${selectedID}_year`]: selectedYear
							}
						}
					]
				};
				await coursesVDeptGraph(
					where,
					"id",
					"uuid",
					`Number of Sections Per ${selectedDept.toUpperCase()} Course in ${selectedYear}`
				);
				await avgVYearGraph(
					where,
					"id",
					`Overall Average Per ${selectedDept.toUpperCase()} Course in ${selectedYear}`,
					"bar"
				);
				await studentsVDeptGraph(
					where,
					"id",
					`Number of Registrations Per ${selectedDept.toUpperCase()} Course in ${selectedYear}`
				);
			} else if (selectedDept && selectedCourse) {
				const where = {
					"AND": [
						{
							"IS": {
								[`${selectedID}_dept`]: selectedDept
							}
						},
						{
							"IS": {
								[`${selectedID}_id`]: selectedCourse
							}
						}
					]
				};
				await coursesVDeptGraph(
					where,
					"instructor",
					"uuid",
					`Number of Sections Per ${selectedDept.toUpperCase()} ${selectedCourse} Instructor`
				);
				await avgVYearGraph(
					where,
					"year",
					`Yearly Trend of Overall Average for ${selectedDept.toUpperCase()} ${selectedCourse}`,
					"line"
				);
				await studentsVDeptGraph(
					where,
					"instructor",
					`Number of Registrations Per ${selectedDept.toUpperCase()} ${selectedCourse} Instructor`
				);
			} else if (selectedDept) {
				const where = {
					"AND": [
						{
							"IS": {
								[`${selectedID}_dept`]: selectedDept
							}
						}
					]
				}
				await coursesVDeptGraph(
					where,
					"id",
					"uuid",
					`Number of Sections Per ${selectedDept.toUpperCase()} Course`
				);
				await avgVYearGraph(
					where,
					"year",
					`Yearly Trend of Overall Average for ${selectedDept.toUpperCase()} Courses`,
					"line"
				);
				await studentsVDeptGraph(
					where,
					"id",
					`Number of Registrations Per ${selectedDept.toUpperCase()} Course`
				);
			} else if (selectedYear) {
				const where = {
					"AND": [
						{
							"EQ": {
								[`${selectedID}_year`]: selectedYear
							}
						}
					]
				};
				await coursesVDeptGraph(
					where,
					"dept",
					"id",
					`Number of Courses Per Department in ${selectedYear}`
				);
				await avgVYearGraph(
					where,
					"dept",
					`Overall Average Per Department in ${selectedYear}`,
					"line"
				);
				await studentsVDeptGraph(
					where,
					"dept",
					`Number of Registrations Per Department in ${selectedYear}`
				);
			} else {
				await coursesVDeptGraph(
					{},
					"dept",
					"id",
					`Number of Courses Per Department`
				);
				await avgVYearGraph(
					{},
					"year",
					`Yearly Trend of Overall Average`,
					"line"
				);
				await studentsVDeptGraph(
					{},
					"dept",
					`Number of Registrations Per Department`
				)
			}
		} catch (err) {
			message.error(err.toString());
		}
	};

	const abbreviateLabel = (label) => label.length > 10 ? label.slice(0, 10) + "..." : label;

	const createGraph = (type, ctx, data, x, y, title, graphID) => {
		return new Chart(ctx, {
			type: type,
			data: {
				labels: data.map(d => abbreviateLabel(d[x])),
				datasets: [{
					data: data.map(d => d[y]),
					backgroundColor: [
						'rgba(255, 99, 132, 0.2)',
						'rgba(255, 159, 64, 0.2)',
						'rgba(255, 205, 86, 0.2)',
						'rgba(75, 192, 192, 0.2)',
						'rgba(54, 162, 235, 0.2)',
						'rgba(153, 102, 255, 0.2)',
						'rgba(201, 203, 207, 0.2)'
					],
					borderColor: [
						'rgb(255, 99, 132)',
						'rgb(255, 159, 64)',
						'rgb(255, 205, 86)',
						'rgb(75, 192, 192)',
						'rgb(54, 162, 235)',
						'rgb(153, 102, 255)',
						'rgb(201, 203, 207)'
					],
					borderWidth: 1
				}]
			},
			options: {
				onClick: handleGraphClick(graphID),
				plugins: {
					title: {
						display: true,
						text: title,
						font: {
							size: 25,
							weight: "bold"
						},
						padding: {
							top: 10,
							bottom: 40
						}
					},
					legend: {
						display: false
					}
				},
				scales: {
					x: {
						ticks: {
							font: {
								size: 14
							}
						},
					},
					y: {
						beginAtZero: type === "bar"
					}
				}
			}
		});
	};

	const handleGraphClick = (graphID) => (event, elements) => {
		if (elements.length > 0) {
			const clicked = event.chart.data.labels[elements[0].index];
			if (graphID === "avgVYear") {
				if (!selectedYear) {
					setSelectedYear(clicked);
				} else if (!selectedDept && !selectedCourse) {
					setSelectedDept(clicked);
				} else if (selectedDept && !selectedCourse) {
					setSelectedCourse(clicked);
				}
			} else if (graphID === "coursesVDept" || graphID === "studentsVDept") {
				if (!selectedDept && !selectedCourse) {
					setSelectedDept(clicked);
				} else if (selectedDept && !selectedCourse) {
					setSelectedCourse(clicked);
				}y
			}
		}
	};

	const handleNext = () => {
		setActiveGraphIndex((prev) => (prev + 1) % graphs.length);
	};

	const handlePrevious = () => {
		setActiveGraphIndex((prev) => (prev - 1 + graphs.length) % graphs.length);
	};

	const clearDept = () => {
		setSelectedCourse(null);
		setSelectedDept(null);
	}

	const clearCourse = () => {
		setSelectedCourse(null);
	}

	const clearYear = () => {
		setSelectedYear(null);
	}


	return (
		<Space direction="vertical" size={32} style={{width: '100%', display: 'flex'}}>
			<Card>
				<div className="flex items-center gap-2 mb-4">
					{selectedDept && (
						<Tag
							color="blue"
							closable
							onClose={clearDept}
							closeIcon={<CloseCircleOutlined/>}
						>
							{selectedDept.toUpperCase()}
						</Tag>
					)}

					{selectedCourse && (
						<Tag
							color="green"
							closable
							onClose={clearCourse}
							closeIcon={<CloseCircleOutlined/>}
						>
							{selectedCourse.toUpperCase()}
						</Tag>
					)}

					{selectedYear && (
						<Tag
							color="purple"
							closable
							onClose={clearYear}
							closeIcon={<CloseCircleOutlined/>}
						>
							{selectedYear}
						</Tag>
					)}
				</div>
				<div style={{display: 'flex', alignItems: 'center', minHeight: '400px', position: 'relative'}}>
					<Button
						type="primary"
						icon={<LeftOutlined/>}
						onClick={handlePrevious}
					/>
					<div style={{width: '100%', padding: '0 40px'}}>
						{graphs.map((graph, i) => (
							<div key={graph} style={{display: activeGraphIndex === i ? 'block' : 'none'}}>
								<canvas ref={chartRefs[graph]}/>
							</div>
						))}
					</div>
					<Button
						type="primary"
						icon={<RightOutlined/>}
						onClick={handleNext}
					/>
				</div>
			</Card>
		</Space>
	);
}

Graphs.propTypes = {
	selectedID: PropTypes.string.isRequired
};

export default Graphs;
